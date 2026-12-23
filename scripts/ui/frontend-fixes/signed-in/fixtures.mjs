// 登录后页面用的假数据。凭证没有签名，任何真服务器都不会接受。
import { readFileSync } from 'node:fs';

const catalog = JSON.parse(readFileSync(new URL('../../../../public/music-catalog/catalog.v1.json', import.meta.url), 'utf8'));
export const OWNER = '0x1111111111111111111111111111111111111111';
export const EVENTS = Array.from({ length: 24 }, (_, i) => ({ key: 'asdfghjk'[i % 8], time: 800 + i * 900, duration: 180 }));
export const TRACKS = catalog.tracks.map((t) => ({ id: t.trackId, title: t.title, week: t.displayNumber,
  audio_url: t.audioArUri, arweave_url: t.audioArUri, audio_gateway_urls: [`https://arweave.net/${t.audioArUri.slice(5)}`],
  cover: '#6A7898', island: '绿岛', created_at: '2026-04-09T13:35:27Z', published: true }));
const uuid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const hex = (n) => `0x${String(n).padStart(64, '0')}`;
const ago = (hours) => new Date(Date.now() - hours * 3_600_000).toISOString();
const ETH = '0x2222222222222222222222222222222222222222', tx = hex(77);

export const SCORES = {
  playable: { id: uuid(901), status: 'uploading_events', playable: true },
  minting: { id: uuid(902), status: 'setting_uri' },
  failed: { id: uuid(903), status: 'failed', failure: 'manual_review' },
};
const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
export const fakeCredential = `${encode({ alg: 'none' })}.${encode({ sub: 'preview-user', evm: OWNER, exp: 4_000_000_000 })}.unsigned`;

const score = (n, status, extra = {}) => ({ id: uuid(n), queueId: uuid(n), status, trackTitle: String(n), eventCount: 24 + n,
  failureKind: null, submittedAt: ago(n), mintMode: 'op_sponsored', chainId: 10, ...extra });
const eth = (n, status, extra = {}) => score(n, status, { mintMode: 'eth_self_paid', chainId: 1, contractAddress: ETH,
  orderId: hex(n), recipientAddress: OWNER, tokenId: 100 + n, ...extra });
const scoreNfts = [score(1, 'success', { tokenId: 1, txHash: tx }), score(2, 'minting_onchain'), score(3, 'pending', { earlierActiveCount: 3 }),
  score(4, 'failed', { failureKind: 'safe_retry' }), score(5, 'failed', { failureKind: 'manual_review' }),
  eth(6, 'ready_to_sign'), eth(7, 'manual_review'), eth(8, 'success', { txHash: tx })];
const recordings = [1, 5, 23].map((hours, i) => ({ id: uuid(20 + i), track: TRACKS[i + 3], seq: i + 1, eventCount: 24, packWanted: i === 0,
  createdAt: ago(hours), expiresAt: ago(hours - 24) }));
const nfts = TRACKS.slice(0, 9).map((track, i) => ({ id: uuid(40 + i), track, token_id: track.week, tx_hash: i === 1 ? '' : tx,
  minted_at: ago(30 + i * 20), edition: ['legacy', 'op_sbt', 'eth'][i % 3], chain_id: i % 3 === 2 ? 1 : 10, status: i === 1 ? 'pending' : 'success' }));
const echo = (key, status, tokenId) => ({ key, tokenId, name: 'Pond Echo', originWallet: OWNER, currentOwner: tokenId && OWNER,
  tokenUri: null, status, relation: tokenId ? 'current-owner' : 'origin-history', hasError: false });

export const SELF_MINT = ['preparing_assets', 'ready_to_sign', 'submitted', 'success', 'expired', 'failed', 'manual_review'];
export const MATERIAL = ['prepared', 'unknown', 'success', 'reverted'];
const selfOrder = (index) => { const status = SELF_MINT[index], sent = ['submitted', 'success'].includes(status);
  return { orderId: hex(500 + index), chainId: 1, scoreContract: ETH, tokenId: '107', recipientAddress: OWNER, tokenUri: null,
    txHash: sent ? tx : null, replacementTxHash: null, failedTxHash: null, authorizationDigest: null, sendAttempted: sent,
    blockNumber: status === 'success' ? '123' : null, confirmedAt: status === 'success' ? ago(1) : null, status,
    retryable: status === 'failed', failureCode: null, canContinue: true, assetStage: 'package' }; };
const deployed = catalog.tracks.find((t) => t.deployments.some((d) => d.chainId === 1 && d.contractAddress));
const deployment = deployed?.deployments.find((d) => d.chainId === 1);
const materialOrder = (index) => { const status = MATERIAL[index];
  return { orderId: hex(600 + index), trackId: deployed.trackId, chainId: 1, contractAddress: deployment.contractAddress, tokenId: deployment.tokenId,
    recipientAddress: OWNER, amount: 1, catalogRevision: catalog.revision, metadataUri: deployment.metadataUri, status, version: 1,
    txHash: status === 'success' ? tx : null, digest: null }; };
export const selfMintPath = (status) => `/me?mintOrder=${hex(500 + SELF_MINT.indexOf(status))}`;
export const materialPath = (status) => `/me/material/${hex(600 + MATERIAL.indexOf(status))}`;

/** 返回 [状态码, 内容]；null 表示没准备这份数据。mode：full 有作品 / empty 新用户 / error 全部读失败 / expired 看订单时登录过期。 */
export function answer(method, path, mode) {
  if (path === '/api/tracks') return [200, { tracks: TRACKS }];
  if (path === '/api/score-pack/status') return [200, { enabled: true, owner: OWNER, opened: false, account: ETH, accountDeployed: false, pack: null, order: null }];
  if (/^\/api\/scores\/\d+\/owner$/.test(path)) return [200, { owner: OWNER, href: null }];
  if (path === '/api/score/save') return [413, { error: '录音超过大小上限' }];
  if (method !== 'GET') return null;
  if (path === '/api/ping' || path === '/api/sounds') return path === '/api/ping' ? [200, { ok: true }] : null;
  if (mode === 'expired' && path.startsWith('/api/self-mint/order/')) return [401, { error: '未登录' }];
  if (mode === 'error') return [500, { error: '服务器内部错误' }];
  const full = mode === 'full' || mode === 'expired';
  if (path === '/api/me/score-nfts') return [200, { scoreNfts: full ? scoreNfts : [] }];
  if (path === '/api/me/scores') return [200, { scores: full ? recordings : [] }];
  if (/^\/api\/me\/scores\/.+\/events$/.test(path)) return [200, { events: EVENTS }];
  if (path === '/api/me/nfts') return [200, { nfts: full ? nfts : [] }];
  if (path === '/api/me/pond-echoes') return [200, { echoes: full ? [echo('e1', 'owned', '3'), echo('e2', 'confirming_onchain', null)] : [], onChainTotal: 1, truncated: false, originStatusUnavailable: false }];
  const self = path.match(/^\/api\/self-mint\/order\/0x0*(\d+)$/);
  if (self) return [200, selfOrder(Number(self[1]) - 500)];
  if (path === '/api/material-mint/status') return [200, { op: {}, orders: [] }];
  if (path === '/api/material-mint/orders') return [200, { orders: full ? MATERIAL.map((_, i) => materialOrder(i)) : [] }];
  const material = path.match(/^\/api\/material-mint\/orders\/0x0*(\d+)$/);
  if (material) return [200, materialOrder(Number(material[1]) - 600)];
  return null;
}
