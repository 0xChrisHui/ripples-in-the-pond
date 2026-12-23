'use client';

import { useEffect, useSyncExternalStore } from 'react';
import { clampDeviceDpr, createLadder, currentLevel, rebaseLadder, stepLadder, type LadderState } from './quality-ladder';
import { setQualityFrameCap } from './pond-frame';

export interface PondQuality { dpr: number; capped: boolean; degraded: boolean }

/** 会话级：点播放、切页、重挂 Canvas 都沿用同一档；刷新页面才重新判断。 */
let ladder: LadderState | null = null;
let deviceDpr = 1;
let snapshot: PondQuality = { dpr: 1, capped: false, degraded: false };
const listeners = new Set<() => void>();
const SERVER: PondQuality = { dpr: 1, capped: false, degraded: false };

function publish(next: LadderState): void {
  ladder = next;
  const level = currentLevel(next);
  const degraded = next.index > 0;
  if (level.dpr === snapshot.dpr && level.capped === snapshot.capped && degraded === snapshot.degraded) return;
  snapshot = { ...level, degraded };
  listeners.forEach((listener) => listener());
}

function ensure(): LadderState {
  const device = clampDeviceDpr(window.devicePixelRatio);
  if (!ladder) {
    deviceDpr = device;
    ladder = createLadder(device);
    snapshot = { ...currentLevel(ladder), degraded: false };
  }
  return ladder;
}

function syncDevice(): void {
  const current = ensure();
  const device = clampDeviceDpr(window.devicePixelRatio);
  if (device === deviceDpr) return;
  deviceDpr = device;
  publish(rebaseLadder(current, device));
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  window.addEventListener('resize', syncDevice);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) window.removeEventListener('resize', syncDevice);
  };
}
function getSnapshot(): PondQuality { ensure(); return snapshot; }

export function reportPondFps(fps: number, canRaise: boolean): void {
  const result = stepLadder(ensure(), fps, canRaise);
  publish(result.state);
  if (!result.change) return;
  const { dpr, capped } = snapshot;
  const target = `${dpr}${capped ? '（限约 30 帧）' : ''}`;
  console.info(result.change === 'down'
    ? `[AutoDpr] 低 FPS(${Math.round(fps)}) → 降 DPR 到 ${target}`
    : `[AutoDpr] FPS 回升(${Math.round(fps)}) → 升 DPR 到 ${target}`);
}

/** enabled=false（沙盒关闭自动降级）时用设备原生档，不限帧，但不清掉会话里的判断。 */
export function usePondQuality(enabled: boolean): PondQuality {
  const quality = useSyncExternalStore(subscribe, getSnapshot, () => SERVER);
  const capped = enabled && quality.capped;
  useEffect(() => {
    setQualityFrameCap(capped);
    return () => setQualityFrameCap(false);
  }, [capped]);
  if (enabled) return quality;
  return { dpr: typeof window === 'undefined' ? 1 : clampDeviceDpr(window.devicePixelRatio), capped: false, degraded: false };
}
