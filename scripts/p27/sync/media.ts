import { createHash, randomUUID } from 'node:crypto';
import { AttemptError, readBounded } from '../../../src/features/permanent-media/response-validation';
import { WALLET_RECIPE_GATEWAYS } from '../../../src/lib/wallet-recipe/gateways';
import type { Asset } from './assets';

const JPEG = Buffer.from([0xff, 0xd8, 0xff]);
const PNG = Buffer.from('89504e470d0a1a0a', 'hex');
const MAX_BYTES = 64 * 1024 * 1024;
const XML_PREFIX = /^(?:\s|<\?xml\s[^?]*\?>|<!--[\s\S]*?-->)+/i;
const xml = new TextDecoder('utf-8', { fatal: true });

export function coverMime(bytes: Buffer) {
  if (bytes.subarray(0, JPEG.length).equals(JPEG)) return 'image/jpeg';
  if (bytes.subarray(0, PNG.length).equals(PNG)) return 'image/png';
  try {
    if (/^<svg(?=[\s/>])/i.test(xml.decode(bytes).replace(XML_PREFIX, ''))) return 'image/svg+xml';
  } catch { /* 非 UTF-8 二进制数据不属于支持的封面格式。 */ }
  return null;
}

export function unsafeSvg(bytes: Buffer): boolean {
  const text = xml.decode(bytes);
  const decoded = text.replace(/&#(x[\da-f]+|\d+);/gi, (_, value: string) => {
    const code = /^x/i.test(value) ? Number.parseInt(value.slice(1), 16) : Number(value);
    return code <= 0x10ffff ? String.fromCodePoint(code) : '';
  });
  return /<\s*(?:[\w.-]+:)?(?:script|foreignObject)|[\s:]on[\w.-]*\s*=|<!\s*(?:doctype|entity)|<\?(?!xml\s)/i.test(decoded)
    || /javascript:/i.test(decoded.replace(/[\u0000-\u0020]/g, ''));
}

export function assetMime(asset: Asset, bytes: Buffer) {
  if (asset.kind === 'audio') return 'audio/mpeg';
  if (asset.kind === 'json') {
    try { JSON.parse(xml.decode(bytes)); }
    catch { throw new Error('清单内容不是有效 JSON'); }
    return 'application/json';
  }
  const mime = coverMime(bytes);
  if (!mime) throw new Error('无法识别封面格式');
  if (mime === 'image/svg+xml' && unsafeSvg(bytes)) throw new Error('SVG 含有不允许上传的内容');
  return mime;
}

export function freshUrl(url: string): string {
  const fresh = new URL(url);
  fresh.searchParams.set('r', randomUUID());
  return fresh.href;
}

function checkIdentity(asset: Asset, bytes: Buffer) {
  if (!bytes.length || (asset.bytes != null && bytes.length !== asset.bytes)) {
    throw new Error('字节数与登记不符或内容为空');
  }
  if (asset.sha256 && createHash('sha256').update(bytes).digest('hex') !== asset.sha256) {
    throw new Error('SHA-256 与登记不符');
  }
}

export async function downloadVerified(asset: Asset, fetcher: typeof fetch): Promise<Buffer> {
  let first: { bytes: Buffer; host: string } | undefined;
  for (const gateway of WALLET_RECIPE_GATEWAYS) {
    const url = `${gateway}/${asset.id}`;
    let candidate;
    try {
      const response = await fetcher(url, {
        headers: { 'Accept-Encoding': 'identity' }, signal: AbortSignal.timeout(45_000),
      });
      if (response.status !== 200 || response.headers.has('content-range')) {
        await response.body?.cancel();
        continue;
      }
      candidate = {
        bytes: Buffer.from(await readBounded(response, asset.bytes ?? MAX_BYTES)),
        host: new URL(response.url || url).hostname,
      };
    } catch (error) {
      if (error instanceof AttemptError && error.kind === 'too-large') {
        throw new Error('网关内容超出登记字节数或下载上限');
      }
      continue;
    }
    checkIdentity(asset, candidate.bytes);
    if (!first) {
      first = candidate;
      continue;
    }
    if (!first.bytes.equals(candidate.bytes)) throw new Error('网关返回的完整字节不一致');
    if (candidate.host !== first.host) return first.bytes;
  }
  throw new Error('未能从两个独立网关取得完整字节');
}

export async function verifyReadback(
  url: string, asset: Asset, mime: string, size: number, fetcher: typeof fetch,
) {
  const response = await fetcher(freshUrl(url), {
    headers: { 'Accept-Encoding': 'identity' }, redirect: 'error', signal: AbortSignal.timeout(45_000),
  });
  const type = response.headers.get('content-type')?.split(';', 1)[0].trim().toLowerCase();
  if (response.status !== 200 || response.headers.has('content-range') || type !== mime) {
    await response.body?.cancel();
    throw new Error(`回读 HTTP ${response.status} 或 Content-Type 不符合预期`);
  }
  const bytes = Buffer.from(await readBounded(response, size));
  if (bytes.length !== size) throw new Error('回读长度与上传内容不一致');
  checkIdentity(asset, bytes);
}
