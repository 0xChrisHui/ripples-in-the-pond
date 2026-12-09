import '../_env';
import { readPublishedAssets, type Asset } from './sync/assets';
import { WALLET_RECIPE_GATEWAYS } from '../../src/lib/wallet-recipe/gateways';

const MIRROR = 'https://pond-ripple.xyz/media';
const MAX_OBJECTS = 200;
const CONCURRENCY = 3;

async function probe(url: string, method: 'HEAD' | 'GET', redirect: RequestRedirect = 'error') {
  const headers = new Headers({ 'Accept-Encoding': 'identity' });
  if (method === 'GET') headers.set('Range', 'bytes=0-0');
  try {
    const response = await fetch(url, { method, headers, redirect, signal: AbortSignal.timeout(12_000) });
    const { status, headers: h } = response;
    await response.body?.cancel();
    return { status, type: h.get('content-type'), length: h.get('content-length'),
      range: h.get('content-range'), server: h.get('server') };
  } catch { return { status: null, type: null, length: null, range: null, server: null }; }
}

async function probeAsset(asset: Asset) {
  const url = `${MIRROR}/${asset.id}`;
  const head = await probe(url, 'HEAD');
  const range = await probe(url, 'GET');
  let original = null;
  if (!asset.bytes && head.status === 404 && range.status === 404) {
    for (const gateway of WALLET_RECIPE_GATEWAYS) {
      const origin = `${gateway}/${asset.id}`;
      for (const method of ['HEAD', 'GET'] as const) {
        const result = await probe(origin, method, 'follow');
        const total = Number(result.status === 200 ? result.length : result.range?.match(/^bytes 0-0\/(\d+)$/)?.[1]);
        const mime = result.type?.split(';')[0].trim();
        if (Number.isSafeInteger(total) && total > 0 && (mime?.startsWith(`${asset.kind}/`) ||
          (asset.kind === 'json' && ['application/json', 'text/json', 'text/plain'].includes(mime ?? '')))) {
          original = { bytes: total, mime, gateway };
          break;
        }
      }
      if (original) break;
    }
  }
  return { ...asset, head, range, original };
}

async function main() {
  const { inventory, objects } = await readPublishedAssets();
  if (!objects.length || objects.length > MAX_OBJECTS) throw new Error(`对象数量 ${objects.length} 超出核查范围 1–${MAX_OBJECTS}`);
  const results = [];
  for (let offset = 0; offset < objects.length; offset += CONCURRENCY) {
    results.push(...await Promise.all(objects.slice(offset, offset + CONCURRENCY).map(probeAsset)));
  }
  console.log(JSON.stringify({ ...inventory, completedAt: new Date().toISOString(), assets: results }));
}

void main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : '资源核查失败');
  process.exitCode = 1;
});
