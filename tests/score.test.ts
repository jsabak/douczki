import test from 'node:test';
import assert from 'node:assert/strict';
import { zipSync, strToU8 } from 'fflate';
import { unpack, spell, atBeat, MAX_BYTES } from '../src/score.ts';
import { example } from '../src/example.ts';

test('single root score wins over part excerpts and unrelated data', () => {
  const bytes = strToU8(example);
  assert.equal(unpack(bytes), example);
  assert.equal(
    unpack(
      zipSync({
        'Śpiew.mscx': bytes,
        'Excerpts/X.mscx': strToU8('x'),
        'thumbnail.png': new Uint8Array(100),
      }),
    ),
    example,
  );
});
test('reject ambiguous, oversized or malformed containers and DTD', () => {
  const bytes = strToU8(example);
  for (const bad of [
    zipSync({ 'a.mscx': bytes, 'b.mscx': bytes }),
    zipSync({ 'other.txt': bytes }),
    strToU8('PK123'),
    strToU8('<!DOCTYPE x>'),
    new Uint8Array(MAX_BYTES + 1),
  ])
    assert.throws(() => unpack(bad));
});
test('spell enharmonic pitches in the correct octave', () => {
  assert.equal(spell(72, 14, false).step, 35);
  assert.equal(spell(72, 26, false).step, 34); // B sharp
  assert.equal(spell(70, 12, true).alter, -1);
  assert.equal(spell(70, null, false).alter, 1);
  for (let midi = 0; midi < 128; midi++)
    for (const flat of [true, false]) {
      const { step, alter } = spell(midi, null, flat);
      assert.equal(
        (Math.floor(step / 7) + 1) * 12 + [0, 2, 4, 5, 7, 9, 11][(step + 7) % 7] + alter,
        midi,
      );
    }
});
test('lookup respects gaps and exclusive ends', () => {
  const events = [
    { start: 0, end: 1 },
    { start: 1, end: 3 },
    { start: 4, end: 5 },
  ];
  assert.equal(atBeat(events, 1), events[1]);
  for (const beat of [-1, 3, 5]) assert.equal(atBeat(events, beat), undefined);
});
