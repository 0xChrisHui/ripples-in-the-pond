import assert from 'node:assert/strict';
import test from 'node:test';
import { buildTargets, makePayload, measure, summarize, run, toRows } from './probe.mjs';

const api = 'https://api.globalping.io/v1/measurements';
const reply = body => Response.json(body);

test('官网音频使用分离的哈希查询参数和 Range，网关对照使用同一首原曲', () => {
  const targets = buildTargets();
  const site = targets.filter(target => target.host === 'pond-ripple.xyz');
  assert.deepEqual(site.map(target => target.path.split('?')[0]), [
    '/tracks/No.1.mp3', '/media/M-NM7NGjnakWHaNE8Su3LLO5qAGckpNeVX3weToIqIQ', '/', '/api/ping',
  ]);
  const payload = makePayload(site[0]);
  assert.equal(payload.type, 'http');
  assert.equal(payload.limit, 8);
  assert.deepEqual(payload.locations, [{ country: 'CN' }]);
  const request = payload.measurementOptions.request;
  assert.equal(request.path, '/tracks/No.1.mp3');
  assert.match(request.query, /^v=[a-f0-9]{64}$/);
  assert.equal(request.method, 'GET');
  assert.equal(request.headers.Range, 'bytes=0-307199');
  assert.equal(makePayload(site[2]).measurementOptions.request.headers, undefined);
  assert.equal(targets.at(-1).path, '/K0NAVlE00l6RhefjO7lZKqrG_HTSM9DglDhCC7UnhIo');
  const comparisons = buildTargets(true);
  assert.deepEqual(comparisons.map(target => target.host), ['ardrive.net', 'arweave.tokyo', 'arweave.net']);
  assert.equal(new Set(comparisons.map(target => target.path)).size, 1);
  assert.match(comparisons[0].path, /^\/[\w-]{43}$/);
});

test('保留失败探针和零毫秒，香港比例按已解析样本计算', () => {
  const rows = toRows([
    { probe: { city: '北京', network: '电信' }, result: { resolvedAddress: '43.162.216.205',
      statusCode: 206, timings: { dns: 0, tcp: 10, tls: 20, firstByte: 40, total: 90 },
      headers: { 'X-Cache-Status': 'HIT', 'Content-Range': 'bytes 0-307199/2846656' } } },
    { probe: { city: '深圳' }, result: { resolvedAddress: '216.150.1.2', statusCode: 206,
      timings: { firstByte: 100 } } },
    { probe: { city: '长沙' }, result: { status: 'failed', resolvedAddress: '157.240.1.2',
      rawOutput: 'TCP timeout', timings: { dns: 12 } } },
    { probe: { city: '广州' }, result: { status: 'failed', rawOutput: 'DNS timeout' } },
  ]);
  assert.equal(rows[0].network, '电信');
  assert.equal(rows[0].dnsMs, 0);
  assert.equal(rows[0].cacheStatus, 'HIT');
  assert.equal(rows[0].contentRange, 'bytes 0-307199/2846656');
  assert.equal(rows[1].route, 'Vercel');
  assert.equal(rows[2].error, 'TCP timeout');
  assert.equal(rows[3].firstByteMs, null);
  assert.deepEqual(summarize(rows), {
    samples: 4, resolved: 3, hongKong: 1, hongKongRatio: 1 / 3,
    httpResponses: 2, firstByteSamples: 2, medianFirstByteMs: 70,
  });
  assert.equal(summarize([]).hongKongRatio, null);
});

test('只创建一次，按间隔轮询并保留测量编号', async () => {
  const calls = [];
  const waits = [];
  const responses = [reply({ id: 'sample', probesCount: 2 }),
    Response.json({ status: 'in-progress' }, { headers: { ETag: 'test-etag' } }),
    new Response(null, { status: 304 }), reply({ status: 'finished', results: [] })];
  const measurement = await measure(buildTargets()[0], {
    fetcher: async (url, options) => { calls.push([url, options]); return responses.shift(); },
    pause: async time => { waits.push(time); },
  });
  assert.deepEqual(calls.map(([url, options]) => [url, options.method]), [
    [api, 'POST'], [`${api}/sample`, 'GET'], [`${api}/sample`, 'GET'], [`${api}/sample`, 'GET'],
  ]);
  assert.equal(calls[2][1].headers['If-None-Match'], 'test-etag');
  assert.deepEqual(waits, [1000, 1000, 1000]);
  assert.equal(measurement.id, 'sample');
  assert.equal(measurement.assigned, 2);
});

test('短限流按 Retry-After 重试一次，长限流停止并标记余下目标', async () => {
  const waits = [];
  const notices = [];
  const responses = [new Response('', { status: 429, headers: { 'Retry-After': '2' } }),
    new Response('', { status: 429, headers: { 'X-RateLimit-Reset': '3600' } })];
  const report = await run(buildTargets(), {
    fetcher: async () => { assert.ok(responses.length); return responses.shift(); },
    pause: async time => { waits.push(time); }, notify: message => notices.push(message),
  });
  assert.deepEqual(waits, [2000]);
  assert.match(notices[0], /429.*2/);
  assert.match(report.targets[0].error, /429.*3600/);
  assert.ok(report.targets.slice(1).every(target => target.status === 'skipped'));
});
