/**
 * 帧率上限与时间推进的纯函数。
 * 水塘里不少动画的系数是按 60Hz“每帧一次”调好的；这里把真实时间折算成 60Hz 步数，
 * 让 60Hz 屏的数值与原来逐帧完全一致，高刷新率屏或降频后的速度也不变。
 */
export type PondPace = 'full' | 'calm';

export const STEP_MS = 1000 / 60;
/** 单帧最多补 3 步（约 50ms）；更长的停顿直接丢弃，不追赶。 */
export const MAX_STEPS = 3;
/** 帧间隔离整数步在 8% 内按整数算，避免 60Hz 屏的微小抖动累积成跳步。 */
const SNAP = 0.08;
/** full：100Hz 及以下逐帧，120→60、144→72、240→80；calm：约 30 帧。均按屏幕刷新整除，不抖。 */
const MIN_INTERVAL_MS: Record<PondPace, number> = { full: 9.5, calm: 26 };

export function shouldRunFrame(sinceLastMs: number, pace: PondPace): boolean {
  return sinceLastMs >= MIN_INTERVAL_MS[pace];
}

export interface StepResult { steps: number; carry: number }

/** 把经过的毫秒折算成本帧要走的步数；不足一步的余量带到下一帧。 */
export function takeSteps(carry: number, elapsedMs: number): StepResult {
  const ratio = Math.max(0, elapsedMs) / STEP_MS;
  if (ratio > MAX_STEPS + 0.5) return { steps: MAX_STEPS, carry: 0 };
  const whole = Math.round(ratio);
  const exact = whole > 0 && Math.abs(ratio - whole) <= SNAP * whole;
  if (exact) return { steps: Math.min(MAX_STEPS, whole), carry };
  const total = carry + ratio;
  const steps = Math.max(0, Math.min(MAX_STEPS, Math.round(total)));
  return { steps, carry: Math.max(-0.5, Math.min(0.5, total - steps)) };
}

/** 按帧趋近系数 k 走 steps 步后的等效系数；一步时原样返回，保证 60Hz 逐位一致。 */
export function easeFor(k: number, steps: number): number {
  return steps === 1 ? k : 1 - (1 - k) ** steps;
}
