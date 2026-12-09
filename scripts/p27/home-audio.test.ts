import assert from 'node:assert/strict';
import test, { type TestContext } from 'node:test';
import { requestPlaybackFocus } from '../../src/components/player/playback-focus';
import { getTrackAudioSources } from '../../src/components/player/track-audio';
import { scheduleAudioPrewarm } from '../../src/features/home-pond/audio-prewarm';
import rows from '../../src/lib/music-catalog/data/tracks-source.json';
import proof from '../../src/lib/music-catalog/experience/audio-stream-proof.json';
import { exposeTrack } from '../../src/lib/track-contract';

const tracks = rows.map(row => exposeTrack({ ...row, audio_url: '' }));
const originalUrl = ({ path, sha256 }: (typeof proof.rows)[number]) => `${path}?v=${sha256}`;

test('首页 API 的 35 首原曲首选带哈希的同源副本，旧 audio_url 不影响候选', () => {
  assert.equal(tracks.length, 35);
  for (const track of tracks) {
    const row = proof.rows.find(row => row.trackId === track.id);
    assert.ok(row);
    const sources = getTrackAudioSources(track);
    assert.equal(sources[0], originalUrl(row));
    for (const audio_url of ['', '/tracks/old.mp3', 'https://legacy.example/audio.mp3']) {
      assert.deepEqual(getTrackAudioSources({ ...track, audio_url }), sources);
    }
  }
});

test('非原曲保留永久网关或原有直链，错误的永久引用不能命中原曲副本', () => {
  const track = tracks[0];
  const other = { ...track, id: '非原曲' };
  assert.deepEqual(getTrackAudioSources(other), track.audio_gateway_urls);
  assert.deepEqual(getTrackAudioSources({ ...other, arweave_url: null, audio_gateway_urls: [], audio_url: '/legacy.mp3' }), ['/legacy.mp3']);
  assert.deepEqual(getTrackAudioSources({ ...track, id: tracks[1].id }), track.audio_gateway_urls);
});

test('旧缓存把 arweave.net 列首或只列这一家时，仍有其他网关先发', () => {
  const track = tracks[0];
  const direct = track.audio_gateway_urls.find(url => new URL(url).hostname === 'arweave.net');
  assert.ok(direct);
  for (const audio_gateway_urls of [[direct, ...track.audio_gateway_urls], [direct], [direct, direct]]) {
    const cached = { ...track, audio_url: direct, audio_gateway_urls };
    const original = getTrackAudioSources(cached);
    const other = getTrackAudioSources({ ...cached, id: '非原曲' });
    assert.equal(original[0], originalUrl(proof.rows[0]));
    for (const gateways of [original.slice(1), other]) {
      assert.notEqual(new URL(gateways[0]).hostname, 'arweave.net');
      assert.ok(gateways.includes(direct));
    }
  }
});

const origin = 'https://pond.example';
function browserIdle(t: TestContext) {
  let idle: (() => void) | undefined;
  const window = {
    location: new URL(origin),
    requestIdleCallback(callback: () => void) { idle = callback; return 1; },
    cancelIdleCallback() { idle = undefined; },
  };
  const document = Object.assign(new EventTarget(), { hidden: false });
  for (const [name, value] of Object.entries({ window, document, location: window.location })) {
    const original = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { configurable: true, value });
    t.after(() => {
      if (original) Object.defineProperty(globalThis, name, original);
      else Reflect.deleteProperty(globalThis, name);
    });
  }
  return () => idle?.();
}

test('预取至多四首去重的同源首选，使用原有音频范围', async t => {
  const start = browserIdle(t);
  const urls: string[] = [];
  t.mock.method(globalThis, 'fetch', async (input: RequestInfo | URL, init: RequestInit) => {
    urls.push(String(input));
    assert.equal(new Headers(init.headers).get('Range'), 'bytes=0-307199');
    return new Response(new Uint8Array([1]), { status: 206 });
  });
  const external = { ...tracks[0], id: '外部曲目' };
  const cancel = scheduleAudioPrewarm([external, tracks[0], ...tracks]);
  try {
    start();
    await new Promise<void>(resolve => setImmediate(resolve));
    assert.deepEqual(urls, proof.rows.slice(0, 4).map(row => origin + originalUrl(row)));
  } finally {
    cancel();
  }
});

test('点播前取消待开始的预取，点播时中止在途请求和剩余队列', async t => {
  const start = browserIdle(t);
  const signals: AbortSignal[] = [];
  let aborted = 0;
  t.mock.method(globalThis, 'fetch', (_input: RequestInfo | URL, { signal }: RequestInit) => {
    assert.ok(signal);
    signals.push(signal);
    return new Promise<Response>((_, reject) => {
      signal.addEventListener('abort', () => { aborted++; reject(signal.reason); }, { once: true });
    });
  });

  const cancelPending = scheduleAudioPrewarm(tracks);
  try {
    requestPlaybackFocus({});
    start();
    assert.equal(signals.length, 0);
  } finally {
    cancelPending();
  }

  const cancelActive = scheduleAudioPrewarm(tracks);
  try {
    start();
    assert.equal(signals.length, 2);
    requestPlaybackFocus({});
    assert.equal(aborted, 2);
    assert.ok(signals.every(signal => signal.aborted));
    await new Promise<void>(resolve => setImmediate(resolve));
    assert.equal(signals.length, 2);
  } finally {
    cancelActive();
  }
});
