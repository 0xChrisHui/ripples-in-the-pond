import { shouldRunFrame, takeSteps, type PondPace } from './frame-math';

/**
 * 水塘唯一的帧时钟：物理、涟漪场、WebGL、花瓣和命中层共用一个 rAF，
 * 一起限帧、一起降频，不会各跑各的节奏。没有订阅者时自动停下。
 */
export type PondFrameListener = (now: number, steps: number) => void;

/** 同一帧内的先后：输入 → 物理 → 涟漪场 → WebGL → DOM 层。 */
export const FRAME_ORDER = { input: 0, sim: 1, wake: 2, canvas: 3, overlay: 4 } as const;

interface Entry { run: PondFrameListener; order: number }
let entries: Entry[] = [];
const rawListeners = new Set<(now: number) => void>();
let raf = 0;
let lastRun = -Infinity;
let carry = 0;
let steps = 1;
let forced = false;
let scenePace: PondPace = 'full';
let qualityCapped = false;

/** 本帧应推进的 60Hz 步数；只在帧回调内读取。 */
export function getFrameSteps(): number { return steps; }

/** 页面本身要求的节奏，不含画质限帧。 */
export function getScenePace(): PondPace { return scenePace; }
export function getPondPace(): PondPace { return qualityCapped ? 'calm' : scenePace; }
/** 水塘只作背景的页面用 calm：仍持续更新，但约 30 帧。 */
export function setPondPace(pace: PondPace): void { scenePace = pace; }
/** 画质最低档也限到约 30 帧，与页面节奏取较低者。 */
export function setQualityFrameCap(capped: boolean): void { qualityCapped = capped; }

/** 画布尺寸或 DPR 改变会清空画布，下一帧必须立刻补画。 */
export function requestPondFrame(): void { forced = true; }

function report(error: unknown): void {
  // 一个监听者出错不能让整个水塘停帧，但错误仍要进入全局上报。
  if (typeof reportError === 'function') reportError(error);
  else console.error('[pond-frame] 帧回调失败', error);
}

function tick(now: number): void {
  raf = requestAnimationFrame(tick);
  for (const listener of [...rawListeners]) {
    try { listener(now); } catch (error) { report(error); }
  }
  const elapsed = now - lastRun;
  if (!forced && !shouldRunFrame(elapsed, getPondPace())) return;
  forced = false;
  const next = Number.isFinite(elapsed) ? takeSteps(carry, elapsed) : { steps: 1, carry: 0 };
  lastRun = now;
  steps = next.steps;
  carry = next.carry;
  for (const entry of [...entries]) {
    if (!entries.includes(entry)) continue; // 本帧内刚被取消
    try { entry.run(now, steps); } catch (error) { report(error); }
  }
}

function sync(): void {
  const needed = entries.length > 0 || rawListeners.size > 0;
  if (needed && !raf) {
    lastRun = -Infinity; carry = 0;
    raf = requestAnimationFrame(tick);
  } else if (!needed && raf) {
    cancelAnimationFrame(raf);
    raf = 0;
  }
}

export function subscribePondFrame(run: PondFrameListener, order: number): () => void {
  const entry = { run, order };
  entries = [...entries, entry].sort((a, b) => a.order - b.order);
  sync();
  return () => { entries = entries.filter((item) => item !== entry); sync(); };
}

/** 不受限帧影响的屏幕刷新回调，只给帧率测量用。 */
export function subscribeRawFrame(run: (now: number) => void): () => void {
  rawListeners.add(run);
  sync();
  return () => { rawListeners.delete(run); sync(); };
}
