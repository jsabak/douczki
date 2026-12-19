import type { Score, Bar, Note } from './score.ts';

export type Jump = {
  target: string;
  until: string;
  resume: string;
  repeats: boolean;
  caption: string;
};
export type Direction = {
  begin?: boolean;
  times?: number;
  endings?: number[];
  markers?: string[];
  jump?: Jump;
  sectionEnd?: boolean;
};
type Bracket = { start: number; end: number; times: number };
const text = (el: Element, sel: string) => el.querySelector(sel)?.textContent?.trim() ?? '';
const key = (value: string) => value.toLowerCase().replace(/[.\s]+/g, '');
const markerNames: Record<string, string> = {
  segno: 'Segno',
  coda: 'To Coda',
  codab: 'Coda',
  fine: 'Fine',
};
const defaultMarker = (value: string) => {
  switch (key(value)) {
    case 'segno':
    case '𝄋':
      return 'segno';
    case 'tocoda':
    case 'alcoda':
    case 'to𝄌':
      return 'coda';
    case 'coda':
    case '𝄌':
      return 'codab';
    case 'fine':
      return 'fine';
    default:
      return '';
  }
};
function jump(el: Element, label: string): Jump | undefined {
  const match = /^(dc|ds|dacapo|dalsegno)(?:al(fine|coda))?$/.exec(key(label));
  const target =
    text(el, 'jumpTo') || (match ? (['dc', 'dacapo'].includes(match[1]) ? 'start' : 'segno') : '');
  if (!target) return;
  const until = text(el, 'playUntil') || match?.[2] || 'end';
  const resume = text(el, 'continueAt') || (!text(el, 'jumpTo') && until === 'coda' ? 'codab' : '');
  const base = target === 'start' ? 'D.C.' : target === 'segno' ? 'D.S.' : '→ ' + target;
  const caption = label || base + (until === 'fine' ? ' al Fine' : resume ? ' al Coda' : '');
  return {
    target,
    until,
    resume,
    repeats: ['1', 'true'].includes(text(el, 'playRepeats')),
    caption,
  };
}
function numbers(label: string) {
  const result = new Set<number>();
  for (const match of label.matchAll(/(\d+)(?:\s*[-–]\s*(\d+))?/g)) {
    const a = Number(match[1]),
      b = Number(match[2] ?? a);
    if (a < 1 || b < a || b > 100) throw new Error('Nieprawidłowa numeracja wolty.');
    for (let n = a; n <= b; n++) result.add(n);
  }
  return [...result];
}
export function readDirections(staves: Element[][], warnings: Set<string>) {
  const bars: Direction[] = staves[0].map(() => ({}));
  for (const [index, bar] of bars.entries()) {
    const measures = staves.map((list) => list[index]);
    for (const measure of measures) {
      if (measure.querySelector('startRepeat')) bar.begin = true;
      const end = measure.querySelector('endRepeat');
      if (end) bar.times = Number(end.textContent?.trim() || '2');
      if (text(measure, 'LayoutBreak > subtype') === 'section') bar.sectionEnd = true;
      for (const line of measure.querySelectorAll('BarLine')) {
        const type = text(line, 'subtype').toLowerCase().replace(/[-_]/g, '');
        if (type === 'startrepeat') bar.begin = true;
        if (type === 'endrepeat' || type === 'endstartrepeat') bar.times ??= 2;
        if (type === 'endstartrepeat' && bars[index + 1]) bars[index + 1].begin = true;
      }
      if (
        bar.times !== undefined &&
        (!Number.isInteger(bar.times) || bar.times < 1 || bar.times > 100)
      )
        throw new Error('Nieprawidłowa liczba powtórzeń w takcie ' + (index + 1) + '.');
      for (const volta of measure.querySelectorAll('Volta')) {
        const ending = numbers(text(volta, 'endings') || text(volta, 'beginText'));
        if (!ending.length) {
          warnings.add('Wolta bez numeru została pominięta.');
          continue;
        }
        const span = Number(text(volta.parentElement!, 'next > location > measures') || 1);
        if (!Number.isInteger(span) || span < 1 || span > bars.length)
          throw new Error('Nieprawidłowa długość wolty.');
        for (let i = index; i < Math.min(index + span, bars.length); i++) bars[i].endings = ending;
      }
      for (const item of measure.querySelectorAll('Marker,Jump,StaffText,SystemText')) {
        if (['0', 'false'].includes(text(item, 'play'))) continue;
        const label = text(item, 'text');
        if (item.tagName === 'Marker') {
          const name = text(item, 'label') || defaultMarker(label);
          if (name) (bar.markers ??= []).push(name);
        } else if (item.tagName === 'Jump') {
          const action = jump(item, label);
          if (action) bar.jump = action;
          else warnings.add('Skok bez celu został pominięty.');
        } else {
          const name = defaultMarker(label);
          if (name) (bar.markers ??= []).push(name);
          const action = jump(item, label);
          if (action) {
            bar.jump ??= action;
            warnings.add('Skok rozpoznany na podstawie tekstu. Sprawdź kolejność taktów.');
          }
        }
      }
    }
    if (bar.markers) bar.markers = [...new Set(bar.markers)];
  }
  return bars;
}

// MuseScore places the symbol for a four-measure copy on its second bar.
export function measureCopies(measures: Element[]) {
  const copies = new Map<number, number>();
  for (const [index, measure] of measures.entries()) {
    const sign = measure.querySelector('MeasureRepeat,RepeatMeasure');
    if (!sign) continue;
    const length = Number(text(sign, 'subtype') || 1);
    const from = index - Number(text(measure, 'measureRepeatCount') || 1) + 1;
    if (
      ![1, 2, 4].includes(length) ||
      !Number.isInteger(from) ||
      from < length ||
      from + length > measures.length
    )
      throw new Error('Nieprawidłowy znak powtórzenia taktu.');
    for (let i = from; i < from + length; i++) copies.set(i, i - length);
  }
  return copies;
}

export function caption(d: Direction = {}) {
  const labels = (d.markers ?? []).map((name) =>
    Object.hasOwn(markerNames, name) ? markerNames[name] : name,
  );
  if (d.endings) labels.unshift(d.endings.join(', ') + '.');
  if (d.times && d.times > 2) labels.push('×' + d.times);
  if (d.jump) labels.push(d.jump.caption);
  return labels.join(' · ').slice(0, 80);
}

// A repeat may have more than one end barline (successive voltas).
function brackets(bars: Direction[]) {
  const stack: number[] = [],
    groups: Bracket[] = [];
  let section = 0;
  for (let i = 0; i < bars.length; i++) {
    const bar = bars[i];
    if (bar.begin) stack.push(i);
    if (bar.times) {
      const start = stack.pop() ?? section;
      let end = i,
        times = bar.times;
      if (bar.endings) {
        while (end + 1 < bars.length && bars[end + 1].endings && !bars[end + 1].begin) end++;
        for (let j = i; j <= end; j++)
          times = Math.max(times, bars[j].times ?? 0, ...(bars[j].endings ?? []));
      }
      groups.push({ start, end, times });
      i = end;
    }
    if (bars[i].sectionEnd) {
      section = i + 1;
      stack.length = 0;
    }
  }
  return groups;
}

export function playOrder(bars: Direction[], warnings: Set<string>, lo = 0, hi = bars.length - 1) {
  const groups = brackets(bars).filter((g) => g.start >= lo && g.end <= hi);
  const turns = new Map<Bracket, number>();
  const taken = new Set<number>(),
    order: number[] = [];
  let after: { stop: number; resume: number; repeats: boolean } | undefined;
  let section = 0;
  const sections = bars.map((d) => {
    const value = section;
    if (d.sectionEnd) section++;
    return value;
  });
  function marker(name: string, source: number, forward: boolean) {
    const inSection = (i: number) => sections[i] === sections[source];
    if (name === 'start') return sections.indexOf(sections[source]);
    if (name === 'end') return sections.lastIndexOf(sections[source]);
    const matches = bars.flatMap((bar, i) => (bar.markers?.includes(name) ? [i] : []));
    const local = matches.filter(inSection);
    const choices = local.length ? local : matches;
    return (
      (forward ? choices.find((n) => n >= source) : choices.findLast((n) => n <= source)) ??
      choices[0] ??
      -1
    );
  }
  let i = lo,
    steps = 0;
  while (i >= lo && i <= hi) {
    if (++steps > 20000 || order.length >= 5000)
      throw new Error('Za dużo powtórzeń lub skoków. Sprawdź partyturę w MuseScore.');
    const bar = bars[i];
    const group = groups.find((g) => g.start <= i && i <= g.end);
    const turn = group ? (after && !after.repeats ? group.times : (turns.get(group) ?? 1)) : 1;
    const audible = !group || !bar.endings || bar.endings.includes(turn);
    if (audible) order.push(i);
    if (group && turn < group.times && ((audible && bar.times) || i === group.end)) {
      turns.set(group, turn + 1);
      for (const nested of groups)
        if (nested.start > group.start && nested.end < group.end) turns.delete(nested);
      i = group.start;
      continue;
    }
    if (after && i === after.stop) {
      i = after.resume < 0 ? sections.lastIndexOf(sections[i]) + 1 : after.resume;
      after = undefined;
      turns.clear();
      continue;
    }
    if (audible && bar.jump && !taken.has(i) && !after) {
      taken.add(i);
      const { target, until, resume, repeats } = bar.jump;
      const to = marker(target, i, false);
      const stop = to < 0 ? -1 : marker(until, to, true);
      const next = resume && stop >= 0 ? marker(resume, stop, true) : -1;
      if (to < 0 || stop < to || (resume && next < 0)) {
        warnings.add(
          'Takt ' + (i + 1) + '. Nie znaleziono spójnych znaczników skoku. Skok został pominięty.',
        );
      } else if (to >= lo && to <= hi && stop <= hi && (!resume || (next >= lo && next <= hi))) {
        after = { stop, resume: next, repeats };
        turns.clear();
        i = to;
        continue;
      }
    }
    i++;
  }
  return order;
}

// The sheet keeps one written bar. The audio clock advances monotonically
// through visits, even when the cursor moves backwards.
export function performanceScore(
  source: Score,
  enabled = true,
  lo = 0,
  hi = source.bars.length - 1,
): Score {
  if (
    lo === 0 &&
    hi === source.bars.length - 1 &&
    (!enabled || !source.bars.some(({ direction: d }) => d?.times || d?.jump))
  )
    return source;
  const warnings = new Set(source.warnings);
  const order = enabled
    ? playOrder(
        source.bars.map((b) => b.direction ?? {}),
        warnings,
        lo,
        hi,
      )
    : source.bars.slice(lo, hi + 1).map((b) => b.index);
  if (!order.length) throw new Error('Nie można wyznaczyć kolejności taktów.');
  const counts = new Map<number, number>(),
    visits = new Map<number, number>();
  for (const index of order) counts.set(index, (counts.get(index) ?? 0) + 1);
  let start = source.bars[lo].start,
    events = 0;
  const tracks: Note[][] = source.parts.map(() => []);
  const bars: Bar[] = order.map((index, k) => {
    const written = source.bars[index];
    const end = start + (written.end - written.start);
    const visit = (visits.get(index) ?? 0) + 1;
    visits.set(index, visit);
    const notes = written.notes.map((note) => {
      if (++events > 100000) throw new Error('Za dużo nut po rozwinięciu powtórek.');
      const copy = {
        ...note,
        start: start + (note.start - written.start),
        end: start + (note.end - written.start),
      };
      if (
        order[k + 1] !== index + 1 &&
        Math.abs(note.end - written.end) < 1e-6 &&
        note.tones.some((t) => t.tie)
      ) {
        copy.tones = note.tones.map((t) => ({ ...t, tie: false }));
      }
      tracks[note.part].push(copy);
      return copy;
    });
    const bar = { ...written, notes, start, end, visit, visits: counts.get(index) };
    start = end;
    return bar;
  });
  return { ...source, bars, tracks, duration: start, warnings: [...warnings] };
}
