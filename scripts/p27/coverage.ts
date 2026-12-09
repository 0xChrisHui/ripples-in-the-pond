import '../_env';
import { createHash } from 'node:crypto';
import { parseScoreSnapshot, type ScoreSnapshotRow } from '../../src/data/score/snapshot-contract';
import { LEGACY_SCORE_CONTRACT } from '../../src/data/score/legacy-identity';
import { parseSoundsMap } from '../../src/features/score-playback/sounds-map';
import { readBounded } from '../../src/features/permanent-media/response-validation';
import { CLIP_MANIFEST_V1, getFrozenClipV1 } from '../../src/features/wallet-recipe/clip-manifest';
import { WALLET_RECIPE_GATEWAYS } from '../../src/lib/wallet-recipe/gateways';
import { parseWalletRecipeMetadataJsonV1 } from '../../src/lib/wallet-recipe/metadata-parser';

const MIRROR = 'https://pond-ripple.xyz/media';
const MAX_OBJECTS = 200;
const CONCURRENCY = 3;
const PAGE = 100;
const TX_ID = /^[a-zA-Z0-9_-]{43}$/;
const env = process.env;
type Kind = 'audio' | 'image' | 'json';
type Asset = { id: string; kind: Kind; bytes: number | null; references: string[] };
type Identity = { arTxId?: string; txId?: string; ref?: string; uri?: string; bytes?: number };
type ScoreKey = { chain_id: number; contract: string; token_id: number };
type Pointer = ScoreKey & { revision: number };
type Revision = Pointer & ScoreSnapshotRow;
type ScoreOrder = { token_id: number; token_uri: string; cover_ar_tx_id: string };
type SelfMint = ScoreOrder & { chain_id: number; score_contract: string };
type Echo = { token_id: number; token_uri: string; p14_contract: string; recipe: string;
  image_ar_tx_id: string; metadata_sha256: string };
const assets = new Map<string, Asset>();

function txId(ref: string | undefined): string {
  const id = ref?.replace(/^ar:\/\//, '');
  if (!id || !TX_ID.test(id)) throw new Error('永久资源缺少有效的 43 位 txid');
  return id;
}

function add(ref: string | undefined, kind: Kind, source: string, bytes?: number): void {
  const id = txId(ref);
  const asset = assets.get(id) ?? { id, kind, bytes: null, references: [] };
  if (asset.kind !== kind || (asset.bytes != null && bytes != null && asset.bytes !== bytes)) {
    throw new Error(`${id} 的资源类型或字节数冲突`);
  }
  asset.bytes ??= bytes ?? null;
  if (!asset.references.includes(source)) asset.references.push(source);
  assets.set(id, asset);
}

function addIdentity(item: Identity | undefined, kind: Kind, source: string): void {
  add(item?.arTxId ?? item?.txId ?? item?.ref ?? item?.uri, kind, source, item?.bytes);
}

async function select<T>(table: string, fields: string, filter: Record<string, string>): Promise<T[]> {
  const serverUrl = env.SERVER_SUPABASE_URL?.trim();
  const serverKey = env.SERVER_SUPABASE_SERVICE_ROLE_KEY?.trim();
  const url = serverUrl || env.NEXT_PUBLIC_SUPABASE_URL;
  const key = serverKey || env.SUPABASE_SERVICE_ROLE_KEY;
  if (Boolean(serverUrl) !== Boolean(serverKey) || !url || !key || !url.startsWith('https://')) {
    throw new Error('缺少成对的 Supabase HTTPS 服务端配置');
  }
  const endpoint = new URL(`/rest/v1/${table}`, url);
  endpoint.search = new URLSearchParams({ select: fields, ...filter }).toString();
  const rows: T[] = [];
  while (true) {
    const range = `${rows.length}-${rows.length + PAGE - 1}`;
    const response = await fetch(endpoint, { method: 'GET', redirect: 'error',
      headers: { apikey: key, Authorization: `Bearer ${key}`, Prefer: 'count=exact', Range: range },
      signal: AbortSignal.timeout(15_000),
    }).catch(() => { throw new Error(`${table} 的 SELECT 连接失败`); });
    if (!response.ok) throw new Error(`${table} 的 SELECT 返回 HTTP ${response.status}`);
    const page = await response.json() as T[];
    const total = Number(response.headers.get('content-range')?.split('/')[1]);
    rows.push(...page);
    if (rows.length === total) return rows;
    if (!Number.isSafeInteger(total) || !page.length || rows.length > total) {
      throw new Error(`${table} 的分页数量无法核对`);
    }
  }
}

async function readScores() {
  const scope = { environment: 'eq.production', chain_id: 'in.(1,10)', order: 'chain_id,contract,token_id' };
  const identity = ({ chain_id, contract, token_id }: ScoreKey) => `${chain_id}:${contract}:${token_id}`;
  const pointer = 'chain_id,contract,token_id,revision';
  const order = 'token_id,token_uri,cover_ar_tx_id';
  const active = await select<Pointer>('score_playback_snapshot_active', pointer, scope);
  const revisions = await select<Revision>('score_playback_snapshot_revisions', pointer +
    ',queue_id,schema_id,original_token_uri,metadata,events,sounds,resource_attestations,compatibility,content_sha256,verified_at',
  { ...scope, order: `${scope.order},revision` });
  const queue = await select<ScoreOrder>('score_nft_queue', order, { status: 'eq.success', order: 'id' });
  const selfMint = await select<SelfMint>('score_self_mint_orders', `${order},chain_id,score_contract`,
    { status: 'eq.success', chain_id: 'in.(1,10)', order: 'order_id' });
  const orders = [...queue.map(row => ({ ...row, chain_id: 10, contract: LEGACY_SCORE_CONTRACT.toLowerCase() })),
    ...selfMint.map(row => ({ ...row, contract: row.score_contract }))];
  const byRevision = new Map(revisions.map(row => [`${identity(row)}:${row.revision}`, row]));
  const scores = [];
  for (const pointer of active) {
    const row = byRevision.get(`${identity(pointer)}:${pointer.revision}`);
    const owner = `Score ${pointer.chain_id}#${pointer.token_id}`;
    if (!row) throw new Error(`${owner} 缺少 active revision`);
    const snapshot = await parseScoreSnapshot(row);
    const sources = snapshot.receipt.attestations as Record<string, Identity>;
    for (const role of ['events', 'soundSet', 'compatibility', 'package']) {
      if (sources[role]) addIdentity(sources[role], 'json', `${owner}/${role}`);
    }
    addIdentity(snapshot.playbackBootstrap.base, 'audio', `${owner}/base`);
    for (const [key, sound] of Object.entries(snapshot.playbackBootstrap.sounds)) {
      addIdentity(sound, 'audio', `${owner}/播放音效:${key}`);
    }
    const original = row.sounds as { entries?: Array<Identity & { key: string }> };
    for (const sound of original.entries ?? Object.values(parseSoundsMap(row.sounds))) {
      addIdentity(sound, 'audio', `${owner}/原清单音效:${sound.key}`);
    }
    if (snapshot.coverUrl) add(new URL(snapshot.coverUrl).pathname.slice(1), 'image', `${owner}/snapshot封面`);
    scores.push({ owner, chain: row.chain_id, contract: row.contract, compatibility: Boolean(row.compatibility),
      playbackBootstrap: snapshot.playbackBootstrap.schema === 'ripples.score-bootstrap.v1' });
  }
  for (const order of orders) {
    const row = active.find(row => identity(row) === identity(order));
    if (order.token_uri !== (row && byRevision.get(`${identity(row)}:${row.revision}`)?.original_token_uri)) {
      throw new Error(`Score ${order.chain_id}#${order.token_id} 的成功订单缺少匹配的 active snapshot`);
    }
    add(order.cover_ar_tx_id, 'image', `Score ${order.chain_id}#${order.token_id}/订单封面`);
  }
  return { scores, opQueue: queue.length, selfMint: selfMint.length };
}

async function readEchoes() {
  const rows = await select<Echo>('wallet_recipe_queue',
    'token_id,token_uri,p14_contract,recipe,image_ar_tx_id,metadata_sha256',
    { status: 'eq.success', chain_id: 'eq.10', order: 'p14_contract,token_id' });
  for (const row of rows) {
    const owner = `Echo 10#${row.token_id}`;
    let json: string | undefined;
    const id = txId(row.token_uri);
    for (const gateway of WALLET_RECIPE_GATEWAYS) {
      try {
        const response = await fetch(`${gateway}/${id}`, { signal: AbortSignal.timeout(12_000) });
        if (!response.ok) { await response.body?.cancel(); continue; }
        const bytes = Buffer.from(await readBounded(response, 32_768));
        if (createHash('sha256').update(bytes).digest('hex') === row.metadata_sha256) {
          json = bytes.toString('utf8');
          break;
        }
      } catch { /* 尝试下一网关的同一份永久数据。 */ }
    }
    if (!json) throw new Error(`${owner} 的永久元数据未通过生产记录的 SHA-256 核对`);
    const metadata = parseWalletRecipeMetadataJsonV1(json, {
      decoderTxId: txId(env.WALLET_RECIPE_DECODER_V1_TX_ID),
      clipManifestTxId: txId(env.WALLET_RECIPE_CLIP_MANIFEST_V1_TX_ID),
      imageTxId: txId(row.image_ar_tx_id), clipManifest: CLIP_MANIFEST_V1,
    });
    if (row.recipe !== metadata.properties.recipe) throw new Error(`${owner} 的 recipe 不一致`);
    add(metadata.image, 'image', `${owner}/封面`);
    add(metadata.properties.clipManifest, 'json', `${owner}/clip manifest`);
    for (const [key, clip] of Object.entries(metadata.properties.clips)) {
      add(clip.uri, 'audio', `${owner}/clip:${key}`, getFrozenClipV1(key).bytes);
    }
  }
  return rows.map(row => ({ token: row.token_id, contract: row.p14_contract }));
}

async function probe(url: string, method: 'HEAD' | 'GET', redirect: RequestRedirect = 'error') {
  const headers = new Headers({ 'Accept-Encoding': 'identity' });
  if (method === 'GET') headers.set('Range', 'bytes=0-0');
  try {
    const response = await fetch(url, { method, headers, redirect, signal: AbortSignal.timeout(12_000) });
    const { status, headers: h } = response;
    await response.body?.cancel();
    return { status, type: h.get('content-type'), length: h.get('content-length'),
      range: h.get('content-range'), server: h.get('server') };
  } catch { return { status: null, type: null, length: null, range: null, server: null }; }
}

async function probeAsset(asset: Asset) {
  const url = `${MIRROR}/${asset.id}`;
  const head = await probe(url, 'HEAD');
  const range = await probe(url, 'GET');
  let original = null;
  if (!asset.bytes && head.status === 404 && range.status === 404) {
    for (const gateway of WALLET_RECIPE_GATEWAYS) {
      const origin = `${gateway}/${asset.id}`;
      for (const method of ['HEAD', 'GET'] as const) {
        const result = await probe(origin, method, 'follow');
        const total = Number(result.status === 200 ? result.length : result.range?.match(/^bytes 0-0\/(\d+)$/)?.[1]);
        const mime = result.type?.split(';')[0].trim();
        if (Number.isSafeInteger(total) && total > 0 && (mime?.startsWith(`${asset.kind}/`) ||
          (asset.kind === 'json' && ['application/json', 'text/json', 'text/plain'].includes(mime ?? '')))) {
          original = { bytes: total, mime, gateway };
          break;
        }
      }
      if (original) break;
    }
  }
  return { ...asset, head, range, original };
}

async function main() {
  const inventory = { startedAt: new Date().toISOString(), ...await readScores(), echoes: await readEchoes() };
  const objects = [...assets.values()].sort((a, b) => a.id.localeCompare(b.id));
  if (!objects.length || objects.length > MAX_OBJECTS) throw new Error(`对象数量 ${objects.length} 超出核查范围 1–${MAX_OBJECTS}`);
  const results = [];
  for (let offset = 0; offset < objects.length; offset += CONCURRENCY) {
    results.push(...await Promise.all(objects.slice(offset, offset + CONCURRENCY).map(probeAsset)));
  }
  console.log(JSON.stringify({ ...inventory, completedAt: new Date().toISOString(), assets: results }));
}

void main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : '资源核查失败');
  process.exitCode = 1;
});
