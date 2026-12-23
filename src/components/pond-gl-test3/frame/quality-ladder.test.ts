import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildLevels, createFpsWindow, createLadder, currentLevel, rebaseLadder, sampleFps, stepLadder,
  HIGH_WINDOWS, LOW_WINDOWS, type LadderState,
} from './quality-ladder';

function feed(state: LadderState, fps: number, windows: number, canRaise = true) {
  const changes: string[] = [];
  for (let i = 0; i < windows; i++) {
    const result = stepLadder(state, fps, canRaise);
    state = result.state;
    if (result.change) changes.push(result.change);
  }
  return { state, changes };
}

test('档位固定：高清屏逐级降，1x 屏也有两档可降，最后一档限帧', () => {
  assert.deepEqual(buildLevels(3).map((l) => [l.dpr, l.capped]), [[2, false], [1.5, false], [1, false], [0.75, false], [0.75, true]]);
  assert.deepEqual(buildLevels(1).map((l) => [l.dpr, l.capped]), [[1, false], [0.75, false], [0.75, true]]);
  assert.deepEqual(buildLevels(1.25).map((l) => l.dpr), [1.25, 1, 0.75, 0.75]);
});

test('短暂掉帧不降档；连续偏低才降一档，且换档后跳过一个窗口', () => {
  let { state, changes } = feed(createLadder(2), 25, LOW_WINDOWS - 1);
  assert.deepEqual(changes, []);
  ({ state } = feed(state, 60, 1));
  ({ state, changes } = feed(state, 25, LOW_WINDOWS));
  assert.deepEqual(changes, ['down']); assert.equal(currentLevel(state).dpr, 1.5);
  ({ changes } = feed(state, 25, LOW_WINDOWS));
  assert.deepEqual(changes, [], '第一个窗口不计');
});

test('升降有界：恢复后又掉帧就锁定，不来回抖', () => {
  let { state } = feed(createLadder(2), 25, LOW_WINDOWS);
  let changes: string[];
  ({ state, changes } = feed(state, 48, 60));
  assert.deepEqual(changes, [], '中间地带保持不动');
  ({ state, changes } = feed(state, 60, 60, false));
  assert.deepEqual(changes, [], '背景页流畅不作为升档依据');
  ({ state, changes } = feed(state, 60, HIGH_WINDOWS));
  assert.deepEqual(changes, ['up']); assert.equal(state.index, 0);
  ({ state, changes } = feed(state, 25, LOW_WINDOWS + 1));
  assert.deepEqual(changes, ['down']);
  ({ state, changes } = feed(state, 60, 200));
  assert.deepEqual(changes, [], '本次会话不再升');
});

test('降到 1x 以下没换来帧率时，退回清晰画面只限帧', () => {
  const useless = feed(feed(createLadder(1), 30, LOW_WINDOWS).state, 30, LOW_WINDOWS + 1).state;
  assert.deepEqual(currentLevel(useless), { dpr: 1, capped: true });
  const useful = feed(feed(createLadder(1), 25, LOW_WINDOWS).state, 34, LOW_WINDOWS + 1).state;
  assert.deepEqual(currentLevel(useful), { dpr: 0.75, capped: true });
  assert.deepEqual(feed(useful, 10, 50).changes, [], '最低档不再变化');
});

test('换显示器不会借机恢复最高档', () => {
  const degraded = feed(createLadder(2), 25, LOW_WINDOWS).state;
  assert.equal(currentLevel(rebaseLadder(degraded, 1)).dpr, 0.75);
  assert.equal(currentLevel(rebaseLadder(degraded, 2)).dpr, 1.5);
  assert.equal(currentLevel(rebaseLadder(createLadder(2), 1)).dpr, 1);
});

test('帧率窗口：约 1 秒给一次结果，切后台的长间隔作废', () => {
  const fps = createFpsWindow();
  const results: number[] = [];
  for (let now = 0; now <= 2000; now += 180) { const value = sampleFps(fps, now); if (value !== null) results.push(value); }
  assert.ok(results.length >= 1 && results.every((value) => value < 6));
  assert.equal(sampleFps(fps, 60_000), null);
});
