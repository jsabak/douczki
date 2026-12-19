import assert from 'node:assert/strict';
import test from 'node:test';
import { performanceScore, playOrder, type Direction, type Jump } from '../src/navigation.ts';
import { planPass, sounds } from '../src/player.ts';
import type { Score } from '../src/score.ts';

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
test('MuseScore MIDI reference: implicit starts, latest explicit start and successive ends', () => {
  assert.deepEqual(order([{}, { times: 2 }, { begin: true, times: 3 }]), [1, 2, 1, 2, 3, 3, 3]);
  assert.deepEqual(
    order([{}, {}, { times: 2 }, {}, {}, { times: 2 }, {}, {}]),
    [1, 2, 3, 1, 2, 3, 4, 5, 6, 1, 2, 3, 4, 5, 6, 7, 8],
  );
  assert.deepEqual(
    order([{}, { begin: true }, { begin: true }, { times: 2 }, {}, { times: 2 }, {}, {}]),
    [1, 2, 3, 4, 3, 4, 5, 6, 3, 4, 5, 6, 7, 8],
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
  assert.deepEqual(
    order([
      {},
      { markers: ['fine'] },
      {},
      {},
      {},
      { times: 2, jump: { ...dc, until: 'fine' } },
      {},
      {},
    ]),
    [1, 2, 3, 4, 5, 6, 1, 2, 3, 4, 5, 6, 1, 2],
  );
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
    () => playOrder([...Array.from({ length: 50 }, () => ({})), { times: 100 }], warnings),
    /Za dużo/,
  );
});

test('the audio clock crosses a repeat once, breaks a backward tie and keeps the forward tie', () => {
  const source: Score = {
    title: 'Tie',
    composer: '',
    bpm: 60,
    tracks: [],
    parts: ['S'],
    warnings: [],
    duration: 2,
    bars: [0, 1].map((index): Score['bars'][number] => ({
      index,
      key: 0,
      clefs: ['G'],
      start: index,
      end: index + 1,
      meter: [1, 4],
      direction: index === 0 ? { times: 2 } : {},
      notes: [
        {
          id: index,
          part: 0,
          start: index,
          end: index + 1,
          tones: [{ midi: 69, tie: index === 0, step: 33, alter: 0 }],
          value: 1,
          dots: 0,
          lyric: '',
          hyphen: false,
          slur: false,
          beam: '',
        },
      ],
    })),
  };
  source.tracks = [source.bars.flatMap((b) => b.notes)];
  const score = performanceScore(source);
  const pass = planPass(score, sounds(score), { start: 0, end: score.duration }, 0, true);
  assert.deepEqual(
    pass.events.map((e) => [e.cue ?? 'piano', e.start, e.end]),
    [
      ['guide', 0, 1],
      ['accent', 0, 1],
      ['piano', 1, 2],
      ['piano', 2, 4],
    ],
  );
  assert.equal(source.bars[0].notes[0].tones[0].tie, true);
  assert.equal(score.tracks[0][0].id, score.tracks[0][1].id);
  assert.notEqual(score.tracks[0][0], score.tracks[0][1]);
});
