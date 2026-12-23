import type { Simulation, SimulationLinkDatum, SimulationNodeDatum } from 'd3-force';
import { FRAME_ORDER, subscribePondFrame } from './pond-frame';

type Pausable = { setPaused: (paused: boolean) => void };
const controls = new WeakMap<object, Pausable>();

/**
 * d3 自带计时器每次屏幕刷新都 tick 一次，高刷新率屏上球会跑快。
 * 这里接管 restart/stop，改由水塘帧时钟按 60Hz 步数推进；力参数和 alpha 规则不变。
 */
export function driveBySteps<N extends SimulationNodeDatum, L extends SimulationLinkDatum<N> | undefined>(
  sim: Simulation<N, L>,
): void {
  // 与 d3-timer 同一判定：没有浏览器帧回调的环境继续用它自带的计时器
  if (typeof window !== 'object' || typeof window.requestAnimationFrame !== 'function') return;
  sim.stop();
  let started = false;
  let paused = false;
  let unsubscribe: (() => void) | null = null;
  const sync = () => {
    const running = started && !paused;
    if (running && !unsubscribe) unsubscribe = subscribePondFrame(run, FRAME_ORDER.sim);
    else if (!running && unsubscribe) { unsubscribe(); unsubscribe = null; }
  };
  function run(_now: number, steps: number): void {
    for (let i = 0; i < steps && started && !paused; i++) {
      sim.tick();
      sim.on('tick')?.call(sim);
      if (sim.alpha() < sim.alphaMin()) sim.stop();
    }
  }
  sim.restart = () => { started = true; sync(); return sim; };
  sim.stop = () => { started = false; sync(); return sim; };
  controls.set(sim, { setPaused: (value) => { paused = value; sync(); } });
  sim.restart();
}

/** 首页球不可见时暂停物理；期间的 restart 只记下意图，恢复可见后继续。 */
export function setSimPaused(sim: object | null, paused: boolean): void {
  if (sim) controls.get(sim)?.setPaused(paused);
}
