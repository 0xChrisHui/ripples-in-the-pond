import { readFileSync } from 'node:fs';
import { isIP } from 'node:net';
import { setTimeout as wait } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';

const api = 'https://api.globalping.io/v1/measurements';
const host = 'pond-ripple.xyz';
const limit = 8;
const trackPath = '/tracks/No.1.mp3';
const mediaPath = '/media/M-NM7NGjnakWHaNE8Su3LLO5qAGckpNeVX3weToIqIQ';
const coverPath = '/K0NAVlE00l6RhefjO7lZKqrG_HTSM9DglDhCC7UnhIo';
const range = 'bytes=0-307199';
const proofUrl = new URL('../../src/lib/music-catalog/experience/audio-stream-proof.json', import.meta.url);

export function buildTargets(compare = false) {
  const proof = JSON.parse(readFileSync(proofUrl, 'utf8'));
  const track = proof.rows.find(row => row.path === trackPath);
  if (!track || !/^[a-f0-9]{64}$/.test(track.sha256) || !/^ar:\/\/[\w-]{43}$/.test(track.ref)) {
    throw new Error('播放证据缺少 No.1.mp3 的 SHA-256 或 Arweave 引用');
  }
  if (compare) {
    return ['ardrive.net', 'arweave.tokyo', 'arweave.net'].map(gateway => ({
      name: gateway, host: gateway, path: `/${track.ref.slice(5)}`, range,
    }));
  }
  return [
    { name: '原曲 No.1', host, path: `${trackPath}?v=${track.sha256}`, range },
    { name: 'Score #1 音频镜像', host, path: mediaPath, range },
    { name: '首页', host, path: '/' },
    { name: '存活检查', host, path: '/api/ping' },
    { name: 'Score #1 封面', host: 'arweave.net', path: coverPath },
  ];
}

export function makePayload(target) {
  const [path, query] = target.path.split('?');
  const request = { method: 'GET', path };
  if (query) request.query = query;
  if (target.range) request.headers = { Range: target.range };
  return {
    type: 'http', target: target.host, locations: [{ country: 'CN' }], limit,
    measurementOptions: { protocol: 'HTTPS', request },
  };
}

function readHeader(headers, name) {
  const value = Object.entries(headers ?? {}).find(([key]) => key.toLowerCase() === name)?.[1];
  return Array.isArray(value) ? value.join(', ') : value ?? null;
}

export function toRows(results) {
  return results.map(({ probe, result }) => {
    const ip = isIP(result?.resolvedAddress ?? '') ? result.resolvedAddress : null;
    let route = ip ? '其他' : null;
    if (ip === '43.162.216.205') route = '香港';
    if (ip?.startsWith('216.150.')) route = 'Vercel';
    const timings = result?.timings ?? {};
    const statusCode = result?.statusCode >= 100 ? result.statusCode : null;
    return {
      city: probe?.city ?? null, network: probe?.network ?? null, asn: probe?.asn ?? null,
      ip, route, probeStatus: result?.status ?? null, statusCode,
      dnsMs: timings.dns ?? null, tcpMs: timings.tcp ?? null, tlsMs: timings.tls ?? null,
      firstByteMs: timings.firstByte ?? null, totalMs: timings.total ?? null,
      cacheStatus: readHeader(result?.headers, 'x-cache-status'),
      contentRange: readHeader(result?.headers, 'content-range'),
      contentType: readHeader(result?.headers, 'content-type'),
      location: readHeader(result?.headers, 'location'),
      error: result?.status === 'failed' ? result.rawOutput?.trim().slice(0, 250) ?? null : null,
    };
  });
}

export function summarize(rows) {
  const resolved = rows.filter(row => row.ip).length;
  const hongKong = rows.filter(row => row.route === '香港').length;
  const responses = rows.filter(row => row.statusCode !== null);
  const times = responses.map(row => row.firstByteMs).filter(Number.isFinite).sort((a, b) => a - b);
  const middle = Math.floor(times.length / 2);
  const median = times.length % 2 ? times[middle] : (times[middle - 1] + times[middle]) / 2;
  return {
    samples: rows.length, resolved, hongKong, hongKongRatio: resolved ? hongKong / resolved : null,
    httpResponses: responses.length, firstByteSamples: times.length,
    medianFirstByteMs: times.length ? median : null,
  };
}

function retryDelay(headers) {
  const retryAfter = headers.get('retry-after');
  const seconds = retryAfter ?? headers.get('x-ratelimit-reset');
  if (seconds !== null && /^\d+$/.test(seconds)) return Math.max(1000, Number(seconds) * 1000);
  const date = retryAfter && Date.parse(retryAfter);
  return date ? Math.max(1000, date - Date.now()) : 2000;
}

async function requestApi(url, options, { fetcher, pause, notify }) {
  for (let attempt = 0; ; attempt++) {
    const response = await fetcher(url, {
      ...options, redirect: 'error', signal: AbortSignal.timeout(12_000),
      headers: { 'User-Agent': 'ripples-in-the-pond-p27/1.0', ...options.headers },
    });
    if (response.ok || response.status === 304) return response;
    if (response.status !== 429) {
      const body = await response.json().catch(() => null);
      throw new Error(`Globalping HTTP ${response.status}${body?.error?.message ? ` ${body.error.message}` : ''}`);
    }
    const delay = retryDelay(response.headers);
    const message = `Globalping 429，建议等待 ${Math.ceil(delay / 1000)} 秒`;
    await response.body?.cancel();
    if (attempt || delay > 15_000) throw new Error(message);
    notify(`${message}，稍后只重试一次`);
    await pause(delay);
  }
}

export async function measure(target, { fetcher = fetch, pause = wait, notify = console.warn } = {}) {
  const io = { fetcher, pause, notify };
  const created = await requestApi(api, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(makePayload(target)),
  }, io);
  const { id, probesCount: assigned } = await created.json();
  if (typeof id !== 'string' || !/^[\w-]+$/.test(id)) throw new Error('Globalping 未返回有效测量编号');
  const url = `${api}/${id}`;
  let etag;
  try {
    for (let poll = 0; poll < 12; poll++) {
      await pause(1000);
      const response = await requestApi(url, { method: 'GET', headers: etag ? { 'If-None-Match': etag } : {} }, io);
      if (response.status === 304) continue;
      etag = response.headers.get('etag');
      const measurement = await response.json();
      if (measurement.status === 'in-progress') continue;
      if (measurement.status !== 'finished' || !Array.isArray(measurement.results)) {
        throw new Error('Globalping 未返回可用的测量结果');
      }
      const rows = toRows(measurement.results);
      return { id, url, assigned, quotaRemaining: created.headers.get('x-ratelimit-remaining'),
        status: measurement.status, rows, summary: summarize(rows) };
    }
    throw new Error('Globalping 轮询达到上限，稍后可按测量编号查询');
  } catch (error) {
    throw new Error(error.message, { cause: { id, url, assigned } });
  }
}

export async function run(targets, io) {
  const startedAt = new Date().toISOString();
  const measurements = [];
  let stopped = false;
  for (const target of targets) {
    if (stopped) {
      measurements.push({ ...target, status: 'skipped', error: '上一目标的 Globalping 调用未完成' });
      continue;
    }
    try {
      measurements.push({ ...target, ...await measure(target, io) });
    } catch (error) {
      const { id, url, assigned } = error.cause ?? {};
      const detail = [error.message, error.cause?.code].filter(Boolean).join(' ');
      measurements.push({ ...target, id, url, assigned, status: 'error', error: detail });
      stopped = true;
    }
  }
  const site = measurements.filter(measurement => measurement.host === host);
  return {
    startedAt, finishedAt: new Date().toISOString(), probesRequestedPerTarget: limit,
    targets: measurements,
    siteSummary: site.length ? summarize(site.flatMap(measurement => measurement.rows ?? [])) : null,
  };
}

async function main(args) {
  const usage = '用法：node scripts/p27/probe.mjs [--compare]\n默认拨测官网四个入口和 Score #1 封面，--compare 只拨测三个原曲网关。';
  if (args.length === 1 && args[0] === '--help') return console.log(usage);
  if (args.length > 1 || (args.length === 1 && args[0] !== '--compare')) throw new Error(usage);
  const report = await run(buildTargets(args[0] === '--compare'));
  console.log(JSON.stringify(report, null, 2));
  if (report.targets.some(target => target.status !== 'finished' || !target.rows.length)) process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
