import 'server-only';
import { cache } from 'react';
import { supabaseAdmin } from '@/src/lib/supabase';
import { resolveArUrl } from '@/src/lib/arweave';
import { explorerTxUrl } from '@/src/lib/chain/chain-config';
import { SCORE_NFT_ADDRESS } from '@/src/lib/chain/contracts';
import { getScoreOwner } from './score-fallback';
import { createScoreProvenance } from './score/metadata';
import type { ScoreProvenance } from './score/metadata';
import { getActiveScoreSnapshot } from './score/snapshot-source';
import { findScoreCreator } from './score/creator-source';
import { getChainDefinition } from '@/src/lib/chain/multichain/registry';
import { LEGACY_SCORE_CONTRACT, LEGACY_SCORE_EXPLORER } from './score/legacy-identity';
import { buildProcessingPlayback, type ProcessingPins } from './score/processing-playback';
import type { ScoreMintStatus, ScorePlaybackManifest } from '@/src/types/jam';
import type { ScorePlaybackBootstrap, ScoreSnapshotReceipt } from '@/src/features/score-playback/types';
import type { Track } from '@/src/types/tracks';
import { exposeTrack, type TrackRow } from '@/src/lib/track-contract';

type ScoreSource = 'database' | 'chain' | 'snapshot';
type PublicFailure = 'data_unavailable' | 'queue_failed' | 'metadata_unavailable' | 'snapshot_unavailable';
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
type ScorePageBase = {
  state: 'ready' | 'processing' | 'failed'; source: ScoreSource;
  id: string; queueId: string | null; tokenId?: number; queueStatus: ScoreMintStatus | null;
  chainId?: number; contractAddress?: string;
  trackTitle: string; creatorAddress: string; currentHolder: string | null;
  coverUrl: string; permanentEventCount: number | null;
  createdAt: string | null; confirmedAt: string | null;
  /** B3 迁移前兼容旧页面；新 UI 使用 createdAt 与 metadata 的确认来源。 */
  mintedAt: string; txHash?: string; etherscanUrl?: string; degraded?: boolean;
  animationUrl?: string; provenance: ScoreProvenance;
};
export type ScoreReadyData = ScorePageBase & {
  state: 'ready'; tokenId: number; track?: Track; eventCount: number;
  metadataRef: string; manifest: ScorePlaybackManifest;
  playbackBootstrap: ScorePlaybackBootstrap; snapshot: ScoreSnapshotReceipt;
};
export type ScoreProcessingData = ScorePageBase & {
  state: 'processing'; track: Track; eventCount: number; manifest?: never;
  playbackBootstrap: ScorePlaybackBootstrap | null;
};
export type ScoreFailedData = ScorePageBase & {
  state: 'failed'; track?: never; eventCount: number | null;
  publicFailure: PublicFailure; failureKind: string | null; manifest?: never;
};
export type ScorePageData = ScoreReadyData | ScoreProcessingData | ScoreFailedData;
export type { ScoreProvenance } from './score/metadata';

type QueueRow = ProcessingPins & {
  id: string; status: ScoreMintStatus; token_id: number | null; token_uri: string | null;
  tx_hash: string | null; uri_tx_hash: string | null; created_at: string;
  cover_ar_tx_id: string; failure_kind: string | null;
  user_id: string; pending_score_id: string; track_id: string;
};
const provenance = (input: Partial<Parameters<typeof createScoreProvenance>[0]> = {}) => (
  createScoreProvenance({
    contract: SCORE_NFT_ADDRESS, tokenId: null, holder: null, creator: null,
    mintTx: null, setUriTx: null, metadataRef: null, manifest: null,
    tokenUriSource: 'database', ...input,
  })
);

function unavailable(queue: QueueRow, eventCount: number): ScoreFailedData {
  const tokenId = queue.token_id ?? undefined;
  return {
    state: 'failed', source: 'database', id: tokenId == null ? queue.id : String(tokenId),
    queueId: queue.id, tokenId, queueStatus: queue.status,
    trackTitle: '作品资料暂不可用', creatorAddress: '', currentHolder: null,
    coverUrl: '', eventCount, permanentEventCount: null, createdAt: queue.created_at,
    confirmedAt: null, mintedAt: queue.created_at, publicFailure: 'data_unavailable',
    failureKind: queue.failure_kind, txHash: queue.tx_hash ?? undefined,
    etherscanUrl: queue.tx_hash ? explorerTxUrl(queue.tx_hash) : undefined,
    provenance: provenance({ tokenId: queue.token_id, mintTx: queue.tx_hash,
      setUriTx: queue.uri_tx_hash }),
  };
}

export const getScoreById = cache(async (id: string): Promise<ScorePageData | null> => {
  if (/^\d+$/.test(id)) {
    const tokenId = Number(id);
    if (!Number.isSafeInteger(tokenId) || tokenId < 1) return null;
    return getScoreByTokenId(tokenId);
  }
  if (!UUID_RE.test(id)) return null;
  return getScoreByQueueId(id);
});

export async function getScoreByTokenId(
  tokenId: number, asset?: { chainId: 10 | 11155420; contract: string },
): Promise<ScorePageData | null> {
  const contract = asset?.contract ?? LEGACY_SCORE_CONTRACT;
  const explorerBaseUrl = asset ? getChainDefinition(asset.chainId).explorerBaseUrl : LEGACY_SCORE_EXPLORER;
  let snapshot: Awaited<ReturnType<typeof getActiveScoreSnapshot>>;
  try {
    snapshot = await getActiveScoreSnapshot(tokenId, asset);
  } catch (error) {
    console.error('[score-source] verified snapshot invalid:', tokenId, error);
    return snapshotFailure(tokenId, null, contract, explorerBaseUrl);
  }
  if (!snapshot) {
    console.error('[score-source] verified snapshot missing:', asset?.chainId ?? 10, tokenId);
    return snapshotFailure(tokenId, null, contract, explorerBaseUrl);
  }
  const eventCount = snapshot.playbackBootstrap.events.length;
  const creator = await findScoreCreator(snapshot.queueId);
  return {
    state: 'ready', source: 'snapshot', id: String(tokenId), queueId: snapshot.queueId,
    tokenId, queueStatus: 'success', trackTitle: snapshot.trackTitle ?? snapshot.name ?? `Ripples #${tokenId}`,
    creatorAddress: creator ?? '', currentHolder: null, coverUrl: snapshot.coverUrl,
    eventCount, permanentEventCount: eventCount, createdAt: null,
    confirmedAt: snapshot.receipt.verifiedAt, mintedAt: snapshot.mintedAt ?? snapshot.receipt.verifiedAt,
    metadataRef: snapshot.metadataRef, manifest: snapshot.manifest,
    playbackBootstrap: snapshot.playbackBootstrap, snapshot: snapshot.receipt,
    provenance: provenance({ contract, explorerBaseUrl, tokenId, holder: null, creator, metadataRef: snapshot.metadataRef,
      manifest: snapshot.manifest, tokenUriSource: 'contract' }),
  };
}

function snapshotFailure(tokenId: number, holder: string | null, contract: string, explorerBaseUrl: string): ScoreFailedData {
  return {
    state: 'failed', source: 'snapshot', id: String(tokenId), queueId: null, tokenId,
    queueStatus: null, trackTitle: `Ripples #${tokenId}`, creatorAddress: '', currentHolder: holder,
    coverUrl: '', eventCount: null, permanentEventCount: null, createdAt: null,
    confirmedAt: null, mintedAt: '', degraded: true, publicFailure: 'snapshot_unavailable',
    failureKind: null, provenance: provenance({ contract, explorerBaseUrl, tokenId, holder }),
  };
}

async function getScoreByQueueId(queueId: string): Promise<ScorePageData | null> {
  const { data, error } = await supabaseAdmin.from('score_nft_queue').select(
    'id,status,token_id,token_uri,tx_hash,uri_tx_hash,created_at,cover_ar_tx_id,'
    + 'failure_kind,user_id,pending_score_id,track_id,'
    + 'base_ar_tx_id,base_sha256,base_bytes,sounds_map_ar_tx_id',
  ).eq('id', queueId).maybeSingle();
  if (error) {
    console.error('[score-source] queue query failed:', error);
    throw new Error('作品数据库暂时不可用');
  }
  if (!data) return null;
  const row = data as unknown as QueueRow;
  // 测试链队列可能有相同 tokenId，不能借旧数字链接误读成主网唱片。
  if (row.status === 'success' && row.token_id != null
    && process.env.NEXT_PUBLIC_CHAIN_ID === '10'
    && SCORE_NFT_ADDRESS.toLowerCase() === LEGACY_SCORE_CONTRACT.toLowerCase()) {
    return getScoreByTokenId(row.token_id);
  }
  return buildQueueScore(row);
}

async function buildQueueScore(queue: QueueRow): Promise<ScorePageData> {
  const [pending, trackResult, user, holder] = await Promise.all([
    supabaseAdmin.from('pending_scores').select('event_count,events_data').eq('id', queue.pending_score_id).maybeSingle(),
    supabaseAdmin.from('tracks').select('*').eq('id', queue.track_id).maybeSingle(),
    supabaseAdmin.from('users').select('evm_address').eq('id', queue.user_id).maybeSingle(),
    queue.token_id == null ? Promise.resolve(null) : getScoreOwner(queue.token_id),
  ]);
  const trackRow = trackResult.data as TrackRow | null;
  const creator = typeof user.data?.evm_address === 'string' ? user.data.evm_address : null;
  const eventCount = typeof pending.data?.event_count === 'number' ? pending.data.event_count : null;
  if (eventCount == null) throw new Error('作品事件数暂时不可用');
  if (trackResult.error || user.error) throw new Error('作品关联数据暂时不可用');
  if (!trackRow || !creator) {
    console.error('[score-source] required queue relation unavailable:', queue.id);
    return unavailable(queue, eventCount);
  }
  const track = exposeTrack(trackRow);
  let coverUrl = '';
  try { coverUrl = resolveArUrl(queue.cover_ar_tx_id); } catch { /* processing 保留文字身份。 */ }
  const base = {
    source: 'database' as const, queueId: queue.id, tokenId: queue.token_id ?? undefined,
    queueStatus: queue.status, trackTitle: track.title, creatorAddress: creator,
    currentHolder: holder, track, coverUrl, eventCount, permanentEventCount: null,
    createdAt: queue.created_at, confirmedAt: null, mintedAt: queue.created_at,
    txHash: queue.tx_hash ?? undefined,
    etherscanUrl: queue.tx_hash ? explorerTxUrl(queue.tx_hash) : undefined,
  };
  if (queue.status === 'failed') {
    return { ...base, track: undefined, state: 'failed',
      id: queue.token_id == null ? queue.id : String(queue.token_id),
      publicFailure: 'queue_failed', failureKind: queue.failure_kind,
      provenance: provenance({ tokenId: queue.token_id, holder, creator, mintTx: queue.tx_hash,
        setUriTx: queue.uri_tx_hash }) };
  }
  if (queue.status !== 'success') {
    return { ...base, state: 'processing', id: queue.id,
      playbackBootstrap: buildProcessingPlayback(queue, pending.data?.events_data),
      provenance: provenance({ tokenId: queue.token_id, holder, creator, mintTx: queue.tx_hash,
        setUriTx: queue.uri_tx_hash }) };
  }
  return unavailable(queue, eventCount);
}
