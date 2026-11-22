import assert from 'node:assert/strict';
import test from 'node:test';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { load } from '../p23/regressions/load.cjs';

test('R12 健康响应区分正常分布、空队列和查询错误', async () => {
  let scoreResult;
  const supabaseAdmin = { from(table) {
    const query = {
      select(_columns, options) {
        this.result = table === 'score_nft_queue' && !options ? scoreResult : { count: 0 };
        return this;
      },
      limit() { return this; },
      in() { return this; },
      eq() { return this; },
      lt() { return this; },
      is() { return this; },
      order() { return this; },
      maybeSingle() { return this; },
      then(resolve) { return Promise.resolve(this.result).then(resolve); },
    };
    return query;
  } };
  const { GET } = load('app/api/health/route.ts', {
    'next/server': { NextResponse: { json: Response.json.bind(Response) } },
    '@/src/lib/auth/cron-auth': { verifyCronSecret: () => true },
    '@/src/lib/supabase': { supabaseAdmin },
    '@/src/lib/chain/operator-wallet': { publicClient: { getBalance: async () => 1n } },
    '@/src/lib/chain/operator-lock': { getLockProvider: () => 'test' },
    'viem': { formatEther: () => '1' },
    'viem/accounts': { privateKeyToAccount: () => ({ address: 'test' }) },
    '@/src/lib/health/wallet-recipe-health': { getWalletRecipeHealth: async () => ({}) },
  }, { process: { env: {} } });
  const cases = [
    [{ data: [{ status: 'pending' }, { status: 'pending' }, { status: 'success' }] }, { pending: 2, success: 1 }],
    [{ data: [] }, {}],
    [{ data: null, error: new Error('查询失败') }, null],
  ];
  for (const [queryResult, expected] of cases) {
    scoreResult = queryResult;
    const result = await GET({});
    assert.equal(result.status, 200);
    assert.deepEqual((await result.json()).scoreQueue, expected);
  }
});

test('R14 根 API 的行数与目录豁免通过钩子入口验证', () => {
  const root = mkdtempSync(path.join(process.cwd(), 'p26-hook-'));
  const hooks = path.join(root, '.claude', 'hooks');
  const hook = (name, filePath) => spawnSync(process.execPath, [path.join(hooks, `${name}.js`)], {
    input: JSON.stringify({ tool_input: { file_path: filePath } }), encoding: 'utf8',
  }).status;
  try {
    mkdirSync(hooks, { recursive: true });
    for (const name of ['project-path', 'check-file-size', 'check-folder-size']) {
      copyFileSync(`.claude/hooks/${name}.js`, path.join(hooks, `${name}.js`));
    }
    for (const directory of ['app/api/sample', 'src/app/api/sample', 'src/regular']) {
      const folder = path.join(root, directory);
      mkdirSync(folder, { recursive: true });
      const route = path.join(folder, 'route.ts');
      writeFileSync(route, 'export {};\n'.repeat(229));
      for (let i = 0; i < 8; i++) writeFileSync(path.join(folder, `fixture-${i}.ts`), '');
      const expected = directory.endsWith('/sample') ? 0 : 2;
      assert.equal(hook('check-folder-size', route), expected);
      assert.equal(hook('check-file-size', route), expected);
    }
    for (const directory of ['app/api', 'src/app/api']) {
      const route = path.join(root, directory, 'sample', 'route.ts');
      writeFileSync(route, 'export {};\n'.repeat(269));
      assert.equal(hook('check-file-size', route), 0);
      writeFileSync(route, 'export {};\n'.repeat(270));
      assert.equal(hook('check-file-size', route), 2);
    }
  } finally {
    assert.equal(path.dirname(path.resolve(root)), process.cwd());
    assert.match(path.basename(root), /^p26-hook-/);
    rmSync(root, { recursive: true });
  }
});

test('R36 主网输入和不同 RPC 链都在初始化钱包前终止', async () => {
  for (const [requested, actual, message] of [
    ['1', null, /只允许 OP Sepolia/], ['10', null, /只允许 OP Sepolia/],
    ['11155111', 1, /RPC 返回的链与请求的测试链不一致/],
    ['11155420', 10, /RPC 返回的链与请求的测试链不一致/],
  ]) {
    const calls = [];
    let logged;
    const exit = await new Promise((resolve) => {
      load('scripts/p22/e2e-open.ts', {
        'viem': {
          http: (url) => url,
          createPublicClient: () => ({ getChainId: async () => { calls.push('read-chain'); return actual; } }),
          createWalletClient: () => { calls.push('wallet'); throw Error('不可初始化钱包'); },
        },
        'viem/accounts': { privateKeyToAccount: () => { calls.push('signer'); } },
        'viem/chains': { optimismSepolia: { id: 11155420 }, sepolia: { id: 11155111 } },
        '../../src/lib/score-pack/contract': {}, '../../src/lib/score-pack/voucher': {},
      }, {
        process: { env: { CHAIN_ID: requested, RPC_URL: 'http://127.0.0.1:8545' }, exit: resolve },
        console: { error: (value) => { logged = value?.message; } },
      });
    });
    assert.equal(exit, 1);
    assert.match(logged, message);
    assert.deepEqual(calls, actual === null ? [] : ['read-chain']);
  }
});

test('R37 仅复用身份完整的上传账本，漂移和未知上传均停止', async () => {
  const data = Buffer.from('测试素材');
  const txId = 'a'.repeat(43);
  const entry = (buffer, contentType) => ({ state: 'uploaded', txId, bytes: buffer.length,
    contentType, sha256: createHash('sha256').update(buffer).digest('hex') });
  const identity = entry(data, 'image/png');
  const collection = (label) => entry(Buffer.from(JSON.stringify({
    name: `Ripples Pond ${label}`,
    description: `Soulbound ${label.toLowerCase()} assets that live inside a Ripples in the Pond Score's token-bound account.`,
    image: `ar://${txId}`,
  }, null, 2)), 'application/json');
  for (const [update, message] of [
    [{}, null], [{ sha256: '0'.repeat(64) }, /与账本不一致/], [{ bytes: 1 }, /与账本不一致/],
    [{ contentType: 'image/jpeg' }, /与账本不一致/], [{ txId: 'invalid' }, /与账本不一致/],
    [{ state: 'pending' }, /结果未知/],
  ]) {
    const calls = [];
    let logged;
    await new Promise((resolve) => {
      load('scripts/p22/upload-assets.ts', {
        'node:path': { default: path }, 'node:crypto': { createHash }, 'node:os': { tmpdir },
        'node:child_process': { execFileSync: () => { calls.push('metadata'); } },
        'node:fs': {
          existsSync: () => true,
          readFileSync: (file) => file.endsWith('upload-ledger.json')
            ? JSON.stringify({
              'image:sound': { ...identity, ...update }, 'image:track': identity,
              'collection:sounds': collection('Sound'), 'collection:tracks': collection('Track'),
            }) : data,
          mkdtempSync: () => 'isolated',
          readdirSync: () => [],
          writeFileSync: (file, content) => { calls.push([path.basename(file), JSON.parse(content)]); resolve(); },
        },
        '../../src/lib/arweave/core': {
          getTurboUploadBudget: async () => ({}),
          uploadBuffer: async () => { calls.push('new-upload'); throw Error('意外上传'); },
        },
      }, { Buffer, Error, process: { exit: resolve }, console: { log() {}, error: error => { logged = error; } } });
    });
    if (message) {
      assert.match(logged, message);
      assert.deepEqual(calls, []);
    } else {
      assert.equal(logged, undefined);
      assert.deepEqual(calls, ['metadata', ['asset-uris.json', {
        sounds: {}, tracks: {}, collections: { sounds: `ar://${txId}`, tracks: `ar://${txId}` },
      }]]);
    }
  }
});
