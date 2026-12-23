import assert from 'node:assert/strict';
import test from 'node:test';
import { circleIdle } from '../../music-catalog/listening/circle/circle-state';
import { pondPaceFor } from './pond-pace';

test('只有停稳的背景页降频，过渡中与主体页面保持全速', () => {
  for (const current of ['archive', 'artist', 'echo', 'detail'] as const) {
    assert.equal(pondPaceFor({ current, stage: 'stable' }, true), 'calm');
    assert.equal(pondPaceFor({ current, stage: 'revealing' }, true), 'full');
  }
  assert.equal(pondPaceFor({ current: 'home', stage: 'stable' }, true), 'full');
  assert.equal(pondPaceFor({ current: 'tracks', stage: 'stable' }, false), 'full');
  assert.equal(pondPaceFor({ current: 'score', stage: 'stable' }, false), 'calm');
  assert.equal(pondPaceFor({ current: 'score', stage: 'stable' }, true), 'full');
  assert.equal(pondPaceFor(undefined, true), 'full');
});

test('曲目圆：退场走完才停，回到曲目页立即恢复', () => {
  assert.equal(circleIdle(true, 0, 0), false);
  assert.equal(circleIdle(false, 0.2, 0), false);
  assert.equal(circleIdle(false, 0, 0.4), false);
  assert.equal(circleIdle(false, 0, 0), true);
});
