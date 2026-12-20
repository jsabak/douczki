import { atBeat, type Score } from './score.ts';
import { hz } from './pitch.ts';

export type Mix = 'solo' | 'lead' | 'all';
export function levels(count: number, selected: number, mix: Mix) {
  return Array.from({ length: count }, (_, i) =>
    mix === 'all' || i === selected ? 1 : mix === 'lead' ? 0.22 : 0,
  );
}
export type Sound = {
  part: number;
  midi: number;
  start: number;
  end: number;
  cue?: 'accent' | 'click' | 'guide';
};
export type Region = { start: number; end: number };
export function region(score: Score, first: number, last: number): Region {
  if (
    !Number.isInteger(first) ||
    !Number.isInteger(last) ||
    first < 1 ||
    last > score.bars.length ||
    last < first
  )
    throw new RangeError('Nieprawidłowy zakres taktów.');
  return { start: score.bars[first - 1].start, end: score.bars[last - 1].end };
}
export function sounds(score: Score) {
  const result: Sound[] = [];
  score.tracks.forEach((track, part) => {
    const ties = new Map<number, Sound>();
    for (const note of track) {
      for (const { midi, tie } of note.tones) {
        let sound = ties.get(midi);
        if (sound && Math.abs(sound.end - note.start) < 1e-6) sound.end = note.end;
        else {
          sound = { part, midi, start: note.start, end: note.end };
          result.push(sound);
        }
        if (tie) ties.set(midi, sound);
        else ties.delete(midi);
      }
    }
  });
  return result.sort((a, b) => a.start - b.start);
}

function passTiming(score: Score, range: Region, part: number, practice: boolean, origin: number) {
  const [total, denominator] = atBeat(score.bars, range.start)!.meter;
  const unit = 4 / denominator;
  const entrance = origin + (practice ? total * unit : 0);
  const end = entrance + (range.end - range.start);
  const first = practice
    ? score.tracks[part].find((n) => n.end > range.start && n.start < range.end && n.tones.length)
    : undefined;
  const pitch = first?.tones[0].midi;
  return { origin, entrance, end, range, total, unit, pitch };
}

// Each pass has its own score interval. Audio events use a continuous beat clock
// so the scheduler can queue the next entrance before this pass has ended.
export function planPass(
  score: Score,
  timeline: Sound[],
  range: Region,
  part: number,
  practice: boolean,
  origin = 0,
) {
  const timing = passTiming(score, range, part, practice, origin);
  const { entrance, end, total, unit, pitch } = timing;
  const events: Sound[] = [];
  if (practice) {
    if (pitch !== undefined)
      events.push({ part, midi: pitch, start: origin, end: entrance, cue: 'guide' });
    for (let i = 0; i < total; i++) {
      const start = origin + i * unit;
      events.push({
        part,
        midi: i === 0 ? 91 : 84,
        start,
        end: start + unit,
        cue: i === 0 ? 'accent' : 'click',
      });
    }
  }
  for (const sound of timeline) {
    if (sound.start >= range.end) break;
    if (sound.end <= range.start) continue;
    events.push({
      ...sound,
      start: entrance + Math.max(0, sound.start - range.start),
      end: Math.min(end, entrance + (sound.end - range.start)),
    });
  }
  return { events, index: 0, ...timing };
}
type Pass = ReturnType<typeof planPass>;
const samples: [number, string, number][] = [
  [36, 'C2', -12],
  [43, 'G2', -9],
  [48, 'C3', -6],
  [55, 'G3', -4],
  [60, 'C4', -2],
  [67, 'G4', -3],
  [72, 'C5', -2],
  [79, 'G5', -2],
  [84, 'C6', 4],
];
const lookAhead = 0.1;
type Live = {
  sound: Sound;
  source: AudioScheduledSourceNode;
  gain: GainNode;
  time: number;
  release?: number;
};

export class Player {
  private context?: AudioContext;
  private master?: GainNode;
  private channels: GainNode[] = [];
  private bank = new Map<number, AudioBuffer>();
  private loading?: Promise<void>;
  private live = new Set<Live>();
  private timeline: Sound[] = [];
  private score!: Score;
  private current!: Pass;
  private next?: Pass;
  private practice = false;
  private repeat?: Region;
  private stoppedAt = 0;
  private timer?: number;
  private suspendTimer?: number;
  private anchor = 0;
  private clock = 0;
  private duration = 0;
  private bpm = 80;
  private volume = 0.8;
  private mix: Mix = 'lead';
  private selected = 0;
  get loop() {
    return this.repeat;
  }
  setSequence(score: Score, position: number, range?: Region) {
    const resume = this.playing;
    this.pause();
    this.score = score;
    this.duration = score.duration;
    this.timeline = sounds(score);
    this.repeat = range;
    this.stoppedAt = position;
    if (resume) this.play(this.practice);
  }
  onFinish = () => {};
  onLoop = () => {};
  onFallback = () => {};
  get playing() {
    return this.timer !== undefined;
  }
  private beatAt(now = this.context!.currentTime) {
    return this.anchor + ((now - this.clock) * this.bpm) / 60;
  }
  get countingIn() {
    return this.playing && this.beatAt() < this.current.entrance;
  }
  // Preview only the display. The audio scheduler, seeking and microphone use the real beat.
  display(leadMs: number) {
    if (!this.playing) return { position: this.stoppedAt };
    let beat = this.beatAt() + (leadMs * this.bpm) / 60000;
    let timing: ReturnType<typeof passTiming> = this.current;
    if (this.repeat && beat >= timing.end) {
      // The display may look further ahead than the audio queue.
      timing =
        this.next ?? passTiming(this.score, this.repeat, this.selected, this.practice, timing.end);
      beat = timing.origin + ((beat - timing.origin) % (timing.end - timing.origin));
    }
    const { origin, entrance, range, total, unit, pitch } = timing;
    if (beat < entrance)
      return {
        position: range.start,
        count: { number: 1 + Math.floor((beat - origin) / unit), total, pitch },
      };
    // Keep the last note lit until playback actually finishes.
    return { position: Math.min(range.end - 1e-7, range.start + (beat - entrance)) };
  }
  get position() {
    if (!this.playing) return this.stoppedAt;
    const { range, entrance } = this.current;
    return Math.min(range.end, range.start + Math.max(0, this.beatAt() - entrance));
  }
  load(score: Score) {
    this.pause();
    this.setSequence(score, 0);
    this.bpm = score.bpm;
  }
  releaseOutput() {
    window.clearTimeout(this.suspendTimer);
    void this.context?.close();
    this.context = undefined;
    this.master = undefined;
    this.channels = [];
  }
  async prepare() {
    window.clearTimeout(this.suspendTimer);
    if (typeof AudioContext !== 'function')
      throw new Error(
        'Ta przeglądarka nie obsługuje dźwięku Web Audio. Otwórz Douczki w aktualnej wersji Chrome.',
      );
    if (!this.context) {
      const context = (this.context = new AudioContext({ latencyHint: 'interactive' }));
      this.master = context.createGain();
      this.master.connect(context.destination);
      this.channels = Array.from({ length: 4 }, () => {
        const channel = context.createGain();
        channel.connect(this.master!);
        return channel;
      });
      this.setVolume(this.volume);
      this.setMix(this.selected, this.mix);
      this.loading ??= Promise.all(
        samples.map(async ([midi, name]) => {
          const embedded = document.getElementById('piano-' + name)?.textContent;
          const response = await fetch(
            embedded || import.meta.env.BASE_URL + 'piano/' + name + '.mp3',
          );
          if (!response.ok) throw new Error(name);
          this.bank.set(midi, await context.decodeAudioData(await response.arrayBuffer()));
        }),
      )
        .then(() => {})
        .catch(() => this.onFallback());
    }
    const context = this.context;
    await Promise.all([context.resume(), this.loading]);
    return context;
  }
  setMix(selected: number, mix: Mix) {
    this.selected = selected;
    this.mix = mix;
    const gains = levels(this.channels.length, selected, mix);
    this.channels.forEach((ch, i) => this.adjust(ch, gains[i]));
  }
  private adjust(node: GainNode, level: number) {
    const now = this.context!.currentTime;
    node.gain.cancelScheduledValues(now);
    if (this.playing) node.gain.setTargetAtTime(level, now, 0.008);
    else node.gain.setValueAtTime(level, now);
  }
  setVolume(value: number) {
    this.volume = value;
    if (this.master) this.adjust(this.master, value * 0.66);
  }
  setTempo(bpm: number) {
    if (this.playing) {
      const now = this.context!.currentTime;
      this.anchor = this.beatAt(now);
      this.clock = now;
      // Keep the attacks of sounding notes. Reschedule only future starts and tails.
      for (const item of this.live) {
        if (item.time > this.clock) {
          item.source.stop();
          this.live.delete(item);
        } else if (item.release !== undefined && item.release > this.clock) {
          item.gain.gain.cancelScheduledValues(this.clock);
          item.release = undefined;
        }
      }
      for (const pass of [this.current, this.next]) {
        if (!pass) continue;
        pass.index = pass.events.findIndex((s) => s.start > this.anchor);
        if (pass.index < 0) pass.index = pass.events.length;
      }
    }
    this.bpm = bpm;
    if (this.playing) this.schedule();
  }
  seek(beat: number) {
    const resume = this.playing;
    this.pause();
    this.stoppedAt = Math.min(
      this.repeat?.end ?? this.duration,
      Math.max(this.repeat?.start ?? 0, beat),
    );
    if (resume) this.play(this.practice);
  }
  play(practice: boolean) {
    if (this.playing || !this.context) return;
    window.clearTimeout(this.suspendTimer);
    const end = this.repeat?.end ?? this.duration;
    if (this.stoppedAt >= end) this.stoppedAt = this.repeat?.start ?? 0;
    this.practice = practice;
    this.anchor = 0;
    this.current = planPass(
      this.score,
      this.timeline,
      { start: this.stoppedAt, end },
      this.selected,
      practice,
    );
    this.next = undefined;
    this.clock = this.context.currentTime;
    this.timer = window.setInterval(() => this.schedule(), 25);
    this.schedule(this.clock);
  }
  pause() {
    window.clearTimeout(this.suspendTimer);
    if (this.context)
      this.suspendTimer = window.setTimeout(() => {
        if (!this.playing && this.context?.state === 'running') void this.context.suspend();
      }, 180);
    if (!this.playing) return;
    this.stoppedAt = this.position;
    window.clearInterval(this.timer);
    this.timer = undefined;
    const now = this.context!.currentTime;
    for (const item of this.live) {
      if (item.time > now) {
        item.source.stop();
        continue;
      }
      item.gain.gain.cancelScheduledValues(now);
      item.gain.gain.setTargetAtTime(0, now, 0.008);
      item.source.stop(now + 0.05);
    }
    this.live.clear();
  }
  private schedule(now = this.context!.currentTime) {
    // AudioContext can advance between reads. Derive event times from one sample.
    const beat = this.beatAt(now);
    const seconds = 60 / this.bpm;
    if (this.repeat && (this.current.end - beat) * seconds <= lookAhead) {
      this.next ??= planPass(
        this.score,
        this.timeline,
        this.repeat,
        this.selected,
        this.practice,
        this.current.end,
      );
    }
    if (beat >= this.current.end) {
      if (this.next) {
        this.current = this.next;
        this.next = undefined;
        this.onLoop();
      } else {
        this.pause();
        this.onFinish();
        return;
      }
    }
    for (const pass of [this.current, this.next]) {
      if (!pass) continue;
      while (pass.index < pass.events.length) {
        const sound = pass.events[pass.index];
        if ((sound.start - beat) * seconds > lookAhead) break;
        pass.index++;
        if (sound.end > beat) this.start(sound, now + Math.max(0, (sound.start - beat) * seconds));
      }
    }
    for (const item of this.live) {
      const end = now + (item.sound.end - beat) * seconds;
      if (item.release === undefined && end <= now + lookAhead) {
        item.release = Math.max(end, now);
        item.gain.gain.setTargetAtTime(0, item.release, 0.017);
      }
      if (item.release !== undefined && item.release <= now) {
        item.source.stop(now + 0.09);
        this.live.delete(item);
      }
    }
  }
  private start(sound: Sound, time: number) {
    const context = this.context!,
      gain = context.createGain();
    if (sound.cue === 'click' || sound.cue === 'accent') {
      const tick = context.createOscillator();
      tick.frequency.value = hz(sound.midi);
      gain.gain.setValueAtTime(sound.cue === 'accent' ? 0.32 : 0.23, time);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.048);
      tick.connect(gain);
      gain.connect(this.master!);
      tick.start(time);
      tick.stop(time + 0.05);
      const item = { source: tick, gain, sound, time };
      this.live.add(item);
      tick.onended = () => this.live.delete(item);
      return;
    }
    const [root, , offset] = samples.reduce((a, b) =>
      Math.abs(a[0] - sound.midi) <= Math.abs(b[0] - sound.midi) ? a : b,
    );
    const buffer = this.bank.get(root);
    if (sound.cue === 'guide' && buffer) {
      // Keep a quiet fundamental under the natural piano decay for long bars.
      const tone = context.createOscillator(),
        sustain = context.createGain();
      tone.frequency.value = hz(sound.midi);
      sustain.gain.value = 0.075;
      tone.connect(sustain);
      sustain.connect(this.channels[sound.part]);
      tone.start(time);
      this.live.add({ source: tone, gain: sustain, sound, time });
    }
    let source: AudioScheduledSourceNode;
    if (buffer) {
      const piano = context.createBufferSource();
      piano.buffer = buffer;
      piano.playbackRate.value = 2 ** ((sound.midi - root - offset / 100) / 12);
      source = piano;
    } else {
      const sine = context.createOscillator();
      sine.frequency.value = hz(sound.midi);
      gain.gain.value = 0.14;
      source = sine;
    }
    gain.connect(this.channels[sound.part]);
    source.connect(gain);
    source.start(time);
    this.live.add({ source, gain, sound, time });
  }
}
