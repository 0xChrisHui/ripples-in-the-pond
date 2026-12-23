// P29：音效部分失败、草稿 400 不重试且保留、收藏按点击时的曲目执行、关登录框作废。
// 运行：node --test scripts/ui/frontend-fixes/async-flows.test.cjs
const assert = require('node:assert/strict');
const test = require('node:test');
const { load } = require('../../p23/regressions/load.cjs');
const { hooks } = require('../../vercel-savings/hook-harness.cjs');

const quiet = { log() {}, warn() {}, error() {} };
const settle = () => new Promise((resolve) => setImmediate(resolve));
const web = { AbortController, setTimeout, clearTimeout, console: quiet };

test('单个音效下载失败、返回错误页或超时只缺它自己，并且一定结束', async () => {
  const { downloadSounds, decodeSounds } = load('src/hooks/jam/sound-loader.ts', {}, { ...web, fetch: undefined });
  const fetcher = async (url, { signal }) => {
    if (url === '/offline') throw new TypeError('Failed to fetch');
    if (url === '/404') return { ok: false, status: 404 };
    if (url === '/hang') return new Promise((_, reject) => signal.addEventListener('abort', () => reject(new Error('超时'))));
    return { ok: true, arrayBuffer: async () => new ArrayBuffer(url.length) };
  };
  const raw = await downloadSounds([['a', '/a'], ['b', '/offline'], ['c', '/404'], ['d', '/hang'], ['e', '/broken']], fetcher, 20);
  assert.deepEqual([...raw.keys()], ['a', 'e']);
  const decoded = await decodeSounds(raw, async (data) => {
    if (data.byteLength === '/broken'.length) throw new Error('坏文件');
    return 'buffer';
  });
  assert.deepEqual([...decoded.keys()], ['a']);
});

function draftSync(saveScore, removed = []) {
  class ScoreSaveError extends Error { constructor(status, message) { super(message); this.status = status; } }
  const size = load('src/hooks/jam/draft-size.ts', {}, { TextEncoder });
  const problem = load('src/hooks/jam/upload-problem.ts', {}, { Error });
  const module = load('src/hooks/me/draft-sync.ts', {
    '@/src/data/jam-source': { saveScore: (...args) => saveScore(ScoreSaveError, ...args), ScoreSaveError },
    '@/src/lib/draft-store': { removeDraft: (trackId) => removed.push(trackId) },
    '@/src/hooks/jam/draft-size': size, '@/src/hooks/jam/upload-problem': problem,
    './archive-data': { uploadedRecording: (draft) => ({ key: draft.trackId }) },
  }, { console: quiet, window: { setTimeout: (run) => setImmediate(run) } });
  return { ...module, removed };
}
const draft = (id, count = 1) => ({ clientDraftId: `draft-${id}`, trackId: id, createdAt: '2026-12-22T00:00:00.000Z',
  eventsData: Array.from({ length: count }, () => ({ key: 'a', time: 100000, duration: 50 })) });

test('服务端 400 只请求一次、说明原因并保留草稿；断网会重试后成功', async () => {
  const calls = [];
  const sync = draftSync(async (Failure, _token, item) => {
    calls.push(item.trackId);
    if (item.trackId === 'old') throw new Failure(400, '草稿已过期（超过 24 小时）');
    if (item.trackId === 'net' && calls.filter((id) => id === 'net').length < 3) throw new TypeError('Failed to fetch');
    return { scoreId: item.trackId };
  });
  const result = await sync.syncLocalDrafts('token', [draft('old'), draft('net')], () => true);
  assert.deepEqual(calls, ['old', 'net', 'net', 'net']);
  assert.equal(result.failures.get('draft-old'), 'expired');
  assert.equal(result.uploaded.map((row) => row.key).join(), 'net');
  assert.deepEqual(sync.removed, ['net']);
});

test('超过 100KB 的草稿不发请求，标记为太长并保留在本机', async () => {
  let requests = 0;
  const sync = draftSync(async () => { requests += 1; });
  const result = await sync.syncLocalDrafts('token', [draft('long', 3000)], () => true);
  assert.equal(requests, 0);
  assert.equal(result.failures.get('draft-long'), 'tooLarge');
  assert.deepEqual(sync.removed, []);
});

function favorite(respond) {
  const h = hooks();
  const requests = []; let dismiss;
  const auth = { authenticated: false, userId: null, openLoginModal() {}, getAccessToken: async () => 'token' };
  const { useFavorite } = load('src/hooks/useFavorite.ts', {
    react: h.react, './useAuth': { useAuth: () => auth },
    '@/src/components/auth/LoginModal': { subscribeLoginDismiss: (cb) => { dismiss = cb; return () => {}; } },
    '@/src/data/jam-source': { saveScore: async () => {} },
    '@/src/lib/fetch-with-auth': { fetchWithAuth: async (_url, init) => { requests.push(JSON.parse(init.body).tokenId); return respond(); } },
    '@/src/lib/draft-store': { getDrafts: () => [], removeDraft() {} },
    '@/src/lib/mint-notice': { announceMintRecorded() {} },
    './favorite/outcome': load('src/hooks/favorite/outcome.ts', {}),
  }, { console: quiet, queueMicrotask });
  let track = [1, 'one'];
  const render = () => h.render(() => useFavorite(...track));
  return { requests, auth, render, play(week, id) { track = [week, id]; return render(); }, dismiss: () => dismiss() };
}
const ok = () => ({ ok: true, status: 200 });

test('未登录时收藏第一首、登录前换歌：登录后收藏的仍是点击时那首，且不影响另一首', async () => {
  const h = favorite(ok);
  h.render().favorite();
  h.play(2, 'two');
  h.auth.authenticated = true; h.auth.userId = 'u';
  h.render(); await settle();
  assert.deepEqual(h.requests, [1]);
  assert.equal(h.render().status, 'idle');
  assert.equal(h.play(1, 'one').status, 'success');
});

test('关掉登录框后再登录，不会自动收藏', async () => {
  const h = favorite(ok);
  h.render().favorite();
  h.dismiss();
  h.auth.authenticated = true; h.auth.userId = 'u';
  h.render(); await settle();
  assert.deepEqual(h.requests, []);
});

test('服务端没接受：从已收藏退回失败，可以再点', async () => {
  let status = 500;
  const h = favorite(() => ({ ok: status === 200, status, json: async () => ({}) }));
  h.auth.authenticated = true; h.auth.userId = 'u';
  h.render().favorite(); await settle();
  assert.equal(h.render().status, 'failed');
  status = 200;
  h.render().favorite(); await settle();
  assert.equal(h.render().status, 'success');
  assert.deepEqual(h.requests, [1, 1]);
});
