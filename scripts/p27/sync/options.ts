import { parseArgs } from 'node:util';

const DEFAULT_BLOB = 'https://snyugncezabohwf6.public.blob.vercel-storage.com';
export const SITE_MIRROR = 'https://pond-ripple.xyz/media';
const PUBLIC_BLOB = /^[a-z0-9]+\.public\.blob\.vercel-storage\.com$/;

export function parseOptions(args: string[], env: Record<string, string | undefined> = process.env) {
  const { values } = parseArgs({
    args,
    options: {
      apply: { type: 'boolean' },
      pool: { type: 'boolean' },
      'cover-limit': { type: 'string' },
      'include-json': { type: 'boolean' },
      'blob-base': { type: 'string' },
      report: { type: 'string' },
    },
  });
  const mirror = URL.parse(env.NEXT_PUBLIC_MEDIA_MIRROR_BASE_URL?.trim() ?? '');
  const configured = values['blob-base'] ?? (env.MEDIA_BLOB_ORIGIN?.trim()
    || (mirror && PUBLIC_BLOB.test(mirror.hostname) ? mirror.href : DEFAULT_BLOB));
  const blob = URL.parse(configured);
  if (!blob || blob.protocol !== 'https:' || !PUBLIC_BLOB.test(blob.hostname)
    || blob.port || blob.username || blob.password || blob.search || blob.hash
    || !['/', '/media', '/media/'].includes(blob.pathname)) {
    throw new Error('Blob 基址必须是公开 Vercel Blob HTTPS 地址，可带 /media 路径');
  }
  if (values.report === '') throw new Error('--report 需要文件路径');
  const coverLimit = values['cover-limit'] === undefined ? undefined : Number(values['cover-limit']);
  if (coverLimit !== undefined && (!Number.isSafeInteger(coverLimit) || coverLimit < 0)) {
    throw new Error('--cover-limit 必须是非负整数（0 = 不传封面）');
  }
  return {
    apply: values.apply ?? false,
    pool: values.pool ?? false,
    coverLimit,
    includeJson: values['include-json'] ?? false,
    blobBase: `${blob.origin}/media`,
    report: values.report,
  };
}

export function assertUploadTarget(blobBase: string, env: Record<string, string | undefined> = process.env) {
  const { VERCEL_OIDC_TOKEN: oidc, BLOB_STORE_ID: store, BLOB_READ_WRITE_TOKEN: token } = env;
  const id = oidc && store ? /^store_([a-z0-9]+)$/i.exec(store)?.[1]
    : /^vercel_blob_rw_([a-z0-9]+)_/i.exec(token ?? '')?.[1];
  if (!id || new URL(blobBase).hostname !== `${id.toLowerCase()}.public.blob.vercel-storage.com`) {
    throw new Error('Blob 凭据缺失或与目标存储不匹配');
  }
}
