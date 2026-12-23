'use client';

import { useEffect, useLayoutEffect } from 'react';
import { useThree } from '@react-three/fiber';
import { FRAME_ORDER, requestPondFrame, subscribePondFrame } from './pond-frame';

/** Canvas 用 frameloop="never"，由水塘帧时钟推进；R3F 在该模式下以秒为单位、从 0 计时。 */
export default function PondFrameDriver() {
  const advance = useThree((state) => state.advance);
  const size = useThree((state) => state.size);
  const dpr = useThree((state) => state.viewport.dpr);
  useEffect(() => {
    let startedAt: number | null = null;
    return subscribePondFrame((now) => {
      startedAt ??= now;
      advance((now - startedAt) / 1000);
    }, FRAME_ORDER.canvas);
  }, [advance]);
  useLayoutEffect(() => { requestPondFrame(); }, [size, dpr]);
  return null;
}
