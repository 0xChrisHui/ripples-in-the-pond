'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchMyNFTs } from '@/src/data/nfts-source';
import { fetchMyScoreNFTs } from '@/src/data/jam-source';
import { getDrafts } from '@/src/lib/draft-store';
import { setCachedNFTs } from '@/src/lib/nft-cache';
import { useScoreNftPolling } from '@/src/hooks/score/useScoreNftPolling';
import { recordingsFrom, type ArchiveRecording } from './archive-data';
import {
  archiveIdentityKey, readArchiveCache, validCachedMaterial, validCachedRecording, validCachedScore,
  writeArchiveCache, type ArchiveAuthSource,
} from './archive-cache';
import {
  emptyMaterials, emptyRecordings, emptyScores, loadingPhase, type ArchiveSlice,
} from './archive-state';
import { loadRecordingsSection } from './archive/recordings-load';
export type { ArchiveRecording } from './archive-data';
export type { ArchivePhase, ArchiveSlice } from './archive-state';
type Params = {
  authenticated: boolean;
  authSource: ArchiveAuthSource | null;
  userId: string | null | undefined;
  getAccessToken: () => Promise<string | null>;
};
type Section = 'scores' | 'recordings' | 'materials';
function message(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}
/** `/me` 按 owner generation 恢复三段真实缓存，再各自后台刷新。 */
export function useMeArchive({ authenticated, authSource, userId, getAccessToken }: Params) {
  const [ownerKey, setOwnerKey] = useState<string | null>(null);
  const [scores, setScores] = useState(emptyScores);
  const [recordings, setRecordings] = useState<ArchiveSlice<ArchiveRecording>>(emptyRecordings);
  const [materials, setMaterials] = useState(emptyMaterials);
  const tokenRef = useRef(getAccessToken);
  const generationRef = useRef(0);
  const activeOwnerRef = useRef<string | null>(null);
  const uploadedRef = useRef(new Map<string, ArchiveRecording>());
  useEffect(() => { tokenRef.current = getAccessToken; });
  const isCurrent = useCallback((generation: number, owner: string | null,
    source: ArchiveAuthSource | null) => (
    generation === generationRef.current
    && Boolean(owner && source)
    && archiveIdentityKey({ authSource: source!, userId: owner! }) === activeOwnerRef.current
  ), []);
  const loadScores = useCallback(async (
    token: string, generation: number, owner: string, source: ArchiveAuthSource,
  ) => {
    if (!isCurrent(generation, owner, source)) return;
    setScores((current) => ({ ...current, phase: loadingPhase(current), error: null }));
    try {
      const items = await fetchMyScoreNFTs(token);
      if (!isCurrent(generation, owner, source)) return;
      writeArchiveCache({ authSource: source, userId: owner }, 'scores', '/api/me/score-nfts', items);
      setScores({ items, phase: 'ready', error: null, resolved: true });
    } catch (error) {
      if (isCurrent(generation, owner, source)) setScores((current) => ({
        ...current, phase: 'error', error: message(error, '唱片档案读取失败'),
      }));
    }
  }, [isCurrent]);
  const loadRecordings = useCallback(async (
    token: string, generation: number, owner: string, source: ArchiveAuthSource,
  ) => {
    if (!isCurrent(generation, owner, source)) return;
    await loadRecordingsSection({
      token, identity: { authSource: source, userId: owner },
      active: () => isCurrent(generation, owner, source),
      uploaded: uploadedRef.current, setRecordings,
    });
  }, [isCurrent]);

  const loadMaterials = useCallback(async (
    token: string, generation: number, owner: string, source: ArchiveAuthSource,
  ) => {
    if (!isCurrent(generation, owner, source)) return;
    setMaterials((current) => ({ ...current, phase: loadingPhase(current), error: null }));
    try {
      const items = await fetchMyNFTs(token);
      if (!isCurrent(generation, owner, source)) return;
      setCachedNFTs(owner, items);
      writeArchiveCache({ authSource: source, userId: owner }, 'materials', '/api/me/nfts', items);
      setMaterials({ items, phase: 'ready', error: null, resolved: true });
    } catch (error) {
      if (isCurrent(generation, owner, source)) setMaterials((current) => ({
        ...current, phase: 'error', error: message(error, '素材档案读取失败'),
      }));
    }
  }, [isCurrent]);

  const retry = useCallback(async (section: Section) => {
    const generation = generationRef.current;
    const owner = userId ?? null;
    if (!owner || !authSource || !isCurrent(generation, owner, authSource)) return;
    if (section === 'recordings') {
      const local = recordingsFrom([], getDrafts());
      setRecordings((current) => ({ ...current,
        items: [...current.items.filter((item) => !item.key.startsWith('local-')), ...local],
        phase: 'refreshing', error: null, resolved: false,
      }));
    }
    const token = await tokenRef.current();
    if (!isCurrent(generation, owner, authSource)) return;
    if (!token) {
      const error = '登录凭证暂不可用，请重新登录';
      if (section === 'scores') setScores((current) => ({ ...current, phase: 'error', error }));
      if (section === 'recordings') setRecordings((current) => ({ ...current, phase: 'error', error }));
      if (section === 'materials') setMaterials((current) => ({ ...current, phase: 'error', error }));
      return;
    }
    if (section === 'scores') await loadScores(token, generation, owner, authSource);
    if (section === 'recordings') {
      await loadRecordings(token, generation, owner, authSource);
    }
    if (section === 'materials') await loadMaterials(token, generation, owner, authSource);
  }, [authSource, isCurrent, loadMaterials, loadRecordings, loadScores, userId]);

  useEffect(() => {
    const owner = authenticated && userId && authSource ? userId : null;
    const source = owner ? authSource : null;
    const identityKey = owner && source ? archiveIdentityKey({ authSource: source, userId: owner }) : null;
    const generation = ++generationRef.current;
    activeOwnerRef.current = identityKey;
    uploadedRef.current.clear();
    queueMicrotask(async () => {
      if (!isCurrent(generation, owner, source)) return;
      if (!owner || !source) {
        setOwnerKey(null); setScores(emptyScores); setRecordings(emptyRecordings); setMaterials(emptyMaterials);
        return;
      }
      setOwnerKey(identityKey);
      const identity = { authSource: source, userId: owner };
      const scoreCache = readArchiveCache(identity, 'scores', validCachedScore);
      const recordingCache = readArchiveCache(identity, 'recordings', validCachedRecording);
      const materialCache = readArchiveCache(identity, 'materials', validCachedMaterial);
      setScores(scoreCache
        ? { items: scoreCache.items, phase: 'refreshing', error: null, resolved: true, cached: true }
        : emptyScores);
      setRecordings(recordingCache
        ? { items: [...recordingCache.items, ...recordingsFrom([], getDrafts())], phase: 'refreshing', error: null, resolved: true, cached: true }
        : { ...emptyRecordings, items: recordingsFrom([], getDrafts()) });
      setMaterials(materialCache
        ? { items: materialCache.items, phase: 'refreshing', error: null, resolved: true, cached: true }
        : emptyMaterials);
      const token = await tokenRef.current();
      if (!isCurrent(generation, owner, source)) return;
      if (!token) {
        const error = '登录凭证暂不可用，请重新登录';
        setScores((current) => ({ ...current, phase: 'error', error }));
        setRecordings((current) => ({ ...current, phase: 'error', error }));
        setMaterials((current) => ({ ...current, phase: 'error', error }));
        return;
      }
      await Promise.all([
        loadScores(token, generation, owner, source),
        loadRecordings(token, generation, owner, source),
        loadMaterials(token, generation, owner, source),
      ]);
    });
    return () => { generationRef.current = generation + 1; activeOwnerRef.current = null; };
  }, [authenticated, authSource, isCurrent, loadMaterials, loadRecordings, loadScores, userId]);

  /** 铸造入队成功：唱片区立刻出现"排队中"，待铸造里的这一行稍后移走（给"已提交"留一瞬确认）。 */
  const markQueued = useCallback((recording: ArchiveRecording, queueId: string) => {
    setScores((current) => (current.items.some((item) => item.queueId === queueId) ? current : {
      ...current, resolved: true,
      items: [{ id: queueId, queueId, status: 'pending', trackTitle: recording.track?.title ?? recording.title,
        eventCount: recording.eventCount, failureKind: null, submittedAt: new Date().toISOString(),
        mintMode: 'op_sponsored' }, ...current.items],
    }));
    window.setTimeout(() => setRecordings((current) => ({
      ...current, items: current.items.filter((item) => item.key !== recording.key),
    })), 1_200);
  }, []);

  useScoreNftPolling({
    scoreNfts: scores.items, authenticated, userId, getAccessToken,
    onRefresh: (items) => {
      if (userId && authSource
        && activeOwnerRef.current === archiveIdentityKey({ authSource, userId })) {
        writeArchiveCache({ authSource, userId }, 'scores', '/api/me/score-nfts', items);
        setScores({ items, phase: 'ready', error: null, resolved: true });
      }
    },
    onError: (error) => {
      if (userId && authSource
        && activeOwnerRef.current === archiveIdentityKey({ authSource, userId })) {
        setScores((current) => ({ ...current, phase: 'error', error }));
      }
    },
    onPollingChange: (polling) => {
      if (userId && authSource
        && activeOwnerRef.current === archiveIdentityKey({ authSource, userId })) setScores((current) => (
        polling && current.phase === 'ready' ? { ...current, phase: 'refreshing' } : current
      ));
    },
  });
  const currentKey = userId && authSource ? archiveIdentityKey({ authSource, userId }) : null;
  return { ownerId: ownerKey === currentKey ? userId : null, scores, recordings, materials, retry, markQueued };
}
