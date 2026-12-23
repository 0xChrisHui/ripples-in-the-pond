'use client';

import { useState, useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useTrackTitle } from '@/src/i18n/content/use-track-title';
import PlaybackSeekBar from '@/src/components/common/PlaybackSeekBar';
import { usePlayer } from './PlayerProvider';
import { useFavorite } from '@/src/hooks/useFavorite';
import './bottom-player.css';

/** 秒 → "m:ss" */
function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

/** 全局试听的窄唱片标签；Score 路由拥有独立播放会话，因此精确隐藏。 */
export default function BottomPlayer() {
  const pathname = usePathname();
  const t = useTranslations('player'), trackTitle = useTrackTitle();
  const { playing, loading, currentTrack, failedTrack, retry, duration, startedAt, stop, seek, getCurrentTime } =
    usePlayer();
  const [progress, setProgress] = useState(0);
  // hooks 不能 conditional，currentTrack null 时用 placeholder（不会触发 favorite()）
  const { status, favorite } = useFavorite(
    currentTrack?.week ?? 0,
    currentTrack?.id ?? '__placeholder__',
  );

  useEffect(() => {
    const tick = () => {
      if (!playing || duration === 0) {
        setProgress(0);
        return;
      }
      const elapsed = getCurrentTime() - startedAt;
      setProgress(Math.min(elapsed / duration, 1));
    };

    const id = setInterval(tick, 250);
    return () => clearInterval(id);
  }, [playing, duration, startedAt, getCurrentTime]);

  const shown = currentTrack ?? failedTrack;
  if (!shown || (pathname.startsWith('/score/') && !pathname.startsWith('/score/material/'))) return null;

  // 没放成时 currentTrack 已清空，只剩 failedTrack：保留播放器并给出重试
  const failed = !currentTrack;
  const title = trackTitle(shown.title);
  const elapsed = duration > 0 ? progress * duration : 0;
  const handleSeek = (positionMs: number) => {
    const positionSeconds = positionMs / 1000;
    setProgress(duration > 0 ? Math.min(positionSeconds / duration, 1) : 0);
    seek(positionSeconds);
  };

  return (
    <>
      <div className="bottom-player-spacer" aria-hidden="true" />
      <aside
        className="bottom-player-shell"
        data-playing={playing && !loading}
        data-failed={failed || undefined}
        aria-label={t('global')}
      >
        <div className="bottom-player">
          <PlaybackSeekBar
            className="bottom-player__progress"
            value={elapsed * 1000}
            duration={duration * 1000}
            onSeek={handleSeek}
            formatValue={(positionMs) => formatTime(positionMs / 1000)}
          />

          <div className="bottom-player__body">
            <span className="bottom-player__record" aria-hidden="true">
              <span />
            </span>

            <div className="bottom-player__identity">
              <p title={title}>{title}</p>
              {failed ? <span role="alert">{t('loadFailed')}</span>
                : loading ? <span role="status">{t('loading')}</span>
                  : status === 'failed' || status === 'review'
                    ? <span role="alert">{t(status === 'failed' ? 'collectFailed' : 'collectReview')}</span>
                    : <span>{formatTime(elapsed)} <i aria-hidden="true">/</i> {formatTime(duration)}</span>}
            </div>

            <div className="bottom-player__actions">
              {failed ? (
                <button type="button" onClick={() => { void retry(); }} aria-label={t('retryTitle', { title })}>
                  {t('retry')}
                </button>
              ) : status !== 'review' && (
                <button
                  type="button"
                  onClick={favorite}
                  data-active={status === 'success'}
                  aria-label={status === 'success' ? t('collected') : t('collectTitle', { title })}
                >
                  {t(status === 'success' ? 'collected' : status === 'failed' ? 'collectRetry' : 'collect')}
                </button>
              )}
              <button type="button" onClick={stop}
                aria-label={failed ? t('dismiss') : t('stopTitle', { title })}>
                {failed ? t('dismiss') : t('stop')}
              </button>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}
