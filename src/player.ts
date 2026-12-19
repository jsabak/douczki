import type { Score } from './score.ts';
import { hz } from './pitch.ts';

export type Mix = 'solo' | 'lead' | 'all';
export function levels(count: number, selected: number, mix: Mix) {
  return Array.from({ length: count }, (_, i) =>
    mix === 'all' || i === selected ? 1 : mix === 'lead' ? 0.22 : 0,
  );
}
export type Sound = { part: number; midi: number; start: number; end: number };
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
  private index = 0;
  private timer?: number;
  private suspendTimer?: number;
  private anchor = 0;
  private clock = 0;
  private duration = 0;
  private bpm = 80;
  private volume = 0.8;
  private mix: Mix = 'lead';
  private selected = 0;
  loop = false;
  onFinish = () => {};
  onLoop = () => {};
  onFallback = () => {};
  get playing() {
    return this.timer !== undefined;
  }
  get position() {
    if (!this.playing) return this.anchor;
    return Math.min(
      this.duration,
      this.anchor + ((this.context!.currentTime - this.clock) * this.bpm) / 60,
    );
  }
  load(score: Score) {
    this.pause();
    this.anchor = 0;
    this.duration = score.duration;
    this.timeline = sounds(score);
    this.bpm = score.bpm;
  }
  async prepare() {
    window.clearTimeout(this.suspendTimer);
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
      this.loading = Promise.all(
        samples.map(async ([midi, name]) => {
          const response = await fetch(import.meta.env.BASE_URL + 'piano/' + name + '.mp3');
          if (!response.ok) throw new Error(name);
          this.bank.set(midi, await context.decodeAudioData(await response.arrayBuffer()));
        }),
      )
        .then(() => {})
        .catch(() => this.onFallback());
    }
    await Promise.all([this.context.resume(), this.loading]);
    return this.context;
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
      this.anchor = this.position;
      this.clock = this.context!.currentTime;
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
      this.index = this.timeline.findIndex((s) => s.start > this.anchor);
      if (this.index < 0) this.index = this.timeline.length;
    }
    this.bpm = bpm;
    if (this.playing) this.schedule();
  }
  seek(beat: number) {
    const resume = this.playing;
    this.pause();
    this.anchor = Math.min(this.duration, Math.max(0, beat));
    if (resume) this.play();
  }
  play() {
    if (this.playing || !this.context) return;
    window.clearTimeout(this.suspendTimer);
    if (this.anchor >= this.duration) this.anchor = 0;
    this.index = 0;
    this.clock = this.context.currentTime;
    this.timer = window.setInterval(() => this.schedule(), 25);
    this.schedule();
  }
  pause() {
    window.clearTimeout(this.suspendTimer);
    if (this.context)
      this.suspendTimer = window.setTimeout(() => {
        if (!this.playing && this.context?.state === 'running') void this.context.suspend();
      }, 180);
    if (!this.playing) return;
    this.anchor = this.position;
    window.clearInterval(this.timer);
    this.timer = undefined;
    const now = this.context!.currentTime;
    for (const item of this.live) {
      item.gain.gain.cancelScheduledValues(now);
      item.gain.gain.setTargetAtTime(0, now, 0.008);
      item.source.stop(now + 0.05);
    }
    this.live.clear();
  }
  private schedule() {
    const context = this.context!;
    const now = context.currentTime,
      beat = this.position;
    if (beat >= this.duration) {
      this.pause();
      if (this.loop) {
        this.onLoop();
        this.play();
      } else this.onFinish();
      return;
    }
    const seconds = 60 / this.bpm;
    while (this.index < this.timeline.length) {
      const sound = this.timeline[this.index];
      if ((sound.start - beat) * seconds > lookAhead) break;
      this.index++;
      if (sound.end > beat) this.start(sound, now + Math.max(0, (sound.start - beat) * seconds));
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
    const [root, , offset] = samples.reduce((a, b) =>
      Math.abs(a[0] - sound.midi) <= Math.abs(b[0] - sound.midi) ? a : b,
    );
    const buffer = this.bank.get(root);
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
