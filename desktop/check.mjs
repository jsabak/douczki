// Exercise a copy of the real EXE. Test-only WebView2 switches use an isolated
// profile, synthetic capture devices and an ephemeral local automation port.
import { spawn } from 'node:child_process';
import { copyFile, readFile, mkdtemp, mkdir, readdir, realpath, rm } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { resolve, join } from 'node:path';
import { chromium, expect } from '@playwright/test';
import { unzipSync } from 'fflate';
import { example } from '../src/example.ts';
import { version } from '../scripts/version.mjs';

if (process.platform !== 'win32') throw new Error('Run this test on a Windows desktop agent.');
const archive = unzipSync(await readFile(join('release', version, 'Douczki-Windows-x64.zip')));
expect(Object.keys(archive).sort()).toEqual([
  'Douczki.exe',
  'INSTRUKCJA.md',
  'INSTRUKCJA.pdf',
  'LICENSE.txt',
  'THIRD-PARTY-NOTICES.txt',
]);
expect(
  (await readFile(join('release', version, 'Douczki.exe'))).equals(archive['Douczki.exe']),
).toBe(true);
expect((await readFile('output/pdf/INSTRUKCJA.pdf')).equals(archive['INSTRUKCJA.pdf'])).toBe(true);
const parent = await realpath('.local/native');
const testRoot = await mkdtemp(join(parent, 'run-'));
const profile = process.env.DOUCZKI_CI_PROFILE ?? join(testRoot, 'profile');
const folder = join(testRoot, 'Pusta próba');
await mkdir(folder);
const app = join(folder, 'Douczki.exe');
await copyFile(join('release', version, 'Douczki.exe'), app);
const args = process.env.PSALM_145 ? [resolve(process.env.PSALM_145)] : [];
const child = spawn(app, args, {
  cwd: folder,
  windowsHide: true,
  stdio: 'ignore',
  env: {
    ...process.env,
    WEBVIEW2_USER_DATA_FOLDER: profile,
    WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS:
      '--remote-debugging-port=0 --use-fake-device-for-media-stream --use-fake-ui-for-media-stream',
  },
});
let browser;
try {
  let port;
  for (let i = 0; i < 200 && !port; i++) {
    await delay(120);
    if (child.exitCode !== null)
      throw new Error('Douczki exited during initialization: ' + child.exitCode);
    try {
      port = Number(
        (await readFile(join(profile, 'EBWebView', 'DevToolsActivePort'), 'utf8')).split('\n')[0],
      );
    } catch {}
  }
  if (!port) throw new Error('Cannot reach the test WebView in ' + testRoot);
  browser = await chromium.connectOverCDP('http://127.0.0.1:' + port, { timeout: 10000 });
  const context = browser.contexts()[0];
  const page = context.pages()[0] ?? (await context.waitForEvent('page', { timeout: 5000 }));
  page.setDefaultTimeout(7500);
  page.on('pageerror', (err) => console.error(err.message));
  page.on('console', (message) => {
    if (message.type() === 'error') console.error(message.text().slice(0, 200));
  });
  await expect(page.locator('#title')).toHaveText(args.length ? 'Psalm 145' : 'Poranek', {
    timeout: 10000,
  });
  // The title can appear before the first SVG layout requests the music font.
  await page.waitForFunction(() =>
    Array.from(document.fonts).some(
      (face) => face.family === 'Bravura' && face.status === 'loaded',
    ),
  );
  const info = await page.evaluate(() => {
    return {
      origin: location.origin,
      secure: isSecureContext,
      microphone: !!navigator.mediaDevices?.getUserMedia,
      font: document.fonts.check('40px Bravura'),
      size: [innerWidth, innerHeight],
    };
  });
  console.log(info);
  expect(info.origin).toBe('https://douczki.invalid');
  await expect(page.locator('#download')).toBeHidden();
  expect(info.secure && info.microphone && info.font).toBe(true);
  await page.locator('#help').click();
  await expect(page.locator('#version')).toHaveText(version);
  await page.locator('#history').click();
  await expect(page.locator('#release-list h3').first()).toContainText(version);
  await page.keyboard.press('Escape');
  await page.locator('#licenses summary').click();
  await expect(page.locator('#app-license')).toContainText('MIT License');
  await expect(page.locator('#notices')).toContainText('Microsoft WebView2 SDK');
  await page.keyboard.press('Escape');
  await page.locator('#file').setInputFiles({
    name: 'głosy.mscx',
    mimeType: 'application/xml',
    buffer: Buffer.from(
      example
        .replace('Poranek', 'Próba lokalna')
        .replace('<Measure>', '<Measure><startRepeat/><endRepeat>2</endRepeat>'),
    ),
  });
  await expect(page.locator('#title')).toHaveText('Próba lokalna');
  await expect(page.locator('#seek')).toHaveAttribute('max', '36');
  await page.locator('#next').click();
  await expect(page.locator('#bar')).toHaveText('Takt 1 z 8 · wykonanie 2/2');
  await page.locator('#fragment').click();
  await page.locator('#first').fill('2');
  await page.locator('#last').fill('2');
  await page.locator('#loop-form .primary').click();
  await page.locator('#tempo').fill('160');
  await page.locator('#mic').click();
  await page.locator('#play').click();
  await expect(page.locator('#count-in')).toBeVisible();
  await expect(page.locator('#status')).toContainText('aktywny');
  await expect(page.locator('#toast')).toBeHidden();
  await expect
    .poll(async () => Number(await page.locator('#seek').inputValue()))
    .toBeGreaterThan(4.05);
  await page.locator('#play').click();
  const files = await page.evaluate(() =>
    performance.getEntriesByType('resource').map((e) => e.name),
  );
  expect(files.filter((s) => s.endsWith('.mp3')).length).toBe(9);
  expect(
    files.every((url) => url.startsWith('https://douczki.invalid/') || url.startsWith('data:')),
  ).toBe(true);
  expect(await readdir(folder)).toEqual(['Douczki.exe']);
  const url = 'https://scores.example/test.mscx';
  await page.route(url, (route) =>
    route.fulfill({
      headers: { 'Access-Control-Allow-Origin': '*' },
      body: example.replace('Poranek', 'Próba z linku'),
    }),
  );
  await page.locator('#open-url').click();
  await expect(page.locator('#copy-url')).toBeHidden();
  await page.locator('#score-url').fill(url);
  await page.locator('#submit-url').click();
  await expect(page.locator('#title')).toHaveText('Próba z linku');
  console.log(
    'PASS: standalone EXE, offline resources, local and HTTPS imports, repeats, loop, piano and synthetic microphone',
  );
} finally {
  await browser?.close();
  if (child.exitCode === null) child.kill();
  if (testRoot.startsWith(join(parent, 'run-')) && (await realpath(testRoot)) === testRoot) {
    await rm(testRoot, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }).catch(
      () => console.warn('Test profile still in use: ' + testRoot),
    );
  }
}
