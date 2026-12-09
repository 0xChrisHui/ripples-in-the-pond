import assert from 'node:assert/strict';
import { setImmediate } from 'node:timers/promises';
import { test, type TestContext } from 'node:test';
import { PermanentMediaHealth, resolvePermanentMedia, type PermanentMediaOptions } from '..';

const REF = `ar://${'R'.repeat(43)}`;
const MIRROR = 'https://mirror.example/media';
const HEADERS = { 'content-type': 'audio/mpeg' };
const AUDIO = new TextEncoder().encode('sound');

type PendingRequest = {
  url: string;
  signal: AbortSignal;
  respond: (response: Response) => void;
};

function startRace(t: TestContext, options: Partial<PermanentMediaOptions> = {}) {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const requests: PendingRequest[] = [];
  const fetcher: typeof fetch = (input, init) => new Promise((respond, reject) => {
    const signal = init?.signal;
    assert.ok(signal);
    requests.push({ url: String(input), signal, respond });
    signal.addEventListener('abort', () => reject(signal.reason), { once: true });
  });
  const result = resolvePermanentMedia(REF, {
    kind: 'audio', validation: { level: 'compatibility' }, fetcher,
    mirrorBaseUrl: MIRROR, rounds: 1, health: new PermanentMediaHealth(), ...options,
  });
  assert.ok(requests[0].url.startsWith(`${MIRROR}/`));
  const advance = async (ms: number) => {
    await setImmediate();
    t.mock.timers.tick(ms);
    await setImmediate();
  };
  return { requests, result, advance };
}

function openMirrorBody(request: PendingRequest): ReadableStreamDefaultController<Uint8Array> {
  let body!: ReadableStreamDefaultController<Uint8Array>;
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      body = controller;
      request.signal.addEventListener('abort', () => body.error(request.signal.reason), { once: true });
    },
  });
  request.respond(new Response(stream, { headers: HEADERS }));
  return body;
}

test('镜像在首包窗口内收到响应头，正文慢速推进时不启动网关', async (t) => {
  const { requests, result, advance } = startRace(t);
  await advance(600);
  const body = openMirrorBody(requests[0]);
  await advance(1_400);
  assert.equal(requests.length, 1);
  body.enqueue(AUDIO);
  await advance(3_500);
  assert.equal(requests.length, 1);

  body.close();
  const media = await result;
  assert.equal(media.source, 'mirror');
  assert.equal(new TextDecoder().decode(media.bytes), 'sound');
  await advance(10_000);
  assert.equal(requests.length, 1);
});

test('镜像无响应头满 1200 毫秒时启动网关，镜像胜出后取消网关', async (t) => {
  const { requests, result, advance } = startRace(t);
  await advance(1_199);
  assert.equal(requests.length, 1);
  await advance(1);
  assert.equal(requests.length, 2);

  requests[0].respond(new Response(AUDIO, { headers: HEADERS }));
  assert.equal((await result).source, 'mirror');
  assert.equal(requests[1].signal.aborted, true);
});

for (const status of [403, 404, 429, 503]) {
  test(`镜像 HTTP ${status} 立即启动网关`, async (t) => {
    const { requests, result, advance } = startRace(t);
    requests[0].respond(new Response(null, { status }));
    await advance(0);
    assert.equal(requests.length, 2);
    requests[1].respond(new Response(AUDIO, { headers: HEADERS }));
    assert.equal((await result).source, 'ardrive');
  });
}

test('镜像正文连续 4000 毫秒没有新字节时启动网关，空块不会重置计时', async (t) => {
  const { requests, result, advance } = startRace(t);
  const body = openMirrorBody(requests[0]);
  await advance(1_000);
  body.enqueue(AUDIO);
  await advance(3_000);
  body.enqueue(new Uint8Array());
  await advance(999);
  assert.equal(requests.length, 1);
  await advance(1);
  assert.equal(requests.length, 2);

  requests[1].respond(new Response(AUDIO, { headers: HEADERS }));
  assert.equal((await result).source, 'ardrive');
  assert.equal(requests[0].signal.aborted, true);
});

test('收到响应头后没有首块正文时使用注入的停滞阈值', async (t) => {
  const { requests, result, advance } = startRace(t, { mirrorStallTimeoutMs: 500 });
  const body = openMirrorBody(requests[0]);
  await advance(499);
  assert.equal(requests.length, 1);
  await advance(1);
  assert.equal(requests.length, 2);

  body.enqueue(AUDIO);
  body.close();
  assert.equal((await result).source, 'mirror');
  assert.equal(requests[1].signal.aborted, true);
});

test('镜像正文读取报错时立即启动网关', async (t) => {
  const { requests, result, advance } = startRace(t);
  const body = openMirrorBody(requests[0]);
  await advance(0);
  body.error(new Error('连接中断'));
  await advance(0);
  assert.equal(requests.length, 2);
  requests[1].respond(new Response(AUDIO, { headers: HEADERS }));
  assert.equal((await result).source, 'ardrive');
});

test('镜像持续收到字节仍受总超时限制', async (t) => {
  const { requests, result, advance } = startRace(t, { mirrorTimeoutMs: 1_500 });
  const body = openMirrorBody(requests[0]);
  await advance(1_000);
  body.enqueue(AUDIO);
  await advance(499);
  assert.equal(requests.length, 1);
  await advance(1);
  assert.equal(requests.length, 2);
  assert.equal(requests[0].signal.aborted, true);
  requests[1].respond(new Response(AUDIO, { headers: HEADERS }));
  assert.equal((await result).source, 'ardrive');
});

test('取消进行中的镜像传输后不会再启动网关', async (t) => {
  const controller = new AbortController();
  const { requests, result, advance } = startRace(t, { signal: controller.signal });
  const body = openMirrorBody(requests[0]);
  body.enqueue(AUDIO);
  await advance(0);

  const cancelled = assert.rejects(result, { kind: 'aborted' });
  controller.abort();
  await cancelled;
  await advance(10_000);
  assert.equal(requests.length, 1);
  assert.equal(requests[0].signal.aborted, true);
});
