import type { Asset } from './assets';
import { assetMime, downloadVerified, freshUrl, verifyReadback } from './media';
import { SITE_MIRROR, type parseOptions } from './options';

type Options = ReturnType<typeof parseOptions>;
type Put = (asset: Asset, bytes: Buffer, mime: ReturnType<typeof assetMime>) => Promise<void>;
type Result = Asset & {
  status: 'present' | 'missing' | 'uploaded' | 'failed';
  wasMissing?: boolean;
  error?: string;
};

async function exists(url: string, fetcher: typeof fetch): Promise<boolean> {
  const head = () => fetcher(freshUrl(url), {
    method: 'HEAD', redirect: 'error', signal: AbortSignal.timeout(15_000),
  });
  // 临时连接故障只重试一次，每次生成独立的查询参数。
  const response = await head().catch(head);
  if (response.status === 404) return false;
  if (response.status === 200) return true;
  throw new Error(`Blob HEAD 返回 HTTP ${response.status}`);
}

async function check(asset: Asset, options: Options, fetcher: typeof fetch, put?: Put): Promise<Result> {
  let wasMissing = false;
  let stage = '检查 Blob';
  try {
    const url = `${options.blobBase}/${asset.id}`;
    if (await exists(url, fetcher)) return { ...asset, status: 'present' };
    wasMissing = true;
    if (!options.apply) return { ...asset, status: 'missing', wasMissing };
    if (!put) throw new Error('未配置上传工具');

    stage = '校验来源';
    const bytes = await downloadVerified(asset, fetcher);
    const mime = assetMime(asset, bytes);
    stage = '上传前复查 Blob';
    if (await exists(url, fetcher)) return { ...asset, status: 'present', wasMissing };

    stage = '上传';
    await put(asset, bytes, mime);
    stage = '回读（已上传）';
    const endpoints = [
      ['公开 Blob', url], ['官网', `${SITE_MIRROR}/${asset.id}`],
    ];
    const readbacks = await Promise.allSettled(
      endpoints.map(([, address]) => verifyReadback(address, asset, mime, bytes.length, fetcher)),
    );
    const failures = readbacks.flatMap((result, index) => result.status === 'rejected'
      ? [`${endpoints[index][0]}：${result.reason instanceof Error ? result.reason.message : '未知错误'}`]
      : []);
    if (failures.length) throw new Error(failures.join('?'));
    return { ...asset, status: 'uploaded', wasMissing, bytes: bytes.length };
  } catch (error) {
    const reason = error instanceof Error ? error.message : '未知错误';
    return { ...asset, status: 'failed', wasMissing, error: `${stage}：${reason}` };
  }
}

export async function syncAssets(
  assets: readonly Asset[], options: Options, fetcher: typeof fetch, put?: Put,
) {
  const selected = assets.filter(asset => options.includeJson || asset.kind !== 'json');
  if (!selected.length) throw new Error('没有枚举到待检查的发行资源');
  const results: Result[] = [];
  // 素材池有数百个小文件，逐个上传要数小时；各对象路径互不相同，可以并行。
  const concurrency = options.pool ? (options.apply ? 2 : 8) : (options.apply ? 1 : 3);
  for (let offset = 0; offset < selected.length; offset += concurrency) {
    results.push(...await Promise.all(
      selected.slice(offset, offset + concurrency).map(asset => check(asset, options, fetcher, put)),
    ));
    // 素材池上传耗时长，定期报进度。
    if (options.pool && options.apply && results.length % 40 === 0) {
      console.log(`进度 ${results.length}/${selected.length}，失败 ${results.filter(r => r.status === 'failed').length}`);
    }
  }
  const gaps = results.filter(asset => asset.wasMissing);
  const summary = {
    checked: selected.length,
    excludedJson: assets.length - selected.length,
    missing: gaps.length,
    knownMissingBytes: gaps.reduce((total, asset) => total + (asset.bytes ?? 0), 0),
    unknownMissingSizes: gaps.filter(asset => asset.bytes == null).length,
    uploaded: results.filter(asset => asset.status === 'uploaded').length,
    failed: results.filter(asset => asset.status === 'failed').length,
  };
  const exitCode = summary.failed || (!options.apply && summary.missing) ? 1 : 0;
  return { mode: options.apply ? 'apply' : 'dry-run', summary, results, exitCode };
}
