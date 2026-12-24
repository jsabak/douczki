// Run the actual file from the ZIP in isolation. No web server or real microphone.
import { chromium, webkit, expect } from '@playwright/test';
import { zipSync, unzipSync, strToU8 } from 'fflate';
import { readFile, mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { version } from './version.mjs';
import config from '../playwright.config.ts';

async function artifact(name) {
  const bytes = await readFile(join('release', version, name));
  expect(
    bytes.equals(await readFile(join('release', name))),
    name + ' differs from the versioned copy',
  ).toBe(true);
  return bytes;
}
const archive = unzipSync(await artifact('Douczki-macOS.zip'));
const html = Buffer.from(archive['Douczki.html']);
expect(html.equals(await artifact('Douczki.html'))).toBe(true);
expect(Object.keys(archive).sort()).toEqual([
  'Douczki.html',
  'INSTRUKCJA.md',
  'INSTRUKCJA.pdf',
  'LICENSE.txt',
  'THIRD-PARTY-NOTICES.txt',
]);
if (process.argv.includes('--with-web')) {
  const web = unzipSync(await artifact('Douczki.zip'));
  for (const name of [
    'INSTRUKCJA.md',
    'INSTRUKCJA.pdf',
    'LICENSE.txt',
    'THIRD-PARTY-NOTICES.txt',
  ]) {
    const key = name.endsWith('.txt') ? 'dist/' + name : name;
    expect(Buffer.from(archive[name]).equals(web[key]), 'Different copies of ' + name).toBe(true);
  }
  for (const name of ['Douczki.cmd', 'scripts/serve.mjs', 'dist/index.html'])
    expect(web[name]?.length, name).toBeGreaterThan(0);
}
const webkitOnly = process.argv.includes('--webkit');
const browser = webkitOnly
  ? await webkit.launch()
  : await chromium.launch({
      channel: config.use.channel,
      args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
    });
const folder = await mkdtemp(join(tmpdir(), 'Douczki próba '));
try {
  const path = join(folder, 'Douczki.html');
  await writeFile(path, html);
  const local = pathToFileURL(path).href;
  const page = await browser.newPage({ offline: true });
  page.setDefaultTimeout(7000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('request', (req) => {
    if (req.url().startsWith('data:')) return;
    if (req.url().startsWith('file:') && relative(path, fileURLToPath(req.url())) === '') return;
    errors.push(req.url().slice(0, 120));
  });
  await page.addInitScript(() => {
    window.violations = [];
    document.addEventListener('securitypolicyviolation', (e) =>
      window.violations.push(e.violatedDirective),
    );
    if (typeof AudioContext !== 'function') return;
    window.decoded = 0;
    const original = AudioContext.prototype.decodeAudioData;
    AudioContext.prototype.decodeAudioData = async function (...args) {
      const buffer = await original.apply(this, args);
      if (buffer.length) window.decoded++;
      return buffer;
    };
  });
  await page.goto(local);
  await expect(page.locator('#download')).toBeHidden();
  await expect(page.locator('#title')).toHaveText('Poranek');
  await expect(page.locator('.chosen .current')).toBeVisible();
  expect(
    await page.evaluate(async () => {
      await document.fonts.ready;
      return (
        document.fonts.check('40px Bravura') &&
        document.querySelector('.brand img').naturalWidth > 0
      );
    }),
  ).toBe(true);
  await page.locator('#help').click();
  await page.locator('#licenses summary').click();
  await expect(page.locator('#notices')).toContainText('fflate');
  await expect(page.locator('#version')).toHaveText(version);
  await page.locator('#guide .primary').click();
  const xml =
    '<museScore><Score><Staff><Measure><startRepeat/><endRepeat>2</endRepeat><voice><TimeSig><sigN>2</sigN><sigD>4</sigD></TimeSig><Chord><durationType>half</durationType><Note><pitch>69</pitch></Note></Chord></voice></Measure></Staff></Score></museScore>';
  await page.locator('#file').setInputFiles({
    name: 'Zaśpiewaj.mscz',
    mimeType: 'application/octet-stream',
    buffer: Buffer.from(zipSync({ 'partia.mscx': strToU8(xml) })),
  });
  await expect(page.locator('#title')).toHaveText('Zaśpiewaj');
  await expect(page.locator('#seek')).toHaveAttribute('max', '4');
  await expect(page.locator('.current title')).toHaveText('A4');
  await page.locator('#mute').click();
  await page.locator('#play').click();
  if (webkitOnly && !(await page.evaluate(() => typeof AudioContext === 'function'))) {
    await expect(page.locator('#toast')).toContainText('Web Audio');
    console.log('WebKit lacks Web Audio on this host. Audio and input were not tested.');
  } else {
    await expect.poll(() => page.evaluate(() => window.decoded)).toBe(9);
    await expect
      .poll(async () => Number(await page.locator('#seek').inputValue()))
      .toBeGreaterThan(0.1);
    await page.locator('#play').click();
    await expect(page.locator('#toast')).toBeHidden();
    if (!webkitOnly) {
      await page.locator('#seek').fill('0');
      await page.locator('#tempo').fill('120');
      await page.locator('#mic').click();
      await page.locator('#play').click();
      await expect(page.locator('#guide-tone')).toContainText('A4');
      await expect(page.locator('#status')).toContainText('aktywny');
      await expect(page.locator('#bar')).toContainText('2/2');
      await page.locator('#play').click();
    }
  }
  expect(errors).toEqual([]);
  if (!webkitOnly) {
    const url = 'https://scores.example/Online.mscx';
    await page.route(url, (route) =>
      route.fulfill({
        headers: { 'Access-Control-Allow-Origin': '*' },
        body: xml,
      }),
    );
    await page.locator('#open-url').click();
    await expect(page.locator('#copy-url')).toBeHidden();
    await page.locator('#score-url').fill(url);
    await page.locator('#submit-url').click();
    await expect(page.locator('#title')).toHaveText('Online');
    expect(errors).toEqual([url]);
  }
  expect(await page.evaluate(() => window.violations)).toEqual([]);
  console.log(
    'PASS',
    webkitOnly ? 'WebKit' : 'Chrome with synthetic audio input',
    'offline file, embedded assets, compressed score, version and notices',
  );
} finally {
  await browser.close();
  await rm(folder, { recursive: true, force: true });
}
