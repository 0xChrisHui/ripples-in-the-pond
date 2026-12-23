'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { useMsg } from '@/src/i18n/msg';
import { useServerText } from '@/src/i18n/use-server-text';
import { usePlayer } from '@/src/components/player/PlayerProvider';
import { fetchMyScoreEvents } from '@/src/data/jam-source';
import { useAuth } from '@/src/hooks/useAuth';
import { useEventsPlayback } from '@/src/hooks/useEventsPlayback';
import { useMintScore } from '@/src/hooks/score/useMintScore';
import { usePackIntent } from '@/src/hooks/me/archive/usePackIntent';
import { useArchiveMintContext } from '@/src/components/mint/archive/ArchiveMintProvider';
import type { ArchiveRecording } from '@/src/hooks/me/useMeArchive';
import type { KeyEvent } from '@/src/types/jam';

/** Next 只内联字面量写法的 NEXT_PUBLIC_*：OP 代付两条链各写一行；未配置即不显示勾选框。 */
function packEnabledFor(chainId: number): boolean {
  if (chainId === 10) return Boolean(process.env.NEXT_PUBLIC_P22_OPENER_10);
  if (chainId === 11155420) return Boolean(process.env.NEXT_PUBLIC_P22_OPENER_11155420);
  return false;
}

type Props = {
  recording: ArchiveRecording; index: number;
  /** 入队成功（带队列号）或结果未知但乐观成功（不带）时通知页面刷新。 */
  onQueued: (recording: ArchiveRecording, queueId?: string) => void;
  onReupload: () => void;
};

const PROBLEM_COPY = {
  failed: 'uploadFailed', tooLarge: 'uploadTooLarge', expired: 'uploadExpired', rejected: 'uploadRejected',
} as const;

function remainingLabel(expiresAt: string, now: number): { clock: string | null; urgent: boolean; expired: boolean } {
  const remaining = new Date(expiresAt).getTime() - now;
  if (remaining <= 0) return { clock: null, urgent: true, expired: true };
  const totalSeconds = Math.ceil(remaining / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const clock = hours > 0
    ? `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
    : `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  return { clock, urgent: remaining <= 60 * 60 * 1000, expired: false };
}

export default function RecordingArchiveRow({ recording, index, onQueued, onReupload }: Props) {
  const t = useTranslations('me.recording');
  const msgText = useMsg();
  const serverText = useServerText();
  const auth = useAuth();
  const archiveMint = useArchiveMintContext();
  const { state: mintState, mint, refusal, queued } = useMintScore();
  const { toggle, playing, previewId } = usePlayer();
  const [events, setEvents] = useState<KeyEvent[] | null>(recording.events ?? null);
  const [eventsLoading, setEventsLoading] = useState(false);
  const [eventsError, setEventsError] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [selfMintBusy, setSelfMintBusy] = useState(false);
  const [packWaiting, setPackWaiting] = useState(false);
  const [selfMintError, setSelfMintError] = useState<{ key: 'reconnect' | 'archiveFailed'; server?: string } | null>(null);
  const tPack = useTranslations('me.pack');
  const pack = usePackIntent({
    pendingScoreId: recording.pendingScoreId, packWanted: recording.packWanted,
    getAccessToken: auth.getAccessToken,
  });
  const packAvailable = packEnabledFor(archiveMint.chainId);
  const queuedRef = useRef(false);
  const expiredRef = useRef(false);
  const callbackRef = useRef(onQueued);
  useEffect(() => { callbackRef.current = onQueued; });
  const recordingRef = useRef(recording);
  useEffect(() => { recordingRef.current = recording; });
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const recordingId = recording.key;
  const isPlaying = playing && previewId === recordingId;
  const canPlay = Boolean(recording.track && recording.pendingScoreId && recording.eventCount > 0);
  useEventsPlayback({ events, recordingId });

  useEffect(() => {
    if (mintState === 'success' && !queuedRef.current) {
      queuedRef.current = true;
      callbackRef.current(recordingRef.current, queued?.queueId);
    }
  }, [mintState, queued]);
  /** 点铸造：6551 勾选还在写库时先等它收尾（失败则中止，让用户看到提示后重试）。 */
  async function startMint() {
    if (busy) return;
    const saving = pack.settle();
    if (saving) {
      setPackWaiting(true);
      const saved = await saving;
      setPackWaiting(false);
      if (!saved) return;
    }
    if (archiveMint.chainId === 1 || archiveMint.chainId === 11155111) void prepareEthereumMint();
    else void mint(recording.pendingScoreId!);
  }

  async function playRecording() {
    const { track, pendingScoreId } = recording;
    if (!track || !pendingScoreId || eventsLoading) return;
    const prepare = events ? undefined : async () => {
      setEventsLoading(true);
      setEventsError(false);
      try {
        const token = await auth.getAccessToken();
        if (!token) throw new Error('登录凭证暂不可用');
        setEvents(await fetchMyScoreEvents(token, pendingScoreId));
        return !document.hidden;
      } catch (error) {
        console.error('录音播放加载失败:', error);
        setEventsError(true);
        return false;
      } finally {
        setEventsLoading(false);
      }
    };
    await toggle(track, { id: recordingId, prepare });
  }
  async function prepareEthereumMint() {
    const wallet = auth.selectedExternalWallet;
    if (!wallet || !auth.walletCapability.canSelfPayEthGas || !recording.pendingScoreId) {
      setSelfMintError({ key: 'reconnect' });
      return;
    }
    setSelfMintBusy(true);
    setSelfMintError(null);
    try {
      const token = await auth.getAccessToken();
      if (!token) throw new Error('登录已失效');
      const response = await fetch('/api/self-mint/prepare', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pendingScoreId: recording.pendingScoreId, walletAddress: wallet.address,
        }),
      });
      const result = await response.json() as { orderId?: `0x${string}`; error?: string };
      if (!response.ok || !result.orderId) throw new Error(result.error ?? '作品档案建立失败');
      archiveMint.openOrder(result.orderId);
    } catch (caught) {
      setSelfMintError({ key: 'archiveFailed', server: caught instanceof Error ? caught.message : undefined });
      setSelfMintBusy(false);
    }
  }

  const busy = selfMintBusy || packWaiting || mintState === 'queued';
  // 已登录时本机录音一定在自动上传；只有失败才是"仅在本机"
  const localState = t(recording.uploadProblem ? PROBLEM_COPY[recording.uploadProblem] : 'saving');
  const title = recording.label ? msgText(recording.label) : recording.title;
  const expiry = remainingLabel(recording.expiresAt, now);
  useEffect(() => {
    if (expiry.expired && !expiredRef.current) {
      expiredRef.current = true;
      callbackRef.current(recordingRef.current);
    }
  }, [expiry.expired]);
  return (
    <article className="me-archive-row" data-status={recording.pendingScoreId ? 'ready' : 'local'}
      data-expiry={expiry.urgent ? 'urgent' : 'normal'}>
      <p className="me-archive-row__index">{String(index + 1).padStart(2, '0')}</p>
      <div className="me-archive-row__main">
        <h3>{title}</h3>
      </div>
      <div className="me-archive-row__state">
        <strong className="me-archive-row__expiry">{expiry.clock ? t('expiresIn', { clock: expiry.clock }) : t('expired')}</strong>
        {recording.awaitingRefresh && <small>{t('syncing')}</small>}
        {!recording.pendingScoreId && <small>{localState}</small>}
        {eventsError && <small role="alert">{t('previewFailed')}</small>}
        {refusal && <small role="alert">{serverText(refusal.message, t(
          refusal.code === 'QUEUE_FULL' ? 'queueFull' : refusal.code === 'DAILY_LIMIT' ? 'dailyLimit'
            : refusal.code === 'HOURLY_LIMIT' ? 'hourlyLimit' : 'mintRejected'))}</small>}
        {selfMintError && <small role="alert">{serverText(selfMintError.server, t(selfMintError.key))}</small>}
      </div>
      {recording.pendingScoreId ? (
        <div className="me-archive-row__actions">
          {canPlay && (
            <button type="button" onClick={playRecording} disabled={eventsLoading}>
              {eventsLoading ? t('loading') : eventsError ? t('retryPlay') : isPlaying ? t('stop') : t('play')}
            </button>
          )}
          {packAvailable && mintState !== 'queued' && mintState !== 'success' && (
            <label className="me-archive-row__pack" title={tPack('hint')}>
              <input type="checkbox" checked={pack.wanted} disabled={recording.packWanted === undefined}
                onChange={(e) => pack.toggle(e.target.checked)} />
              {tPack('label')}
            </label>
          )}
          {packAvailable && pack.error && <small role="alert">{tPack('saveFailed')}</small>}
          {mintState === 'success' ? <span>{t('submitted')}</span> : (
            <button className="me-archive-row__mint" type="button"
              disabled={packAvailable && recording.packWanted === undefined}
              aria-busy={busy || undefined} aria-disabled={busy || undefined}
              aria-label={t('mintLabel', { title })} onClick={() => void startMint()}>
              {busy ? (selfMintBusy ? t('creatingOrder') : t('minting'))
                : mintState === 'error' ? t('retryMint') : t('mint')}
              {!busy && <> <span aria-hidden="true">→</span></>}
            </button>
          )}
        </div>
      ) : recording.uploadProblem === 'failed' && (
        <div className="me-archive-row__actions">
          <button type="button" onClick={onReupload}>{t('reupload')}</button>
        </div>
      )}
    </article>
  );
}
