import assert from 'node:assert/strict';
import test from 'node:test';
import * as viem from 'viem';
import { optimism } from 'viem/chains';
import { loadOfflineModule } from '../../p14-j/offline-module';
import * as rpcErrors from '../../../src/lib/chain/broadcast/rpc-error';
import * as protocol from '../../../src/lib/chain/broadcast/protocol';

// 用真实广播协议跑真实 send.ts，只替换数据库、钱包和时钟。
async function runSend(msSpentBeforeRaw: number) {
  let now = Date.parse('2026-01-01T00:00:00.000Z');
  const deadline = now + 25_000;
  const row = { id: 'q', atomic_issuer: '0x01', atomic_ready_at: new Date(now).toISOString(),
    tx_hash: null as string | null, mint_attempted_at: null as string | null };
  const state = { wired: false, marker: null as unknown };
  const clock = class extends Date {
    constructor(value?: string | number) { super(value ?? now); }
    static now() { return now; }
  };
  const update = (values: Partial<typeof row>) => {
    const q = { eq: () => q, is: () => q, gt: () => q, select: () => q,
      maybeSingle: async () => { Object.assign(row, values); return { data: { id: row.id }, error: null }; },
      then: (done: (r: unknown) => void) => {
        if (row.tx_hash === null) Object.assign(row, values);
        done({ error: null });
      } };
    return q;
  };
  const { sendAtomic } = loadOfflineModule<{ sendAtomic(r: object, o: string, d: number): Promise<void> }>(
    'app/api/cron/process-score-queue/atomic/send.ts', {
      '@/src/lib/supabase': { supabaseAdmin: { from: () => ({ update }) } },
      '@/src/lib/chain/operator-wallet': { operatorWalletClient: { account: { address: '0xop' }, chain: {} } },
      '@/src/lib/chain/broadcast/operator': { broadcastOperator: (_: string, job: protocol.BroadcastJob, d: number) =>
        protocol.safeBroadcast({ now: () => now, renew: async () => true, read: async () => null,
          write: async mark => { state.marker = mark; }, confirmed: async () => true, nonceClear: async () => true,
          wait: async () => undefined, alarm: async () => undefined }, job, d) },
      '@/src/lib/chain/broadcast/guarded-wallet': { guardedWallet: (_a: unknown, _c: unknown,
        beforeRaw: (hash: string) => Promise<void>) => ({ writeContract: async () => {
          now += msSpentBeforeRaw;
          await beforeRaw('0xhash');
          state.wired = true;
          return '0xhash';
        } }) },
      './shared': { ATOMIC_ABI: [], issueArgs: () => [], saveAtomic: async (_: object, __: string,
        values: Partial<typeof row>) => { Object.assign(row, values); } },
    }, { Date: clock });
  await sendAtomic(row, 'owner', deadline);
  return { row, ...state };
}

test('广播前预算不足：交易没发出，哈希和发送戳都要撤回，下轮可重发', async () => {
  const { row, wired, marker } = await runSend(12_000);
  assert.equal(wired, false);
  assert.equal(marker, null);
  assert.equal(row.tx_hash, null);
  assert.equal(row.mint_attempted_at, null);
});

test('预算充足：正常发出并保留哈希', async () => {
  const { row, wired } = await runSend(1_000);
  assert.equal(wired, true);
  assert.equal(row.tx_hash, '0xhash');
  assert.notEqual(row.mint_attempted_at, null);
});

// 用真实 viem 产生 RPC 报错，确保识别的是生产上实际的错误链。
async function runConfirm(rpcError: { code: number; message: string }, minutesSinceSend: number) {
  const client = viem.createPublicClient({ chain: optimism, transport: viem.custom(
    { request: async () => { throw rpcError; } }, { retryCount: 0 }) });
  const { confirmAtomic } = loadOfflineModule<{ confirmAtomic(r: object, o: string): Promise<string> }>(
    'app/api/cron/process-score-queue/atomic/confirm.ts', {
      viem, '@/src/lib/chain/broadcast/rpc-error': rpcErrors,
      '@/src/lib/chain/public-client': { publicClient: {
        getTransactionReceipt: async () => ({ status: 'success', blockNumber: 1n, logs: [] }),
        getTransaction: async () => ({ to: '0x', input: '0x' }),
        readContract: client.readContract,
      } },
      '@/src/lib/chain/contracts': { SCORE_NFT_ADDRESS: `0x${'2'.repeat(40)}`,
        SCORE_NFT_ABI: viem.parseAbi(['function tokenURI(uint256) view returns (string)']) },
      './shared': { ATOMIC_ABI: viem.parseAbi(['function tokenIdByOrderId(bytes32) view returns (uint256)']),
        issueArgs: () => [], orderId: () => `0x${'0'.repeat(64)}`, tokenUri: () => '', saveAtomic: async () => {} },
    });
  return confirmAtomic({ tx_hash: '0xhash', expected_token_id: 1, atomic_issuer: `0x${'1'.repeat(40)}`,
    mint_attempted_at: new Date(Date.now() - minutesSinceSend * 60_000).toISOString() }, 'owner');
}

for (const error of [{ code: -32001, message: 'Requested resource not found.' },
  { code: -32000, message: 'header not found' }]) {
  test(`节点滞后（${error.message}）只等下一轮，不计失败`, async () => {
    assert.equal(await runConfirm(error, 1), 'minting_onchain');
  });
}
test('超过十五分钟仍读不到，照常报错', async () => {
  await assert.rejects(runConfirm({ code: -32001, message: 'Requested resource not found.' }, 20));
});
test('其他 RPC 错误照常报错', async () => {
  await assert.rejects(runConfirm({ code: -32602, message: 'invalid params' }, 1));
});
