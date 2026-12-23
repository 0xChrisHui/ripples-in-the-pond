'use client';

import { useEffect } from 'react';
import { getRippleTuning } from './water/spike/ripple-tuning';
import { easeFor } from './frame/frame-math';
import { FRAME_ORDER, subscribePondFrame } from './frame/pond-frame';

/** 普通 Track 球与独立 ECHO 访客共享的最小深度投影边界。 */
export interface VisualDepthNode {
  z: number;
  displayZ?: number;
  _shiftOff?: number;
}

/**
 * /test3 — 指针交互单例：滚轮 → 球**集体深度偏移** shift（层模型）、鼠标 → 视差位移。
 *
 * 与 /test「滚轮=视角前进」不同：/test3 滚轮让所有音乐圆圈**集体在深度上位移**（靠近/变远），
 * 过程中穿过固定水面（层 50）产生出入水交互。层模型：
 *   base z∈[0,1] → 默认层 35-65（effDepth = 0.35 + z·0.30，绕水面 50）；
 *   滚轮叠 shift∈[-0.35,+0.35] → 球最近抵层 70-100（全部出水、近/大）、最远层 1-30（全部入水、远/小）。
 * 范式同 water-level（模块级 let + rAF 缓动 + 直读，不触发 React 重渲染）。滚轮采用临界阻尼弹簧，
 * 让位移有连续的加速/减速过程。读方每帧调 depthOf()/getPointerFx()。
 */

const SHIFT_MIN = -0.35;
export const SHIFT_MAX = 0.35; // 集体深度偏移范围（默认 0 = 球 35-65 层）；L2-1 滚轮去同步读它算极限趋近度
const SHIFT_SENS = 0.0015;                 // 滚轮灵敏度（每 deltaY 单位的 shift 变化）
// 单次滚轮事件封顶 = 运动参数面板的 scrollStep（默认 0.075）→ 不论设备 deltaY 大小（含像素级/触控板惯性），
// 默认以较细步长逐颗出入水；面板仍可调大以加快切换。
const D_LO = 0.35, D_SPAN = 0.30;          // base z∈[0,1] → 默认层 35-65（band 跨度 0.30 = 入水先后差）
// 滚轮输入步长（scrollStep）与画面移动速度彻底脱钩；速度参数由 RippleSpikePanel 实时读取。

let shiftTarget = 0, shift = 0, shiftVelocity = 0;
let mxTarget = 0, myTarget = 0, mx = 0, my = 0;
let inside = false;
let pinching = false;
export function isPinching(): boolean { return pinching; }
/** 一指先抬仍抑制点播；直到最后一指的 pointerup 处理完再清除。 */
export function updatePinchCount(count: number): void {
  if (count >= 2 && !pinching) { pinching = true; if (typeof window !== 'undefined') window.dispatchEvent(new Event('pond-pinch-start')); }
  if (count === 0) pinching = false;
}
export function pinchStep(previous: number, current: number, cap: number): number {
  if (previous <= 0 || current <= 0) return 0;
  return Math.max(-cap, Math.min(cap, Math.log(current / previous) * .3));
}

/** 相机三效开关（控制台按钮 → 页面 setCameraFx 写、ctx builder + project 读）。 */
export interface CameraFx { dof: boolean; perspective: boolean; parallax: boolean }
let cam: CameraFx = { dof: true, perspective: true, parallax: true };
export function getCameraFx(): CameraFx { return cam; }
export function setCameraFx(v: CameraFx): void { cam = v; }

/** 每帧读：已缓动的归一化鼠标位移（视差用） */
export function getPointerFx(): { mx: number; my: number } {
  return { mx, my };
}

/** per-node 渲染深度：base 深度 z + 滚轮集体偏移 shift + 每球偏移 _shiftOff（L2-1）。
 *  层模型默认 0.35-0.65（层 35-65），clamp[0,1]=层 0-100；球浮动已与深度解耦（走投影端 applyFloat，不进 d）。 */
export function depthOf(n: VisualDepthNode): number {
  const d = D_LO + n.z * D_SPAN + shift + (n._shiftOff ?? 0);
  return d < 0 ? 0 : d > 1 ? 1 : d;
}
/** per-node 没入判定深度：用动态深度 displayZ（H5 浮沉）+ 滚轮 shift + _shiftOff（L2-1）。 */
export function displayDepthOf(n: VisualDepthNode): number {
  const d = D_LO + (n.displayZ ?? n.z) * D_SPAN + shift + (n._shiftOff ?? 0);
  return d < 0 ? 0 : d > 1 ? 1 : d;
}

/** 滚轮极限趋近度 ∈[-1,1]：-1=滚到底(全没入端)、+1=滚到顶(全出水端)、0=中段。
 *  球浮动据此在极限处只收敛"会越过水面回到另一侧"的方向 → 保证"滚到底必沉 / 滚到顶都出水"，中段不受影响。 */
export function getScrollExtremity(): number {
  return shift / SHIFT_MAX; // shift 已缓动且 clamp 到 [SHIFT_MIN, SHIFT_MAX] → 归一到 [-1,1]
}

/** 滚轮是否正在进行（shift 尚未缓动贴齐目标）。球浮动据此暂停波相位 → 滚动时所有球随 shift 匀速变层、不被浮动扰动。 */
export function isScrolling(): boolean {
  return shift !== shiftTarget;
}

/** L2-1 滚轮去同步：读全局已缓动 shift 与滚轮目标 shiftTarget，life-core 据此算每球 _shiftOff。 */
export function getShift(): number { return shift; }
export function getShiftTarget(): number { return shiftTarget; }

/** 切组时清除上一组遗留的层级位置，新球群从中性深度开始。 */
export function resetDepthShift(): void {
  shiftTarget = 0;
  shift = 0;
  shiftVelocity = 0;
}

export function usePointerFx(active: boolean, captureWheel = true): void {
  useEffect(() => {
    if (!active) return;
    const onMove = (e: PointerEvent) => {
      mxTarget = e.clientX / window.innerWidth - 0.5;
      myTarget = e.clientY / window.innerHeight - 0.5;
      inside = true;
    };
    const onLeave = (e: PointerEvent) => { if (!e.relatedTarget) inside = false; };
    // 一点透视开时滚轮接管 → 集体深度偏移（上滚 deltaY<0 → shift 增 → 球升出水面、靠近、变大）
    const onWheel = (e: WheelEvent) => {
      if (!captureWheel) return;
      if (!cam.perspective) return; // 透视关 → 滚轮回归页面正常滚动
      const target = e.target;
      if (target instanceof Element && target.closest('[data-pond-ui]')) return;
      e.preventDefault();
      // 单次封顶（运动参数面板 scrollStep 可调）→ 大 deltaY 不再一步跨过整个 band，球逐颗入水
      const cap = getRippleTuning().scrollStep;
      const step = Math.max(-cap, Math.min(cap, e.deltaY * SHIFT_SENS));
      shiftTarget = Math.max(SHIFT_MIN, Math.min(SHIFT_MAX, shiftTarget - step));
    };
    let distance = 0, blocked = false;
    const onTouch = (e: TouchEvent) => {
      if (!captureWheel || !cam.perspective) return;
      if (e.type === 'touchstart' && e.touches.length === 1) blocked = e.target instanceof Element && !!e.target.closest('[data-pond-ui]');
      updatePinchCount(e.touches.length);
      if (e.touches.length < 2 || blocked) { distance = 0; return; }
      e.preventDefault();
      const [a, b] = [e.touches[0], e.touches[1]], next = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
      if (distance && e.type === 'touchmove') shiftTarget = Math.max(SHIFT_MIN, Math.min(SHIFT_MAX, shiftTarget + pinchStep(distance, next, getRippleTuning().scrollStep)));
      distance = next;
    };
    const onGesture = (e: Event) => { if (captureWheel && cam.perspective && !blocked && isPinching()) e.preventDefault(); };
    const touchEvents = ['touchstart', 'touchmove', 'touchend', 'touchcancel'] as const;
    touchEvents.forEach((name) => window.addEventListener(name, onTouch, { passive: false, capture: true }));
    window.addEventListener('gesturestart', onGesture, { passive: false });
    window.addEventListener('gesturechange', onGesture, { passive: false });
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerout', onLeave, { passive: true });
    window.addEventListener('wheel', onWheel, { passive: false });
    let lastFrameAt = performance.now();
    const advance = (now: number, steps: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameAt) / 1000));
      lastFrameAt = now;
      const ease = easeFor(0.12, steps);
      mx += ((inside ? mxTarget : 0) - mx) * ease;
      my += ((inside ? myTarget : 0) - my) * ease;
      // 滚轮只改变目标；这里用独立的单位/秒速度推进，输入停止后仍会走完剩余距离。
      const tuning = getRippleTuning();
      const maxSpeed = Math.max(0.001, tuning.scrollMaxSpeed);
      const accelerationRate = Math.max(0.001, tuning.scrollAcceleration);
      const decelerationRate = Math.max(0.001, tuning.scrollDeceleration);
      const error = shiftTarget - shift;
      const distance = Math.abs(error);
      const speed = Math.abs(shiftVelocity);
      const movingTowardTarget = speed > 0 && Math.sign(shiftVelocity) === Math.sign(error);
      const stoppingDistance = speed * speed / (2 * decelerationRate);
      let acceleration = Math.sign(error) * accelerationRate;
      if (distance < 0.00015 && speed > 0) acceleration = -Math.sign(shiftVelocity) * decelerationRate;
      else if (movingTowardTarget && distance <= stoppingDistance) acceleration = -Math.sign(shiftVelocity) * decelerationRate;
      shiftVelocity += acceleration * dt;
      if (Math.abs(shiftVelocity) > maxSpeed) shiftVelocity = Math.sign(shiftVelocity) * maxSpeed;
      const nextShift = shift + shiftVelocity * dt;
      if (error !== 0 && Math.sign(shiftTarget - nextShift) !== Math.sign(error)) {
        shift = shiftTarget;
        shiftVelocity = 0;
      } else {
        shift = nextShift;
        if (Math.abs(shiftTarget - shift) < 0.00015 && Math.abs(shiftVelocity) < 0.00015) {
          shift = shiftTarget;
          shiftVelocity = 0;
        }
      }
    };
    const unsubscribe = subscribePondFrame(advance, FRAME_ORDER.input);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerout', onLeave);
      window.removeEventListener('wheel', onWheel);
      touchEvents.forEach((name) => window.removeEventListener(name, onTouch, true));
      window.removeEventListener('gesturestart', onGesture); window.removeEventListener('gesturechange', onGesture);
      updatePinchCount(0);
      unsubscribe();
      shiftVelocity = 0;
    };
  }, [active, captureWheel]);
}
