import { unzipSync } from 'fflate';
import { readDirections, measureCopies, type Direction } from './navigation.ts';

export type Clef = 'G' | 'G8vb' | 'F' | 'C3' | 'C4';
export type Tone = { midi: number; step: number; alter: number; tie: boolean };
export type Note = {
  id: number;
  part: number;
  start: number;
  end: number;
  tones: Tone[];
  value: number;
  dots: number;
  lyric: string;
  hyphen: boolean;
  slur: boolean;
  beam: string;
};
export type Bar = {
  breakAfter?: 'force' | 'keep';
  slurContinues?: boolean;
  direction?: Direction;
  visit?: number;
  visits?: number;
  index: number;
  start: number;
  end: number;
  key: number;
  meter: [number, number];
  notes: Note[];
  clefs: Clef[];
};
export type Score = {
  title: string;
  composer: string;
  bpm: number;
  parts: string[];
  bars: Bar[];
  tracks: Note[][];
  duration: number;
  warnings: string[];
};

export const MAX_BYTES = 16 * 1024 * 1024;
const invalid = 'Nie udało się odczytać partytury. Wybierz plik MuseScore (.mscz lub .mscx).';
const large = 'Plik jest za duży. Wybierz partyturę do 16 MB i 500 taktów.';
export function unpack(bytes: Uint8Array) {
  if (bytes.length > MAX_BYTES) throw new Error(large);
  if (bytes[0] === 80 && bytes[1] === 75) {
    let count = 0,
      found = false;
    try {
      const entries = unzipSync(bytes, {
        filter: (entry) => {
          if (++count > 4096) throw new Error(invalid);
          if (!/^[^/\\]+\.mscx$/i.test(entry.name)) return false;
          if (found) throw new Error(invalid);
          found = true;
          if (entry.originalSize > MAX_BYTES) throw new Error(large);
          return true;
        },
      });
      const files = Object.values(entries);
      if (files.length !== 1) throw new Error(invalid);
      bytes = files[0];
    } catch (error) {
      throw new Error(error instanceof Error && error.message === large ? large : invalid);
    }
  }
  const xml = new TextDecoder().decode(bytes);
  if (/<!DOCTYPE/i.test(xml)) throw new Error(invalid);
  return xml;
}

const steps = [0, 2, 4, 5, 7, 9, 11];
export function spell(midi: number, tpc: number | null, flat: boolean): Tone {
  // MuseScore uses the circle of fifths, with C natural at 14.
  const pc = midi % 12;
  let letter = tpc === null ? -1 : ((((tpc - 14) * 4) % 7) + 7) % 7;
  let alter = tpc === null ? 0 : Math.floor((tpc - 13) / 7);
  if (letter < 0 || Math.abs(alter) > 2 || (steps[letter] + alter + 12) % 12 !== pc) {
    letter = steps.indexOf(pc);
    alter = letter >= 0 ? 0 : flat ? -1 : 1;
    letter = steps.indexOf(pc - alter);
  }
  const octave = (midi - steps[letter] - alter) / 12 - 1;
  return { midi, step: octave * 7 + letter, alter, tie: false };
}
export function pitchName(midi: number) {
  return (
    ['C', 'Cis', 'D', 'Dis', 'E', 'F', 'Fis', 'G', 'Gis', 'A', 'B', 'H'][midi % 12] +
    (Math.floor(midi / 12) - 1)
  );
}

const names: Record<string, string> = {
  s: 'Sopran',
  soprano: 'Sopran',
  a: 'Alt',
  alto: 'Alt',
  t: 'Tenor',
  tenor: 'Tenor',
  b: 'Bas',
  bass: 'Bas',
};
const durations: Record<string, number> = {
  breve: 8,
  whole: 4,
  half: 2,
  quarter: 1,
  eighth: 0.5,
  '16th': 0.25,
  '32nd': 0.125,
  '64th': 0.0625,
};
const read = (el: Element | null | undefined, selector: string) =>
  el?.querySelector(selector)?.textContent?.trim() || '';

function readLayout(score: Element, measures: Element[][]) {
  const hints = measures[0].map((): Pick<Bar, 'breakAfter' | 'slurContinues'> => ({}));
  const ids = new Map<string, number>();
  let slurEnd = 0;
  for (const [i, hint] of hints.entries()) {
    for (const staff of measures) {
      const measure = staff[i];
      const id = read(measure, ':scope > eid');
      if (id) ids.set(id, i);
      for (const item of measure.querySelectorAll('LayoutBreak')) {
        const type = read(item, 'subtype').toLowerCase().replace(/[-_ ]/g, '');
        if (['line', 'page', 'section'].includes(type)) hint.breakAfter = 'force';
        if (type === 'nobreak') hint.breakAfter ??= 'keep';
      }
      for (const span of measure.querySelectorAll(
        'Spanner[type="Slur"] > next > location > measures',
      )) {
        const distance = Number(span.textContent);
        if (Number.isInteger(distance) && distance > 0 && i + distance < hints.length)
          slurEnd = Math.max(slurEnd, i + distance);
      }
    }
    if (i < slurEnd) hint.slurContinues = true;
  }
  // MuseScore 4 system locks refer to written measures by element ID.
  for (const lock of score.querySelectorAll(':scope > SystemLocks > systemLock')) {
    const first = ids.get(read(lock, 'startMeasure'));
    const last = ids.get(read(lock, 'endMeasure'));
    if (first === undefined || last === undefined || first > last) continue;
    if (first > 0) hints[first - 1].breakAfter = 'force';
    hints[last].breakAfter = 'force';
    for (let i = first; i < last; i++) hints[i].breakAfter ??= 'keep';
  }
  return hints;
}

function fraction(text: string) {
  const [a, b] = text.split('/').map(Number);
  const beats = (4 * a) / b;
  if (!Number.isFinite(beats) || beats <= 0 || beats > 128) throw new Error(invalid);
  return beats;
}
function getTempo(score: Element) {
  const tempo = score.querySelector('Staff Measure Tempo');
  const label = tempo?.querySelector('text');
  const printed = read(tempo, 'text').match(/=\s*(\d+(?:[.,]\d+)?)/);
  const symbol = read(label, 'sym');
  const unit = symbol.includes('Half') ? 2 : symbol.includes('8th') ? 0.5 : 1;
  const dot = read(tempo, 'text').includes('AugmentationDot') ? 1.5 : 1;
  const bpm = printed
    ? Number(printed[1].replace(',', '.')) * unit * dot
    : Number(read(tempo, 'tempo')) * 60;
  return Math.max(20, Math.min(240, Math.round(bpm || 80)));
}

function partLabels(score: Element, staves: Element[]) {
  const parts = Array.from(score.querySelectorAll(':scope > Part'));
  const byStaff = parts.flatMap((part) =>
    Array.from(part.querySelectorAll(':scope > Staff'), () => part),
  );
  const labels = staves.map((staff, i) => {
    const part = byStaff[i] ?? parts[i];
    const label =
      read(part, 'Instrument > longName') || read(part, 'trackName') || read(staff, 'name');
    const key = label.toLowerCase().replace(/\.$/, '');
    return Object.hasOwn(names, key) ? names[key] : (label || 'Głos ' + (i + 1)).slice(0, 40);
  });
  return labels.map((label, i) =>
    labels.indexOf(label) === labels.lastIndexOf(label) ? label : label + ' ' + (i + 1),
  );
}

export function parseScore(xml: string, fileName = 'Utwór'): Score {
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  const score = doc.querySelector('museScore > Score');
  if (!score || doc.querySelector('parsererror')) throw new Error(invalid);
  const staves = Array.from(score.querySelectorAll(':scope > Staff'));
  if (!staves.length || staves.length > 4)
    throw new Error('Wybierz utwór z 1–4 pięcioliniami, po jednej na każdy głos.');
  const measures = staves.map((staff) => Array.from(staff.querySelectorAll(':scope > Measure')));
  if (!measures[0].length || measures.some((m) => m.length !== measures[0].length))
    throw new Error(invalid);
  if (measures[0].length > 500) throw new Error(large);
  const parts = partLabels(score, staves);
  const tracks: Note[][] = parts.map(() => []);
  const bars: Bar[] = [];
  const warnings = new Set<string>();
  const header = (name: string, meta: string) => {
    const entry = Array.from(staves[0].querySelectorAll('VBox > Text')).find(
      (el) => read(el, 'style').toLowerCase() === name,
    );
    return (read(entry, 'text') || read(score, 'metaTag[name="' + meta + '"]')).slice(0, 160);
  };
  const directions = readDirections(measures, warnings);
  const layout = readLayout(score, measures);
  const copies = measures.map(measureCopies);
  if (score.querySelectorAll('Measure Tempo').length > 1)
    warnings.add('Obowiązuje jedno tempo dla całego utworu.');
  let key = 0,
    meter: [number, number] = [4, 4],
    start = 0,
    id = 0;
  const clefs: Clef[] = parts.map((name) =>
    name === 'Bas' ? 'F' : name === 'Tenor' ? 'G8vb' : 'G',
  );
  for (const [index, first] of measures[0].entries()) {
    const sig = first.querySelector('TimeSig');
    if (sig) meter = [Number(read(sig, 'sigN')), Number(read(sig, 'sigD'))];
    if (meter.some((n) => !Number.isInteger(n) || n < 1 || n > 64)) throw new Error(invalid);
    const keySig = first.querySelector('KeySig');
    if (keySig) key = Number(read(keySig, 'concertKey') || read(keySig, 'accidental'));
    if (!Number.isInteger(key) || Math.abs(key) > 7) throw new Error(invalid);
    const length = fraction(first.getAttribute('len') || meter.join('/'));
    const notes: Note[] = [];
    let end = start + length;
    for (const [part, list] of measures.entries()) {
      const measure = list[index];
      const copy = copies[part].get(index);
      if (copy !== undefined) {
        const original = bars[copy];
        if (Math.abs(original.end - original.start - length) > 1e-6)
          throw new Error('Znak powtórzenia łączy takty różnej długości.');
        for (const n of original.notes.filter((note) => note.part === part)) {
          if (++id > 30000 || notes.length >= 1024) throw new Error(large);
          const note = {
            ...n,
            id,
            start: start + (n.start - original.start),
            end: start + (n.end - original.start),
          };
          tracks[part].push(note);
          notes.push(note);
        }
        continue;
      }
      const rawClef = read(measure, 'Clef > concertClefType') || read(measure, 'Clef > subtype');
      if (['G', 'G8vb', 'F', 'C3', 'C4'].includes(rawClef)) clefs[part] = rawClef as Clef;
      const voices = Array.from(measure.querySelectorAll(':scope > voice')).filter((v) =>
        v.querySelector('Chord'),
      );
      if (voices.length > 1)
        throw new Error(
          'Takt ' +
            (index + 1) +
            ' zawiera kilka niezależnych głosów na jednej pięciolinii. Rozdziel głosy w MuseScore.',
        );
      const voice = voices[0] ?? measure.querySelector('voice') ?? measure;
      let at = start,
        ratio = 1;
      for (const el of voice.children) {
        if (el.tagName === 'Tuplet') {
          ratio = Number(read(el, 'normalNotes')) / Number(read(el, 'actualNotes'));
          if (!(ratio > 0 && ratio <= 4)) throw new Error(invalid);
          warnings.add('Grupy nieregularne są odtwarzane bez oznaczeń graficznych.');
        }
        if (el.tagName === 'endTuplet') ratio = 1;
        if (el.tagName !== 'Chord' && el.tagName !== 'Rest') continue;
        if (el.querySelector('grace,grace4,grace16,grace32,acciaccatura,appoggiatura')) {
          warnings.add('Przednutki są pomijane.');
          continue;
        }
        const type = read(el, 'durationType'),
          dots = Number(read(el, 'dots'));
        const value = type === 'measure' ? length : durations[type];
        if (!Number.isFinite(value) || !Number.isInteger(dots) || dots < 0 || dots > 4)
          throw new Error(invalid);
        const duration = value * (2 - 2 ** -dots) * ratio;
        const tones = Array.from(el.querySelectorAll(':scope > Note'), (n) => {
          const pitch = read(n, 'pitch'),
            tpc = read(n, 'tpc');
          if (!pitch || !Number.isInteger(+pitch) || +pitch < 0 || +pitch > 127)
            throw new Error(invalid);
          const tone = spell(+pitch, tpc && Number.isInteger(+tpc) ? +tpc : null, key < 0);
          tone.tie = !!n.querySelector('Spanner[type="Tie"] > next, Tie');
          return tone;
        });
        if (el.tagName === 'Chord' && !tones.length) throw new Error(invalid);
        if (++id > 30000 || tones.length > 12 || notes.length >= 1024) throw new Error(large);
        const lyric = el.querySelector('Lyrics');
        const note: Note = {
          id,
          part,
          start: at,
          end: at + duration,
          value,
          dots,
          tones,
          lyric: read(lyric, 'text').slice(0, 48),
          hyphen: ['begin', 'middle'].includes(read(lyric, 'syllabic')),
          slur: !!el.querySelector('Spanner[type="Slur"] > next'),
          beam: read(el, 'BeamMode'),
        };
        notes.push(note);
        tracks[part].push(note);
        at = note.end;
      }
      end = Math.max(end, at);
    }
    bars.push({
      index,
      start,
      end,
      key,
      meter,
      notes,
      clefs: [...clefs],
      direction: directions[index],
      ...layout[index],
    });
    start = end;
  }
  if (!tracks.some((track) => track.some((n) => n.tones.length)))
    throw new Error('Partytura nie zawiera nut.');
  return {
    title: header('title', 'workTitle') || fileName.replace(/\.msc[xz]$/i, ''),
    composer: header('composer', 'composer').replace(/^muzyka\s*:\s*/i, ''),
    parts,
    bpm: getTempo(score),
    tracks,
    bars,
    duration: start,
    warnings: [...warnings],
  };
}

export function atBeat<T extends { start: number; end: number }>(
  events: T[],
  beat: number,
): T | undefined {
  let lo = 0,
    hi = events.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (events[mid].start <= beat) lo = mid + 1;
    else hi = mid;
  }
  const event = events[lo - 1];
  return event && beat < event.end ? event : undefined;
}
