export const SOUND_TIMEOUT_MS = 20_000;

type Entry<T> = readonly [key: string, value: T];

function keepLoaded<T>(
  keys: readonly string[], results: PromiseSettledResult<T>[], stage: string,
): Map<string, T> {
  const loaded: Entry<T>[] = [];
  results.forEach((result, index) => {
    if (result.status === 'fulfilled') loaded.push([keys[index], result.value]);
    else console.warn(`[useJam] ${stage}失败，只缺这一个音`, keys[index], result.reason);
  });
  return new Map(loaded);
}

async function fetchSound(url: string, fetcher: typeof fetch, timeoutMs: number): Promise<ArrayBuffer> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetcher(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`音效返回 HTTP ${res.status}`);
    return await res.arrayBuffer();
  } finally {
    clearTimeout(timer);
  }
}

/** 逐个下载音效：失败或超时的跳过，其余照常可用；一定会结束。 */
export async function downloadSounds(
  files: readonly Entry<string>[], fetcher: typeof fetch = fetch, timeoutMs = SOUND_TIMEOUT_MS,
): Promise<Map<string, ArrayBuffer>> {
  const results = await Promise.allSettled(files.map(([, url]) => fetchSound(url, fetcher, timeoutMs)));
  return keepLoaded(files.map(([key]) => key), results, '下载');
}

/** 逐个解码：坏文件只影响它自己。 */
export async function decodeSounds<T>(
  raw: ReadonlyMap<string, ArrayBuffer>, decode: (data: ArrayBuffer) => Promise<T>,
): Promise<Map<string, T>> {
  const entries = [...raw.entries()];
  // 先复制再解码：decodeAudioData 会拿走原数据，失败后要能重试
  const results = await Promise.allSettled(entries.map(async ([, data]) => decode(data.slice(0))));
  return keepLoaded(entries.map(([key]) => key), results, '解码');
}
