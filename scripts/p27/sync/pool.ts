import soundSet from '../../../data/sound-sets/current-33.json';
import { select, type Asset } from './assets';

const TX_ID = /^[a-zA-Z0-9_-]{43}$/;

export type TrackBase = { week: number; base_ar_tx_id: string | null; base_bytes: number | null;
  base_sha256: string | null };
export type Cover = { ar_tx_id: string };

/**
 * 固定素材池：全部曲目底曲、33 个音效、全部 Score 封面。
 * 新 NFT 只会从这三类里取素材，传齐一次即可；只有新增曲目、音效或封面时才需要再跑。
 */
export function poolAssets(tracks: readonly TrackBase[], covers: readonly Cover[]): Asset[] {
  const assets = new Map<string, Asset>();
  const add = (asset: Asset) => {
    if (!TX_ID.test(asset.id)) throw new Error(`${asset.references[0]} 缺少有效的 43 位 txid`);
    if (!assets.has(asset.id)) assets.set(asset.id, asset);
  };
  for (const track of tracks) {
    add({ id: track.base_ar_tx_id ?? '', kind: 'audio', bytes: track.base_bytes,
      sha256: track.base_sha256 ?? undefined, references: [`No.${track.week} 底曲`] });
  }
  for (const sound of soundSet.entries) {
    add({ id: sound.arTxId, kind: 'audio', bytes: sound.bytes, sha256: sound.sha256,
      references: [`音效:${sound.key}`] });
  }
  for (const cover of covers) {
    add({ id: cover.ar_tx_id, kind: 'image', bytes: null, references: ['Score 封面池'] });
  }
  return [...assets.values()];
}

/** coverLimit：只取接下来最先会被发放的 N 张封面，0 = 不含封面（与 mint_score_enqueue 的取用顺序一致）。 */
export async function readPoolAssets(coverLimit?: number) {
  const tracks = await select<TrackBase>('tracks', 'week,base_ar_tx_id,base_bytes,base_sha256',
    { order: 'week' });
  const all = await select<Cover>('score_covers', 'ar_tx_id',
    { order: 'usage_count,created_at,ar_tx_id' });
  const covers = coverLimit === undefined ? all : all.slice(0, coverLimit);
  return {
    inventory: { startedAt: new Date().toISOString(), tracks: tracks.length, covers: covers.length, coversInPool: all.length },
    objects: poolAssets(tracks, covers),
  };
}
