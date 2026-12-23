'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { ScorePlaybackEngine } from './engine';
import { requestPlaybackFocus, subscribePlaybackFocus } from '@/src/components/player/playback-focus';
import type { ScorePlaybackBootstrap, ScorePlaybackSnapshot, ScorePlaybackStatus, UseScorePlaybackResult } from './types';

/** 只有进度变化时返回同一个对象，订阅它的页面就不会跟着每 50ms 重渲染。 */
export function createStatusSelector(): (snapshot: ScorePlaybackSnapshot) => ScorePlaybackStatus {
  let last: ScorePlaybackStatus | null = null;
  return (snapshot) => {
    const { state, durationMs, errorMessage, playRequested, resourceLoadMs, decodeMs, firstSoundExpectedMs } = snapshot;
    const next: ScorePlaybackStatus = { state, durationMs, errorMessage, playRequested, resourceLoadMs, decodeMs, firstSoundExpectedMs };
    const previous = last;
    if (previous && (Object.keys(next) as (keyof ScorePlaybackStatus)[]).every((key) => Object.is(previous[key], next[key]))) {
      return previous;
    }
    last = next;
    return next;
  };
}

/** 播放条专用：只订阅进度。 */
export function useScorePosition(playback: Pick<UseScorePlaybackResult, 'subscribe' | 'getPositionMs'>): number {
  return useSyncExternalStore(playback.subscribe, playback.getPositionMs, playback.getPositionMs);
}

/** 页面只消费状态和动作；AudioContext 仍要等用户调用 play/toggle 才创建。 */
export function useScorePlayback(
  bootstrap: ScorePlaybackBootstrap | null,
): UseScorePlaybackResult {
  const [{ engine, getStatus, getPositionMs }] = useState(() => {
    const created = new ScorePlaybackEngine();
    const select = createStatusSelector();
    return {
      engine: created,
      getStatus: () => select(created.getSnapshot()),
      getPositionMs: () => created.getSnapshot().positionMs,
    };
  });
  const prepared = useRef<ScorePlaybackBootstrap | null>(null);
  const [requested, setRequested] = useState<ScorePlaybackBootstrap | null>(null);
  const status = useSyncExternalStore(engine.subscribe, getStatus, getStatus);

  useEffect(() => {
    prepared.current = null;
    return () => { prepared.current = null; void engine.destroy(); };
  }, [bootstrap, engine]);

  // load与play在同一个点击调用栈启动，让AudioContext保留手机浏览器的手势授权。
  const prepare = () => {
    if (!bootstrap) return false;
    if (prepared.current !== bootstrap) {
      prepared.current = bootstrap; setRequested(bootstrap); void engine.load(bootstrap);
    }
    return true;
  };

  const pause = () => {
    if (engine.getSnapshot().playRequested) void engine.toggle();
    else engine.pause();
  };
  useEffect(() => subscribePlaybackFocus(engine, () => {
    if (engine.getSnapshot().playRequested) void engine.toggle();
    else engine.pause();
  }), [engine]);
  const play = () => {
    if (!prepare()) return Promise.resolve();
    requestPlaybackFocus(engine);
    return engine.play();
  };

  return {
    ...status,
    subscribe: engine.subscribe,
    getPositionMs,
    ...(bootstrap && requested !== bootstrap ? { state: 'ready' as const, playRequested: false } : {}),
    play,
    pause,
    seek: (positionMs) => engine.seek(positionMs),
    toggle: () => {
      const state = engine.getSnapshot();
      if (state.state !== 'playing' && !state.playRequested) {
        if (!prepare()) return Promise.resolve();
        requestPlaybackFocus(engine);
      }
      return engine.toggle();
    },
    replay: () => { requestPlaybackFocus(engine); return engine.replay(); },
  };
}
