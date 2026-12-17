import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import { buildPutArguments, redactBlobSecrets } from '../p15-h/edge/vercel-blob';
import type { Asset } from './sync/assets';
import { coverMime, freshUrl, unsafeSvg } from './sync/media';
import { assertUploadTarget, parseOptions } from './sync/options';
import { poolAssets } from './sync/pool';
import { syncAssets } from './sync/run';

const audio = Buffer.from('ID3');
const asset: Asset = {
  id: 'a'.repeat(43), kind: 'audio', bytes: audio.length, references: ['Score 10#1/base'],
  sha256: createHash('sha256').update(audio).digest('hex'),
};
const json: Asset = { id: 'b'.repeat(43), kind: 'json', bytes: null, references: ['Score 10#1/events'] };

test('解析参数、确定公开源并拒绝无效路径', () => {
  const defaults = parseOptions([], { NEXT_PUBLIC_MEDIA_MIRROR_BASE_URL: 'https://pond-ripple.xyz/media' });
  assert.deepEqual(defaults, {
    apply: false, pool: false, coverLimit: undefined, includeJson: false, report: undefined,
    blobBase: 'https://snyugncezabohwf6.public.blob.vercel-storage.com/media',
  });
  const env = {
    MEDIA_BLOB_ORIGIN: 'https://store1.public.blob.vercel-storage.com',
    NEXT_PUBLIC_MEDIA_MIRROR_BASE_URL: 'https://store2.public.blob.vercel-storage.com/media',
  };
  assert.match(parseOptions([], env).blobBase, /store1/);
  assert.match(parseOptions([], { ...env, MEDIA_BLOB_ORIGIN: '' }).blobBase, /store2/);
  assert.deepEqual(parseOptions([
    '--apply', '--include-json', '--report', 'summary.json',
    '--blob-base', 'https://store3.public.blob.vercel-storage.com/media/',
  ], env), {
    apply: true, pool: false, coverLimit: undefined, includeJson: true, report: 'summary.json',
    blobBase: 'https://store3.public.blob.vercel-storage.com/media',
  });
  assert.equal(parseOptions(['--pool', '--cover-limit', '200'], env).coverLimit, 200);
  assert.equal(parseOptions(['--pool', '--cover-limit', '0'], env).coverLimit, 0);
  for (const args of [['--cover-limit', '-1'], ['--cover-limit', 'x'], ['--unknown'], ['--report'], ['--apply=false'],
    ['--blob-base', 'https://pond-ripple.xyz/media']]) {
    assert.throws(() => parseOptions(args, env));
  }
});

test('素材池包含底曲、33 个音效和封面，按 txid 去重，缺底曲身份即失败', () => {
  const track = { week: 1, base_ar_tx_id: 'd'.repeat(43), base_bytes: 3, base_sha256: null };
  const cover = { ar_tx_id: 'e'.repeat(43) };
  const assets = poolAssets([track, { ...track, week: 2 }], [cover, cover]);
  assert.equal(assets.length, 1 + 33 + 1);
  assert.equal(assets.filter(item => item.kind === 'image').length, 1);
  assert.throws(() => poolAssets([{ ...track, base_ar_tx_id: null }], []), /No\.1 底曲/);
});

test('查询参数保留已有值并在每次请求换新', () => {
  const source = 'https://pond-ripple.xyz/media/example?keep=1&r=old';
  const first = new URL(freshUrl(source));
  const second = new URL(freshUrl(source));
  assert.equal(first.searchParams.get('keep'), '1');
  assert.match(first.searchParams.get('r') ?? '', /^[\da-f-]{36}$/);
  assert.notEqual(first.searchParams.get('r'), second.searchParams.get('r'));
});

test('识别 SVG、JPEG、PNG，拒绝未知格式', () => {
  assert.equal(coverMime(Buffer.from('\ufeff<?xml version="1.0"?><!-- note -->\n<svg />')), 'image/svg+xml');
  assert.equal(coverMime(Buffer.from('ffd8ffe0', 'hex')), 'image/jpeg');
  assert.equal(coverMime(Buffer.from('89504e470d0a1a0a', 'hex')), 'image/png');
  assert.equal(coverMime(Buffer.from('<html><svg/></html>')), null);
  assert.equal(coverMime(Buffer.from('89504e47', 'hex')), null);
});

test('SVG 扫描拒绝脚本、事件属性、foreignObject 和脚本 URL', () => {
  for (const payload of [
    '<SCRIPT/>', '<svg:script/>', '<g onload = "run()"/>', '<foreignObject/>',
    '<a href="JaVaScRiPt:run()"/>', '<a href="java&#x73;cript&#58;run()"/>',
    '<a href="java&#9;script:run()"/>', '<?xml-stylesheet href="external"?>',
  ]) {
    assert.equal(unsafeSvg(Buffer.from(`<svg>${payload}</svg>`)), true, payload);
  }
  assert.equal(unsafeSvg(Buffer.from('<svg><rect fill="red"/></svg>')), false);
});

test('CLI 使用固定路径且无覆盖参数，凭据必须指向检查的存储', () => {
  const args = buildPutArguments(['vc.js'], [], 'cover', `media/${asset.id}`, 'image/png');
  assert.deepEqual(args.slice(-7), ['--pathname', `media/${asset.id}`, '--access', 'public',
    '--content-type', 'image/png', '--non-interactive']);
  assert.ok(!args.includes('--force') && !args.includes('--add-random-suffix'));
  const base = parseOptions([], {}).blobBase;
  assert.doesNotThrow(() => assertUploadTarget(base, {
    VERCEL_OIDC_TOKEN: 'private-oidc', BLOB_STORE_ID: 'store_SnYugNCEZabOhWF6',
  }));
  assert.doesNotThrow(() => assertUploadTarget(base, {
    BLOB_READ_WRITE_TOKEN: 'vercel_blob_rw_SnYugNCEZabOhWF6_private',
  }));
  assert.throws(() => assertUploadTarget(base, { BLOB_READ_WRITE_TOKEN: 'vercel_blob_rw_other_private' }));
  assert.equal(redactBlobSecrets('first second first', ['first', undefined, 'second']),
    '[redacted] [redacted] [redacted]');
});

test('dry-run 只做带随机参数的 HEAD，按缺口计数并区分未知字节', async () => {
  const present = { ...asset, id: 'c'.repeat(43) };
  const fetcher: typeof fetch = async (input, init) => {
    const url = new URL(String(input));
    assert.equal(init?.method, 'HEAD');
    assert.ok(url.searchParams.has('r'));
    return new Response(null, { status: url.pathname.endsWith(present.id) ? 200 : 404 });
  };
  const opts = parseOptions([], {});
  const first = await syncAssets([asset, json, present], opts, fetcher);
  assert.equal(first.exitCode, 1);
  assert.deepEqual(first.summary, {
    checked: 2, excludedJson: 1, missing: 1, knownMissingBytes: 3,
    unknownMissingSizes: 0, uploaded: 0, failed: 0,
  });
  const second = await syncAssets([asset, json, present], { ...opts, includeJson: true }, fetcher);
  assert.equal(second.summary.missing, 2);
  assert.equal(second.summary.unknownMissingSizes, 1);
  assert.equal((await syncAssets([present], opts, fetcher)).exitCode, 0);
});

test('apply 先比对两网关，再次 HEAD 后上传，最后回读两处', async () => {
  const opts = parseOptions(['--apply'], {});
  const requests: string[] = [];
  const nonces = new Set<string>();
  const fetcher: typeof fetch = async (input, init) => {
    const url = new URL(String(input));
    const nonce = url.searchParams.get('r');
    if (nonce) nonces.add(nonce);
    if (init?.method === 'HEAD') {
      requests.push('HEAD');
      return new Response(null, { status: 404 });
    }
    requests.push(url.hostname);
    return new Response(new Uint8Array(audio), { headers: { 'Content-Type': 'audio/mpeg' } });
  };
  const report = await syncAssets([asset], opts, fetcher, async (item, bytes, mime) => {
    requests.push('put');
    assert.equal(item.id, asset.id);
    assert.deepEqual(bytes, audio);
    assert.equal(mime, 'audio/mpeg');
  });
  assert.deepEqual(requests, [
    'HEAD', 'ardrive.net', 'arweave.tokyo', 'HEAD', 'put',
    new URL(opts.blobBase).hostname, 'pond-ripple.xyz',
  ]);
  assert.equal(nonces.size, 4);
  assert.equal(report.exitCode, 0);
  assert.equal(report.summary.uploaded, 1);
});

test('apply 拒绝字节不一致、异常 HEAD，并跳过复查时已存在的对象', async () => {
  const opts = parseOptions(['--apply'], {});
  const noPut = async () => assert.fail('不应上传');
  const unknownHash = { ...asset, sha256: undefined };
  const mismatch = await syncAssets([unknownHash], opts, async (input, init) =>
    init?.method === 'HEAD' ? new Response(null, { status: 404 })
      : new Response(String(input).includes('ardrive') ? 'ID3' : 'BAD'), noPut);
  assert.equal(mismatch.exitCode, 1);
  assert.match(mismatch.results[0].error ?? '', /字节不一致/);
  const unavailable = await syncAssets([asset], opts, async () =>
    new Response(null, { status: 503 }), noPut);
  assert.equal(unavailable.exitCode, 1);
  assert.equal(unavailable.summary.missing, 0);

  let headCount = 0;
  const appeared = await syncAssets([asset], opts, async (_, init) =>
    init?.method === 'HEAD' ? new Response(null, { status: ++headCount === 1 ? 404 : 200 })
      : new Response('ID3'), noPut);
  assert.equal(appeared.exitCode, 0);
  assert.equal(appeared.results[0].status, 'present');
});

test('回读同长度但哈希错误时，报告失败和已上传状态', async () => {
  const opts = parseOptions(['--apply'], {});
  const report = await syncAssets([asset], opts, async (input, init) => {
    if (init?.method === 'HEAD') return new Response(null, { status: 404 });
    return new Response(String(input).includes('pond-ripple.xyz') ? 'BAD' : 'ID3', {
      headers: { 'Content-Type': 'audio/mpeg' },
    });
  }, async () => undefined);
  assert.equal(report.exitCode, 1);
  assert.match(report.results[0].error ?? '', /回读（已上传）：官网：SHA-256/);
});

test('HEAD 连接故障重试时使用新的随机参数', async () => {
  const nonces: Array<string | null> = [];
  const report = await syncAssets([asset], parseOptions([], {}), async input => {
    nonces.push(new URL(String(input)).searchParams.get('r'));
    if (nonces.length === 1) throw new TypeError('连接临时失败');
    return new Response(null, { status: 200 });
  });
  assert.equal(report.exitCode, 0);
  assert.equal(nonces.length, 2);
  assert.notEqual(nonces[0], nonces[1]);
});
