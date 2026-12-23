import assert from 'node:assert/strict';
import test from 'node:test';
import type { ScorePlaybackSnapshot } from '../types';
import { createStatusSelector } from '../use-score-playback';

const base: ScorePlaybackSnapshot = {
  state: 'playing', positionMs: 0, durationMs: 90_000, activeKeys: [], errorMessage: null,
  playRequested: false, resourceLoadMs: 1, decodeMs: 2, firstSoundExpectedMs: 3,
};

test('只有进度变化时页面拿到同一对象；真正的状态变化才更新', () => {
  const select = createStatusSelector();
  const first = select(base);
  for (let positionMs = 50; positionMs < 5000; positionMs += 50) {
    assert.equal(select({ ...base, positionMs, activeKeys: ['a'] }), first);
  }
  const paused = select({ ...base, state: 'paused', positionMs: 5000 });
  assert.notEqual(paused, first); assert.equal(paused.state, 'paused');
  assert.equal('positionMs' in paused, false);
});
