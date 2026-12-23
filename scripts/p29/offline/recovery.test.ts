import assert from 'node:assert/strict';
import test from 'node:test';
import { HttpRequestError, LimitExceededRpcError } from 'viem';
import { loadOfflineModule } from '../../p14-j/offline-module';
import * as rpcErrors from '../../../src/lib/chain/broadcast/rpc-error';
import * as redaction from '../../../src/lib/score-pack/redact';
import * as rules from '../../../src/lib/score-pack/rules';
import { scoreQueueErrorDecision } from '../../../src/lib/permanent-core/permanent-wait';

const outage = () => new HttpRequestError({ url: 'https://rpc.example/v2/secret-key' });
const past = Math.floor(Date.now() / 1000) - 120;
const order = { chain_id: 1, score_contract: '0x01', order_id: '0xorder', voucher_deadline: past, token_id: 2,
  tx_hash: null as string | null, replacement_tx_hash: null, send_attempted_at: new Date(Date.now() - 6e5).toISOString() };

/** 只替换链上读取；finalizedAt 是最终确认区块的时间，mapped 是该订单在链上的兑现结果。 */
function chain(options: { finalizedAt?: number; mapped?: bigint; receipt?: object; fail?: Error } = {}) {
  return {
    getBlock: async () => ({ number: 9n, timestamp: BigInt(options.finalizedAt ?? past + 60) }),
    readContract: async () => { if (options.fail) throw options.fail; return options.mapped ?? 0n; },
    getTransactionReceipt: async () => {
      if (options.receipt) return options.receipt;
      throw Object.assign(new Error('无回执'), { name: 'TransactionReceiptNotFoundError' });
    },
    getContractEvents: async () => [], getBlockNumber: async () => 20n,
  };
}
const inspect = (client: object, row: object) => loadOfflineModule<{ inspectSelfMintOrder(r: object): Promise<{ state: string }> }>(
  'src/lib/self-mint/reconcile.ts', { 'server-only': {}, viem: { getAddress: (v: string) => v },
    './ethereum-score-contract': {},
    '@/src/lib/chain/multichain/public-client': { getChainPublicClient: () => client, getRequiredConfirmations: () => 5 },
    '@/src/lib/chain/multichain/registry': { getChainDefinition: () => ({ receiptTimeoutMs: 6e5 }),
      getConfiguredScoreDeploymentBlock: () => 1n } }).inspectSelfMintOrder(row);

test('D02/D09 关页或交易丢失：凭证在最终确认区块过期且未兑现才收口', async () => {
  assert.equal((await inspect(chain(), order)).state, 'expired');
  assert.equal((await inspect(chain({ finalizedAt: past - 1 }), order)).state, 'uncertain', '链上时间未到，不得收口');
  const fresh = { ...order, send_attempted_at: new Date().toISOString(), voucher_deadline: Math.floor(Date.now() / 1000) + 600 };
  assert.equal((await inspect(chain(), fresh)).state, 'pending');
});

type Rpc = { name: string; values: Record<string, unknown> };
async function reconcile(result: { state: string } | Error) {
  const calls: Rpc[] = [], updates: object[] = [];
  const query: Record<string, unknown> = { update: (values: object) => { updates.push(values); return query; },
    eq: () => query, then: (done: (v: object) => void) => done({ error: null }) };
  const { settleClaimedSelfMintOrder } = loadOfflineModule<{ settleClaimedSelfMintOrder(r: object, o: string): Promise<{ status: string }> }>(
    'src/lib/self-mint/server/reconcile-job.ts', { 'server-only': {}, 'node:crypto': { randomUUID: () => 'owner' },
      '@/src/lib/chain/broadcast/rpc-error': rpcErrors, '@/src/lib/score-pack/redact': redaction,
      '@/src/lib/supabase': { supabaseAdmin: { from: () => query, rpc: async (name: string, values: Record<string, unknown>) => {
        calls.push({ name, values });
        return { data: { status: 'expired' }, error: null };
      } } },
      '../reconcile': { inspectSelfMintOrder: async () => { if (result instanceof Error) throw result; return result; } },
      '../snapshot': {}, '@/src/lib/permanent-core/attestation': { PermanentResourceUnavailableError: class extends Error {} },
    });
  const outcome = await settleClaimedSelfMintOrder({ ...order, id: 'row' }, 'owner').then((v) => v.status, (e: Error) => e.name);
  return { calls, updates, outcome };
}

test('D09 过期订单带租约与截止时间收口；节点断线只还租约、不转人工、不泄露地址', async () => {
  const expired = await reconcile({ state: 'expired' });
  assert.equal(expired.outcome, 'expired');
  assert.deepEqual({ ...expired.calls[0].values }, { p_order_id: '0xorder', p_deadline: past, p_owner: 'owner',
    p_failure_code: 'AUTHORIZATION_EXPIRED' });
  const offline = await reconcile(outage());
  assert.equal(offline.outcome, 'HttpRequestError');
  assert.equal(offline.updates.length, 1);
  assert.ok(!('status' in offline.updates[0]));
  assert.doesNotMatch(JSON.stringify(offline.updates), /secret-key/);
});

test('D03/D08 原曲：无关哈希不阻断核对；全部凭证过期未用才释放', async () => {
  const run = (client: object, deadline = past) => loadOfflineModule<{
    inspectMaterialOrder(c: object, row: object, attempts: object[], o: object): Promise<{ state: string; deadline?: number }> }>(
    'src/lib/material-mint/inspect.ts', { viem: {}, './contract': {},
      './receipt-check': { verifyMaterialTransaction: () => { throw Error('交易与订单不符'); } } }).inspectMaterialOrder(client,
    { order_id: '0xorder', contract_address: '0x01', chain_id: 1, tx_hash: '0xwrong', scan_cursor: '1', status: 'unknown' },
    [{ digest: '0xd', deadline, tx_hashes: ['0xwrong'] }], { fromBlock: 1n, requiredConfirmations: 5 });
  const base = { ...chain(), getChainId: async () => 1, getTransaction: async () => ({}), readContract: async () => false };
  const done = await run(base);
  assert.equal(done.state, 'expired');
  assert.equal(done.deadline, past);
  assert.notEqual((await run(base, past + 6000)).state, 'expired');
});

test('D10 自付开包交易丢失：凭证作废后释放占位；断线不当成丢失', async () => {
  const run = async (dead: boolean, error: Error) => {
    const moves: string[] = [];
    const steps = loadOfflineModule<{ reconcileOrder(o: object): Promise<string> }>(
      'app/api/cron/process-score-pack/steps.ts', packImports(dead, error, moves), { process: { env: {} } });
    const outcome = await steps.reconcileOrder({ id: 'p', mode: 'eth_self_paid', status: 'submitted_unknown', tx_hash: '0xh',
      chain_id: 1, token_id: '2', voucher_deadline: past, sent_at: new Date().toISOString(),
      holder_address: '0x01', score_contract: '0x02', created_at: new Date().toISOString() })
      .catch((e: Error) => e.name);
    return { outcome, moves };
  };
  assert.deepEqual(await run(true, new Error('无回执')), { outcome: 'abandoned', moves: ['abandoned'] });
  assert.ok(!(await run(false, new Error('无回执'))).moves.includes('abandoned'));
  assert.deepEqual((await run(true, outage())).moves, []);
});

test('D01 原子铸造遇到临时错误只退避，不判死；严重错误与旧流程仍终止', () => {
  const row = { status: 'minting_onchain', retry_count: 9, issuance_mode: 'atomic' };
  const soft = scoreQueueErrorDecision(outage(), row as never, Date.now());
  assert.equal(soft.stalled, true);
  assert.equal(soft.update.status, undefined);
  assert.equal(soft.update.retry_count, 2, '计数到 3 就再也领不到了');
  assert.ok(Date.parse(soft.update.lease_expires_at!) - Date.now() > 9 * 60_000);
  assert.equal(scoreQueueErrorDecision(new Error('CRITICAL: 未知'), row as never, Date.now()).update.status, 'failed');
  assert.equal(scoreQueueErrorDecision(outage(), { ...row, issuance_mode: 'legacy' } as never, Date.now()).update.status, 'failed');
});

test('断线识别沿 cause 链查找，且不误伤普通错误', () => {
  assert.equal(rpcErrors.isRpcOutage(new Error('外层', { cause: new LimitExceededRpcError(new Error('429')) })), true);
  assert.equal(rpcErrors.isRpcOutage(new Error('合约回滚')), false);
  assert.equal(rpcErrors.isRpcOutage(null), false);
});

function packImports(dead: boolean, error: Error, moves: string[]) {
  return { viem: { getAddress: (v: string) => v }, '@/src/lib/supabase': {}, '@/src/lib/chain/chain-config': { CHAIN_ID_NUM: 10 },
    '@/src/lib/chain/broadcast/rpc-error': rpcErrors, '@/src/lib/score-pack/rules': rules, '@/src/lib/score-pack/redact': redaction,
    '@/src/lib/chain/broadcast/operator': {}, '@/src/lib/chain/broadcast/guarded-wallet': {}, '@/src/lib/score-pack/voucher': {},
    '@/src/lib/chain/operator-wallet': {},
    '@/src/lib/chain/multichain/public-client': { getChainPublicClient: () => ({ getTransactionReceipt: async () => { throw error; } }) },
    '@/src/lib/score-pack/contract': { getPackChainConfig: () => ({ chainId: 1 }) },
    '@/src/lib/score-pack/chain': { isVoucherDead: async () => dead, readOpened: async () => false, readScoreOwner: async () => '0x01' },
    '@/src/lib/score-pack/orders': { transitionOrder: async (_i: string, _f: string, to: string) => { moves.push(to); return {}; } },
  } as Record<string, unknown>;
}
