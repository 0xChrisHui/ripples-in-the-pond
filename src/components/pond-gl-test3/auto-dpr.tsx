'use client';

import { useEffect } from 'react';
import { getScenePace, subscribeRawFrame } from './frame/pond-frame';
import { createFpsWindow, sampleFps, WARMUP_MS } from './frame/quality-ladder';
import { reportPondFps } from './frame/quality-store';

/**
 * 低帧率自动降画质：只测量并上报，档位存在会话级 quality-store。
 * 场景切换、点播放或 context 恢复都不会把画质拉回最高档。
 */
export default function AutoDpr({ degraded, onPerformanceChange }: {
  degraded: boolean;
  onPerformanceChange?: (degraded: boolean) => void;
}) {
  // 新接管的场景（Score / Tracks）要立刻知道当前已降级，而不是等下一次换档。
  useEffect(() => { onPerformanceChange?.(degraded); }, [degraded, onPerformanceChange]);

  useEffect(() => {
    const fpsWindow = createFpsWindow();
    let readyAt: number | null = null;
    return subscribeRawFrame((now) => {
      readyAt ??= now + WARMUP_MS;
      if (document.hidden || now < readyAt) return;
      const fps = sampleFps(fpsWindow, now);
      // 只作背景的页面负载较轻，流畅不代表首页也撑得住，不据此升档。
      if (fps !== null) reportPondFps(fps, getScenePace() === 'full');
    });
  }, []);
  return null;
}
