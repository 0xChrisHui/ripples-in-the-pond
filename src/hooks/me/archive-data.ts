import type { Draft } from '@/src/lib/draft-store';
import { DRAFT_TTL_MS } from '@/src/lib/constants';
import { msg, type Msg } from '@/src/i18n/msg';
import type { UploadProblem } from '@/src/hooks/jam/upload-problem';
import type { KeyEvent, MyScoresResponse, SaveScoreResponse } from '@/src/types/jam';
import type { OwnedNFT, Track } from '@/src/types/tracks';
import { toPlayerTrack } from '@/src/lib/music-catalog/player-adapter';

/** 上传响应不带曲目；从本地目录取，取不到就不显示试听（铸造不受影响）。 */
function catalogTrack(trackId: string): Track | undefined {
  try { return toPlayerTrack(trackId); } catch { return undefined; }
}

export type ArchiveRecording = {
  key: string;
  title: string;
  createdAt: string;
  expiresAt: string;
  pendingScoreId?: string;
  track?: Track;
  events?: KeyEvent[];
  eventCount: number;
  packWanted?: boolean;
  /** 本机录音没传上去的原因；没有值表示还在上传 */
  uploadProblem?: UploadProblem;
  awaitingRefresh?: boolean;
  /** 显示用标题（随语言切换）；title 保留中文原值供缓存与旧逻辑使用 */
  label?: Msg;
};

export function uploadedRecording(
  draft: Draft,
  result: SaveScoreResponse,
): ArchiveRecording {
  return {
    key: `server-${result.scoreId}`,
    title: '已上传录音',
    label: msg('me.recording.uploaded'),
    createdAt: draft.createdAt,
    expiresAt: result.expiresAt,
    pendingScoreId: result.scoreId,
    track: catalogTrack(draft.trackId),
    events: draft.eventsData,
    eventCount: draft.eventsData.length,
    // 刚上传的草稿不可能已有开包意图；直接给 false，勾选框和铸造按钮不必等回读
    packWanted: false,
    awaitingRefresh: true,
  };
}

export function recordingsFrom(
  server: MyScoresResponse['scores'],
  drafts: Draft[],
  failures: ReadonlyMap<string, UploadProblem> = new Map(),
  uploaded: ArchiveRecording[] = [],
): ArchiveRecording[] {
  const remote = server.map((score) => ({
    key: `server-${score.id}`,
    title: `${score.track.title} · 第 ${score.seq} 次录音`,
    // 原曲标题是编号，要带上“原曲”才看得懂
    label: msg(/^\d+$/.test(score.track.title) ? 'me.recording.remoteNumbered' : 'me.recording.remote', { track: score.track.title, seq: score.seq }),
    createdAt: score.createdAt,
    expiresAt: score.expiresAt,
    pendingScoreId: score.id,
    track: score.track,
    events: score.events,
    eventCount: score.eventCount,
    packWanted: score.packWanted,
  }));
  const remoteIds = new Set(server.map((score) => score.id));
  const waiting = uploaded.filter((row) => (
    row.pendingScoreId && !remoteIds.has(row.pendingScoreId)
  ));
  const local = drafts.map((draft, index) => ({
    key: `local-${draft.trackId}`,
    title: `本机录音 · ${String(index + 1).padStart(2, '0')}`,
    label: msg('me.recording.local', { index: String(index + 1).padStart(2, '0') }),
    createdAt: draft.createdAt,
    expiresAt: new Date(new Date(draft.createdAt).getTime() + DRAFT_TTL_MS).toISOString(),
    eventCount: draft.eventsData.length,
    uploadProblem: failures.get(draft.clientDraftId),
  }));
  return [...remote, ...waiting, ...local];
}

function validDate(value: unknown): value is string {
  return typeof value === 'string' && Number.isFinite(Date.parse(value));
}

function validCachedMaterial(value: unknown): value is OwnedNFT {
  if (typeof value !== 'object' || value === null) return false;
  const nft = value as Record<string, unknown>;
  const track = nft.track as Record<string, unknown> | null;
  const validTrack = track === null || (
    typeof track === 'object' &&
    typeof track.title === 'string' &&
    typeof track.island === 'string'
  );
  return (
    Number.isFinite(nft.token_id) &&
    typeof nft.tx_hash === 'string' &&
    validDate(nft.minted_at) &&
    validTrack
  );
}

/** 缓存只作为秒开提示；任一条结构损坏就放弃整批并继续读取远端。 */
export function validCachedMaterials(value: unknown): OwnedNFT[] {
  return Array.isArray(value) && value.every(validCachedMaterial) ? value : [];
}
