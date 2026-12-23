import type { Dispatch, SetStateAction } from 'react';
import { fetchMyScores } from '@/src/data/jam-source';
import { getDrafts } from '@/src/lib/draft-store';
import { recordingsFrom, type ArchiveRecording } from '../archive-data';
import { writeArchiveCache, type ArchiveIdentity } from '../archive-cache';
import { loadingPhase, type ArchiveSlice } from '../archive-state';
import { syncLocalDrafts, type DraftSyncResult } from '../draft-sync';

type Context = {
  token: string;
  identity: ArchiveIdentity;
  active: () => boolean;
  /** 本次页面已上传但服务端列表还没回读到的录音（跨多次加载保留）。 */
  uploaded: Map<string, ArchiveRecording>;
  setRecordings: Dispatch<SetStateAction<ArchiveSlice<ArchiveRecording>>>;
};

const SOURCE = '/api/me/scores?light=1';

function message(error: unknown): string {
  return error instanceof Error ? error.message : '录音档案读取失败';
}

/** 把已上传的行换到对应本机行的位置：本机行消失，铸造按钮立刻可用。 */
function replaceLocal(items: ArchiveRecording[], localKey: string, row: ArchiveRecording) {
  if (items.some((item) => item.key === row.key)) return items.filter((item) => item.key !== localKey);
  const index = items.findIndex((item) => item.key === localKey);
  if (index < 0) return [...items.filter((item) => !item.key.startsWith('local-')), row,
    ...items.filter((item) => item.key.startsWith('local-'))];
  return [...items.slice(0, index), row, ...items.slice(index + 1)];
}

/**
 * 录音分区加载：列表读取与本机草稿上传并行，不再串成"读→传→再读"。
 * 每条草稿上传一返回就替换成可铸造的行；全部传完后才静默回读一次做对账。
 */
export async function loadRecordingsSection(ctx: Context): Promise<void> {
  const { token, identity, active, uploaded, setRecordings } = ctx;
  setRecordings((current) => ({ ...current, phase: loadingPhase(current), error: null }));
  const drafts = getDrafts();
  const sync = drafts.length ? syncLocalDrafts(token, drafts, active, (draft, row) => {
    uploaded.set(row.key, row);
    if (active()) setRecordings((current) => ({
      ...current, items: replaceLocal(current.items, `local-${draft.trackId}`, row),
    }));
  }) : null;
  const apply = (server: Awaited<ReturnType<typeof fetchMyScores>>, failures?: DraftSyncResult['failures']) => {
    writeArchiveCache(identity, 'recordings', SOURCE, recordingsFrom(server, []));
    const remoteIds = new Set(server.map((score) => score.id));
    for (const [key, row] of uploaded) if (row.pendingScoreId && remoteIds.has(row.pendingScoreId)) uploaded.delete(key);
    setRecordings({
      items: recordingsFrom(server, getDrafts(), failures, [...uploaded.values()]),
      phase: 'ready', error: null, resolved: true,
    });
  };

  let server: Awaited<ReturnType<typeof fetchMyScores>> | null = null;
  try {
    server = await fetchMyScores(token);
    if (!active()) return;
    apply(server);
  } catch (error) {
    if (active()) setRecordings((current) => ({ ...current, phase: 'error', error: message(error) }));
  }
  if (!sync) return;
  const result = await sync;
  if (!active()) return;
  try {
    // 没有新上传时，第一次读到的列表本来就是准的；只补上"上传失败"标记
    apply(result.uploaded.length || !server ? await fetchMyScores(token) : server, result.failures);
  } catch (error) {
    // 列表读不到时也要把本机行的失败原因标上，否则会一直显示“正在保存”
    const local = recordingsFrom([], getDrafts(), result.failures);
    if (active()) setRecordings((current) => ({
      ...current, phase: 'error', error: message(error),
      items: current.items.map((item) => local.find((row) => row.key === item.key) ?? item),
    }));
  }
}
