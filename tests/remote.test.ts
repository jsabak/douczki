import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAX_BYTES } from '../src/score.ts';
import { readScoreBytes, scoreUrl, rehearsalLink } from '../src/remote.ts';

test('only HTTPS score URLs without embedded credentials can be shared or opened', () => {
  for (const bad of [
    '',
    '/file',
    'http://example.org/a',
    'file:///a',
    'data:,text',
    'javascript:1',
    'https://a:b@example.org/',
  ])
    assert.throws(() => scoreUrl(bad), /HTTPS/);
  const url = scoreUrl('https://example.org/Łąka a.mscz?x=1+2&x=%2B#here');
  const link = new URL(rehearsalLink('https://app.example/path/?other=secret#old', url));
  assert.equal(link.pathname, '/path/');
  assert.deepEqual(
    [...link.searchParams],
    [['url', 'https://example.org/%C5%81%C4%85ka%20a.mscz?x=1+2&x=%2B']],
  );
  assert.equal(link.hash, '');
});

test('remote imports bound the declared and streamed size independently', async () => {
  await assert.rejects(
    readScoreBytes(new Response('x', { headers: { 'content-length': String(MAX_BYTES + 1) } })),
    /16 MB/,
  );
  const bytes = new Uint8Array(MAX_BYTES);
  const body = new ReadableStream({
    start(controller) {
      controller.enqueue(bytes);
      controller.enqueue(Uint8Array.of(1));
      controller.close();
    },
  });
  await assert.rejects(readScoreBytes(new Response(body)), /16 MB/);
});
