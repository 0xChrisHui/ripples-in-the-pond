import assert from 'node:assert/strict';
import test from 'node:test';
import { loadOfflineModule } from '../../p14-j/offline-module';
import * as redaction from '../../../src/lib/score-pack/redact';

/** 只替换数据库认领与两个任务本体，记录它们有没有被调用。 */
async function run(minute: number, options: { row?: object; claimError?: boolean; settleFails?: boolean } = {}) {
  const calls: string[] = [], logs: string[] = [];
  const { runSelfMintBackground } = loadOfflineModule<{ runSelfMintBackground(now: Date): Promise<void> }>(
    'src/lib/self-mint/server/background.ts', {
      'server-only': {}, 'node:crypto': { randomUUID: () => 'owner' }, '@/src/lib/score-pack/redact': redaction,
      '@/src/lib/supabase': { supabaseAdmin: { rpc: async (name: string) => {
        calls.push(name);
        return options.claimError ? { data: null, error: { message: '断线' } } : { data: options.row ? [options.row] : [], error: null };
      } } },
      './reconcile-job': { settleClaimedSelfMintOrder: async (_row: object, owner: string) => {
        calls.push(`settle:${owner}`);
        if (options.settleFails) throw new Error('链上状态未知');
        return { processed: 1 };
      } },
      '../asset-job': { runNextSelfMintAssetJob: async () => { calls.push('assets'); return { processed: 0 }; } },
    }, { console: { error: (...args: string[]) => logs.push(args.join(' ')) } });
  await runSelfMintBackground(new Date(Date.UTC(2026, 11, 23, 8, minute)));
  return { calls, logs };
}
const CLAIM = 'claim_score_self_mint_reconcile_job';

test('D23 ETH 唱片恢复每 5 分钟跑一轮，其余分钟不碰数据库', async () => {
  assert.deepEqual((await run(3)).calls, []);
  assert.deepEqual((await run(10)).calls, [CLAIM, 'assets'], '没有卡单时不得进入核对');
  assert.deepEqual((await run(10, { row: { id: 'row' } })).calls, [CLAIM, 'settle:owner', 'assets']);
});

test('D23 核对失败不影响资产任务，也不向外抛错', async () => {
  for (const options of [{ claimError: true }, { row: { id: 'row' }, settleFails: true }]) {
    const { calls, logs } = await run(0, options);
    assert.equal(calls.at(-1), 'assets');
    assert.equal(logs.length, 1);
    assert.match(logs[0], /reconcile failed/);
  }
});
