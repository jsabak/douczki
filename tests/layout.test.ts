import test from 'node:test';
import assert from 'node:assert/strict';
import { planSystems } from '../src/layout.ts';
import type { Bar, Note } from '../src/score.ts';

function line(widths: number[]) {
  return widths.map((width, index) => ({
    width,
    bar: {
      index,
      start: index,
      end: index + 1,
      key: 0,
      meter: [4, 4],
      clefs: ['G'],
      notes: [],
    } as Bar,
  }));
}
function sizes(bars: ReturnType<typeof line>, width = 600) {
  return planSystems(bars, width).map((row) => row.end - row.start);
}
test('balance the last row, including when a single bar would overflow', () => {
  const bars = line(Array(6).fill(110));
  assert.deepEqual(sizes(bars), [3, 3]);
  assert.deepEqual(sizes([]), []);
  const wide = planSystems(line([750, 120, 120]), 600);
  assert.deepEqual(
    wide.map((r) => [r.end, r.width]),
    [
      [1, 912],
      [3, 600],
    ],
  );
});
test('authored boundaries, new keys and clefs always start systems', () => {
  const bars = line(Array(7).fill(110));
  bars[0].bar.breakAfter = 'force';
  bars[2].bar.key = 1;
  bars[4].bar.breakAfter = 'force';
  bars[5].bar.meter = [3, 4];
  bars[6].bar.clefs = ['F'];
  const rows = planSystems(bars, 1700);
  assert.deepEqual(
    rows.map((r) => r.start),
    [0, 1, 2, 3, 5, 6],
  );
  assert.deepEqual(
    rows.map((r) => r.showTime),
    [true, false, false, false, true, true],
  );
});
test('charge the fixed meter width once, even when a meter change starts a row', () => {
  const bars = line([110, 110, 110, 110]);
  bars[2].bar.meter = [12, 8];
  bars[3].bar.meter = [12, 8];
  const [whole] = planSystems(bars, 642);
  assert.equal(whole.end, 4);
  assert.equal(whole.stretch, 1);
  assert.deepEqual(sizes(bars, 620), [2, 2]);
  const [, second] = planSystems(bars, 620);
  assert.equal(second.showTime, true);
  assert.equal(second.stretch, (620 - 137 - 40) / 220);
});
test('keep marked groups together when possible and split them if necessary', () => {
  const bars = line(Array(6).fill(110));
  bars[2].bar.breakAfter = 'keep';
  assert.ok(!planSystems(bars, 600).some((row) => row.end === 3));
  for (const { bar } of bars) bar.breakAfter = 'keep';
  assert.deepEqual(sizes(bars), [3, 3]);
});
test('a short final bar and a meter change stay with their phrase on narrower screens', () => {
  const bars = line([214, 229, 183, 72]);
  bars[1].bar.slurContinues = true;
  bars[3].bar.meter = [2, 4];
  bars[3].bar.breakAfter = 'force';
  assert.deepEqual(sizes(bars, 1064), [4]);
  assert.deepEqual(sizes(bars, 786), [2, 2]);
});
test('prefer a phrase boundary and avoid cutting through a slur or a word', () => {
  const bars = line(Array(7).fill(110));
  const note: Note = {
    id: 1,
    part: 0,
    start: 3,
    end: 4,
    value: 1,
    dots: 0,
    tones: [{ midi: 60, step: 28, alter: 0, tie: false }],
    lyric: 'las.',
    hyphen: false,
    slur: false,
    beam: '',
  };
  assert.deepEqual(sizes(bars), [3, 4]);
  bars[3].bar.notes = [note];
  assert.deepEqual(sizes(bars), [4, 3]);
  bars[3].bar.notes = [];
  bars[2].bar.slurContinues = true;
  assert.deepEqual(sizes(bars), [4, 3]);
  bars[2].bar.slurContinues = false;
  bars[2].bar.notes = [{ ...note, lyric: 'słoń', hyphen: true }];
  assert.deepEqual(sizes(bars), [4, 3]);
});
test('match exhaustive optimization on short scores of uneven density', () => {
  const widths = [172, 139, 220, 122, 110, 184, 158, 115];
  for (const width of [400, 510, 600, 710, 840, 1030]) {
    const rows = planSystems(line(widths), width);
    function evaluate(ends: number[]) {
      let cost = 0,
        start = 0;
      for (const end of ends) {
        const space = width - (start ? 137 : 162);
        const used = widths.slice(start, end).reduce((a, b) => a + b, 0);
        if (used > space * 1.04) return Infinity;
        cost +=
          (1 - used / space) ** 2 +
          (end - start === 1 ? 0.08 : 0) +
          (end < widths.length ? 0.025 : 0);
        start = end;
      }
      return cost;
    }
    let best = Infinity;
    for (let mask = 0; mask < 2 ** (widths.length - 1); mask++) {
      const ends = widths
        .map((_, i) => i + 1)
        .filter((n) => n === widths.length || mask & (1 << (n - 1)));
      best = Math.min(best, evaluate(ends));
    }
    assert.ok(Math.abs(evaluate(rows.map((r) => r.end)) - best) < 1e-10);
  }
});
