// Arweave 核心工具：多网关 fallback + Turbo SDK 上传
// 本文件不带 'server-only'，以便 scripts/ 在 tsx 下 import 同一份逻辑。
// Next.js 运行时请统一从 '@/lib/arweave' (index.ts) 引入——那里有 server-only 守护。

import { readFileSync } from 'node:fs';
import {
  TurboFactory,
  type TurboAuthenticatedClient,
  type TokenType,
} from '@ardrive/turbo-sdk';
import {
  ARWEAVE_GATEWAYS,
  resolveArUrl,
} from './shared';

export { ARWEAVE_GATEWAYS, resolveArUrl } from './shared';
export type { ArweaveGateway } from './shared';

// 多网关 fallback 列表，顺序即优先级
// P14-J：取数据与上传后读回使用三家已核实的网关；permagate 已下线。
// 历史 permagate 引用仅在 shared.ts 的地址识别中保留。
// Phase 3 S0 硬门槛：本机 verify-arweave-cors.ts 作 smoke test，
// 真正的"全球可达"验证延后到 S6 真部署 decoder 后浏览器跨设备手测。
// 注：早期版本列的 ar-io.dev / arweave.dev / gateway.irys.xyz 是错列/被 ESET 拦。
const TX_ID_RE = /^[a-zA-Z0-9_-]{43}$/;

/**
 * 从 Arweave 下载文件——依次尝试所有网关，任何一个成功即返回。
 * 所有网关都失败时抛错，把每个网关的失败原因拼在一起便于排查。
 */
export async function fetchFromArweave(txId: string): Promise<Buffer> {
  if (!TX_ID_RE.test(txId)) {
    throw new Error(`Invalid Arweave txId: ${txId}`);
  }
  const errors: string[] = [];
  for (const gw of ARWEAVE_GATEWAYS) {
    try {
      const res = await fetch(`${gw}/${txId}`);
      if (!res.ok) {
        errors.push(`${gw}: HTTP ${res.status}`);
        continue;
      }
      return Buffer.from(await res.arrayBuffer());
    } catch (e) {
      errors.push(`${gw}: ${(e as Error).message}`);
    }
  }
  throw new Error(
    `All Arweave gateways failed for ${txId}:\n${errors.join('\n')}`,
  );
}

export type UploadResult = {
  txId: string;
  url: string;
  uploaderAddress: string;
  costWinc: string;
  dataCaches: string[];
  fastFinalityIndexes: string[];
};
export type UploadTag = { name: string; value: string };
export type TurboUploadBudget = {
  effectiveBalanceWinc: string;
  requiredWinc: string;
  itemCostsWinc: string[];
};

type WalletFile = {
  address: string;
  privateKey: string;
  token: TokenType;
};

let cachedClient: TurboAuthenticatedClient | null = null;

/**
 * 懒加载 Turbo 客户端。两种读取方式（优先级从高到低）：
 * 1. TURBO_WALLET_JWK 环境变量（JSON 字符串，Vercel 部署用）
 * 2. TURBO_WALLET_PATH 文件路径（本地开发兼容）
 */
function getTurboClient(): TurboAuthenticatedClient {
  if (cachedClient) return cachedClient;

  let wallet: WalletFile;
  const jwkEnv = process.env.TURBO_WALLET_JWK;
  if (jwkEnv) {
    // Vercel CLI pull 会把多行值写成字面量 \n；还原后再解析，不记录密钥内容。
    const normalized = jwkEnv.replace(/\\r\\n|\\n|\\r/g, '').trim();
    wallet = JSON.parse(normalized) as WalletFile;
  } else {
    const path = process.env.TURBO_WALLET_PATH;
    if (!path) {
      throw new Error(
        'TURBO_WALLET_JWK 或 TURBO_WALLET_PATH 需至少配一个',
      );
    }
    wallet = JSON.parse(readFileSync(path, 'utf-8')) as WalletFile;
  }

  cachedClient = TurboFactory.authenticated({
    privateKey: wallet.privateKey,
    token: wallet.token,
  });
  return cachedClient;
}

/**
 * 把 buffer 上传到 Arweave，返回 { txId, url }。
 * 内部走 Turbo SDK 签名 + 上传，credits 从 TURBO_WALLET_PATH 指向的钱包扣。
 */
export async function uploadBuffer(
  buffer: Buffer,
  contentType: string,
  tags: readonly UploadTag[] = [],
): Promise<UploadResult> {
  if (tags.some((tag) => tag.name.toLowerCase() === 'content-type')) {
    throw new Error('额外 tags 不得覆盖 Content-Type');
  }
  const client = getTurboClient();
  const result = await client.upload({
    data: buffer,
    dataItemOpts: {
      tags: [{ name: 'Content-Type', value: contentType }, ...tags],
    },
  });
  return {
    txId: result.id,
    url: resolveArUrl(result.id),
    uploaderAddress: result.owner,
    costWinc: result.winc,
    dataCaches: result.dataCaches,
    fastFinalityIndexes: result.fastFinalityIndexes,
  };
}

/** 上传前一次性核对余额；byteCounts 应包含失败重传缓冲。 */
export async function getTurboUploadBudget(
  byteCounts: readonly number[],
  requireCoverage = true,
): Promise<TurboUploadBudget> {
  if (!byteCounts.length || byteCounts.some((value) => !Number.isInteger(value) || value <= 0)) {
    throw new Error('Turbo 预算必须提供有限正整数 bytes');
  }
  const client = getTurboClient();
  const [balance, costs] = await Promise.all([
    client.getBalance(),
    client.getUploadCosts({ bytes: [...byteCounts] }),
  ]);
  const required = costs.reduce((sum, item) => sum + BigInt(item.winc), 0n);
  if (requireCoverage && BigInt(balance.effectiveBalance) < required) {
    throw new Error(`Turbo credits 不足：需要 ${required} winc，可用 ${balance.effectiveBalance} winc`);
  }
  return {
    effectiveBalanceWinc: balance.effectiveBalance,
    requiredWinc: required.toString(),
    itemCostsWinc: costs.map((item) => item.winc),
  };
}

/** 上传还没开始就失败：确定没有产生任何永久文件，可以放心稍后重试。 */
export class UploadNotStartedError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = 'UploadNotStartedError';
  }
}

/** 写入“上传中”之前调用：欠费或上传服务不可用时提前退出，避免落入结果未知而转人工。 */
export async function assertUploadFunded(bytes: number): Promise<void> {
  try {
    await getTurboUploadBudget([bytes]);
  } catch (error) {
    throw new UploadNotStartedError(
      `上传尚未开始：${error instanceof Error ? error.message : String(error)}`, { cause: error },
    );
  }
}
