import manifest from '../package.json' with { type: 'json' };
import lock from '../package-lock.json' with { type: 'json' };
import releases from '../src/releases.json' with { type: 'json' };

export const { version } = manifest;
if (
  !version ||
  [lock.version, lock.packages[''].version, releases[0]?.version].some((v) => v !== version)
)
  throw new Error('Package, lockfile and latest release must have the same version.');

const component = /^(0|[1-9][0-9]*)$/;
for (const [i, release] of releases.entries()) {
  const parts = release.version.split('.');
  if (parts.length !== 3 || !parts.every((p) => component.test(p) && Number(p) <= 65535))
    throw new Error('Use a stable MAJOR.MINOR.PATCH version representable in Windows resources.');
  if (
    !release.changes.length ||
    !release.changes.every((line) => line.trim()) ||
    new Date(release.date).toISOString().slice(0, 10) !== release.date
  )
    throw new Error('Each release needs a date and release notes.');
  if (i === 0) continue;
  const previous = releases[i - 1];
  const newer = previous.version.split('.');
  const firstDifference = parts.findIndex((value, k) => value !== newer[k]);
  if (
    firstDifference < 0 ||
    Number(parts[firstDifference]) > Number(newer[firstDifference]) ||
    release.date > previous.date
  )
    throw new Error('List releases from newest to oldest, without duplicates.');
}
