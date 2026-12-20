import type { Bar, Note } from './score.ts';

export const staffLeft = 82;
type Measured = { bar: Bar; width: number };
type Row = { start: number; end: number; indent: number; showTime: boolean; width: number };

function boundary(bar: Bar, next?: Bar) {
  if (
    !next ||
    bar.breakAfter === 'force' ||
    bar.key !== next.key ||
    bar.meter.join() !== next.meter.join() ||
    bar.clefs.join() !== next.clefs.join()
  )
    return { required: true, penalty: 0 };
  // Keep the author's groups intact whenever they fit. In an overlong
  // group, first minimize the number of splits, then balance their widths.
  if (bar.breakAfter === 'keep') return { required: false, penalty: 1000 };
  const tails = new Map<number, Note>();
  for (const n of bar.notes) tails.set(n.part, n);
  const last = [...tails.values()];
  const linked = bar.slurContinues || last.some((n) => n.hyphen || n.tones.some((t) => t.tie));
  const phraseEnd =
    bar.direction?.times ||
    bar.direction?.jump ||
    next.direction?.begin ||
    last.some((n) => /[.!?…,;:]$/.test(n.lyric)) ||
    (last.length > 0 && last.every((n) => !n.tones.length));
  return { required: false, penalty: linked ? 0.08 : phraseEnd ? 0 : 0.025 };
}

// cost[i] is the minimum cost of laying out all remaining measures from i.
// Try each feasible exclusive end. The final row has the same cost as any other.
export function planSystems(bars: Measured[], width: number): Row[] {
  const count = bars.length;
  const edges = bars.map(({ bar }, i) => boundary(bar, bars[i + 1]?.bar));
  const cost = new Float64Array(count + 1);
  const choices: Row[] = [];
  for (let start = count - 1; start >= 0; start--) {
    const first = bars[start].bar;
    const showTime = !start || bars[start - 1].bar.meter.join() !== first.meter.join();
    const indent =
      staffLeft +
      53 +
      Math.abs(first.key) * 10 +
      (showTime ? (Math.max(...first.meter) > 9 ? 40 : 25) : 0);
    const space = Math.max(1, width - indent - 2);
    let used = 0;
    cost[start] = Infinity;
    for (let i = start; i < count; i++) {
      used += bars[i].width;
      // A single oversized bar scrolls horizontally. Never split the bar.
      if (i > start && used > space * 1.04) break;
      const rowWidth = i === start ? Math.max(width, used + indent + 2) : width;
      const deviation = 1 - used / (rowWidth - indent - 2);
      const total = deviation ** 2 + edges[i].penalty + cost[i + 1];
      if (total <= cost[start]) {
        cost[start] = total;
        choices[start] = { start, end: i + 1, indent, showTime, width: rowWidth };
      }
      if (edges[i].required) break;
    }
  }
  const rows: Row[] = [];
  for (let i = 0; i < count; i = choices[i].end) rows.push(choices[i]);
  return rows;
}
