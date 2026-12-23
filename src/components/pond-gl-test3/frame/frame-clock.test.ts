import assert from 'node:assert/strict';
import test from 'node:test';
import { forceSimulation } from 'd3-force';
import { easeFor, shouldRunFrame, takeSteps, type PondPace } from './frame-math';
import { getPondPace, requestPondFrame, setPondPace, setQualityFrameCap, subscribePondFrame } from './pond-frame';
import { driveBySteps, setSimPaused } from './stepped-sim';

/** 按给定刷新率模拟 seconds 秒，返回实际执行帧数与推进步数。 */
function simulate(hz: number, pace: PondPace, seconds = 20, jitterMs = 0) {
  let last = -Infinity, carry = 0, frames = 0, steps = 0;
  for (let i = 0; i < hz * seconds; i++) {
    const now = i * 1000 / hz + (i % 2 ? jitterMs : -jitterMs);
    if (!shouldRunFrame(now - last, pace)) continue;
    const next = Number.isFinite(now - last) ? takeSteps(carry, now - last) : { steps: 1, carry: 0 };
    last = now; carry = next.carry; frames++; steps += next.steps;
  }
  return { fps: frames / seconds, stepsPerSecond: steps / seconds };
}

test('60Hz 逐帧执行且每帧恰好一步，轻微抖动也不跳步', () => {
  for (const jitter of [0, 0.4]) {
    const result = simulate(60, 'full', 20, jitter);
    assert.equal(result.fps, 60); assert.equal(result.stepsPerSecond, 60);
  }
});

test('高刷新率屏限帧，动画速度仍是每秒 60 步', () => {
  for (const hz of [75, 90, 100, 120, 144, 165, 240]) {
    const result = simulate(hz, 'full');
    assert.ok(result.fps <= 101 && result.fps >= 60 - 1, `${hz}Hz → ${result.fps}`);
    assert.ok(Math.abs(result.stepsPerSecond - 60) < 1.5, `${hz}Hz 步数 ${result.stepsPerSecond}`);
  }
});

test('背景页降到约 30 帧，速度不变', () => {
  for (const hz of [60, 75, 90, 120, 144, 165]) {
    const result = simulate(hz, 'calm');
    assert.ok(result.fps >= 28 && result.fps <= 38, `${hz}Hz → ${result.fps}`);
    assert.ok(Math.abs(result.stepsPerSecond - 60) < 1.5, `${hz}Hz 步数 ${result.stepsPerSecond}`);
  }
});

test('长时间停顿不追赶；趋近系数一步时原样、多步与逐步等价', () => {
  assert.deepEqual(takeSteps(0.4, 5000), { steps: 3, carry: 0 });
  assert.equal(easeFor(0.12, 1), 0.12);
  assert.equal(easeFor(0.12, 0), 0);
  let value = 0;
  for (let i = 0; i < 2; i++) value += (1 - value) * 0.18;
  assert.ok(Math.abs(value - easeFor(0.18, 2)) < 1e-12);
});

test('共用帧时钟：按顺序执行、出错隔离、可强制补帧、无人订阅即停', () => {
  const frames = new Map<number, FrameRequestCallback>();
  let id = 0;
  const reported: unknown[] = [];
  const saved = { window: globalThis.window, raf: globalThis.requestAnimationFrame, caf: globalThis.cancelAnimationFrame, report: globalThis.reportError };
  globalThis.requestAnimationFrame = (run) => { frames.set(++id, run); return id; };
  globalThis.cancelAnimationFrame = (at) => { frames.delete(at); };
  globalThis.reportError = (error) => { reported.push(error); };
  Object.assign(globalThis, { window: globalThis });
  const frame = (now: number) => { const batch = [...frames.values()]; frames.clear(); batch.forEach((run) => run(now)); };
  try {
    const order: string[] = [];
    const offOverlay = subscribePondFrame(() => order.push('overlay'), 4);
    const offBroken = subscribePondFrame(() => { throw new Error('坏监听'); }, 2);
    const offInput = subscribePondFrame(() => order.push('input'), 0);
    assert.equal(frames.size, 1, '所有订阅共用一个 rAF');
    frame(0);
    assert.deepEqual(order, ['input', 'overlay']); assert.equal(reported.length, 1);
    offBroken();
    frame(5); assert.equal(order.length, 2, '间隔太短的刷新被跳过');
    requestPondFrame(); frame(6); assert.equal(order.length, 4, '尺寸变化后立即补画');
    setPondPace('calm'); frame(23); assert.equal(order.length, 4, 'calm 下 17ms 不执行');
    frame(40); assert.equal(order.length, 6);
    setPondPace('full'); setQualityFrameCap(true); assert.equal(getPondPace(), 'calm');
    setQualityFrameCap(false);
    offOverlay(); offInput();
    assert.equal(frames.size, 0, '没有订阅者时不保留循环');

    const sim = forceSimulation([{ x: 0, y: 0 }]).alphaTarget(0.01);
    let ticks = 0;
    sim.on('tick', () => { ticks++; });
    driveBySteps(sim);
    frame(1000); frame(1016.7); assert.equal(ticks, 2);
    frame(1050); assert.equal(ticks, 4, '33ms 推进两步');
    setSimPaused(sim, true); assert.equal(frames.size, 0);
    sim.alpha(0.1).restart(); assert.equal(frames.size, 0, '不可见期间 restart 只记意图');
    setSimPaused(sim, false); assert.equal(frames.size, 1);
    sim.stop(); assert.equal(frames.size, 0);
  } finally {
    Object.assign(globalThis, { window: saved.window });
    globalThis.requestAnimationFrame = saved.raf; globalThis.cancelAnimationFrame = saved.caf; globalThis.reportError = saved.report;
  }
});
