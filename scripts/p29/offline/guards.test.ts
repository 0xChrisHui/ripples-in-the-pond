import assert from 'node:assert/strict';
import test from 'node:test';
import { loadOfflineModule } from '../../p14-j/offline-module';
import * as redaction from '../../../src/lib/score-pack/redact';
import { fetchAllRows } from '../../../src/lib/performance/fetch-all-rows';

test('D20 超过 1000 行时翻页读全，出错不返回半截数据', async () => {
  const all = Array.from({ length: 2500 }, (_, id) => ({ id }));
  const ranges: number[][] = [];
  const rows = await fetchAllRows(async (from, to) => { ranges.push([from, to]); return { data: all.slice(from, to + 1), error: null }; });
  assert.equal(rows.length, 2500);
  assert.deepEqual(ranges, [[0, 999], [1000, 1999], [2000, 2999]]);
  await assert.rejects(fetchAllRows(async () => ({ data: null, error: { message: '断线' } })), /断线/);
});

test('D15 黑名单读不到时抛错，不放行也不当成已登出', async () => {
  const verify = async (reply: object) => {
    const query = { select: () => query, eq: () => query, maybeSingle: async () => reply };
    const { verifyJwt } = loadOfflineModule<{ verifyJwt(t: string): Promise<{ sub: string } | null> }>('src/lib/auth/jwt.ts', {
      'server-only': {}, '../supabase': { supabaseAdmin: { from: () => query } }, crypto: { randomUUID: () => 'j' },
      jose: { importPKCS8: async () => ({}), importSPKI: async () => ({}), SignJWT: class {},
        jwtVerify: async () => ({ payload: { sub: 'user', evm: '0x01', jti: 'j', exp: 9e9 } }) },
    }, { process: { env: { JWT_PUBLIC_KEY: 'k', JWT_PRIVATE_KEY: 'k' } } });
    return verifyJwt('token');
  };
  assert.equal((await verify({ data: null, error: null }))?.sub, 'user');
  assert.equal(await verify({ data: { jti: 'j' }, error: null }), null);
  await assert.rejects(verify({ data: null, error: { message: '超时' } }));
});

test('D11 上传额度不足时暂停：不耗重试次数，五分钟后再试', async () => {
  class UploadNotStartedError extends Error {}
  const updates: Record<string, unknown>[] = [];
  const row = { id: 'r', order_id: '0xo', status: 'preparing_assets', retry_count: 2 };
  const query = { select: () => query, eq: () => query, or: () => query,
    update: (v: Record<string, unknown>) => { updates.push(v); return query; },
    maybeSingle: async () => ({ data: row, error: null }), single: async () => ({ data: row, error: null }),
    then: (done: (v: object) => void) => done({ data: [row], error: null }) };
  const { runNextSelfMintAssetJob } = loadOfflineModule<{ runNextSelfMintAssetJob(): Promise<object> }>(
    'src/lib/self-mint/asset-job.ts', { 'server-only': {}, 'node:crypto': { randomUUID: () => 'owner' },
      '@/src/lib/supabase': { supabaseAdmin: { from: () => query, rpc: async () => ({ data: [row], error: null }) } },
      '@/src/lib/arweave': { UploadNotStartedError }, '@/src/lib/score-pack/redact': redaction,
      './assets': { processSelfMintAsset: async () => { throw new UploadNotStartedError('余额不足'); } }, './order': {} });
  await runNextSelfMintAssetJob().catch(() => undefined);
  const saved = updates.at(-1)!;
  assert.equal(saved.failure_code, 'UPLOAD_PAUSED');
  assert.ok(!('retry_count' in saved) || saved.retry_count === 2);
  assert.notEqual(saved.status, 'manual_review');
  assert.ok(Date.parse(String(saved.lease_expires_at)) > Date.now() + 4 * 60_000);
});

test('D22 空投剩余人数读不到时不得提前收尾', async () => {
  const finished: unknown[] = [];
  const run = async (reply: object) => {
    const query = { select: () => query, eq: () => query, in: () => query, update: (v: unknown) => { finished.push(v); return query; },
      then: (done: (v: object) => void) => done(reply) };
    const { maybeFinishRound } = loadOfflineModule<{ maybeFinishRound(id: string): Promise<void> }>(
      'app/api/cron/process-airdrop/steps.ts', { '@/src/lib/supabase': { supabaseAdmin: { from: () => query } },
        '@/src/lib/chain/operator-wallet': {}, '@/src/lib/chain/contracts': {}, '@/src/lib/alerts/resend': {},
        '@/src/lib/chain/broadcast/operator': {}, '@/src/lib/chain/broadcast/guarded-wallet': {},
        '@/src/lib/chain/broadcast/rpc-error': {}, '@/src/lib/score-pack/redact': redaction });
    await maybeFinishRound('round');
  };
  await assert.rejects(run({ count: null, error: { message: '断线' } }));
  await run({ count: 2, error: null });
  assert.equal(finished.length, 0);
  await run({ count: 0, error: null });
  assert.equal(finished.length, 1);
});

test('D05/D06 验证码：同一手机号试错过多会被挡住', async () => {
  const keys: string[] = [];
  const next = { NextResponse: { json: (body: object, init?: { status?: number }) => ({ body, status: init?.status ?? 200 }) } };
  const quota = (blocked: string) => ({ takeQuota: async (key: string) => { keys.push(key);
    return { allowed: !key.startsWith(blocked), retryAfter: 60, unavailable: false }; }, positiveLimit: (_: unknown, d: number) => d });
  const verify = loadOfflineModule<{ POST(r: object): Promise<{ status: number; body: { code?: string } }> }>(
    'app/api/auth/community/route.ts', { 'next/server': next, viem: {}, '@/src/lib/rate-limit/quota': quota('sms-verify'),
      '@/src/lib/auth/semi-client': {}, '@/src/lib/auth/jwt': {}, '@/src/lib/supabase': {} });
  const blocked = await verify.POST({ json: async () => ({ phone: '+86 138 0000 0000', code: '123456' }) });
  assert.equal(blocked.status, 429);
  assert.equal(blocked.body.code, 'SMS_VERIFY_LIMIT');
  assert.ok(keys.includes('sms-verify:8613800000000'));
});
