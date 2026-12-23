import type { OwnedScoreNFT } from '@/src/types/jam';
import { ownedScoreHref } from '../archive/score-route';

/** 只预取最前面两页（每页 3 张）的唱片；更靠后的点开时再加载。 */
export const SCORE_PREFETCH_LIMIT = 6;

export function scorePrefetchTargets(scores: readonly OwnedScoreNFT[], limit = SCORE_PREFETCH_LIMIT): string[] {
  const hrefs = scores.filter((score) => score.status === 'success' && score.tokenId != null).map(ownedScoreHref);
  return [...new Set(hrefs)].slice(0, limit);
}
