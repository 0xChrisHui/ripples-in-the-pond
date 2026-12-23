'use client';

import { useState, useCallback, useRef, useEffect } from 'react';
import { useAuth } from './useAuth';
import { subscribeLoginDismiss } from '@/src/components/auth/LoginModal';
import { saveScore } from '@/src/data/jam-source';
import { fetchWithAuth } from '@/src/lib/fetch-with-auth';
import { getDrafts, removeDraft } from '@/src/lib/draft-store';
import { announceMintRecorded } from '@/src/lib/mint-notice';
import {
  favoriteKey, favoriteOutcome, readFavorite, statusAfter,
  type FavoriteOutcome, type FavoriteStatus, type FavoriteStatusMap, type FavoriteTarget,
} from './favorite/outcome';

async function requestFavorite(token: string, target: FavoriteTarget): Promise<FavoriteOutcome> {
  const res = await fetchWithAuth('/api/mint/material', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ tokenId: target.tokenId }),
  });
  const body: unknown = res.ok ? null : await res.json().catch(() => null);
  const outcome = favoriteOutcome(res.status, body);
  if (outcome === 'review' || outcome === 'failed') {
    console.error('[favorite] 收藏未成功', { ...target, status: res.status, outcome, ts: new Date().toISOString() });
  }
  return outcome;
}

/** 收藏成功后顺带上传这首曲子的本机草稿；失败不影响收藏，草稿留在本机。 */
async function uploadTrackDraft(token: string, trackId: string): Promise<void> {
  const draft = getDrafts().find((item) => item.trackId === trackId);
  if (!draft) return;
  try {
    await saveScore(token, {
      clientDraftId: draft.clientDraftId,
      trackId: draft.trackId,
      eventsData: draft.eventsData,
      createdAt: draft.createdAt,
    });
    removeDraft(draft.trackId, draft.clientDraftId);
  } catch (err) {
    console.warn('[favorite] 草稿上传失败，保留在本地', err);
  }
}

/**
 * 爱心收藏 hook：点击立即显示已收藏，服务端没接受就退回并显示失败。
 * 状态按曲目保存；未登录时记下点的是哪一首，关掉登录框即作废。
 */
export function useFavorite(
  tokenId: number,
  trackId: string,
  onMinted?: (tokenId: number) => void,
) {
  const { authenticated, userId, openLoginModal, getAccessToken } = useAuth();
  const [statuses, setStatuses] = useState<FavoriteStatusMap>({});
  const pendingRef = useRef<FavoriteTarget | null>(null);
  const inFlightRef = useRef<Set<string>>(new Set());
  const onMintedRef = useRef(onMinted);
  useEffect(() => { onMintedRef.current = onMinted; }, [onMinted]);

  const doFavorite = useCallback(async (target: FavoriteTarget) => {
    const key = favoriteKey(userId, target.trackId);
    if (inFlightRef.current.has(key)) return;
    inFlightRef.current.add(key);
    const mark = (status: FavoriteStatus) => setStatuses((current) => ({ ...current, [key]: status }));
    mark('success');
    try {
      const token = await getAccessToken();
      if (!token) throw new Error('无法获取登录凭证');
      const outcome = await requestFavorite(token, target);
      mark(statusAfter(outcome));
      if (outcome !== 'accepted' && outcome !== 'already') return;
      onMintedRef.current?.(target.tokenId);
      // 服务端已接受入队：右上角提示去「我的」查看（早就收藏过则不重复提示）
      if (outcome === 'accepted') announceMintRecorded();
      await uploadTrackDraft(token, target.trackId);
    } catch (err) {
      console.error('[favorite] 收藏请求失败', { ...target, err, ts: new Date().toISOString() });
      mark('failed');
    } finally {
      inFlightRef.current.delete(key);
    }
  }, [getAccessToken, userId]);

  // 关掉登录框 = 放弃这次收藏，之后再登录不会自动收藏
  useEffect(() => subscribeLoginDismiss(() => { pendingRef.current = null; }), []);

  // 登录成功后完成点击时那一首的收藏（推到 microtask，避免 effect 同步 setState）
  useEffect(() => {
    const target = pendingRef.current;
    if (!authenticated || !target) return;
    pendingRef.current = null;
    queueMicrotask(() => { void doFavorite(target); });
  }, [authenticated, doFavorite]);

  const favorite = useCallback(() => {
    const target = { tokenId, trackId };
    if (!authenticated) {
      pendingRef.current = target;
      openLoginModal();
      return;
    }
    void doFavorite(target);
  }, [authenticated, openLoginModal, doFavorite, tokenId, trackId]);

  return { status: readFavorite(statuses, userId, trackId), favorite };
}
