const assert = require('node:assert/strict');
const test = require('node:test');
const { spawnSync } = require('node:child_process');
const { load } = require('../p23/regressions/load.cjs');

test('R01 最终确认区块越过授权截止，并且同区块订单仍为空才可释放', async () => {
  let timestamp = 50n;
  let mapped = 0n;
  const client = {
    getBlock: async ({ blockTag }) => {
      assert.equal(blockTag, 'finalized');
      return { number: 12n, timestamp };
    },
    readContract: async (query) => {
      assert.equal(query.blockNumber, 12n);
      return mapped;
    },
  };
  const { hasExpiredUnusedAuthorization } = load('src/lib/self-mint/reconcile.ts', {
    'server-only': {}, viem: { getAddress: value => value }, './ethereum-score-contract': {},
    '@/src/lib/chain/multichain/public-client': { getChainPublicClient: () => client },
    '@/src/lib/chain/multichain/registry': {},
  });
  const order = { chain_id: 1, score_contract: 'score', order_id: 'order', voucher_deadline: 50 };
  assert.equal(await hasExpiredUnusedAuthorization(order), false);
  timestamp = 51n;
  assert.equal(await hasExpiredUnusedAuthorization(order), true);
  mapped = 2n;
  assert.equal(await hasExpiredUnusedAuthorization(order), false);
  assert.equal(await hasExpiredUnusedAuthorization({ ...order, voucher_deadline: null }), false);
});

test('R04 成功的铸造对账由当时的接收事件证明', async () => {
  const row = { token_id: 2, order_id: 'order', recipient_address: 'recipient', uri_hash: 'hash',
    token_uri: 'ar://score', score_contract: 'score', chain_id: 1, tx_hash: 'receipt' };
  const receipt = { transactionHash: 'receipt', status: 'success', blockNumber: 12n };
  const client = {
    readContract: async ({ functionName }) => {
      assert.ok(['tokenIdByOrderId', 'tokenURI'].includes(functionName), '对账不得读取当前持有人');
      return functionName === 'tokenURI' ? row.token_uri : 2n;
    },
    getTransactionReceipt: async () => receipt,
    getContractEvents: async () => [{ transactionHash: 'receipt', args: {
      orderId: row.order_id, tokenId: 2n, recipient: row.recipient_address, tokenURIHash: row.uri_hash,
    } }],
    getBlockNumber: async () => 17n,
  };
  const { inspectSelfMintOrder } = load('src/lib/self-mint/reconcile.ts', {
    'server-only': {}, viem: { getAddress: value => value }, './ethereum-score-contract': {},
    '@/src/lib/chain/multichain/public-client': {
      getChainPublicClient: () => client, getRequiredConfirmations: () => 5,
    },
    '@/src/lib/chain/multichain/registry': {},
  });
  assert.equal((await inspectSelfMintOrder(row)).state, 'success');
});

test('R02 等待中的旧订单归到队尾，单笔批次能看到后续订单', async () => {
  const orders = ['第一笔', '第二笔'].map((id, index) => ({
    id, status: 'confirming', updated_at: new Date(index * 1000).toISOString(),
    created_at: new Date(index * 1000).toISOString(),
  }));
  const observed = [];
  const supabaseAdmin = {
    from() {
      const filters = [];
      const sorting = [];
      let count = Infinity;
      let values;
      const query = {
        select() { return query; },
        update(input) { values = input; return query; },
        eq(key, value) { filters.push(row => row[key] === value); return query; },
        in(key, set) { filters.push(row => set.includes(row[key])); return query; },
        order(key) { sorting.push(key); return query; },
        or() { return query; },
        limit(cap) { count = cap; return query; },
        then(resolve) {
          const data = orders.filter(row => filters.every(fn => fn(row)));
          data.sort((a, b) => sorting.map(key => a[key].localeCompare(b[key])).find(Boolean) ?? 0);
          return Promise.resolve(resolve({ data: data.slice(0, count).map(row => ({ ...row })) }));
        },
        async maybeSingle() {
          const row = orders.find(item => filters.every(fn => fn(item)));
          if (row) Object.assign(row, values);
          return { data: row ? { id: row.id } : null };
        },
      };
      return query;
    },
  };
  const { runScorePackCycle } = load('app/api/cron/process-score-pack/cycle.ts', {
    'node:crypto': require('node:crypto'), '@/src/lib/supabase': { supabaseAdmin },
    './intents': { promoteOpIntents: async () => ({}) },
    './steps': { reconcileOrder: async (row) => { observed.push(row.id); return 'waiting'; } },
  });
  await runScorePackCycle({ batch: 1 });
  await runScorePackCycle({ batch: 1 });
  assert.deepEqual(observed, ['第一笔', '第二笔']);
});

test('R24 底轨结束后尾音时间由 AudioContext 延续', () => {
  const context = { currentTime: 10 };
  const stream = { positionMs: () => 8000, durationMs: () => 8000 };
  const { ScoreTimelineSession } = load('src/features/score-playback/timeline-session.ts', {
    './score-p9-session': { ScoreP9Session: class { start() {} destroy() {} } },
  }, { requestAnimationFrame: () => 1 });
  const timeline = new ScoreTimelineSession({
    context, baseStream: stream, durationMs: 10000, resources: { events: [] }, soundBuffers: {},
  });
  timeline.start(0);
  assert.equal(timeline.position(), 8000);
  context.currentTime = 11;
  assert.equal(timeline.position(), 9000);
  context.currentTime = 14;
  assert.equal(timeline.position(), 10000);
});

test('R05/R06 只有选中的录音能按按下时间触发音效', () => {
  const heard = [];
  const frames = [];
  const player = { playing: true, previewId: 'take-a', startedAt: 0, getCurrentTime: () => 0.2 };
  const { useEventsPlayback } = load('src/hooks/useEventsPlayback.ts', {
    react: { useEffect: run => run() }, 'next/navigation': { usePathname: () => '/me' },
    '@/src/components/player/PlayerProvider': { usePlayer: () => player },
    './me/playback/usePreviewSounds': { usePreviewSounds: () => ({ decodeReady: true, playSound: key => heard.push(key) }) },
  }, {
    document: { hidden: false, addEventListener() {} },
    requestAnimationFrame: run => frames.push(run),
  });
  useEventsPlayback({ recordingId: 'take-a', events: [{ key: 'c', time: 180 }, { key: 'a', time: 30 }] });
  useEventsPlayback({ recordingId: 'take-b', events: [{ key: 'b', time: 100 }] });
  assert.equal(frames.length, 1);
  frames[0]();
  assert.deepEqual(heard, ['a', 'c']);
});

test('R38 恢复现有充值时只对账已有哈希', async () => {
  const hash = '0x' + '1'.repeat(64);
  const address = '0x' + '2'.repeat(40);
  const entry = { wallet: address, amount: '100', startedAt: 500, txId: hash, confirmed: false };
  const submitted = [];
  let saved;
  const completed = new Promise((resolve, reject) => {
    load('scripts/arweave/topup-turbo.ts', {
      '../_env': {}, 'node:crypto': { randomUUID: () => 'scratch' },
      'node:fs': {
        readFileSync: path => JSON.stringify(path === 'wallet.json'
          ? { address, token: 'base-eth' } : entry),
        existsSync: () => true, openSync: () => 1, closeSync() {},
        unlinkSync: resolve, renameSync() {},
        writeFileSync: (_path, bytes) => { saved = JSON.parse(bytes); },
      },
      viem: { createPublicClient: () => ({}), http() {} }, 'viem/chains': { base: { id: 8453 } },
      '@ardrive/turbo-sdk': { TurboFactory: { authenticated: () => ({
        submitFundTransaction: async ({ txId }) => { submitted.push(txId); return { id: txId, status: 'confirmed' }; },
      }) } },
    }, {
      process: {
        env: { TURBO_WALLET_PATH: 'wallet.json' }, argv: ['node', 'script', '--reconcile'],
        exit: code => reject(new Error(`恢复以 ${code} 退出`)),
      },
      console: { log() {}, error: reject },
    });
  });
  await completed;
  assert.deepEqual(submitted, [hash]);
  assert.equal(saved.confirmed, true);
});

test('R14/R41 根目录和旧 API 目录规则一致，并识别单行和块注释占位', () => {
  const verify = (filePath, content) => spawnSync(process.execPath, ['.claude/hooks/check-forbidden-imports.js'], {
    input: JSON.stringify({ tool_name: 'Write', tool_input: { file_path: filePath, content } }),
    encoding: 'utf8',
  });
  const wait = 'await client.waitForTransactionReceipt({ hash });';
  for (const root of ['app/api', 'src/app/api']) {
    assert.equal(verify(`${root}/sample/route.ts`, wait).status, 2);
    assert.equal(verify(`${root}/cron/sample/route.ts`, wait).status, 0);
  }
  const [todo, fixme] = ['TODO', 'FIXME'];
  assert.equal(verify('app/demo.tsx', `// ${todo} 完成`).status, 2);
  assert.equal(verify('app/demo.tsx', `/*\n * ${fixme} 完成\n */`).status, 2);
  assert.equal(verify('app/demo.tsx', '// 可以通过注释介绍模块名称').status, 0);
});

test('R34 Echo worker 只有在数据库确认开始后才调用上传', async () => {
  for (const scenario of ['cancel', 'denied', 'upload']) {
    const calls = [];
    let now = 0;
    const rpc = async (name) => {
      calls.push(name);
      if (name.startsWith('claim_')) {
        if (scenario === 'cancel') now = 2500;
        return { data: [{ ledger_id: 'ledger', upload_state: 'uploading', claimed: true }] };
      }
      return { data: name.startsWith('advance_') ? [{}] : scenario !== 'denied' };
    };
    const { stepUploadMetadata } = load('app/api/cron/process-wallet-recipe/steps-metadata.ts', {
      'node:crypto': require('node:crypto'),
      '@/src/lib/arweave': { uploadBuffer: async () => { calls.push('upload'); return { txId: 'tx' }; } },
      '@/src/lib/chain/wallet-recipe-contract': { getWalletRecipePermanentConfig: () => ({ imageTxId: 'image' }) },
      '@/src/features/wallet-recipe/clip-manifest': {},
      '@/src/features/wallet-recipe/pipeline-policy': { decideUploadAction: () => 'upload' },
      '@/src/lib/wallet-recipe/metadata': { buildWalletRecipeMetadataJsonV1: () => '{"properties":{"recipe":"r"}}' },
      '@/src/lib/supabase': { supabaseAdmin: { rpc } },
      './steps-media': {}, './shared': { PipelineStepError: Error },
    }, { Date: { now: () => now }, Buffer, setTimeout, clearTimeout });
    const run = stepUploadMetadata({ id: 'job', image_ar_tx_id: 'image', recipe: 'r' }, 'owner', 6000);
    if (scenario === 'denied') await assert.rejects(run, /失去占用/);
    else await run;
    const claim = 'claim_wallet_recipe_metadata_upload', start = 'start_wallet_recipe_metadata_upload';
    assert.deepEqual(calls, scenario === 'cancel' ? [claim, 'cancel_unstarted_wallet_recipe_upload']
      : scenario === 'denied' ? [claim, start] : [claim, start, 'upload', 'advance_wallet_recipe_metadata_upload']);
  }
});
