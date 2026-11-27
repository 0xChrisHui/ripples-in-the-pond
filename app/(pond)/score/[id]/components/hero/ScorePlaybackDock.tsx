'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import PlaybackSeekBar from '@/src/components/common/PlaybackSeekBar';
import type { UseScorePlaybackResult } from '@/src/features/score-playback/types';
import { timeLabel, usePerformPlayback } from './use-perform-playback';

/**
 * 首屏播放条滚出视口（向下读档案，或矮屏幕本来就在折线以下）时，
 * 在屏幕底部吸附一条同款播放条，让播放入口始终在拇指范围内。
 */
export default function ScorePlaybackDock({ playback }: { playback: UseScorePlaybackResult }) {
  const t = useTranslations('score.playback');
  const perform = usePerformPlayback(playback);
  const rootRef = useRef<HTMLDivElement>(null);
  const [docked, setDocked] = useState(false);

  useEffect(() => {
    const heroBar = rootRef.current?.parentElement?.querySelector('[data-score-hero-bar]');
    if (!heroBar || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      ([entry]) => setDocked(!entry.isIntersecting),
      { threshold: 0.6 },
    );
    observer.observe(heroBar);
    return () => observer.disconnect();
  }, []);

  const playing = playback.state === 'playing';
  const label = playing ? t('pause') : playback.playRequested ? t('cancelWait') : t('playWhenReady');
  return (
    <div ref={rootRef} className="score-playback-dock" data-docked={docked} data-pond-ui="true">
      <div className="score-record-anchor__bar">
        <button type="button" className="score-record-anchor__toggle" onClick={perform}
          aria-label={label} aria-pressed={playing}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d={playing ? 'M6 5h4v14H6zm8 0h4v14h-4z' : 'M8 4.5v15l12-7.5z'} />
          </svg>
        </button>
        <span>{timeLabel(playback.positionMs)}</span>
        <PlaybackSeekBar
          className="score-record-anchor__progress"
          value={playback.positionMs}
          duration={playback.durationMs}
          onSeek={playback.seek}
          formatValue={timeLabel}
          disabled={playback.state === 'loading' || playback.state === 'error'}
        />
        <span>{timeLabel(playback.durationMs)}</span>
      </div>
    </div>
  );
}
