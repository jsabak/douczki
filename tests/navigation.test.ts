import assert from 'node:assert/strict';
import test from 'node:test';
import { playOrder, type Direction, type Jump } from '../src/navigation.ts';

function order(bars: Direction[], lo = 1, hi = bars.length) {
  const warnings = new Set<string>();
  const result = playOrder(bars, warnings, lo - 1, hi - 1);
  assert.deepEqual([...warnings], []);
  return result.map((i) => i + 1);
}
const dc: Jump = { target: 'start', until: 'end', resume: '', repeats: false, caption: 'D.C.' };
const ds: Jump = {
  ...dc,
  target: 'segno',
  until: 'coda',
  resume: 'codab',
  caption: 'D.S. al Coda',
};
const phrase: Direction[] = [
  {},
  { begin: true, markers: ['segno'] },
  { endings: [1, 2] },
  { endings: [1, 2], times: 3 },
  { endings: [3] },
  { markers: ['coda'] },
  {},
  { markers: ['codab'] },
];
test('MuseScore MIDI reference: three turns, two-bar volta, D.S. al Coda with repeats off or on', () => {
  const first = [1, 2, 3, 4, 2, 3, 4, 2, 5, 6, 7];
  assert.deepEqual(order(phrase), [...first, 8]);
  const bars = phrase.with(6, { jump: ds });
  assert.deepEqual(order(bars), [...first, 2, 5, 6, 8]);
  assert.deepEqual(order(bars.with(6, { jump: { ...ds, repeats: true } })), [
    ...first,
    2,
    3,
    4,
    2,
    3,
    4,
    2,
    5,
    6,
    8,
  ]);
});
test('a practice range follows only complete signs and can isolate any ending', () => {
  const bars = phrase.with(6, { jump: ds });
  assert.deepEqual(order(bars, 2, 5), [2, 3, 4, 2, 3, 4, 2, 5]);
  assert.deepEqual(order(bars, 2, 4), [2, 3, 4]);
  assert.deepEqual(order(bars, 5, 7), [5, 6, 7]);
  assert.deepEqual(order(bars, 3, 8), [3, 4, 5, 6, 7, 8]);
});
test('implicit starts, nested repeats, successive repeat ends and section breaks', () => {
  assert.deepEqual(order([{}, { times: 2 }, { begin: true, times: 3 }]), [1, 2, 1, 2, 3, 3, 3]);
  assert.deepEqual(
    order([{ begin: true }, { begin: true }, { times: 2 }, { times: 2 }]),
    [1, 2, 3, 2, 3, 4, 1, 2, 3, 2, 3, 4],
  );
  assert.deepEqual(
    order([
      { begin: true },
      { times: 2, endings: [1] },
      { times: 2, endings: [2] },
      { endings: [3] },
    ]),
    [1, 2, 1, 3, 1, 4],
  );
  assert.deepEqual(order([{ sectionEnd: true }, {}, { times: 2 }]), [1, 2, 3, 2, 3]);
});
test('D.C., Fine, named targets and an independent jump in a second section', () => {
  assert.deepEqual(order([{}, { jump: dc }, {}]), [1, 2, 1, 2, 3]);
  assert.deepEqual(
    order([{}, { markers: ['fine'] }, { jump: { ...dc, until: 'fine' } }, {}]),
    [1, 2, 3, 1, 2],
  );
  assert.deepEqual(
    order([
      {},
      { markers: ['A'] },
      { jump: { ...dc, target: 'A' }, sectionEnd: true },
      {},
      { jump: dc },
    ]),
    [1, 2, 3, 2, 3, 4, 5, 4, 5],
  );
});
test('unresolved jumps warn and continue, excessive expansion stops', () => {
  const warnings = new Set<string>();
  assert.deepEqual(
    playOrder([{ markers: ['segno'] }, { markers: ['coda'] }, { jump: ds }, {}], warnings),
    [0, 1, 2, 3],
  );
  assert.equal(warnings.size, 1);
  assert.throws(
    () => playOrder([{ begin: true }, { begin: true, times: 100 }, { times: 100 }], warnings),
    /Za dużo/,
  );
});
