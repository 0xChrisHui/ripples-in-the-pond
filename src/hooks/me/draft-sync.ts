import { saveScore } from '@/src/data/jam-source';
import { removeDraft, type Draft } from '@/src/lib/draft-store';
import type { SaveScoreResponse } from '@/src/types/jam';
import { uploadedRecording, type ArchiveRecording } from './archive-data';

export type DraftSyncResult = {
  uploaded: ArchiveRecording[];
  failedIds: Set<string>;
};

const RETRY_DELAYS_MS = [250, 750] as const;

/** 全局共享：后台同步器与 /me 同时撞上同一份草稿时，只上传一次、两边都拿到结果。 */
const inflight = new Map<string, Promise<SaveScoreResponse>>();

async function uploadDraft(token: string, draft: Draft): Promise<SaveScoreResponse> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= RETRY_DELAYS_MS.length; attempt += 1) {
    try {
      return await saveScore(token, draft);
    } catch (error) {
      lastError = error;
      const delay = RETRY_DELAYS_MS[attempt];
      if (delay == null) break;
      await new Promise((resolve) => window.setTimeout(resolve, delay));
    }
  }
  throw lastError;
}

function uploadOnce(token: string, draft: Draft): Promise<SaveScoreResponse> {
  const existing = inflight.get(draft.clientDraftId);
  if (existing) return existing;
  const job = uploadDraft(token, draft).then((result) => {
    removeDraft(draft.trackId, draft.clientDraftId);
    return result;
  }).finally(() => { inflight.delete(draft.clientDraftId); });
  inflight.set(draft.clientDraftId, job);
  return job;
}

/**
 * 服务端按 user + clientDraftId 幂等；这里串行上传以限制前台后台争用。
 * 每传完一条立刻回调 onUploaded，调用方可以马上显示铸造按钮，不必等整批结束。
 */
export async function syncLocalDrafts(
  token: string,
  drafts: readonly Draft[],
  active: () => boolean,
  onUploaded?: (draft: Draft, recording: ArchiveRecording) => void,
): Promise<DraftSyncResult> {
  const uploaded: ArchiveRecording[] = [];
  const failedIds = new Set<string>();
  for (const draft of drafts) {
    if (!active()) break;
    try {
      const result = await uploadOnce(token, draft);
      if (!active()) break;
      const recording = uploadedRecording(draft, result);
      uploaded.push(recording);
      onUploaded?.(draft, recording);
    } catch (error) {
      if (!active()) break;
      console.error('录音上传失败，仍保留在本机:', error);
      failedIds.add(draft.clientDraftId);
    }
  }
  return { uploaded, failedIds };
}
