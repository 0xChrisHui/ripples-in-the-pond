'use client';

import { useRouter } from 'next/navigation';
import type { UseScorePlaybackResult } from '@/src/features/score-playback/types';

/** 唱片、播放条和吸底播放条共用同一个主动作：出错刷新、播完重播、其余切换。 */
export function usePerformPlayback(playback: UseScorePlaybackResult): () => void {
  const router = useRouter();
  return () => {
    if (playback.state === 'error') {
      router.refresh();
      return;
    }
    if (playback.state === 'ended') void playback.replay();
    else void playback.toggle();
  };
}

export function timeLabel(ms: number): string {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}
