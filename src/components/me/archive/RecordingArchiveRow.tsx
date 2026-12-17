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
import { useArchiveMintContext } from '@/src/components/mint/archive/ArchiveMintProvider';
import type { ArchiveRecording } from '@/src/hooks/me/useMeArchive';
import type { KeyEvent } from '@/src/types/jam';

/** Next 只内联字面量写法的 NEXT_PUBLIC_*：OP 代付两条链各写一行；未配置即不显示勾选框。 */
function packEnabledFor(chainId: number): boolean {
  if (chainId === 10) return Boolean(process.env.NEXT_PUBLIC_P22_OPENER_10);
  if (chainId === 11155420) return Boolean(process.env.NEXT_PUBLIC_P22_OPENER_11155420);
  return false;
}

type Props = { recording: ArchiveRecording; index: number; onQueued: () => void };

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

export default function RecordingArchiveRow({ recording, index, onQueued }: Props) {
  const t = useTranslations('me.recording');
  const msgText = useMsg();
  const serverText = useServerText();
  const auth = useAuth();
  const archiveMint = useArchiveMintContext();
  const { state: mintState, mint, refusal } = useMintScore();
  const { toggle, playing, previewId } = usePlayer();
  const [events, setEvents] = useState<KeyEvent[] | null>(recording.events ?? null);
  const [eventsLoading, setEventsLoading] = useState(false);
  const [eventsError, setEventsError] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [selfMintBusy, setSelfMintBusy] = useState(false);
  const [selfMintError, setSelfMintError] = useState<{ key: 'reconnect' | 'archiveFailed'; server?: string } | null>(null);
  const tPack = useTranslations('me.pack');
  const [packOverride, setPackOverride] = useState<boolean | null>(null);
  const [packSaving, setPackSaving] = useState(false);
  const packWrite = useRef(false);
  const [packError, setPackError] = useState(false);
  const wantPack = packOverride ?? recording.packWanted ?? false;
  const packAvailable = packEnabledFor(archiveMint.chainId);
  const queuedRef = useRef(false);
  const expiredRef = useRef(false);
  const callbackRef = useRef(onQueued);
  useEffect(() => { callbackRef.current = onQueued; });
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
      callbackRef.current();
    }
  }, [mintState]);
  /** 勾选意图写库并绑定该作品：关页后 OP 仍会在 Score 铸成时自动开包。 */
  async function togglePack(next: boolean) {
    if (!recording.pendingScoreId || packWrite.current) return;
    packWrite.current = true;
    setPackSaving(true);
    setPackError(false);
    setPackOverride(next);
    try {
      const token = await auth.getAccessToken();
      if (!token) throw new Error('unauthenticated');
      const response = await fetch('/api/score-pack/intent', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ pendingScoreId: recording.pendingScoreId, wanted: next }),
      });
      if (!response.ok) throw new Error('intent');
    } catch {
      setPackOverride(packOverride);
      setPackError(true);
    } finally {
      packWrite.current = false;
      setPackSaving(false);
    }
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

  const localState = t(recording.uploadFailed ? 'uploadFailed' : 'localOnly');
  const title = recording.label ? msgText(recording.label) : recording.title;
  const expiry = remainingLabel(recording.expiresAt, now);
  useEffect(() => {
    if (expiry.expired && !expiredRef.current) {
      expiredRef.current = true;
      callbackRef.current();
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
              <input type="checkbox" checked={wantPack} disabled={packSaving || recording.packWanted === undefined}
                onChange={(e) => void togglePack(e.target.checked)} />
              {tPack('label')}
            </label>
          )}
          {packAvailable && packError && <small role="alert">{tPack('saveFailed')}</small>}
          {mintState === 'queued' || mintState === 'success' ? (
            <span>{mintState === 'queued' ? t('minting') : t('submitted')}</span>
          ) : (
            <button className="me-archive-row__mint" type="button"
              disabled={selfMintBusy || packSaving || (packAvailable && recording.packWanted === undefined)}
              aria-label={t('mintLabel', { title })}
              onClick={() => {
                if (packWrite.current) return;
                if (archiveMint.chainId === 1 || archiveMint.chainId === 11155111) {
                  void prepareEthereumMint();
                } else void mint(recording.pendingScoreId!);
              }}>
              {selfMintBusy ? t('creatingOrder') : mintState === 'error' ? t('retryMint') : t('mint')} <span aria-hidden="true">→</span>
            </button>
          )}
        </div>
      ) : null}
    </article>
  );
}
