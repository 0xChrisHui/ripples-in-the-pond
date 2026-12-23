'use client';

import { useId, type ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import CoverImage from '@/src/components/cover/CoverImage';

export type RecordAnchorState =
  | 'idle'
  | 'loading'
  | 'playing'
  | 'paused'
  | 'ended'
  | 'error';

type Props = {
  state: RecordAnchorState;
  title: string;
  coverUrl: string;
  onAction: () => void;
  eclipseVisual?: ReactNode;
  statusText?: string;
  detailText?: string;
  disabled?: boolean;
  playingActionLabel?: string;
  allowBusyAction?: boolean;
  loadingActionLabel?: string;
  /** 出错时按钮实际做的事；不传则为“重试” */
  errorActionLabel?: string;
  compact?: boolean;
  /** 唱片中央叠一个播放/加载/重试图标，让“点这里”一眼可见。 */
  playCue?: boolean;
};

// 各状态的动作与说明文案在词典 record.state.<state>

/** 父组件掌管播放状态；唱片与日食始终调用同一个主动作。 */
export default function RecordAnchor({
  state,
  title,
  coverUrl,
  onAction,
  eclipseVisual,
  statusText,
  detailText,
  disabled = false,
  playingActionLabel,
  allowBusyAction = false,
  loadingActionLabel,
  errorActionLabel,
  compact = false,
  playCue = false,
}: Props) {
  const t = useTranslations('record');
  const statusId = useId();
  const copy = { action: t(`state.${state}.action`), status: t(`state.${state}.status`) };
  const isPlaying = state === 'playing';
  const isBusy = state === 'loading';
  const actionDisabled = disabled || (isBusy && !allowBusyAction);
  const showsEclipse = isPlaying && eclipseVisual != null;
  const actionLabel = isPlaying ? playingActionLabel ?? t('state.playing.action')
    : isBusy ? loadingActionLabel ?? t('state.loading.action')
      : state === 'error' ? errorActionLabel ?? copy.action : copy.action;

  return (
    <section
      className="record-anchor"
      data-state={state}
      data-visual={showsEclipse ? 'eclipse' : 'record'}
      aria-label={t('controls', { title })}
    >
      <button
        className="record-anchor__visual"
        type="button"
        onClick={onAction}
        disabled={actionDisabled}
        aria-describedby={statusId}
        aria-label={`${actionLabel}《${title}》`}
        aria-pressed={isPlaying}
        aria-busy={isBusy}
      >
        <span className="record-anchor__record" aria-hidden="true">
          <span className="record-anchor__grooves" />
          <span className="record-anchor__label overflow-hidden">
            <CoverImage url={coverUrl} />
          </span>
          <span className="record-anchor__spindle" />
        </span>
        <span className="record-anchor__eclipse" aria-hidden="true">
          {eclipseVisual}
        </span>
        {playCue && !isPlaying && (
          <span className="record-anchor__cue" data-cue={state} aria-hidden="true">
            {isBusy ? <span className="record-anchor__cue-spinner" /> : (
              <svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor">
                <path d={state === 'error' ? 'M12 5V2L7 6.5 12 11V8a5 5 0 1 1-5 5H5a7 7 0 1 0 7-8z' : 'M8 4.5v15l12-7.5z'} />
              </svg>
            )}
          </span>
        )}
      </button>

      <div className={compact ? 'p11-visually-hidden' : 'record-anchor__caption'} id={statusId} aria-live="polite">
        <p>{statusText ?? copy.status}</p>
        {detailText && <small>{detailText}</small>}
      </div>

      {!compact && <button
        className="record-anchor__action"
        type="button"
        onClick={onAction}
        disabled={actionDisabled}
        aria-label={`${actionLabel}《${title}》`}
        aria-pressed={isPlaying}
        aria-busy={isBusy}
      >
        {actionLabel}
      </button>}
    </section>
  );
}
