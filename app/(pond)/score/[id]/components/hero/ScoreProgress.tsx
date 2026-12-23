'use client';

import PlaybackSeekBar from '@/src/components/common/PlaybackSeekBar';
import type { UseScorePlaybackResult } from '@/src/features/score-playback/types';
import { useScorePosition } from '@/src/features/score-playback/use-score-playback';
import { timeLabel } from './use-perform-playback';

/** 播放中每秒约 20 次的进度刷新只落在这一小段，不带动整页重渲染。 */
export default function ScoreProgress({ playback }: { playback: UseScorePlaybackResult }) {
  const positionMs = useScorePosition(playback);
  return (
    <>
      <span>{timeLabel(positionMs)}</span>
      <PlaybackSeekBar
        className="score-record-anchor__progress"
        value={positionMs}
        duration={playback.durationMs}
        onSeek={playback.seek}
        formatValue={timeLabel}
        disabled={playback.state === 'loading' || playback.state === 'error'}
      />
      <span>{timeLabel(playback.durationMs)}</span>
    </>
  );
}
