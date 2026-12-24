import { test, expect, type Page } from '@playwright/test';
import { zipSync, strToU8 } from 'fflate';
import manifest from '../package.json' with { type: 'json' };
import releases from '../src/releases.json' with { type: 'json' };
import { readFileSync } from 'node:fs';

const { version } = manifest;

test('web downloads point to the latest Windows and macOS archives without leaving rehearsal', async ({
  page,
}) => {
  await page.goto('/');
  const button = page.getByRole('button', { name: 'Pobierz Douczki' });
  const dialog = page.getByRole('dialog', { name: 'Pobierz Douczki' });
  const latest = 'https://github.com/jsabak/douczki/releases/latest/download/';
  for (const width of [1366, 320]) {
    await page.setViewportSize({ width, height: 640 });
    await expect(button).toBeInViewport({ ratio: 1 });
    await expect(page.locator('#open')).toBeInViewport({ ratio: 1 });
    await button.click();
    const windows = dialog.getByRole('link', { name: /Windows x64/ });
    const mac = dialog.getByRole('link', { name: /macOS/ });
    await expect(windows).toHaveAttribute('href', latest + 'Douczki-Windows-x64.zip');
    await expect(mac).toHaveAttribute('href', latest + 'Douczki-macOS.zip');
    await expect(windows).toBeInViewport({ ratio: 1 });
    await expect(mac).toBeInViewport({ ratio: 1 });
    await mac.focus();
    await page.keyboard.press('ArrowRight');
    expect(await position(page)).toBe(0);
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(button).toBeFocused();
  }
});

test('help provides an offline version history beside the project and dependency licenses', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 740 });
  await page.goto('/');
  await page.locator('#help').click();
  await expect(page.locator('#version')).toHaveText(version);
  const history = page.locator('#history');
  await history.scrollIntoViewIfNeeded();
  const licenseLink = page.locator('#licenses summary');
  const a = await licenseLink.boundingBox(),
    b = await history.boundingBox();
  expect(a!.x + a!.width).toBeLessThanOrEqual(b!.x);
  expect(a!.y).toBeCloseTo(b!.y, 0);
  await history.click();
  await expect(page.locator('#releases')).toBeVisible();
  await expect(page.locator('#release-list section')).toHaveCount(releases.length);
  await expect(page.locator('#release-list h3').first()).toContainText(version);
  await expect(page.locator('#release-list li').first()).toHaveText(releases[0].changes[0]);
  await page.keyboard.press('Escape');
  await expect(page.locator('#releases')).toBeHidden();
  await expect(history).toBeFocused();
  await licenseLink.click();
  await expect(page.locator('#app-license')).toHaveText(readFileSync('LICENSE', 'utf8'));
  await expect(page.locator('#notices')).toContainText('fflate');
  await history.click();
  await page.locator('#releases .primary').click();
  await expect(page.locator('#licenses')).toHaveAttribute('open', '');
  await expect(page.locator('#guide')).toBeVisible();
  await page.locator('#guide .primary').click();
  await expect(page.locator('#guide')).toBeHidden();
});

const score = (count: number, notes = [69, 71, 67, 69]) => `<museScore version="4.70"><Score>
<metaTag name="workTitle">Próba głosu</metaTag>
${Array.from({ length: count }, (_, i) => '<Part><Staff/><trackName>' + 'SATBX'[i] + '</trackName></Part>').join('')}
${Array.from(
  { length: count },
  (_, i) => `<Staff id="${i + 1}"><Measure><voice>
<TimeSig><sigN>4</sigN><sigD>4</sigD></TimeSig>
${i === 0 ? '<Tempo><tempo>2</tempo><text><sym>metNoteQuarterUp</sym> = 60</text></Tempo>' : ''}
${notes.map((midi) => '<Chord><durationType>quarter</durationType><Note><pitch>' + (midi - i * 5) + '</pitch></Note></Chord>').join('')}
</voice></Measure></Staff>`,
).join('')}</Score></museScore>`;

const online = 'https://scores.example/';
const cors = { 'Access-Control-Allow-Origin': '*' };

test('open a score URL, copy a rehearsal link and follow it without autoplay or credentials', async ({
  page,
  context,
}) => {
  const file = online + 'Pie%C5%9B%C5%84.mscz?v=1+2&part=a%2Bb';
  const requests: string[] = [];
  await page.addInitScript(() => {
    let copied = '';
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: async (value: string) => {
          copied = value;
        },
        readText: async () => copied,
      },
    });
  });
  await context.addCookies([
    { url: online, name: 'test', value: 'private', sameSite: 'None', secure: true },
  ]);
  await page.route(online + '**', async (route) => {
    const request = route.request();
    requests.push(request.url());
    const headers = await request.allHeaders();
    expect(headers.cookie).toBeUndefined();
    expect(headers.referer).toBeUndefined();
    await route.fulfill({
      headers: cors,
      body: Buffer.from(zipSync({ 'score.mscx': strToU8(score(2)) })),
    });
  });
  await page.goto('/?unrelated=test');
  await page.locator('#open-url').click();
  await page.locator('#score-url').fill(file);
  await page.locator('#score-url').press('Enter');
  await expect(page.locator('#title')).toHaveText('Próba głosu');
  await page.locator('#open-url').click();
  await page.locator('#copy-url').click();
  await expect(page.locator('#url-status')).toContainText('Skopiowano');
  const link = await page.evaluate(() => navigator.clipboard.readText());
  expect(new URL(link).searchParams.get('url')).toBe(file);
  await page.goto(link);
  await expect(page.locator('#title')).toHaveText('Próba głosu');
  await expect(page.locator('#remote')).toBeHidden();
  await expect(page.locator('#parts button')).toHaveCount(2);
  expect(await position(page)).toBe(0);
  expect(requests).toEqual([file, file]);
});

test('failed startup links allow retry, cancellation and local import on a small screen', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.route(online + 'missing', (route) => route.fulfill({ status: 404, headers: cors }));
  await page.route(online + 'share', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<html>login</html>', headers: cors }),
  );
  await page.route(online + 'blocked', (route) => route.abort());
  await page.goto('/?url=' + encodeURIComponent(online + 'missing'));
  const input = page.locator('#score-url');
  const status = page.locator('#url-status');
  await expect(status).toContainText('404');
  for (const [url, message] of [
    ['file:///path', 'HTTPS'],
    [online + 'share', 'bezpośredni'],
    [online + 'blocked', 'CORS'],
  ]) {
    await input.fill(url);
    await page.locator('#submit-url').click();
    await expect(status).toContainText(message);
  }
  await expect(page.locator('#title')).toHaveText('Poranek');
  await page.route(online + 'slow', async (route) => {
    await page.waitForSelector('#remote', { state: 'hidden' });
    await route.fulfill({ headers: cors, body: score(1) });
  });
  await input.fill(online + 'slow');
  await Promise.all([page.waitForRequest(online + 'slow'), input.press('Enter')]);
  await page.keyboard.press('Escape');
  await expect(page.locator('#remote')).toBeHidden();
  await expect(page.locator('#open-url')).toBeInViewport({ ratio: 1 });
  await open(page, score(3).replace('Próba głosu', 'Lokalny'));
  await expect(page.locator('#title')).toHaveText('Lokalny');
});

async function open(page: Page, xml: string, zip = true) {
  const bytes = strToU8(xml);
  await page.locator('#file').setInputFiles({
    name: zip ? 'Ćwiczenie.mscz' : 'Ćwiczenie.mscx',
    mimeType: 'application/octet-stream',
    buffer: Buffer.from(
      zip ? zipSync({ 'utwór.mscx': bytes, 'thumbnail.png': new Uint8Array(20) }) : bytes,
    ),
  });
}
async function position(page: Page) {
  return Number(await page.locator('#seek').inputValue());
}

test('loads one to four parts, preserves a valid score on errors and never uploads it', async ({
  page,
}) => {
  const requests: string[] = [];
  await page.goto('/');
  page.on('request', (req) => {
    if (req.method() !== 'GET' || !req.url().startsWith('http://127.0.0.1:4186/'))
      requests.push(req.url());
  });
  await expect(page.locator('#title')).toHaveText('Poranek');
  for (const n of [1, 2, 3, 4]) {
    await open(page, score(n), n % 2 === 0);
    await expect(page.locator('#parts button')).toHaveCount(n);
    await expect(page.locator('#sheet .staff')).toHaveCount(n);
    await expect(page.locator('#sheet .note')).toHaveCount(n * 4);
    await expect(page.locator('#bpm')).toHaveText('60');
    await expect(page.locator('#duration')).toHaveText('0:04');
  }
  await open(page, score(5));
  await expect(page.locator('#toast')).toContainText('1–4');
  await open(page, '<invalid>', false);
  await expect(page.locator('#toast')).toContainText('Nie udało');
  await expect(page.locator('#title')).toHaveText('Próba głosu');
  expect(requests).toEqual([]);
});

test('pickup, key, dotted rest, slur, chord and nested lyrics stay aligned', async ({ page }) => {
  await page.goto('/');
  const xml = `<museScore><Score><Staff><Measure len="1/4"><voice>
 <KeySig><concertKey>-2</concertKey></KeySig><Chord><durationType>quarter</durationType>
 <Lyrics><text><b>Śpiew</b>aj</text></Lyrics><Note><pitch>70</pitch><tpc>12</tpc></Note><Note><pitch>58</pitch></Note>
 <Spanner type="Slur"><next/></Spanner></Chord></voice></Measure>
 <Measure><voice><Rest><durationType>half</durationType><dots>1</dots></Rest>
 <Chord><durationType>quarter</durationType><Note><pitch>60</pitch></Note></Chord></voice></Measure></Staff></Score></museScore>`;
  await open(page, xml, false);
  await expect(page.locator('#title')).toHaveText('Ćwiczenie');
  await expect(page.locator('.lyric')).toHaveText('Śpiewaj');
  await expect(page.locator('.current title')).toHaveText('B4 / B3');
  await expect(page.locator('#seek')).toHaveAttribute('max', '5');
  await page.locator('#next').click();
  expect(await position(page)).toBe(1);
  await expect(page.locator('.current title')).toHaveText('Pauza');
  await page.locator('.note[data-beat="4"] .music').first().click();
  expect(await position(page)).toBe(4);
});

test('piano decodes, signals reach output, tempo and mix change during playback', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const original = AudioContext.prototype.createGain;
    const gains: GainNode[] = [];
    let meter: AnalyserNode;
    AudioContext.prototype.createGain = function () {
      const gain = original.call(this);
      gains.push(gain);
      if (gains.length === 1) {
        meter = this.createAnalyser();
        gain.connect(meter);
      }
      return gain;
    };
    Object.assign(window, {
      state: () => meter.context.state,
      readMix: () => gains.slice(1, 5).map((g) => Math.round(g.gain.value * 100)),
      peak: () => {
        const data = new Float32Array(2048);
        meter.getFloatTimeDomainData(data);
        return Math.max(...data);
      },
    });
  });
  const samples = new Set<string>();
  page.on('response', (response) => {
    if (response.url().endsWith('.mp3') && response.ok()) samples.add(response.url());
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Alt', exact: true }).click();
  await page.locator('[data-mix=solo]').click();
  await page.locator('#play').click();
  await expect.poll(() => position(page)).toBeGreaterThan(0.1);
  expect(samples.size).toBe(9);
  await expect(page.locator('#toast')).toBeHidden();
  const mix = () =>
    page.evaluate(() => (window as unknown as { readMix: () => number[] }).readMix());
  await expect.poll(mix).toEqual([0, 100, 0, 0]);
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { peak: () => number }).peak()))
    .toBeGreaterThan(0.005);
  await page.locator('[data-mix=lead]').click();
  await expect.poll(mix).toEqual([22, 100, 22, 22]);
  await page.locator('[data-mix=all]').click();
  await expect.poll(mix).toEqual([100, 100, 100, 100]);
  const before = await position(page);
  await page.locator('#tempo').fill('160');
  await expect(page.locator('#duration')).toHaveText('0:12');
  expect(await position(page)).toBeGreaterThanOrEqual(before);
  await expect.poll(() => position(page)).toBeGreaterThan(before + 1);
  await page.locator('#play').click();
  const paused = await position(page);
  await page.locator('#reset-tempo').click();
  await expect(page.locator('#bpm')).toHaveText('80');
  expect(await position(page)).toBe(paused);
  await page.locator('#next').click();
  await expect(page.locator('#bar')).toHaveText('Takt ' + (Math.floor(paused / 4) + 2) + ' z 8');
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { state: () => string }).state()))
    .toBe('suspended');
  const restart = await position(page);
  await page.locator('#play').click();
  await expect.poll(() => position(page)).toBeGreaterThan(restart);
  await page.locator('#seek').fill('32');
  await expect(page.locator('#play')).toHaveAttribute('aria-label', 'Odtwórz');
  expect(await position(page)).toBe(32);
});

test('mobile cursor follows the audio clock across skipped frames, tempo changes and loops', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 740 });
  await page.addInitScript(() => {
    let seconds = 0;
    Object.defineProperty(AudioContext.prototype, 'currentTime', { get: () => seconds });
    let pending: FrameRequestCallback;
    window.requestAnimationFrame = (callback) => {
      pending = callback;
      Object.assign(window, { frameRequested: true });
      return 1;
    };
    Object.assign(window, {
      frameAt(ms: number) {
        seconds = ms / 1000;
        pending(ms);
        return document.querySelector<SVGGElement>('.current')!.dataset.beat;
      },
    });
  });
  const frameAt = (ms: number) =>
    page.evaluate((t) => (window as unknown as { frameAt(ms: number): string }).frameAt(t), ms);
  await page.goto('/');
  await page.locator('#settings').click();
  const lead = page.getByLabel('Pokaż nuty wcześniej');
  await expect(lead).toHaveValue('0');
  await lead.selectOption('200');
  await page.reload();
  await page.locator('#settings').click();
  await expect(lead).toHaveValue('200');
  await page.locator('#close').click();
  await chooseLoop(page, 1, 1);
  await page.locator('#tempo').fill('120');
  await page.locator('#play').click();
  await page.waitForFunction(() => 'frameRequested' in window, undefined, { polling: 20 });
  expect(await frameAt(290)).toBe('0');
  expect(await frameAt(310)).toBe('1');
  expect(await frameAt(1150)).toBe('2');
  expect(await position(page)).toBeCloseTo(2.3);
  await page.locator('#tempo').fill('60');
  expect(await frameAt(1640)).toBe('2');
  expect(await frameAt(1660)).toBe('3');
  expect(await frameAt(2700)).toBe('0');
  expect(await position(page)).toBeCloseTo(3.85);
  await page.locator('#play').click();
  await expect(page.locator('.current')).toHaveAttribute('data-beat', '3');
  expect(await position(page)).toBeCloseTo(3.85);
});

test('long scores only paint nearby systems and follow a distant seek', async ({ page }) => {
  await page.goto('/');
  const long = score(4).replace(/<Measure>[\s\S]*?<\/Measure>/g, (bar) => bar.repeat(160));
  await open(page, long);
  await expect(page.locator('#bar')).toHaveText('Takt 1 z 160');
  expect(await page.locator('.system').count()).toBeGreaterThan(20);
  await page.locator('#seek').fill('636');
  await expect(page.locator('.current[data-beat="636"]')).toBeInViewport();
  await expect.poll(() => page.locator('.system svg').count()).toBeLessThan(8);
  await page.locator('#seek').fill('0');
  await expect(page.locator('.current[data-beat="0"]')).toBeInViewport();
});

test('missing samples fall back to an oscillator and looping restarts playback', async ({
  page,
}) => {
  await page.route('**/*.mp3', (route) => route.abort());
  await page.goto('/');
  await open(page, score(1));
  await expect(page.locator('#title')).toHaveText('Próba głosu');
  await page.locator('#loop').click();
  await page.locator('#seek').fill('3.8');
  await page.locator('#play').click();
  await expect(page.locator('#toast')).toContainText('sinusoidalny');
  await expect.poll(() => position(page)).toBeLessThan(2);
  await expect(page.locator('#play')).toHaveAttribute('aria-label', 'Pauza');
});

async function microphone(page: Page) {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async (constraints) => {
      const ctx = new AudioContext(),
        dest = ctx.createMediaStreamDestination(),
        sine = ctx.createOscillator();
      sine.frequency.value = 440;
      sine.connect(dest);
      sine.start();
      await ctx.resume();
      Object.assign(window, {
        track: dest.stream.getAudioTracks()[0],
        sine,
        audio: constraints?.audio,
      });
      return dest.stream;
    };
  });
}

test('Android opens output after capture, switches Bluetooth mode and restores playback', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await microphone(page);
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'userAgent', { value: 'Android Chrome' });
    const original = AudioContext.prototype.createGain;
    let meter: AnalyserNode | undefined;
    AudioContext.prototype.createGain = function () {
      const gain = original.call(this);
      if (meter?.context !== this) {
        const previous = meter;
        const output = (meter = this.createAnalyser());
        gain.connect(output);
        const { track, audio } = window as unknown as {
          track?: MediaStreamTrack;
          audio?: MediaTrackConstraints;
        };
        Object.assign(window, {
          readOutput() {
            const data = new Float32Array(2048);
            output.getFloatTimeDomainData(data);
            return {
              capture:
                track?.readyState === 'live'
                  ? audio?.echoCancellation
                    ? 'bluetooth'
                    : 'raw'
                  : 'off',
              signal: Math.max(...data) > 0.005,
              previous: previous?.context.state,
            };
          },
        });
      }
      return gain;
    };
  });
  const output = () =>
    page.evaluate(() => (window as unknown as { readOutput(): object }).readOutput());
  await page.goto('/');
  await page.locator('#tempo').fill('160');
  await page.locator('#play').click();
  await expect.poll(() => position(page)).toBeGreaterThan(0.1);
  await page.locator('#settings').click();
  await page.locator('#mic').click();
  await expect.poll(output).toEqual({ capture: 'raw', signal: true, previous: 'closed' });
  await page.getByLabel(/Tryb Bluetooth/).check();
  await expect.poll(output).toEqual({ capture: 'bluetooth', signal: true, previous: 'closed' });
  await expect(page.locator('#count-in')).toBeHidden();
  await expect.poll(output).toEqual({ capture: 'bluetooth', signal: true, previous: 'closed' });
  await page.locator('#mic').click();
  await expect.poll(output).toEqual({ capture: 'off', signal: true, previous: 'closed' });
  await page.locator('#close').click();
  await page.locator('#play').click();
});

test('real Web Audio input at 440 Hz grades A, B and G and releases the track', async ({
  page,
}) => {
  await microphone(page);
  await page.goto('/');
  await open(page, score(1));
  await expect(page.locator('#title')).toHaveText('Próba głosu');
  await page.locator('#mic').click();
  await expect(page.locator('#bluetooth-option')).toBeHidden();
  expect(await page.evaluate(() => 'track' in window)).toBe(false);
  await page.locator('#mute').click();
  await page.locator('#play').click();
  await expect(page.locator('#count-in')).toBeVisible();
  await expect(page.locator('#guide-tone')).toContainText('A4');
  await expect(page.locator('#pulse')).toHaveText('2 / 4');
  expect(await position(page)).toBe(0);
  await expect(page.locator('.note[data-result]')).toHaveCount(0);
  await page.locator('#tempo').fill('105');
  await expect(page.locator('#count-in')).toBeHidden();
  const notes = page.locator('.note');
  for (const [i, result] of ['good', 'low', 'high'].entries()) {
    await expect(notes.nth(i)).toHaveAttribute('data-result', result);
    await expect(notes.nth(i).locator('.mark')).toHaveText(['✓', '↓', '↑'][i]);
  }
  await page.locator('#play').click();
  expect(
    await page.evaluate(() => (window as unknown as { track: MediaStreamTrack }).track.readyState),
  ).toBe('ended');
  await page.locator('#more').click();
  await expect(page.locator('.note[data-result]')).toHaveCount(3);
  await page.locator('#clear').click();
  await expect(page.locator('.note[data-result]')).toHaveCount(0);
});

async function chooseLoop(page: Page, first: number, last: number) {
  await page.locator('#fragment').click();
  await page.locator('#first').fill(String(first));
  await page.locator('#last').fill(String(last));
  await page.getByRole('button', { name: 'Włącz pętlę' }).click();
}

test('loop both boundary bars, then disable and restore the whole timeline', async ({ page }) => {
  await page.goto('/');
  await chooseLoop(page, 3, 4);
  await expect(page.locator('#fragment')).toContainText('Pętla 3–4');
  await expect(page.locator('.bar-label.repeated')).toHaveCount(2);
  expect(await position(page)).toBe(8);
  await expect(page.locator('#seek')).toHaveAttribute('max', '16');
  await page.locator('#seek').fill('15.5');
  await page.locator('#play').click();
  await expect(page.locator('#count-in')).toBeHidden();
  await expect(page.locator('#bar')).toHaveText('Takt 3 z 8');
  expect(await position(page)).toBeGreaterThanOrEqual(8);
  await page.locator('#play').click();
  await page.locator('#loop').click();
  await expect(page.locator('.bar-label.repeated')).toHaveCount(0);
  await expect(page.locator('#seek')).toHaveAttribute('max', '32');
  await page.locator('#loop').click();
  await open(page, score(1));
  await expect(page.locator('#title')).toHaveText('Próba głosu');
  await expect(page.locator('#loop')).toHaveAttribute('aria-pressed', 'false');
});

test('each sung loop plays the selected part and six metronome ticks before grading', async ({
  page,
}) => {
  await microphone(page);
  await page.addInitScript(() => {
    const starts: { hz: number; time: number }[] = [];
    const start = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (time = 0) {
      starts.push({ hz: this.frequency.value, time });
      start.call(this, time);
    };
    Object.assign(window, { starts });
  });
  await page.goto('/');
  const fragment =
    '<Measure><voice><TimeSig><sigN>6</sigN><sigD>8</sigD></TimeSig><Rest><durationType>quarter</durationType></Rest><Chord><durationType>half</durationType><Note><pitch>69</pitch></Note></Chord></voice></Measure>';
  const xml = score(2)
    .replaceAll('</Staff>', fragment + '</Staff>')
    .replace(
      '<pitch>69</pitch></Note></Chord></voice></Measure></Staff>',
      '<pitch>72</pitch></Note></Chord></voice></Measure></Staff>',
    );
  await open(page, xml);
  await expect(page.locator('#title')).toHaveText('Próba głosu');
  await page.locator('#parts button').last().click();
  await chooseLoop(page, 2, 2);
  await page.locator('#tempo').fill('120');
  await page.locator('#mic').click();
  await page.locator('#play').click();
  await expect(page.locator('#guide-tone')).toContainText('A4');
  await page.waitForFunction(() => document.querySelector('#pulse')?.textContent === '4 / 6');
  await expect(page.locator('.note[data-result]')).toHaveCount(0);
  await expect(page.locator('.chosen .note[data-beat="5"]')).toHaveAttribute('data-result', 'good');
  await expect(page.locator('#count-in')).toBeVisible();
  await page.waitForFunction(() => document.querySelector('#pulse')?.textContent === '2 / 6');
  expect(await position(page)).toBe(4);
  const starts = await page.evaluate(
    () => (window as unknown as { starts: { hz: number; time: number }[] }).starts,
  );
  const ticks = starts.filter((s) => s.hz > 1000);
  expect(ticks.length).toBeGreaterThanOrEqual(8);
  for (let i = 0; i < 6; i++) expect(ticks[i].time - ticks[0].time).toBeCloseTo(i * 0.25, 2);
  expect(ticks[6].time - ticks[0].time).toBeCloseTo(3, 2);
  expect(starts.filter((s) => s.hz === 440 && s.time > 0).length).toBeGreaterThanOrEqual(1);
  await page.locator('#play').click();
  await expect(page.locator('#count-in')).toBeHidden();
});

test('denied microphone leaves normal playback available', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      throw new DOMException('Denied', 'NotAllowedError');
    };
  });
  await page.goto('/');
  await page.locator('#mic').click();
  await page.locator('#play').click();
  await expect(page.locator('#toast')).toContainText('Brak zgody');
  await expect(page.locator('#mic')).toHaveAttribute('aria-checked', 'false');
  await page.locator('#play').click();
  await expect.poll(() => position(page)).toBeGreaterThan(0.1);
});
test('small screen supports choosing a part and navigating zoomed notation', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 740 });
  await page.goto('/');
  await page.locator('#settings').click();
  await page.getByRole('button', { name: 'Bas', exact: true }).click();
  await page.locator('[data-mix=solo]').click();
  await page.locator('#close').click();
  await expect(page.locator('#summary')).toContainText('Bas · Tylko mój głos');
  await page.locator('#more').click();
  await page.locator('#expand').click();
  await page.locator('#next').click();
  await expect(page.locator('.chosen .current')).toBeInViewport();
  await page.keyboard.press('Escape');
  await expect(page.locator('#settings')).toBeVisible();
  await chooseLoop(page, 2, 2);
  await expect(page.locator('#fragment')).toBeInViewport();
  await expect(page.locator('#bar')).toHaveText('Takt 2 z 8');
  await page.locator('#fragment').click();
  await expect(page.locator('#no-loop')).toBeInViewport();
  await page.locator('#no-loop').click();
  await expect(page.locator('#fragment-label')).toHaveText('Pętla');
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(375);
});
test('independent tabs keep separate scores, parts and tempos', async ({ context, page }) => {
  const other = await context.newPage();
  await Promise.all([page.goto('/'), other.goto('/')]);
  await open(other, score(2));
  await expect(other.locator('#title')).toHaveText('Próba głosu');
  await other.locator('#parts button').last().click();
  await other.locator('#tempo').fill('110');
  await expect(page.locator('#title')).toHaveText('Poranek');
  await expect(page.locator('#bpm')).toHaveText('80');
  await expect(page.locator('#parts button').first()).toHaveAttribute('aria-pressed', 'true');
});

const chord = (pitch: number) =>
  '<Chord><durationType>quarter</durationType><Note><pitch>' + pitch + '</pitch></Note></Chord>';
const fixture = (...bars: string[]) =>
  '<museScore><Score><Staff>' +
  bars.map((b) => '<Measure len="1/4"><voice>' + b + '</voice></Measure>').join('') +
  '</Staff></Score></museScore>';
const ending = (n: string, size: number) =>
  '<Spanner type="Volta"><Volta><endings>' +
  n +
  '</endings></Volta><next><location><measures>' +
  size +
  '</measures></location></next></Spanner>';
const marker = (name: string) => '<Marker><label>' + name + '</label></Marker>';
test('MSCZ signs control the cursor, seek, step, written clicks and loop boundaries', async ({
  page,
}) => {
  await page.goto('/');
  await open(
    page,
    fixture(
      chord(60),
      '<startRepeat/>' + marker('segno') + chord(62),
      ending('1,2', 2) + chord(64),
      chord(65) + '<endRepeat>3</endRepeat>',
      ending('3', 1) + chord(67),
      marker('coda') + chord(69),
      '<Jump><jumpTo>segno</jumpTo><playUntil>coda</playUntil><continueAt>codab</continueAt></Jump>' +
        chord(71),
      marker('codab') + chord(72),
    ),
  );
  const seek = page.locator('#seek');
  await expect(seek).toHaveAttribute('max', '15');
  await expect(page.locator('.note')).toHaveCount(8);
  await expect(page.locator('.direction').filter({ hasText: 'D.S. al Coda' })).toHaveCount(1);
  await seek.fill('7');
  await expect(page.locator('#bar')).toHaveText('Takt 2 z 8 · wykonanie 3/4');
  await page.locator('#next').click();
  await expect(page.locator('.current title')).toHaveText('G4');
  await seek.fill('11');
  await page.locator('#more').click();
  await expect(page.locator('.current title')).toHaveText('D4');
  await page.locator('.current .music').first().click();
  expect(await position(page)).toBe(11);
  await page.locator('#prev').click();
  await expect(page.locator('.current title')).toHaveText('H4');
  await seek.fill('14');
  await expect(page.locator('.current title')).toHaveText('C5');
  await page.locator('#follow').uncheck();
  await expect(seek).toHaveAttribute('max', '8');
  expect(await position(page)).toBe(7);
  await page.locator('#follow').check();
  await chooseLoop(page, 2, 5);
  await expect(seek).toHaveAttribute('min', '1');
  await expect(seek).toHaveAttribute('max', '9');
  await chooseLoop(page, 3, 5);
  await expect(seek).toHaveAttribute('max', '5');
  await expect(page.locator('#bar')).toHaveText('Takt 3 z 8');
  await page.locator('#loop').click();
  await expect(seek).toHaveAttribute('max', '15');
});

test('plain text D.C. al Fine, unresolved markers and measure copies', async ({ page }) => {
  await page.goto('/');
  await open(
    page,
    fixture(
      '<StaffText><text>Fine</text></StaffText>' + chord(60),
      chord(62) + '<SystemText><text>D.C. al Fine</text></SystemText>',
      chord(64),
      chord(65),
    ),
    false,
  );
  await expect(page.locator('#warnings')).toContainText('na podstawie tekstu');
  await expect(page.locator('#seek')).toHaveAttribute('max', '3');
  await page.locator('#seek').fill('3');
  await expect(page.locator('#bar')).toContainText('Takt 1 z 4');
  await open(page, fixture(chord(60), '<Jump><jumpTo>missing</jumpTo></Jump>' + chord(62)));
  await expect(page.locator('#warnings')).toContainText('Skok został pominięty');
  await open(
    page,
    fixture(
      chord(60),
      chord(62),
      '<MeasureRepeat><subtype>2</subtype></MeasureRepeat>',
      '',
      '<MeasureRepeat/>',
    ),
  );
  await expect(page.locator('#directions')).toBeHidden();
  await expect(page.locator('.note title')).toHaveText(['C4', 'D4', 'C4', 'D4', 'D4']);
  await open(
    page,
    fixture(
      chord(60),
      chord(62),
      chord(64),
      chord(65),
      '',
      '<measureRepeatCount>2</measureRepeatCount><MeasureRepeat><subtype>4</subtype></MeasureRepeat>',
      '',
      '',
    ),
  );
  await expect(page.locator('.note title')).toHaveText([
    'C4',
    'D4',
    'E4',
    'F4',
    'C4',
    'D4',
    'E4',
    'F4',
  ]);
});

test('a repeated single note gets a fresh grade without a second count-in', async ({ page }) => {
  await microphone(page);
  await page.goto('/');
  await open(
    page,
    fixture(
      '<TimeSig><sigN>1</sigN><sigD>4</sigD></TimeSig><startRepeat/>' +
        chord(69) +
        '<endRepeat>2</endRepeat>',
    ),
  );
  await expect(page.locator('#seek')).toHaveAttribute('max', '2');
  await page.locator('#tempo').fill('60');
  await page.locator('#mute').click();
  await page.locator('#mic').click();
  await page.locator('#play').click();
  await expect(page.locator('#count-in')).toBeVisible();
  await expect(page.locator('.note')).toHaveAttribute('data-result', 'good');
  await page.evaluate(() => {
    const sine = (window as unknown as { sine: OscillatorNode }).sine;
    const bar = document.querySelector('#bar')!;
    new MutationObserver(() => {
      if (bar.textContent?.includes('2/2')) sine.frequency.value = 392;
    }).observe(bar, { childList: true });
  });
  await expect(page.locator('.note')).toHaveAttribute('data-result', 'low');
  await expect(page.locator('#bar')).toContainText('2/2');
  await expect(page.locator('#count-in')).toBeHidden();
  await expect.poll(() => position(page)).toBe(2);
});

test('MuseScore line, page and section breaks survive reflow and a change of voice', async ({
  page,
}) => {
  await page.goto('/');
  const staff = (marks: string[]) =>
    '<Staff>' +
    marks
      .map(
        (kind) =>
          '<Measure>' +
          (kind ? '<LayoutBreak><subtype>' + kind + '</subtype></LayoutBreak>' : '') +
          '<voice>' +
          chord(60) +
          '</voice></Measure>',
      )
      .join('') +
    '</Staff>';
  await open(
    page,
    '<museScore><Score>' +
      staff(['', 'line', '', '', '', '', '']) +
      staff(['', '', '', 'page', '', 'section', '']) +
      '</Score></museScore>',
  );
  const rows = page.locator('.system svg');
  await expect(page.locator('#bar')).toHaveText('Takt 1 z 7');
  await page.locator('#parts button').last().click();
  await page.locator('#seek').fill('12');
  await page.locator('#more').click();
  await expect
    .poll(() => rows.evaluateAll((els) => els.map((e) => e.getAttribute('aria-label'))))
    .toEqual(['Takty 1–2', 'Takty 3–4', 'Takty 5–6', 'Takty 7–7']);
  await expect(page.locator('.chosen .current[data-beat="12"]')).toBeInViewport();
  await page.setViewportSize({ width: 375, height: 720 });
  await page.locator('#more').click();
  await expect(page.locator('.chosen .current[data-beat="12"]')).toBeInViewport();
  await expect(page.locator('#seek')).toHaveAttribute('max', '28');
});

test('inline meter changes preserve four-bar systems, low lyrics and repeat navigation', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1600, height: 1200 });
  await page.goto('/');
  const staff = (part: number) =>
    '<Staff>' +
    Array.from({ length: 12 }, (_, i) => {
      const time = i === 3 ? 2 : i === 5 ? 4 : 0;
      const mark = time ? '<TimeSig><sigN>' + time + '</sigN><sigD>4</sigD></TimeSig>' : '';
      const line = !part && i % 4 === 3 ? '<LayoutBreak><subtype>line</subtype></LayoutBreak>' : '';
      const note = chord(part === 1 && i === 3 ? 57 : 65).replace(
        '<Note>',
        '<Lyrics><text>la</text></Lyrics><Note>',
      );
      return (
        '<Measure>' +
        line +
        (!part && i === 3 ? '<endRepeat>2</endRepeat>' : '') +
        '<voice>' +
        mark +
        note +
        '</voice></Measure>'
      );
    }).join('') +
    '</Staff>';
  await open(page, '<museScore><Score>' + staff(0) + staff(1) + staff(2) + '</Score></museScore>');
  await expect(page.locator('#bar')).toContainText('z 12');
  const rows = page.locator('.system svg');
  await expect
    .poll(() => rows.evaluateAll((els) => els.map((e) => e.getAttribute('aria-label'))))
    .toEqual(['Takty 1–4', 'Takty 5–8', 'Takty 9–12']);
  await expect(page.locator('.meter[data-meter="2/4"][data-measure="4"]')).toHaveCount(3);
  await expect(page.locator('.meter[data-meter="4/4"][data-measure="6"]')).toHaveCount(3);
  await expect(page.locator('.meter')).toHaveCount(9);
  const alt = rows.first().locator('.staff').nth(1);
  const note = alt.locator('.note').last();
  const lyric = alt.locator('.lyric').last();
  const gap =
    (await lyric.evaluate((el) => Number(el.getAttribute('y')))) -
    (await note
      .locator('.music')
      .last()
      .evaluate((el) => Number(el.getAttribute('y'))));
  expect(gap).toBeGreaterThanOrEqual(20);
  await page.locator('#seek').fill('26');
  await expect(page.locator('#bar')).toContainText('Takt 4 z 12 · wykonanie 2/2');
  await page.locator('#next').click();
  await expect(page.locator('#bar')).toHaveText('Takt 5 z 12');
  await page.locator('#next').click();
  expect(await position(page)).toBe(30);
  await expect(page.locator('.chosen .current[data-beat="16"]')).toBeInViewport();
});

test('system locks reference both measure IDs and keep the interior on one line when it fits', async ({
  page,
}) => {
  await page.goto('/');
  const measures = ['a', 'b', 'c', 'd', 'e']
    .map((id) => '<Measure><eid>' + id + '</eid><voice>' + chord(62) + '</voice></Measure>')
    .join('');
  await open(
    page,
    '<museScore><Score><Staff>' +
      measures +
      '</Staff><SystemLocks><systemLock><startMeasure>b</startMeasure><endMeasure>d</endMeasure></systemLock></SystemLocks></Score></museScore>',
    false,
  );
  await expect(page.locator('.system')).toHaveCount(3);
  await expect(page.locator('.system svg').nth(1)).toHaveAttribute('aria-label', 'Takty 2–4');
});

test('optional personal score smoke test', async ({ page }) => {
  test.skip(
    !process.env.PSALM_145,
    'Set PSALM_145 to the local file path to include this private regression case.',
  );
  await page.goto('/');
  await page.locator('#file').setInputFiles(process.env.PSALM_145!);
  await expect(page.locator('#title')).toHaveText('Psalm 145');
  await expect(page.locator('#composer')).toHaveText('Paweł Bębenek');
  await expect(page.locator('#bar')).toHaveText('Takt 1 z 8');
  await expect(page.locator('#duration')).toHaveText('0:32');
  await expect(page.locator('.current title')).toHaveText('C5');
  await expect(page.locator('.lyric').first()).toHaveText('Nie');
  await page.locator('#parts button').last().click();
  await page.locator('#seek').fill('14');
  await expect(page.locator('.current title')).toHaveText('G2 / G3');
  await page.locator('#seek').fill('28');
  await expect(page.locator('.current title')).toHaveText('G2');
  await page.locator('#tempo').fill('240');
  await page.locator('#play').click();
  await expect.poll(() => position(page)).toBe(32);
  await expect(page.locator('#play')).toHaveAttribute('aria-label', 'Odtwórz');
});
