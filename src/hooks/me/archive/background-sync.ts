import { getDrafts } from '@/src/lib/draft-store';
import { readArchiveCache, validCachedRecording, writeArchiveCache, type ArchiveIdentity } from '../archive-cache';
import { syncLocalDrafts } from '../draft-sync';

type Params = {
  identity: ArchiveIdentity;
  getToken: () => Promise<string | null>;
  active: () => boolean;
};

/**
 * 登录后（或已登录用户录完一段）立刻在后台上传本机草稿，不等用户走到 /me。
 * 结果写进录音档案缓存：/me 一打开就能直接看到可铸造的行，再静默对账。
 */
export async function syncDraftsInBackground({ identity, getToken, active }: Params): Promise<void> {
  const drafts = getDrafts();
  if (!drafts.length) return;
  const token = await getToken();
  if (!token || !active()) return;
  const { uploaded } = await syncLocalDrafts(token, drafts, active);
  // 缓存里不放按键明细（试听时按需从服务端读）；没有曲目信息的行也不缓存，避免整批校验失败
  const rows = uploaded.filter((row) => row.track).map((row) => ({ ...row, events: undefined }));
  if (!rows.length) return;
  const fresh = new Set(rows.map((row) => row.key));
  const previous = readArchiveCache(identity, 'recordings', validCachedRecording)?.items ?? [];
  writeArchiveCache(identity, 'recordings', '/api/me/scores?light=1',
    [...previous.filter((row) => !fresh.has(row.key)), ...rows]);
}
