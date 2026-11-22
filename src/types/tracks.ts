import type { WalletRecipeHealth } from './wallet-recipe-health';

/**
 * 共享类型定义 — Track A / Track B / Track C 都用这套契约
 * 改这个文件前所有线必须对齐
 *
 * 冻结的 API 端点命名：
 *   GET  /api/tracks          → TracksListResponse
 *   GET  /api/tracks/[id]     → TrackDetailResponse
 *   GET  /api/me/nfts         → MyNFTsResponse
 *   POST /api/mint/material   → { result: 'ok', mintId: string }（Phase 0 已有）
 *   GET  /api/health          → HealthResponse
 */

/** tracks 表的一行 */
export interface Track {
  id: string;
  title: string;
  /** 周数编号，1-108 */
  week: number;
  /** 音频文件路径（Phase 1 用 /tracks/xxx.mp3，Phase 2 换 Arweave） */
  audio_url: string;
  /** 永久音频身份；尚未冻结时为 null。 */
  arweave_url: string | null;
  /** API 从永久身份派生的 HTTPS 网关候选，不包含裸 ar://。 */
  audio_gateway_urls: string[];
  /** 封面颜色或图片 URL */
  cover: string;
  /** 所属岛屿/群组 */
  island: string;
  created_at: string;
  /** Phase 6 B6：A 组 demo 只显 published=true 的 5 球 */
  published: boolean;
}

/** mint_events 表的一行 */
export interface MintEvent {
  id: string;
  mint_queue_id: string | null;
  user_id: string;
  track_id: string;
  token_id: number;
  tx_hash: string;
  minted_at: string;
}

/** 个人页用：用户拥有的 NFT 概要 */
export interface OwnedNFT {
  /** pending 队列关联曲目暂不可用时为 null。 */
  track: Track | null;
  token_id: number;
  tx_hash: string;
  minted_at: string;
  /** 记录唯一标识；旧缓存可能没有，渲染时回退到 tx_hash。 */
  id?: string;
  /** legacy=首页收藏(OP旧合约)；op_sbt=/tracks 的 OP SBT；eth=/tracks 的 Ethereum NFT。同一首可并存，不去重。 */
  edition?: 'legacy' | 'op_sbt' | 'eth';
  chain_id?: number;
  status?: 'pending' | 'success';
}

/** API 响应：GET /api/tracks */
export interface TracksListResponse {
  tracks: Track[];
}

/** API 响应：GET /api/tracks/[id] */
export interface TrackDetailResponse {
  track: Track;
  /** 当前用户是否已铸造 */
  minted: boolean;
  /** 如果有 pending 的 mint 请求 */
  pending: boolean;
}

/** API 响应：GET /api/me/nfts */
export interface MyNFTsResponse {
  nfts: OwnedNFT[];
}

/** API 响应：GET /api/health */
export interface HealthResponse {
  db: 'ok' | 'error';
  wallet: 'ok' | 'low' | 'critical';
  walletBalance: string;
  pendingJobs: number;
  scoreQueue: Record<string, number> | null;
  scoreQueueManualReview: number;
  jwtBlacklistSize: number;
  lastBalanceAlert: string | null;
  /** Phase 6 E1：material mint_queue 失败/卡住聚合视图 */
  mintQueue: {
    failed: number;
    /** status=minting_onchain + tx_hash 为空 + updated_at > 3 分钟前 */
    stuck: number;
    /** 队列最老一笔 pending/minting 的等待秒数；空队列为 null */
    oldestAgeSeconds: number | null;
  };
  /** A16: upstash = Upstash 已配置；fallback = 未配置（生产 fail-closed）*/
  lockProvider?: 'upstash' | 'fallback';
  /** P14 D5：钱包配方空投的独立健康面，不泄露任何凭证。 */
  walletRecipe: WalletRecipeHealth;
}
