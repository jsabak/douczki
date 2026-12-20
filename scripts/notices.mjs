import { copyFile, readFile, readdir, writeFile } from 'node:fs/promises';

const dist = new URL('../dist/', import.meta.url);
const files = await readdir(dist, { recursive: true });
if (files.some((file) => /\.msc[xz]$/i.test(file)))
  throw new Error('Remove private scores from the static build.');
const manifest = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));
await copyFile(new URL('../LICENSE', import.meta.url), new URL('LICENSE.txt', dist));
const notices = [await readFile(new URL('piano/SOURCES.md', dist), 'utf8')];
for (const name of Object.keys(manifest.dependencies)) {
  const base = new URL('../node_modules/' + name + '/', import.meta.url);
  const { version } = JSON.parse(await readFile(new URL('package.json', base), 'utf8'));
  notices.push(name + ' ' + version + '\n\n' + (await readFile(new URL('LICENSE', base), 'utf8')));
}
await writeFile(
  new URL('THIRD-PARTY-NOTICES.txt', dist),
  notices.join('\n\n----------------------------------------\n\n'),
);
