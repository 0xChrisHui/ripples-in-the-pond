'use client';

import dynamic from 'next/dynamic';
import { useEffect } from 'react';
import { setPondPace } from '@/src/components/pond-gl-test3/frame/pond-frame';
import type { PondCanvasProps } from '@/src/features/home-pond/host/PondCanvas';
import { usePondTransition } from './pond-transition';
import { pondPaceFor } from './motion/pond-pace';

const loadCanvas = () => import('@/src/features/home-pond/host/PondCanvas');
const PondCanvas = dynamic(loadCanvas, { ssr: false });
// 脚本一执行就开始下载，不等 React 挂载；期间由加载遮罩盖住，水面出现时间不因拆包推后。
if (typeof window !== 'undefined') {
  loadCanvas().catch((error: unknown) => console.warn('[pond] 水面预加载失败，挂载时重试', error));
}

/** 生产路由唯一的水面所有者；Scene 只能通过属性借用它，不能自行创建 Canvas。 */
export default function PersistentWaterCore(props: PondCanvasProps) {
  const transaction = usePondTransition()?.transaction;
  const pace = pondPaceFor(transaction, props.flags.glSpheres);
  useEffect(() => {
    setPondPace(pace);
    return () => setPondPace('full');
  }, [pace]);
  return <PondCanvas {...props} />;
}
