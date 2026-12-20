import { execFileSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';
import { version } from './version.mjs';

function numericTag(tag) {
  return /^v(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(tag);
}

function atLeast(left, right) {
  const parts = right.slice(1).split('.').map(BigInt);
  for (const [i, value] of left.slice(1).split('.').map(BigInt).entries()) {
    if (value !== parts[i]) return value > parts[i];
  }
  return true;
}

export function verifyRelease({
  repo,
  ref,
  sha,
  reviewed,
  main,
  ci,
  tag,
  existing,
  publish,
  packageVersion,
}) {
  if (
    repo !== 'jsabak/douczki' ||
    ref !== 'refs/heads/main' ||
    !/^[0-9a-f]{40}$/.test(sha) ||
    sha !== reviewed ||
    sha !== main
  )
    throw new Error('Review the exact current main commit before dispatch.');
  if (
    !Number.isSafeInteger(ci?.id) ||
    ci.id < 1 ||
    ci.path !== '.github/workflows/ci.yml' ||
    ci.head_branch !== 'main' ||
    ci.head_sha !== sha ||
    ci.event !== 'push' ||
    ci.status !== 'completed' ||
    ci.conclusion !== 'success'
  )
    throw new Error('Expected successful main push CI for this commit.');
  if (!numericTag(tag) || tag !== 'v' + packageVersion)
    throw new Error('Tag must match the checked package version.');
  // These editions were tagged locally before the GitHub repository existed.
  if (publish && ['v0.3.0', ...existing].some((t) => numericTag(t) && atLeast(t, tag)))
    throw new Error('Choose a version newer than all previous tags and releases.');
  return ci.id;
}

if (import.meta.main) {
  const env = process.env;
  const api = (path, ...args) =>
    execFileSync('gh', ['api', 'repos/jsabak/douczki/' + path, ...args], {
      encoding: 'utf8',
    }).trim();
  const sha = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
  if (sha !== env.GITHUB_SHA) throw new Error('Unexpected checkout.');
  const ci = verifyRelease({
    packageVersion: version,
    repo: env.GITHUB_REPOSITORY,
    ref: env.GITHUB_REF,
    sha,
    reviewed: env.REVIEWED_SHA,
    main: api('commits/main', '--jq', '.sha'),
    ci: JSON.parse(
      api(
        'actions/workflows/ci.yml/runs?branch=main&event=push&head_sha=' + sha + '&per_page=1',
        '--jq',
        '.workflow_runs[0] // {}',
      ),
    ),
    tag: env.RELEASE_TAG,
    publish: env.PUBLISH === 'true',
    existing: [
      ...api('tags?per_page=100', '--paginate', '--jq', '.[].name').split('\n'),
      ...api('releases?per_page=100', '--paginate', '--jq', '.[].tag_name').split('\n'),
    ],
  });
  appendFileSync(env.GITHUB_OUTPUT, 'ci=' + ci + '\ntag=v' + version + '\n');
}
