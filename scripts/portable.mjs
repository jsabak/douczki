// Assemble one self-contained HTML page for offline use and Cloudflare Pages.
import { createHash } from 'node:crypto';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { zipSync } from 'fflate';
import { version } from './version.mjs';

const root = new URL('../', import.meta.url);
const dist = new URL('dist/', root);
const release = new URL('release/', root);
const current = new URL(version + '/', release);
const read = (name) => readFile(new URL(name, dist));
const data = async (type, name) =>
  'data:' + type + ';base64,' + (await read(name)).toString('base64');
const escape = (s) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

export async function portablePage() {
  let html = (await read('index.html')).toString();
  const scripts = [...html.matchAll(/<script [^>]*src="\/(assets\/[\w.-]+\.js)"[^>]*><\/script>/g)];
  const styles = [...html.matchAll(/<link [^>]*href="\/(assets\/[\w.-]+\.css)"[^>]*>/g)];
  if (scripts.length !== 1 || styles.length !== 1)
    throw new Error('Expected one script and one stylesheet.');
  const script = (await read(scripts[0][1])).toString().replaceAll('\r\n', '\n');
  let css = (await read(styles[0][1])).toString();
  if (/<\/script/i.test(script) || /<\/style/i.test(css)) throw new Error('Unsafe inline asset.');
  for (const [, path, type] of css.matchAll(/url\(["']?\/(assets\/[\w.-]+\.(woff2?))["']?\)/g)) {
    css = css.replaceAll('/' + path, await data('font/' + type, path));
  }
  if (
    [...css.matchAll(/url\(([^)]+)\)/gi)].some(([, url]) => !/^["']?data:/.test(url)) ||
    css.includes('@import')
  )
    throw new Error('Unresolved stylesheet resource.');
  const notices = await read('THIRD-PARTY-NOTICES.txt');
  if (!html.includes('<pre id="notices"></pre>')) throw new Error('Missing license panel.');
  const logo = await data('image/svg+xml', 'logo.svg');
  const piano = (await readdir(new URL('piano/', dist)))
    .filter((n) => /^[CG][2-6]\.mp3$/.test(n))
    .sort();
  if (piano.length !== 9) throw new Error('Expected nine local samples.');
  const bank = await Promise.all(
    piano.map(
      async (name) =>
        '<script type="audio/mpeg" id="piano-' +
        name.slice(0, -4) +
        '">' +
        (await data('audio/mpeg', 'piano/' + name)) +
        '</script>',
    ),
  );
  const hash = createHash('sha256').update(script).digest('base64');
  const policy =
    "default-src 'none'; script-src 'sha256-" +
    hash +
    "'; style-src 'unsafe-inline'; font-src data:; img-src data:; connect-src data: https:; base-uri 'none'; form-action 'none'";
  html = html
    .replace(
      '<head>',
      '<head>\n    <meta http-equiv="Content-Security-Policy" content="' + policy + '">',
    )
    .replaceAll('"/logo.svg"', '"' + logo + '"')
    .replace(styles[0][0], () => '<style>' + css + '</style>')
    .replace(scripts[0][0], '')
    .replace(
      '<pre id="notices"></pre>',
      () => '<pre id="notices">' + escape(notices.toString()) + '</pre>',
    )
    .replace(
      '</body>',
      () => bank.join('\n') + '\n<script type="module">' + script + '</script>\n</body>',
    );
  if (/<(?:script|img|link)\b[^>]*\b(?:src|href)="(?!data:)/i.test(html))
    throw new Error('The offline page still depends on external files.');

  return Buffer.from(html);
}

export async function portableFiles() {
  const page = await portablePage();
  const files = {
    'Douczki.html': page,
    'INSTRUKCJA.pdf': await readFile(new URL('output/pdf/INSTRUKCJA.pdf', root)),
    'INSTRUKCJA.md': await readFile(new URL('INSTRUKCJA.md', root)),
    'LICENSE.txt': await read('LICENSE.txt'),
    'THIRD-PARTY-NOTICES.txt': await read('THIRD-PARTY-NOTICES.txt'),
  };
  return { 'Douczki.html': page, 'Douczki-macOS.zip': zipSync(files) };
}

export async function writeRelease(files) {
  await mkdir(current, { recursive: true });
  for (const dir of [current, release]) {
    for (const [name, bytes] of Object.entries(files)) await writeFile(new URL(name, dir), bytes);
  }
  console.log('Douczki ' + version + ' | ' + Object.keys(files).join(' | '));
}

if (import.meta.main) await writeRelease(await portableFiles());
