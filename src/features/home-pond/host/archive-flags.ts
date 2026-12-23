import { DEFAULT_GL_FLAGS, type GLFlags } from '@/src/components/pond-gl-test3/gl-flags';

/** 首页离场后的背景水面。单独成文件：首屏外壳要读它，不能顺带引入 three。 */
export const ARCHIVE_FLAGS: GLFlags = { ...DEFAULT_GL_FLAGS,
  glSpheres: true, sphereLabels: false, sphereMotion: false, sphereDrift: false,
  glEclipse: false, floatMotes: false, waterPlants: false, reefStones: false, crystalPillars: false };
