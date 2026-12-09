'use client';

import type { Track } from '@/src/types/tracks';
import { subscribePlaybackFocus } from '@/src/components/player/playback-focus';
import { getTrackAudioSources } from '@/src/components/player/track-audio';

const PREWARM_LIMIT = 4;
const RANGE_END = 307_199;

type Fetcher = typeof fetch;
type IdleWindow = Window & {
  requestIdleCallback?: (callback: () => void, options?: { timeout: number }) => number;
  cancelIdleCallback?: (id: number) => void;
};
type NetworkNavigator = Navigator & { connection?: { saveData?: boolean } };

/** 真正消费 206 响应，让浏览器有机会复用已验证的音频头部缓存。 */
export async function prewarmAudioUrls(
  urls: readonly string[],
  signal: AbortSignal,
  fetcher: Fetcher = fetch,
  concurrency = 2,
): Promise<number> {
  const queue = [...new Set(urls.filter(Boolean))];
  let cursor = 0;
  let completed = 0;
  const workerCount = Math.min(2, Math.max(1, concurrency), queue.length);
  const worker = async () => {
    while (cursor < queue.length && !signal.aborted) {
      const url = queue[cursor++];
      const response = await fetcher(url, {
        headers: { Range: `bytes=0-${RANGE_END}` },
        signal,
      });
      if (response.status !== 206) {
        await response.body?.cancel();
        continue;
      }
      await response.arrayBuffer();
      completed++;
    }
  };
  await Promise.all(Array.from({ length: workerCount }, worker));
  return completed;
}

/** 空闲时最多预热四首同源音频；点播、隐藏或清理时取消剩余请求。 */
export function scheduleAudioPrewarm(tracks: readonly Track[]): () => void {
  const controller = new AbortController();
  const idleWindow = window as IdleWindow;
  const origin = window.location.origin;
  const urls = new Set<string>();
  for (const track of tracks) {
    const source = getTrackAudioSources(track)[0];
    if (!source) continue;
    try {
      const url = new URL(source, origin);
      if (url.origin === origin) urls.add(url.href);
    } catch {
      continue;
    }
    if (urls.size === PREWARM_LIMIT) break;
  }
  let idleId: number | null = null;
  let timerId: number | null = null;
  let started = false;
  const saveData = (navigator as NetworkNavigator).connection?.saveData === true;

  const cancel = () => {
    controller.abort();
    unsubscribe();
    if (idleId != null) idleWindow.cancelIdleCallback?.(idleId);
    if (timerId != null) window.clearTimeout(timerId);
    document.removeEventListener('visibilitychange', onVisibility);
  };
  const start = () => {
    if (started || controller.signal.aborted || document.hidden) return;
    started = true;
    void prewarmAudioUrls([...urls], controller.signal).catch((error: unknown) => {
      if (!(error instanceof DOMException && error.name === 'AbortError')) {
        console.debug('[home-audio] 低优先预热未完成：', error);
      }
    }).finally(cancel);
  };
  const schedule = () => {
    if (saveData || urls.size === 0 || controller.signal.aborted || document.hidden) return;
    if (idleWindow.requestIdleCallback) {
      idleId = idleWindow.requestIdleCallback(start, { timeout: 2500 });
    } else {
      timerId = window.setTimeout(start, 1200);
    }
  };
  function onVisibility() {
    if (document.hidden) cancel();
    else schedule();
  }

  const unsubscribe = subscribePlaybackFocus(controller, cancel);
  document.addEventListener('visibilitychange', onVisibility);
  schedule();
  return cancel;
}
