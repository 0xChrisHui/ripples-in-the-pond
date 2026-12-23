import assert from 'node:assert/strict';
import test from 'node:test';
import type { OwnedScoreNFT } from '@/src/types/jam';
import { createPreviewSounds } from './preview-sounds';
import { SCORE_PREFETCH_LIMIT, scorePrefetchTargets } from './prefetch-targets';

const flush = () => new Promise<void>((resolve) => { setTimeout(resolve, 0); });

function setup(downloads: Map<string, ArrayBuffer>[] = [new Map([['a', new ArrayBuffer(8)]])]) {
  const calls = { download: 0, contexts: 0, closed: 0, resumed: 0, started: 0 };
  const context = {
    state: 'running', destination: {},
    decodeAudioData: async () => ({ duration: 1 }),
    createBufferSource: () => ({ buffer: null, connect() {}, start() { calls.started++; } }),
    resume: async () => { calls.resumed++; }, close: async () => { calls.closed++; },
  };
  const sounds = createPreviewSounds({
    download: async () => downloads[Math.min(calls.download++, downloads.length - 1)],
    createContext: () => { calls.contexts++; return context as unknown as AudioContext; },
    releaseAfterMs: 5,
  });
  return { calls, context, sounds };
}

test('多行录音只下载一次、只建一个 AudioContext，且播放前不创建', async () => {
  const { calls, context, sounds } = setup();
  const releases = [sounds.acquire(), sounds.acquire(), sounds.acquire()];
  await flush();
  assert.equal(calls.download, 1); assert.equal(calls.contexts, 0); assert.equal(sounds.getState().ready, true);
  await Promise.all([sounds.triggerDecode(), sounds.triggerDecode()]);
  assert.equal(calls.contexts, 1); assert.equal(sounds.getState().decodeReady, true);
  sounds.playSound('a'); sounds.playSound('缺失'); assert.equal(calls.started, 1);
  sounds.resume(); assert.equal(calls.resumed, 0);
  context.state = 'suspended'; sounds.resume(); assert.equal(calls.resumed, 1, '点按时恢复挂起的音频');

  releases.forEach((release) => release());
  const again = sounds.acquire(); // 翻页：旧行卸载后新行立刻接上
  await new Promise((resolve) => { setTimeout(resolve, 20); });
  assert.equal(calls.closed, 0);
  again();
  await new Promise((resolve) => { setTimeout(resolve, 20); });
  assert.equal(calls.closed, 1); assert.equal(sounds.getState().decodeReady, false);
});

test('断网没下到音效时，点播放会再下一次', async () => {
  const { calls, sounds } = setup([new Map(), new Map([['a', new ArrayBuffer(8)]])]);
  sounds.acquire(); await flush();
  await sounds.triggerDecode();
  assert.equal(calls.download, 2); assert.equal(sounds.getState().decodeReady, true);
});

test('作品页预取有上限，只含已上链作品', () => {
  const score = (tokenId: number | null, status = 'success') => ({ tokenId, status, queueId: `q${tokenId}`, id: `id-${tokenId}` }) as unknown as OwnedScoreNFT;
  const targets = scorePrefetchTargets([score(null), score(1, 'pending'), ...Array.from({ length: 40 }, (_, i) => score(i + 1))]);
  assert.equal(targets.length, SCORE_PREFETCH_LIMIT);
  assert.equal(new Set(targets).size, targets.length);
});
