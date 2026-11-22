'use client';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useTranslations } from 'next-intl';
import { announceMintRecorded } from '../../../lib/mint-notice';
import { waitUntil } from '../../../features/material-catalog/mint/wait-until';
import { useAuth } from '../../../hooks/useAuth';
import { fetchWithAuth } from '../../../lib/fetch-with-auth';
import { useServerText } from '../../../i18n/use-server-text';
import type { OriginalTrack } from '../../../lib/music-catalog/types';
import { getOriginalMintDeployment } from '../../../lib/music-catalog/asset-registry';
import { startVisiblePolling } from '../../../lib/performance/visible-poll';
import EthereumMaterialMint from './EthereumMaterialMint';
import { MaterialNoticeBox } from './MaterialNoticeView';
import PondRouteLink from '../../pond-shell/PondRouteLink';
import { loadMintStatus, mintReadFailed, mintCacheVersion, opCache, subscribeMintCache, type MintStatus } from './mint-status-cache';
import { mintIdentityOf, mintAccessScope } from './MintStatusPrefetch';
/** 默认目录与详情面板共享身份边界；每条链的收藏实例始终只挂载一次。 */
export function useMintAccess(track: OriginalTrack) {
  const auth = useAuth();
  const latest = useRef(auth);
  useEffect(() => { latest.current = auth; });
  // 两链独立保留铸造状态；换身份或曲目只重建铸造内容，不重建音乐圆圈。
  const scope = mintAccessScope(auth, track.trackId);
  // 只有外部链上钱包登录才提供 Ethereum；邮箱/SEMI 等只见 Optimism。
  const external = auth.walletCapability.loginEntry === 'external_wallet';
  async function login() {
    // 登录状态可能还在初始化：先等就绪，已登录则无需再弹登录框。
    await waitUntil(() => latest.current.ready, 15000);
    if (!latest.current.authenticated) latest.current.openLoginModal();
  }
  return { auth, authenticated: auth.authenticated, external, scope, login };
}
export default function MaterialMintPanel({ track }: { track: OriginalTrack }) {
  const t = useTranslations('material');
  const { auth, authenticated, external, scope, login } = useMintAccess(track);
  return <section className="material-mint" id="track-collect" aria-label={t('panelTitle')}>
    <h2>{t('panelTitle')}</h2>
    <details className="material-rules"><summary>{t('rulesSummary')}</summary><ul>
      <li>{t('ruleHome')}</li>
      <li>{t('ruleEth')}</li>
      <li>{t('ruleOp')}</li>
    </ul></details>
    {!authenticated ? <button type="button" className="material-collect" onClick={() => { void login(); }}>{t('signInToCollect')}</button> : <>
      <OpMaterialMint key={`op:${scope}`} track={track} auth={auth} />
      {external && <EthereumMaterialMint key={`eth:${scope}`} track={track} />}</>}
  </section>;
}

export function OpMaterialMint({ track, auth }: { track: OriginalTrack; auth: ReturnType<typeof useAuth> }) {
  const t = useTranslations('material'), serverText = useServerText();
  // 状态来自批量预取的缓存；缓存更新时自动重绘。没有缓存（未知）时只禁用按钮，不显示任何过程文字。
  useSyncExternalStore(subscribeMintCache, mintCacheVersion, mintCacheVersion);
  const cached = auth.userId ? opCache.get(auth.userId, track.trackId) : undefined;
  const [local, setLocal] = useState<MintStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const active = useRef(true);
  const opDeployment = getOriginalMintDeployment(track.trackId, 10);
  const opAvailable = opDeployment?.status === 'ready';
  const pageUrl = opDeployment?.publicPlaybackUrl ?? null;
  useEffect(() => {
    active.current = true;
    return () => { active.current = false; };
  }, []);
  const identity = mintIdentityOf(auth);
  const identityKey = identity ? `${identity.userId}|${identity.wallet ?? ''}` : '';
  const unknownNow = cached === undefined;
  // 兜底：正常情况下登录时已批量加载；若缓存里仍没有本曲目，再请求一次（有冷却，不会反复打服务端）。
  useEffect(() => {
    if (!opAvailable || !unknownNow || !identity) return;
    void loadMintStatus(identity);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opAvailable, unknownNow, identityKey]);
  async function collect() {
    if (busy) return;
    setBusy(true);
    try {
      let token = await auth.getAccessToken();
      for (let i = 0; !token && i < 20 && active.current; i++) {
        await new Promise((resolve) => setTimeout(resolve, 300)); token = await auth.getAccessToken();
      }
      if (!active.current) return;
      if (!token) { setLocal({ errorKey: 'notReady' }); return; }
      const response = await fetchWithAuth('/api/material-mint/op', { method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ trackId: track.trackId }) });
      const result = await response.json() as MintStatus;
      if (response.ok && !result.error) announceMintRecorded();
      if (active.current && identity) {
        if ((response.ok && !result.error) || result.alreadyMinted) {
          setLocal(null);
          opCache.set(identity.userId, track.trackId, result);
        } else setLocal(result);
      }
    } catch {
      if (active.current) setLocal({ errorKey: 'resultUnknown', needsReview: true });
    } finally { if (active.current) setBusy(false); }
  }
  const status = cached ?? null; // null = 未知（尚未批量加载完成）
  const unknown = status === null;
  // 服务端地址（冻结快照）优先；未返回前先用缓存/当前钱包地址，避免等待请求。
  const recipient = status?.recipientAddress ?? auth.evmAddress;
  const pending = status?.needsReview || ['pending', 'minting_onchain'].includes(status?.status ?? '')
    || (local?.needsReview && !status?.status);
  const done = status?.status === 'success' || Boolean(status?.alreadyMinted);
  const pollingIdentity = useRef(identity);
  useEffect(() => { pollingIdentity.current = identity; });
  useEffect(() => {
    if (!opAvailable || !pending || done || !identityKey) return;
    let count = 0;
    const stop = startVisiblePolling(() => {
      if (++count >= 6) stop();
      const current = pollingIdentity.current;
      if (current) return loadMintStatus(current, true);
    }, document);
    return stop;
  }, [opAvailable, pending, done, identityKey]);
  const issue = done ? null : local ?? status;
  const errorText = issue?.errorKey ? t(`op.errors.${issue.errorKey}`)
    : issue?.error ? serverText(issue.error, t('op.errors.server')) : mintReadFailed(identity) ? t('op.errors.statusUnavailable') : null;
  const stateName = !opAvailable ? 'unavailable' : unknown ? 'checking' : done ? 'done' : pending ? 'pending' : 'idle';
  return <section className="material-chain-row" aria-label={t('op.label')} data-chain="OP" data-state={stateName}>
    <div className="material-chain-info"><h3>Optimism</h3>
      <p className="material-muted">{t('op.kind')}</p>
      {recipient && <details className="material-proof-details"><summary>{t('recipient')}</summary>
        <p className="material-uri">{recipient}</p></details>}
    </div>
    <div className="material-chain-action">
        {!opAvailable ? <button type="button" className="material-collect" disabled>{t('op.unavailable')}</button>
          : done && pageUrl ? <PondRouteLink href={`${pageUrl}#track-collect`} className="material-collect">{t('op.viewCollection')}</PondRouteLink>
          : <button type="button" className="material-collect" disabled={busy || unknown || Boolean(pending) || done
            || issue?.code?.startsWith('OP_SBT_') || issue?.code === 'OP_SNAPSHOT_PENDING'}
            onClick={() => { void collect(); }}>{busy ? t('op.submitting') : done ? t('op.alreadyCollected')
              : pending ? t('op.pending') : t('op.mint')}</button>}
    </div>
    <div className="material-mint-status material-chain-status" aria-live="polite">
      {errorText && <MaterialNoticeBox notice={{ tone: 'warn', title: errorText,
        hint: issue?.needsReview ? t('op.reviewHint') : undefined }} />}
      {status?.status === 'success' && <p>{t('op.successNote')}</p>}
      {pending && <p>{t('op.pendingNote')}</p>}
      {status?.txHash && <p className="material-uri">{t('tx', { hash: status.txHash })}</p>}
    </div>
  </section>;
}
