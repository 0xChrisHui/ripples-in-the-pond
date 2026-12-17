import '../_env';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createVercelBlobWriter, redactBlobSecrets } from '../p15-h/edge/vercel-blob';
import { readPublishedAssets } from './sync/assets';
import { assertUploadTarget, parseOptions } from './sync/options';
import { readPoolAssets } from './sync/pool';
import { syncAssets } from './sync/run';

function redact(message: string) {
  return redactBlobSecrets(message, [
    process.env.VERCEL_OIDC_TOKEN, process.env.BLOB_READ_WRITE_TOKEN, process.env.VERCEL_TOKEN,
    process.env.SERVER_SUPABASE_SERVICE_ROLE_KEY, process.env.SUPABASE_SERVICE_ROLE_KEY,
  ]);
}

async function main() {
  const options = parseOptions(process.argv.slice(2));
  const { inventory, objects } = options.pool ? await readPoolAssets(options.coverLimit) : await readPublishedAssets(true);
  const writer = options.apply ? createVercelBlobWriter(true) : undefined;
  const report = await syncAssets(objects, options, fetch, writer && (async (asset, bytes, mime) => {
    assertUploadTarget(options.blobBase);
    const dir = await mkdtemp(join(tmpdir(), 'p27-mirror-'));
    try {
      const file = join(dir, asset.id);
      await writeFile(file, bytes);
      await writer.put(file, `media/${asset.id}`, mime);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  }));
  for (const asset of report.results) {
    if (asset.status === 'failed' || (asset.wasMissing && !options.pool)) {
      console.log(redact(JSON.stringify(asset)));
    }
  }
  console.log(`${report.mode} ${JSON.stringify(report.summary)}`);
  if (options.report) {
    const json = redact(JSON.stringify({ ...inventory, ...report }, null, 2));
    await writeFile(options.report, `${json}\n`, { flag: 'wx' });
  }
  process.exitCode = report.exitCode;
}

void main().catch((error: unknown) => {
  console.error(redact(error instanceof Error ? error.message : '镜像同步失败'));
  process.exitCode = 1;
});
