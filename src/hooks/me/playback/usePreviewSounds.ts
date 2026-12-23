'use client';

import { useEffect, useSyncExternalStore } from 'react';
import { previewSounds } from './preview-sounds';

const SERVER_STATE = { ready: false, decodeReady: false };

/** 每行录音都可调用；只有位于 /me（active）时才占用共享引擎。 */
export function usePreviewSounds(active: boolean) {
  const { ready, decodeReady } = useSyncExternalStore(
    previewSounds.subscribe, previewSounds.getState, () => SERVER_STATE,
  );
  useEffect(() => {
    if (!active) return;
    const release = previewSounds.acquire();
    // 手机切后台会挂起音频，必须在用户点按的调用栈里恢复
    document.addEventListener('click', previewSounds.resume, true);
    return () => {
      document.removeEventListener('click', previewSounds.resume, true);
      release();
    };
  }, [active]);
  return {
    ready, decodeReady,
    playSound: previewSounds.playSound,
    triggerDecode: previewSounds.triggerDecode,
  };
}
