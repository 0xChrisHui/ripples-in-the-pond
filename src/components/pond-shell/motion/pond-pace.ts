import type { PondPace } from '../../pond-gl-test3/frame/frame-math';
import type { PondRoute, PondRouteTransaction } from '../transition/types';

/** 水塘只作可见背景的页面；曲目页的圆与首页都是主体，不在此列。 */
const BACKDROP_ROUTES: readonly PondRoute[] = ['archive', 'artist', 'echo', 'detail'];

/** 过渡期间一律全速；停稳后背景页降到约 30 帧，唱片页只在没有水面球演出时降。 */
export function pondPaceFor(
  transaction: Pick<PondRouteTransaction, 'current' | 'stage'> | undefined, spheresPerforming: boolean,
): PondPace {
  if (!transaction || transaction.stage !== 'stable') return 'full';
  if (BACKDROP_ROUTES.includes(transaction.current)) return 'calm';
  return transaction.current === 'score' && !spheresPerforming ? 'calm' : 'full';
}
