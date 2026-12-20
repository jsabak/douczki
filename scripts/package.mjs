import { readFile, readdir } from 'node:fs/promises';
import { zipSync } from 'fflate';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { portableFiles, writeRelease } from './portable.mjs';

const root = new URL('../', import.meta.url);
const files = await readdir(new URL('dist/', root), { recursive: true, withFileTypes: true });
const entries = {};
for (const file of files.filter((f) => f.isFile())) {
  const name = path
    .relative(fileURLToPath(root), path.join(file.parentPath, file.name))
    .split(path.sep)
    .join('/');
  if (!name.startsWith('dist/') || /\.msc[xz]$/i.test(name))
    throw new Error('Unexpected release file: ' + name);
  entries[name] = await readFile(new URL(name, root));
}
for (const name of ['Douczki.cmd', 'INSTRUKCJA.md', 'scripts/serve.mjs']) {
  entries[name] = await readFile(new URL(name, root));
}
entries['Douczki.cmd'] = Buffer.from(entries['Douczki.cmd'].toString().replace(/\r?\n/g, '\r\n'));
entries['INSTRUKCJA.pdf'] = await readFile(new URL('output/pdf/INSTRUKCJA.pdf', root));
const portable = await portableFiles();
await writeRelease({ 'Douczki.zip': zipSync(entries), ...portable });
