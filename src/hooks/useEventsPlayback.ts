'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { usePlayer } from '@/src/components/player/PlayerProvider';
import { usePreviewSounds } from './me/playback/usePreviewSounds';
import type { KeyEvent } from '@/src/types/jam';

/**
 * useEventsPlayback — 按 events 时间序列触发音效
 *
 * A13 修复：拆 audioReady（fetch 完成）/ decodeReady（AudioBuffer decode 完成）。
 * isMine && ready 时主动触发 decode，等 decodeReady 才启动事件时钟，
 * 避免 decode 期间事件排队完成后集中爆发播放导致时序错乱。
 */
export function useEventsPlayback({
  events,
  recordingId,
}: {
  events: KeyEvent[] | null;
  recordingId: string;
}) {
  const { playing, previewId, stopPreview, getCurrentTime, startedAt } = usePlayer();
  const isArchive = usePathname() === '/me';
  // 各行共用一套音效：只下载一次、只建一个 AudioContext
  const { playSound, ready, decodeReady, triggerDecode } = usePreviewSounds(isArchive);

  const isMine = isArchive && playing && previewId === recordingId;
  useEffect(() => {
    if (!isArchive) return;
    const stopWhenHidden = () => { if (document.hidden) stopPreview(recordingId); };
    document.addEventListener('visibilitychange', stopWhenHidden);
    return () => {
      document.removeEventListener('visibilitychange', stopWhenHidden);
      stopPreview(recordingId);
    };
  }, [isArchive, recordingId, stopPreview]);

  // A13: 播放开始且 mp3 就绪时，立刻主动触发 AudioBuffer decode（不等第一次 playSound 懒触发）
  useEffect(() => {
    if (isMine && ready && !decodeReady) void triggerDecode();
  }, [isMine, ready, decodeReady, triggerDecode]);

  // 等 decodeReady 才启动 RAF 事件时钟，确保 playSound 调用时 buffer 已就绪
  useEffect(() => {
    if (!isMine || !decodeReady || !events?.length || document.hidden) return;

    // 按下时间可能与松键后写入数组的顺序不同。
    const ordered = [...events].sort((a, b) => a.time - b.time);
    let index = 0;
    let raf = 0;
    const tick = () => {
      if (document.hidden) return;
      const elapsedMs = (getCurrentTime() - startedAt) * 1000;
      while (index < ordered.length && ordered[index].time <= elapsedMs) playSound(ordered[index++].key);
      if (index < ordered.length) {
        raf = requestAnimationFrame(tick);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [isMine, decodeReady, events, getCurrentTime, startedAt, playSound]);
}
