'use client';
import { useFBO } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useMemo, useRef, type RefObject } from 'react';
import { OrthographicCamera, Vector4, HalfFloatType, RGBAFormat,
  UnsignedByteType, LinearFilter, ClampToEdgeWrapping } from 'three';
import { MAX_DROPS } from './spike/ripple-spike-shaders';
import { getRippleTuning, ZOOM_MIN } from './spike/ripple-tuning';
import { MAX_SPHERES } from './water-distort-shaders';
import { getWaterLevel, getEffectiveWaterLevel } from './water-level';
import { getPointerFx, getCameraFx } from '../pointer-fx';
import type { ProjCtx } from '../sphere-projection';
import { makeSimScene, makeCompositeScene, applyTuning, applySpheres, disposeQuadScene, getHeightFieldSize, type QuadScene } from './water-distort-setup';
import { clearHeightTargets, renderFrame, type FrameTargets } from './composite/render-passes';
import { collectObjectDrops, collectAmbientDrop, writeDrops, resetRippleFeed,
  pointerPathDrops, resetPointerPath, blocksRipplePointer, markRipplePointerInput, type Drop } from './ripple-feed';
import type { GlSim } from '../spheres/use-gl-sim';
import type { GlPhysNode } from '../spheres/gl-sim-setup';
import { getShowcasePose, sampleShowcase } from '../showcase/showcase-state';
import { collectP9Drops } from '../p9/runtime/p9-drops';
import { sampleP9 } from '../p9/runtime/p9-sampler';
import { getP9QuietWaves, getP9WaterUniform } from '../p9/consumers/p9-water';
import { getPondRenderNodes, type Track36VisitorState } from '../visitor/track36-state';
import { getEclipseMix } from '../focus/playback-focus';
import { drainTrack36Drops } from '../visitor/track36-ripples';
import type { ResidentEchoRuntime } from '@/src/types/echo-resident';
import { getFrameSteps } from '../frame/pond-frame';
import { writeResidentWaterMask } from '../echo-resident/render/water-mask';
const SIM_OPTS = {
  type: HalfFloatType,
  format: RGBAFormat,
  minFilter: LinearFilter,
  magFilter: LinearFilter,
  // 保持 ClampToEdge，避免把波动边界从夹边软墙偷换成环绕。
  wrapS: ClampToEdgeWrapping,
  wrapT: ClampToEdgeWrapping,
  depthBuffer: false,
  stencilBuffer: false,
};
const SPHERE_OPTS = {
  format: RGBAFormat,
  type: UnsignedByteType,
  minFilter: LinearFilter,
  magFilter: LinearFilter,
  wrapS: ClampToEdgeWrapping,
  wrapT: ClampToEdgeWrapping,
  depthBuffer: false,
  stencilBuffer: false,
  generateMipmaps: false,
};
interface PingPong {
  read: ReturnType<typeof useFBO>;
  write: ReturnType<typeof useFBO>;
}
const EMPTY_NODES: GlPhysNode[] = []; // glSim 未就绪时占位（无球 → 全屏扭）
export default function WaterDistort(
  { debug = false, glSim, visitor, resident, sphereDrift = false, depthModel = false, sphereShadow = false, shadowOcclude = false, shadowGlow = false, shadowContact = false, caustics = false, waterZoom = false, pondFloor = false, moonReflect = false, glSpheres = false, pointerInteractive = true, presentationReady = false, onCompositeReady, scenePresence }:
  { debug?: boolean; glSim?: GlSim; visitor?: RefObject<Track36VisitorState | null>; resident?: ResidentEchoRuntime; sphereDrift?: boolean; depthModel?: boolean; sphereShadow?: boolean; shadowOcclude?: boolean; shadowGlow?: boolean; shadowContact?: boolean; caustics?: boolean; waterZoom?: boolean; pondFloor?: boolean; moonReflect?: boolean; glSpheres?: boolean; pointerInteractive?: boolean; presentationReady?: boolean; onCompositeReady?: () => void; scenePresence?: RefObject<number> },
) {
  const renderer = useThree((s) => s.gl);
  const canvasSize = useThree((s) => s.size);
  const dpr = useThree((s) => s.viewport.dpr);
  const targetWidth = Math.max(1, Math.min(Math.round(canvasSize.width * dpr), renderer.capabilities.maxTextureSize));
  const targetHeight = Math.max(1, Math.min(Math.round(canvasSize.height * dpr), renderer.capabilities.maxTextureSize));
  const heightSize = getHeightFieldSize(canvasSize.width, canvasSize.height, renderer.capabilities.maxTextureSize);
  const backgroundTarget = useFBO(targetWidth, targetHeight);
  const sphereTarget = useFBO(targetWidth, targetHeight, SPHERE_OPTS);
  const aboveSphereTarget = useFBO(targetWidth, targetHeight, SPHERE_OPTS);
  const heightA = useFBO(heightSize.width, heightSize.height, SIM_OPTS);
  const heightB = useFBO(heightSize.width, heightSize.height, SIM_OPTS);
  const bufs = useRef<PingPong>({ read: heightA, write: heightB });
  const resetHeightRef = useRef(true);
  const compositeFramesRef = useRef(0);
  const pending = useRef<Drop[]>([]); // 指针/wave 滴水：事件回调里 push，推进高度场的那一帧排空
  const wasHidden = useRef(false);
  const nodes = glSim?.nodes;
  // 点击涟漪推：onDown 在 [] useEffect 里读最新 sphereDrift/glSim → 用 ref 同步，避免进依赖反复重绑监听
  const driftRef = useRef(false);
  const glSimRef = useRef<GlSim | undefined>(glSim);
  useEffect(() => { driftRef.current = sphereDrift; glSimRef.current = glSim; });
  const dropSlots = useMemo(() => Array.from({ length: MAX_DROPS }, () => new Vector4()), []);
  const sim: QuadScene = useMemo(() => makeSimScene(heightSize.width, heightSize.height, dropSlots), [dropSlots, heightSize.width, heightSize.height]);
  const spheresInit = useMemo(() => Array.from({ length: MAX_SPHERES }, () => new Vector4()), []);
  const composite = useMemo(
    () => makeCompositeScene(backgroundTarget.texture, heightA.texture, heightSize.width, heightSize.height, spheresInit),
    [backgroundTarget, heightA, heightSize.width, heightSize.height, spheresInit],
  );
  const quadCam = useMemo(() => new OrthographicCamera(-1, 1, 1, -1, 0, 1), []);
  useEffect(() => () => {
    disposeQuadScene(sim);
    disposeQuadScene(composite);
  }, [sim, composite]);
  useLayoutEffect(() => {
    bufs.current = { read: heightA, write: heightB };
    resetHeightRef.current = true;
    const canvas = renderer.domElement;
    const onRestore = () => {
      bufs.current = { read: heightA, write: heightB };
      resetHeightRef.current = true;
      compositeFramesRef.current = 0;
    };
    canvas.addEventListener('webglcontextrestored', onRestore);
    return () => canvas.removeEventListener('webglcontextrestored', onRestore);
  }, [renderer, heightA, heightB, heightSize.width, heightSize.height]);
  // 指针 + bg-ripple:wave → push 一滴到 pending（坐标 → uv，y 翻转匹配 quad；一次性，不留持续鼠标位）
  useEffect(() => {
    const push = (x: number, y: number, str: number) => {
      const t = getRippleTuning();
      pending.current.push({ ux: x / window.innerWidth, uy: 1 - y / window.innerHeight, radius: t.dropRadius, strength: str });
    };
    // K2：划水改路径插值（按位移触发、上帧↔当前补点连成线）→ 快划连续不"咚咚"
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch' || blocksRipplePointer(e.target)) return;
      const drops = pointerPathDrops(e.clientX, e.clientY, window.innerWidth, window.innerHeight, getRippleTuning());
      if (drops.length > 0) markRipplePointerInput(); pending.current.push(...drops);
    };
    const onDown = (e: PointerEvent) => {
      if (blocksRipplePointer(e.target)) return;
      markRipplePointerInput();
      resetPointerPath();
      push(e.clientX, e.clientY, getRippleTuning().dropClick);
      // 点击同位置投一道 BgWave（sim 像素坐标）→ pushGlSpheresByWaves 推水下球（深度衰减 + 滑行惯性）。复刻 /test1
      const gs = glSimRef.current;
      if (driftRef.current && gs) {
        const sz = gs.sizeRef.current;
        const sx = e.clientX * (sz.w / Math.max(1, window.innerWidth));
        const sy = e.clientY * (sz.h / Math.max(1, window.innerHeight));
        gs.wavesRef.current.push({ x: sx, y: sy, size: 300 + Math.random() * 220, spawnTime: performance.now(), duration: 4500 });
      }
    };
    const onWave = (e: Event) => {
      const ce = e as CustomEvent<{ x: number; y: number; strength?: number; radius?: number }>;
      if (ce.detail.strength === 0) return;
      const t = getRippleTuning();
      pending.current.push({
        ux: ce.detail.x / window.innerWidth,
        uy: 1 - ce.detail.y / window.innerHeight,
        radius: ce.detail.radius ?? t.dropRadius,
        strength: ce.detail.strength ?? t.dropClick,
      });
    };
    if (pointerInteractive) { window.addEventListener('pointermove', onMove); window.addEventListener('pointerdown', onDown); }
    window.addEventListener('bg-ripple:wave', onWave);
    return () => {
      if (pointerInteractive) { window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerdown', onDown); }
      window.removeEventListener('bg-ripple:wave', onWave);
    };
  }, [pointerInteractive]);
  // 切组 / 重建节点 → 清穿越/尾迹记忆，避免旧球的没入状态触发假溅起
  useEffect(() => { resetRippleFeed(); }, [nodes]);
  // 正优先级 = 接管渲染循环（在 SphereInstances priority-0 写完矩阵之后跑）
  useFrame((state) => {
    const t = getRippleTuning();
    const now = performance.now() / 1000;
    const showcasePose = getShowcasePose();
    const p9 = sampleP9(now);
    const p9Water = getP9WaterUniform(p9);
    const p9Quiet = getP9QuietWaves(p9); const quiet = p9Quiet.length > 0 ? p9Quiet : [{ x: showcasePose.x, y: showcasePose.y, ...sampleShowcase('quiet', now) }];
    const waterMod = { water: p9.channels.water, moon: p9.channels.moon };
    applyTuning(sim, composite, t, debug, state.size.width / Math.max(1, state.size.height), depthModel, { dark: sphereShadow, occlude: shadowOcclude, glow: shadowGlow, contact: shadowContact }, caustics, state.clock.getElapsedTime(), waterZoom, pondFloor, moonReflect, waterMod, quiet, p9Water, getEclipseMix());
    const size = glSim ? glSim.sizeRef.current : { w: 1, h: 1 };
    // /test3 task 4：水位遮罩用与 GL 实例/命中层同款投影 → 透视/视差/深度尺寸下，"水上清晰/水下扭曲"始终贴着球
    const pf = getPointerFx();
    const cfx = getCameraFx();
    const proj: ProjCtx = { cx: (size.w || 1) / 2, cy: (size.h || 1) / 2, mx: pf.mx, my: pf.my, focusZ: getEffectiveWaterLevel(), dof: cfx.dof, perspective: cfx.perspective, parallax: cfx.parallax };
    // 有效水位喂没入判定（全 z 域两端可达 0/1）、原始水位喂 K6 缩放（与 motes/plants/滴水缩放同步）
    const renderNodes = getPondRenderNodes(nodes ?? EMPTY_NODES, visitor?.current ?? null);
    applySpheres(composite, renderNodes, size.w, size.h, getEffectiveWaterLevel(), getWaterLevel(), proj);
    const residentVisible = resident ? writeResidentWaterMask(composite.mat.uniforms, resident.getSnapshot().pose) : false;
    const steps = getFrameSteps();
    // 看不见的球不再制造水花；重新出现时先清旧没入记忆，避免一次性假溅起
    const hidden = (scenePresence?.current ?? 1) <= 0;
    if (wasHidden.current && !hidden) resetRippleFeed();
    wasHidden.current = hidden;
    // 汇集本帧所有滴水：指针/wave（pending）+ 对象涟漪（拖球尾迹/穿越溅起/>6 合并）+ 常驻微波
    const drops = pending.current;
    pending.current = [];
    drops.push(...drainTrack36Drops());
    drops.push(...collectP9Drops(now));
    if (nodes && !hidden) drops.push(...collectObjectDrops(nodes, size.w, size.h, t, proj));
    const amb = collectAmbientDrop(t, steps);
    if (amb) drops.push(amb);
    // 与 shader 同款 ZOOM_MIN 下限 → 大幅度/低水位时滴水不被极小/负 zoom 甩飞（与水面缩放一致）
    const iz = waterZoom && t.zoomAmount > 0 ? 1 / Math.max(ZOOM_MIN, 1 + (getWaterLevel() - 0.5) * t.zoomAmount) : 1;
    if (steps > 0) writeDrops(sim.mat, drops, dropSlots, iz);
    else pending.current = drops; // 本帧不推进高度场，水滴留到下一步，不丢
    const targets: FrameTargets = {
      background: backgroundTarget,
      sphere: sphereTarget,
      sphereAbove: aboveSphereTarget,
      heightRead: bufs.current.read,
      heightWrite: bufs.current.write,
    };
    if (resetHeightRef.current) {
      clearHeightTargets(state.gl, targets);
      resetHeightRef.current = false;
    }
    renderFrame(state.gl, state.scene, state.camera, targets, { sim, composite, quadCamera: quadCam }, {
      hasSpheres: glSpheres && (renderNodes.length > 0 || residentVisible), simSteps: steps,
    });
    compositeFramesRef.current += 1;
    if (compositeFramesRef.current >= 2 && !presentationReady) onCompositeReady?.();
    bufs.current = { read: targets.heightRead, write: targets.heightWrite };
  }, 1);
  return null;
}
