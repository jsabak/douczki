import { test, expect, type Page } from '@playwright/test';
import { zipSync, strToU8 } from 'fflate';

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

test('real Web Audio input at 440 Hz grades A, B and G and releases the track', async ({
  page,
}) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      const ctx = new AudioContext(),
        dest = ctx.createMediaStreamDestination(),
        sine = ctx.createOscillator();
      sine.frequency.value = 440;
      sine.connect(dest);
      sine.start();
      await ctx.resume();
      Object.assign(window, { track: dest.stream.getAudioTracks()[0] });
      return dest.stream;
    };
  });
  await page.goto('/');
  await open(page, score(1));
  await expect(page.locator('#title')).toHaveText('Próba głosu');
  await page.locator('#mic').click();
  expect(await page.evaluate(() => 'track' in window)).toBe(false);
  await page.locator('#mute').click();
  await page.locator('#play').click();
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
