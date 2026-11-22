'use client';

import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';

interface DprState {
  frames: number;
  winStart: number;
  low: number;
  high: number;
  dpr: number;
  maxDpr: number;
}

const clampDpr = (value: number) => Math.min(2, Math.max(1, value));

function createDprState(dpr: number): DprState {
  return { frames: 0, winStart: 0, low: 0, high: 0, dpr, maxDpr: dpr };
}

function resetDprState(state: DprState, dpr: number): void {
  Object.assign(state, createDprState(dpr));
}

/** 低 FPS 自动降 DPR；卸载或 context 恢复时回到挂载基准，避免低清状态泄漏到下一次启用。 */
export default function AutoDpr({ onPerformanceChange }: { onPerformanceChange?: (degraded: boolean) => void }) {
  const gl = useThree((state) => state.gl);
  const setDpr = useThree((state) => state.setDpr);
  const stateRef = useRef(createDprState(clampDpr(gl.getPixelRatio())));

  useEffect(() => {
    const state = stateRef.current;
    const baselineDpr = state.maxDpr;
    const restoreBaseline = () => {
      resetDprState(state, baselineDpr);
      setDpr(baselineDpr);
      onPerformanceChange?.(false);
    };
    const canvas = gl.domElement;
    const resetWindow = () => { state.winStart = state.frames = state.low = state.high = 0; };
    document.addEventListener('visibilitychange', resetWindow);
    canvas.addEventListener('webglcontextrestored', restoreBaseline, false);
    return () => {
      canvas.removeEventListener('webglcontextrestored', restoreBaseline, false);
      document.removeEventListener('visibilitychange', resetWindow);
      resetDprState(state, baselineDpr);
      setDpr(baselineDpr);
    };
  }, [gl, onPerformanceChange, setDpr]);

  useFrame(() => {
    if (document.hidden) return;
    const now = performance.now();
    const state = stateRef.current;
    if (state.winStart === 0) { state.winStart = now; return; }
    state.frames++;
    if (now - state.winStart < 1000) return;
    const fps = (state.frames * 1000) / (now - state.winStart);
    state.frames = 0;
    state.winStart = now;
    if (fps < 40) { state.low++; state.high = 0; }
    else if (fps > 55) { state.high++; state.low = 0; }
    else { state.low = 0; state.high = 0; }
    if (state.low >= 2 && state.dpr > 1) {
      state.dpr = Math.max(1, state.dpr - 0.5); setDpr(state.dpr); state.low = 0;
      onPerformanceChange?.(true);
      console.info(`[AutoDpr] 低 FPS(${Math.round(fps)}) → 降 DPR 到 ${state.dpr}`);
    } else if (state.high >= 4 && state.dpr < state.maxDpr) {
      state.dpr = Math.min(state.maxDpr, state.dpr + 0.5); setDpr(state.dpr); state.high = 0;
      if (state.dpr === state.maxDpr) onPerformanceChange?.(false);
      console.info(`[AutoDpr] FPS 回升(${Math.round(fps)}) → 升 DPR 到 ${state.dpr}`);
    }
  });
  return null;
}
