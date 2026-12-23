/** 收藏请求的结果；review = 上次铸造没完成，要人工处理，再点也没用。 */
export type FavoriteOutcome = 'accepted' | 'already' | 'review' | 'failed';
export type FavoriteStatus = 'idle' | 'success' | 'review' | 'failed';
export type FavoriteTarget = { tokenId: number; trackId: string };
export type FavoriteStatusMap = Readonly<Record<string, FavoriteStatus>>;

/**
 * 409 有两种含义：alreadyMinted = 早就收藏过（算成功）；needsReview = 上次失败待人工（不算成功）。
 * 其余非 2xx 一律按失败处理。
 */
export function favoriteOutcome(httpStatus: number, body: unknown): FavoriteOutcome {
  if (httpStatus >= 200 && httpStatus < 300) return 'accepted';
  const detail = (typeof body === 'object' && body !== null ? body : {}) as Record<string, unknown>;
  if (httpStatus === 409 && detail.alreadyMinted === true) return 'already';
  if (httpStatus === 409 && detail.needsReview === true) return 'review';
  return 'failed';
}

export function statusAfter(outcome: FavoriteOutcome): FavoriteStatus {
  return outcome === 'accepted' || outcome === 'already' ? 'success' : outcome;
}

/** 状态按「用户 + 曲目」隔离：换歌、换账号都不会串。 */
export function favoriteKey(userId: string | null | undefined, trackId: string): string {
  return JSON.stringify([userId ?? '', trackId]);
}

export function readFavorite(map: FavoriteStatusMap, userId: string | null | undefined, trackId: string): FavoriteStatus {
  return map[favoriteKey(userId, trackId)] ?? 'idle';
}
