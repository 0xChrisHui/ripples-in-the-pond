'use client';

import PondGL, { type PondGLProps } from '@/src/components/pond-gl-test3/PondGL';
import PondSceneLayers, { type PondSceneLayersProps } from '../PondSceneLayers';

export type PondCanvasProps = Omit<PondGLProps, 'sceneContent'> & { layers: PondSceneLayersProps };

/** 异步块的唯一入口：three / R3F 与场景层都从这里进，首屏外壳只传数据。 */
export default function PondCanvas({ layers, ...props }: PondCanvasProps) {
  return <PondGL {...props} sceneContent={<PondSceneLayers {...layers} />} />;
}
