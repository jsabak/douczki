import test from 'node:test';
import assert from 'node:assert/strict';
import { planPass, region, sounds } from '../src/player.ts';
import type { Score } from '../src/score.ts';

const fixture = {
  bars: [
    { start: 0, end: 1, meter: [4, 4] },
    { start: 1, end: 4, meter: [6, 8] },
    { start: 4, end: 7, meter: [3, 4] },
    { start: 7, end: 11, meter: [2, 2] },
  ],
  tracks: [
    [
      { start: 0, end: 1, tones: [{ midi: 60 }] },
      { start: 1, end: 4, tones: [{ midi: 61 }] },
      { start: 4, end: 7, tones: [{ midi: 62 }] },
    ],
    [
      { start: 0, end: 1, tones: [{ midi: 53 }] },
      { start: 1, end: 1.5, tones: [] },
      { start: 1.5, end: 4, tones: [{ midi: 55, tie: true }] },
      { start: 4, end: 7, tones: [{ midi: 55 }] },
      { start: 7, end: 11, tones: [] },
    ],
  ],
} as Score;
const timeline = sounds(fixture);
test('inclusive bar selection validates both ends and trims ties on either edge', () => {
  assert.deepEqual(region(fixture, 1, 3), { start: 0, end: 7 });
  for (const [a, b] of [
    [0, 2],
    [2, 1],
    [1, 5],
    [2, 2.1],
  ])
    assert.throws(() => region(fixture, a, b), RangeError);
  const a = planPass(fixture, timeline, region(fixture, 2, 2), 1, false);
  assert.deepEqual(a.events, [
    { part: 0, midi: 61, start: 0, end: 3 },
    { part: 1, midi: 55, start: 0.5, end: 3 },
  ]);
  const b = planPass(fixture, timeline, region(fixture, 3, 3), 1, false, a.end);
  assert.deepEqual(
    b.events.find((e) => e.part === 1),
    { part: 1, midi: 55, start: 3, end: 6 },
  );
});
test('count-in uses the selected voice after its initial rest and repeats on the same clock', () => {
  const first = planPass(fixture, timeline, region(fixture, 2, 3), 1, true);
  assert.deepEqual(first.events[0], { part: 1, midi: 55, start: 0, end: 3, cue: 'guide' });
  assert.deepEqual(
    first.events.slice(1, 7).map((e) => e.start),
    [0, 0.5, 1, 1.5, 2, 2.5],
  );
  assert.equal(first.events[1].cue, 'accent');
  assert.equal(first.events.filter((e) => e.cue === 'click').length, 5);
  assert.equal(first.events.find((e) => !e.cue && e.part === 1)?.start, 3.5);
  assert.equal(first.end, 9);
  const second = planPass(fixture, timeline, first.range, 1, true, first.end);
  assert.equal(second.events[0].start, 9);
  assert.equal(second.entrance, 12);
  assert.equal(second.end, 18);
});
test('use a full bar for pickups, respect local meter and omit absent guide notes', () => {
  for (const [bar, total, unit] of [
    [1, 4, 1],
    [2, 6, 0.5],
    [3, 3, 1],
    [4, 2, 2],
  ]) {
    const pass = planPass(fixture, timeline, region(fixture, bar, bar), 1, true);
    assert.equal(pass.total, total);
    assert.equal(pass.unit, unit);
    assert.equal(pass.entrance, total * unit);
    if (bar === 4)
      assert.deepEqual(
        pass.events.map((e) => e.cue),
        ['accent', 'click'],
      );
  }
});
