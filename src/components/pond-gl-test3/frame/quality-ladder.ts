/**
 * 自动画质的固定档位与升降规则（纯函数）。
 * 先降分辨率，最后一档再限到约 30 帧；1x 屏也有 0.75 和限帧两档可降。
 */
export interface QualityLevel { dpr: number; capped: boolean }

const DPR_STEPS = [2, 1.5, 1, 0.75];
const LOWEST_FULL_DPR = 1;
export const WARMUP_MS = 4000;       // 刚挂载时在编译 shader、下载素材，不计入判断
export const LOW_FPS = 40;
export const HIGH_FPS = 55;
export const LOW_WINDOWS = 3;        // 连续约 3 秒偏低才降
export const HIGH_WINDOWS = 10;      // 连续约 10 秒流畅才试升
const USEFUL_GAIN = 1.1;             // 降到 1x 以下必须换来至少 10% 帧率，否则不值得变糊

export function clampDeviceDpr(value: number): number {
  return Number.isFinite(value) ? Math.min(2, Math.max(1, value)) : 1;
}

export function buildLevels(deviceDpr: number): QualityLevel[] {
  const top = clampDeviceDpr(deviceDpr);
  const dprs = [top, ...DPR_STEPS.filter((dpr) => dpr < top)];
  return [...dprs.map((dpr) => ({ dpr, capped: false })), { dpr: dprs[dprs.length - 1], capped: true }];
}

export interface LadderState {
  levels: QualityLevel[];
  index: number;
  low: number;
  high: number;
  /** 换档后的第一个窗口含重建缓冲的开销，跳过。 */
  settling: boolean;
  /** 升过档又被迫降回：本次会话不再升，杜绝来回抖。 */
  locked: boolean;
  raised: boolean;
  fpsBeforeDrop: number | null;
}
export type LadderChange = 'down' | 'up' | null;

export function createLadder(deviceDpr: number): LadderState {
  return { levels: buildLevels(deviceDpr), index: 0, low: 0, high: 0, settling: false,
    locked: false, raised: false, fpsBeforeDrop: null };
}

export function currentLevel(state: LadderState): QualityLevel { return state.levels[state.index]; }

function moveTo(state: LadderState, index: number, patch: Partial<LadderState>): LadderState {
  return { ...state, index, low: 0, high: 0, settling: true, ...patch };
}

/** 喂入一个约 1 秒窗口的帧率；返回新状态和是否换档。canRaise=false 时只降不升。 */
export function stepLadder(state: LadderState, fps: number, canRaise: boolean): { state: LadderState; change: LadderChange } {
  if (state.settling) return { state: { ...state, settling: false }, change: null };
  if (fps < LOW_FPS) {
    const low = state.low + 1;
    if (low < LOW_WINDOWS || state.index >= state.levels.length - 1) {
      return { state: { ...state, low, high: 0 }, change: null };
    }
    const blurredForNothing = currentLevel(state).dpr < LOWEST_FULL_DPR && !currentLevel(state).capped
      && state.fpsBeforeDrop != null && fps < state.fpsBeforeDrop * USEFUL_GAIN;
    // 瓶颈不在分辨率：去掉 1x 以下的档，回到清晰画面只限帧。
    const levels = blurredForNothing
      ? [...state.levels.filter((level) => level.dpr >= LOWEST_FULL_DPR && !level.capped),
        { dpr: LOWEST_FULL_DPR, capped: true }]
      : state.levels;
    const index = blurredForNothing ? levels.length - 1 : state.index + 1;
    return { state: moveTo({ ...state, levels }, index, { fpsBeforeDrop: fps, locked: state.locked || state.raised }), change: 'down' };
  }
  if (fps > HIGH_FPS && state.index > 0 && canRaise && !state.locked) {
    const high = state.high + 1;
    if (high < HIGH_WINDOWS) return { state: { ...state, low: 0, high }, change: null };
    return { state: moveTo(state, state.index - 1, { raised: true, fpsBeforeDrop: null }), change: 'up' };
  }
  return { state: { ...state, low: 0, high: 0 }, change: null };
}

/** 换显示器或缩放后重建档位；已降的画质不能借机恢复到最高。 */
export function rebaseLadder(state: LadderState, deviceDpr: number): LadderState {
  const levels = buildLevels(deviceDpr);
  if (state.index === 0) return { ...state, levels };
  const now = currentLevel(state);
  const index = now.capped ? levels.length - 1
    : Math.max(1, levels.findIndex((level) => level.dpr <= now.dpr));
  return moveTo({ ...state, levels }, index, {});
}

export interface FpsWindow { startedAt: number | null; last: number; frames: number }
export function createFpsWindow(): FpsWindow { return { startedAt: null, last: 0, frames: 0 }; }

/** 累计约 1 秒后给出帧率；切后台或长时间卡住（>1 秒）的窗口作废重来。 */
export function sampleFps(window: FpsWindow, now: number): number | null {
  if (window.startedAt === null || now - window.last > 1000) {
    window.startedAt = now; window.last = now; window.frames = 0;
    return null;
  }
  window.last = now;
  window.frames += 1;
  const elapsed = now - window.startedAt;
  if (elapsed < 1000) return null;
  const fps = window.frames * 1000 / elapsed;
  window.startedAt = now; window.frames = 0;
  return fps;
}
