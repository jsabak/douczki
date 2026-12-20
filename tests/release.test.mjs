import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { verifyRelease } from '../scripts/release.mjs';
const version = '0.10.0';

const sha = 'a'.repeat(40);
const ci = {
  id: 123,
  path: '.github/workflows/ci.yml',
  head_branch: 'main',
  head_sha: sha,
  event: 'push',
  status: 'completed',
  conclusion: 'success',
};
const candidate = {
  packageVersion: version,
  repo: 'jsabak/douczki',
  ref: 'refs/heads/main',
  sha,
  reviewed: sha,
  main: sha,
  ci,
  tag: 'v' + version,
  existing: [],
  publish: false,
};

test('rehearsal requires the reviewed main commit and its successful push CI', () => {
  assert.equal(verifyRelease(candidate), ci.id);
  for (const override of [
    { repo: 'other/douczki' },
    { ref: 'refs/tags/v' + version },
    { reviewed: sha.slice(0, 7) },
    { main: 'b'.repeat(40) },
    { ci: null },
    { ci: { ...ci, event: 'pull_request' } },
    { ci: { ...ci, head_sha: 'b'.repeat(40) } },
    { ci: { ...ci, conclusion: 'failure' } },
    { ci: { ...ci, path: '.github/workflows/other.yml' } },
    { tag: version },
    { tag: 'v' + version + '-rc1' },
    { tag: 'v' + version + '\nextra=1' },
  ])
    assert.throws(() => verifyRelease({ ...candidate, ...override }));
});

test('publication refuses existing tags, downgrades and historical local editions', () => {
  for (const tag of [candidate.tag, 'v999999.0.0'])
    assert.throws(() => verifyRelease({ ...candidate, existing: [tag], publish: true }));
  assert.throws(() =>
    verifyRelease({ ...candidate, tag: 'v0.3.0', packageVersion: '0.3.0', publish: true }),
  );
  assert.equal(verifyRelease({ ...candidate, existing: ['v0.9.9'], publish: true }), ci.id);
});
