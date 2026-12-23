'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { endNodeDrag, setNodeDrag, type GlPhysNode } from '../spheres/gl-sim-setup';
import type { GlSim } from '../spheres/use-gl-sim';
import { getPointerFx, getCameraFx, depthOf, isPinching } from '../pointer-fx';
import { getEffectiveWaterLevel } from '../water/water-level';
import { unproject, type ProjCtx } from '../sphere-projection';
import { getLensBridge } from '@/src/features/lens/bridge/lens-bridge';

const PLAY_PATH = 'M-4.5,-6 L7,0 L-4.5,6 Z';
const PAUSE_PATH = 'M-5.5,-6 L-2,-6 L-2,6 L-5.5,6 Z M0.5,-6 L4,-6 L4,6 L0.5,6 Z';
/** 原曲再点一次是停止（下次从头放）；只有第 36 首（Pond Echo）能暂停后继续。 */
const STOP_PATH = 'M-5,-5 L5,-5 L5,5 L-5,5 Z';
const DRAG_THRESHOLD = 8;

export function currentSphereContext(): ProjCtx {
  const { mx, my } = getPointerFx();
  const camera = getCameraFx();
  return {
    cx: window.innerWidth / 2, cy: window.innerHeight / 2, mx, my,
    focusZ: getEffectiveWaterLevel(), dof: camera.dof,
    perspective: camera.perspective, parallax: camera.parallax,
  };
}

type Props = {
  node: GlPhysNode;
  glSim: GlSim;
  isPlaying: boolean;
  showLabels: boolean;
  glHealthy: boolean;
  register: (element: HTMLButtonElement | null) => void;
  /** /lens：不拖球、不显示悬停播放图标，点击交给功能层先判定（默认 false = 首页原行为）。 */
  lensMode?: boolean;
};

/** 同一个命中节点承载 GL 与轻量兜底，接管时不会重挂按钮或更换音乐身份。 */
export default function SphereHit({ node, glSim, isPlaying, showLabels, glHealthy, register, lensMode = false }: Props) {
  const t = useTranslations('player');
  const [hovered, setHovered] = useState(false);
  const drag = useRef({ down: false, moved: false, x: 0, y: 0 });
  const radius = node.radius;
  const show = !lensMode && (hovered || isPlaying);
  const title = node.echo ? '36' : node.track.title;
  const spokenTitle = node.echo ? `36 · ECHO #${node.echo.tokenId}` : t('trackLabel', { title });
  const titleSize = radius * ((title?.length ?? 1) >= 2 ? 1 : 1.26);
  const togglePlayback = useCallback(() => {
    if (node.echo) void glSim.toggleEcho?.();
    else void glSim.toggle(node.track);
  }, [glSim, node]);
  const finishDrag = useCallback(() => {
    const state = drag.current;
    if (!state.down && !state.moved) return;
    if (!lensMode && state.moved) {
      endNodeDrag(node);
      glSim.simRef.current?.alphaTarget(0.008);
    }
    drag.current = { down: false, moved: false, x: 0, y: 0 };
  }, [glSim.simRef, lensMode, node]);

  useEffect(() => () => finishDrag(), [finishDrag]);
  useEffect(() => { window.addEventListener('pond-pinch-start', finishDrag); return () => window.removeEventListener('pond-pinch-start', finishDrag); }, [finishDrag]);

  const onDown = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (isPinching() || !event.isPrimary || event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { down: true, moved: false, x: event.clientX, y: event.clientY };
  };
  const onMove = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (isPinching()) { finishDrag(); return; }
    const state = drag.current;
    if (!state.down || !event.isPrimary) return;
    if (!state.moved) {
      if (Math.hypot(event.clientX - state.x, event.clientY - state.y) < DRAG_THRESHOLD) return;
      state.moved = true;
      if (lensMode) return;
      glSim.simRef.current?.alphaTarget(0.08).restart();
    }
    if (lensMode) return;
    const point = unproject(event.clientX, event.clientY, depthOf(node), currentSphereContext(), node);
    setNodeDrag(node, point.x, point.y);
  };
  const onUp = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (isPinching()) { finishDrag(); return; }
    const { down, moved, x, y } = drag.current;
    if (!down || !event.isPrimary) return;
    const shouldToggle = !moved && Math.hypot(event.clientX - x, event.clientY - y) < DRAG_THRESHOLD;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    finishDrag();
    if (shouldToggle) {
      const via = event.pointerType === 'mouse' ? 'mouse' : 'touch';
      if (!(lensMode && getLensBridge().activate?.(node, via))) togglePlayback();
      event.currentTarget.blur();
    }
  };
  const onClick = (event: React.MouseEvent<HTMLButtonElement>) => {
    // 指针在 pointerup 已处理，原生按钮 click 保留键盘和辅助技术入口。
    if (event.detail !== 0) return;
    if (!(lensMode && getLensBridge().activate?.(node, 'key'))) togglePlayback();
  };

  return (
    <button type="button" className="group" ref={register} data-track-id={node.track?.id} data-echo-id={node.echo?.identity} data-render-node-id={node.id}
      aria-label={t(!isPlaying ? 'playTitle' : node.echo ? 'pauseTitle' : 'stopTitle', { title: spokenTitle })} aria-pressed={isPlaying}
      onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp}
      onPointerCancel={finishDrag} onLostPointerCapture={finishDrag} onClick={onClick}
      onFocus={(event) => { if (lensMode && event.currentTarget.matches(':focus-visible')) getLensBridge().focus?.(node); }}
      // 焦点转入面板时保留选中（面板要靠它保持打开）；真正离开功能层由面板的 blur 负责清。
      onBlur={(event) => {
        if (!lensMode || event.relatedTarget instanceof Element && event.relatedTarget.closest('[data-lens-panel]')) return;
        getLensBridge().focus?.(null);
      }}
      onPointerEnter={() => { setHovered(true); glSim.setHover(node.id); }}
      onPointerLeave={() => { setHovered(false); glSim.setHover(null); }}
      style={{ position: 'absolute', width: radius * 2, height: radius * 2, padding: 0,
        border: 0, outline: 'none', background: 'transparent', cursor: 'pointer',
        willChange: 'transform', transition: 'opacity 0.4s ease', touchAction: 'none' }}>
      {/* 键盘选中时的圆圈；鼠标和触摸点击不出现 */}
      <span aria-hidden="true" className="pointer-events-none absolute -inset-1.5 rounded-full border-2 border-[#f4ead2] opacity-0 shadow-[0_0_0_2px_rgb(0_0_0/60%)] group-focus-visible:opacity-100" />
      {!glHealthy && <span aria-hidden="true" style={{ position: 'absolute', inset: 0,
        borderRadius: '50%', background: `radial-gradient(circle at 35% 30%, white 0, ${node.color} 18%, #05080a 72%)`,
        boxShadow: `0 0 ${Math.max(18, radius)}px color-mix(in srgb, ${node.color} 52%, transparent)`,
        opacity: 0.82 }} />}
      {showLabels && <span style={{ position: 'absolute', left: radius * 1.55, top: radius * 1.55,
        transform: 'translate(-50%, -50%)', fontFamily: 'var(--font-modak), sans-serif',
        fontSize: titleSize, fontWeight: 400, color: '#fff', opacity: hovered ? 0.55 : 0.32,
        pointerEvents: 'none', whiteSpace: 'nowrap', transition: 'opacity 0.25s ease' }}>
        {title}
      </span>}
      <svg width={26} height={26} viewBox="-13 -13 26 26" style={{ position: 'absolute',
        left: radius - 13, top: radius - 13, opacity: show ? 1 : 0,
        pointerEvents: 'none', transition: 'opacity 0.2s ease' }}>
        <circle r={13} fill="rgba(0,0,0,0.55)" stroke="rgba(255,255,255,0.22)" strokeWidth={1} />
        <path d={!isPlaying ? PLAY_PATH : node.echo ? PAUSE_PATH : STOP_PATH} fill="white" />
      </svg>
    </button>
  );
}
