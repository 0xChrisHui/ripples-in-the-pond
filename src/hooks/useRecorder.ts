'use client';

import { useEffect, useRef, useCallback, useState } from 'react';
import { usePlayer } from '@/src/components/player/PlayerProvider';
import type { KeyEvent } from '@/src/types/jam';

interface UseRecorderOptions {
  /** 录制完成时的回调 */
  onComplete?: (result: RecordingResult) => void;
  /** 已记下的事件序列化后有多大（字节）；开始录制时为 0 */
  onSize?: (eventsBytes: number) => void;
}

interface UseRecorderReturn {
  /** 当前是否在录制 */
  recording: boolean;
  /** 记录一次按键（传给 useKeyboard 的 onKeyDown） */
  recordKeyDown: (key: string) => void;
  /** 记录按键抬起（传给 useKeyboard 的 onKeyUp） */
  recordKeyUp: (key: string) => void;
}

export interface RecordingResult {
  trackId: string;
  events: KeyEvent[];
}

function toTrackTimeMs(positionSeconds: number): number {
  return Math.max(0, Math.round(positionSeconds * 1000));
}

/**
 * 录制 hook — 绑定 PlayerProvider 生命周期
 *
 * 播放开始 → 自动开始录制
 * 曲终 / 停止 / 换曲 → 完成当前录制
 * 没播放时按键 → 不录制
 *
 * 使用背景曲的实际播放位置，拖动进度后音符仍落在对应的曲目时间点。
 */
export function useRecorder(options: UseRecorderOptions = {}): UseRecorderReturn {
  const { subscribe, getCurrentTime } = usePlayer();
  const [recording, setRecording] = useState(false);

  const eventsRef = useRef<KeyEvent[]>([]);
  // 尚未松开的按键与它在原曲上的起始时间。
  const pendingRef = useRef<Map<string, number>>(new Map());
  const trackIdRef = useRef('');
  const recordingRef = useRef(false);
  const sizeRef = useRef(0);
  const onCompleteRef = useRef(options.onComplete);
  const onSizeRef = useRef(options.onSize);
  useEffect(() => { onCompleteRef.current = options.onComplete; }, [options.onComplete]);
  useEffect(() => { onSizeRef.current = options.onSize; }, [options.onSize]);

  const finishKey = useCallback((key: string, endMs: number) => {
    const time = pendingRef.current.get(key);
    if (time === undefined) return;
    pendingRef.current.delete(key);
    const event = { key, time, duration: Math.max(0, endMs - time) };
    eventsRef.current.push(event);
    sizeRef.current += JSON.stringify(event).length + 1;
    onSizeRef.current?.(sizeRef.current);
  }, []);

  const stopRecording = useCallback((positionSeconds: number) => {
    if (!recordingRef.current) return;
    recordingRef.current = false;
    setRecording(false);

    const endMs = toTrackTimeMs(positionSeconds);
    for (const key of pendingRef.current.keys()) finishKey(key, endMs);

    const result: RecordingResult = {
      trackId: trackIdRef.current,
      events: [...eventsRef.current],
    };

    console.log(`[recorder] 录制结束：${result.events.length} 个事件`);
    onCompleteRef.current?.(result);
  }, [finishKey]);

  const startRecording = useCallback((trackId: string) => {
    eventsRef.current = [];
    sizeRef.current = 0;
    onSizeRef.current?.(0);
    pendingRef.current.clear();
    trackIdRef.current = trackId;
    recordingRef.current = true;
    setRecording(true);

    console.log('[recorder] 录制开始');
  }, []);

  // 订阅播放生命周期
  useEffect(() => {
    const unsub = subscribe({
      onPlayStart: (track) => startRecording(track.id),
      onPlayEnd: stopRecording,
    });
    return unsub;
  }, [subscribe, startRecording, stopRecording]);

  const recordKeyDown = useCallback((key: string) => {
    if (!recordingRef.current) return;
    pendingRef.current.set(key, toTrackTimeMs(getCurrentTime()));
  }, [getCurrentTime]);

  const recordKeyUp = useCallback((key: string) => {
    finishKey(key, toTrackTimeMs(getCurrentTime()));
  }, [finishKey, getCurrentTime]);

  return { recording, recordKeyDown, recordKeyUp };
}
