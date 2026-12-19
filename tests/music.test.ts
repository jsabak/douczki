import test from 'node:test';
import assert from 'node:assert/strict';
import { Detector, hz, deviation, verdict, median } from '../src/pitch.ts';
import { levels, sounds } from '../src/player.ts';
import type { Score } from '../src/score.ts';

test('mix is relative to the selected staff', () => {
  assert.deepEqual(levels(4, 2, 'solo'), [0, 0, 1, 0]);
  assert.deepEqual(levels(3, 0, 'lead'), [1, 0.22, 0.22]);
  assert.deepEqual(levels(2, 1, 'all'), [1, 1]);
  assert.deepEqual(levels(1, 0, 'lead'), [1]);
});
test('ties extend only the corresponding pitch', () => {
  const score = {
    tracks: [
      [
        { start: 0, end: 1, tones: [{ midi: 60, tie: true }, { midi: 65 }] },
        { start: 1, end: 3, tones: [{ midi: 60 }, { midi: 65 }] },
      ],
    ],
  } as Score;
  assert.deepEqual(sounds(score), [
    { part: 0, midi: 60, start: 0, end: 3 },
    { part: 0, midi: 65, start: 0, end: 1 },
    { part: 0, midi: 65, start: 1, end: 3 },
  ]);
});
test('intonation uses the nearest written pitch without octave folding', () => {
  assert.equal(hz(69), 440);
  assert.deepEqual(deviation(hz(55), [43, 55]), { target: 55, cents: 0 });
  assert.equal(verdict(deviation(hz(54), [43, 55]).cents), 'low');
  assert.equal(verdict(deviation(hz(67), [43, 55]).cents), 'high');
  assert.deepEqual([-41, -40, 40, 41].map(verdict), ['low', 'good', 'good', 'high']);
  assert.equal(median([-8, 2, 1200]), 2);
  assert.equal(median([-40, -20, 0, 25]), -10);
});
test('detect vocal-range fundamentals with overtones within 12 cents', () => {
  const detector = new Detector();
  for (const rate of [44100, 48000, 96000]) {
    for (const midi of [36, 40, 48, 55, 60, 69, 72, 81, 84]) {
      const tone = hz(midi);
      const frame = Float32Array.from({ length: rate > 64000 ? 8192 : 4096 }, (_, i) => {
        const t = (2 * Math.PI * i * tone) / rate;
        return 0.1 * Math.sin(t) + 0.13 * Math.sin(2 * t) + 0.04 * Math.sin(3 * t);
      });
      const actual = detector.detect(frame, rate);
      assert.ok(
        actual && Math.abs(deviation(actual, [midi]).cents) < 12,
        rate + ' ' + tone + ' => ' + actual,
      );
    }
  }
});
test('silence, background noise and constant signals get no verdict', () => {
  const detector = new Detector();
  let seed = 5;
  for (const frame of [
    new Float32Array(4096),
    new Float32Array(4096).fill(0.1),
    Float32Array.from(
      { length: 4096 },
      () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * 0.4,
    ),
  ]) {
    assert.equal(detector.detect(frame, 48000), null);
  }
});
