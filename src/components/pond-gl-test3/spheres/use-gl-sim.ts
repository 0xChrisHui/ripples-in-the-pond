'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Simulation } from 'd3-force';
import { usePlayer } from '@/src/components/player/PlayerProvider';
import { scheduleAudioPrewarm } from '@/src/features/home-pond/audio-prewarm';
import { cacheHomeTracksResponse, readHomeTracksSnapshot } from '@/src/features/home-pond/tracks-cache';
import {
  GROUPS, getGroupTracks, getGroupTargetCount, limitTracksToTarget, REGULAR_TRACK_COUNT, type GroupId, type SimLink,
} from '@/src/components/archipelago/sphere-config';
import type { HomeTracksSnapshot } from '@/src/types/home-pond';
import type { FeaturedEcho } from '@/src/types/featured-echo';
import type { Track } from '@/src/types/tracks';
import { buildGlNodes, setupGlSimulation, resizeGlSim, type GlPhysNode } from './gl-sim-setup';
import type { BgWave } from './gl-sim-waves';
import { resetWaterLine } from '../water/water-level';
import { resetDepthShift } from '../pointer-fx';
import { observeEchoNode, toggleCurrentEcho } from './simulation/echo-node';
import { setSimPaused } from '../frame/stepped-sim';
const EMPTY_TRACKS: Track[] = [];
/** 首页圆圈共用取数、分组和物理模拟；播放仍交由各自已存在的播放器。 */
export interface GlSim {
  ready: boolean;
  loading: boolean;      // J4：取数中（还没球、也没出错）
  error: boolean;        // J4：取数失败（显示"加载失败，点击重试"）
  retry: () => void;     // J4：重新取数
  groupId: GroupId;
  nodes: GlPhysNode[];
  simRef: React.RefObject<Simulation<GlPhysNode, SimLink<GlPhysNode>> | null>;
  wavesRef: React.RefObject<BgWave[]>;
  playingIdRef: React.RefObject<string | null>;
  hoverIdRef: React.RefObject<string | null>;
  sizeRef: React.RefObject<{ w: number; h: number }>;
  setHover: (id: string | null) => void;
  setGroup: (id: GroupId) => void;
  toggle: (t: Track) => Promise<void>;
  toggleEcho?: () => Promise<void>;
  echoPlayingId?: string | null;
}
export function useGlSim(
  initialized: boolean,
  externalPlaybackActive = false,
  interactive = initialized,
  featured?: { echo: FeaturedEcho | null; playingId: string | null; toggle: () => Promise<void> },
  sceneVisible = true, // 首页球已完全离场时为 false：暂停物理，回来接着动
): GlSim {
  const { playing, currentTrack, toggle } = usePlayer();
  const echo = featured?.echo ?? null;
  const playingId = featured?.playingId ?? (playing && currentTrack ? currentTrack.id : null);
  const playingIdRef = useRef<string | null>(null);
  useEffect(() => { playingIdRef.current = playingId; }, [playingId]);
  const [groupId, setGroupId] = useState<GroupId>('A');
  const [snapshot, setSnapshot] = useState<HomeTracksSnapshot | null>(() => readHomeTracksSnapshot());
  const tracks = snapshot?.tracks ?? EMPTY_TRACKS;
  const snapshotRef = useRef(snapshot);
  const [tracksError, setTracksError] = useState(false);
  const [nodes, setNodes] = useState<GlPhysNode[]>([]);
  const simRef = useRef<Simulation<GlPhysNode, SimLink<GlPhysNode>> | null>(null);
  const wavesRef = useRef<BgWave[]>([]);
  const hoverIdRef = useRef<string | null>(null);
  const sizeRef = useRef({ w: 0, h: 0 });
  const anchorsRef = useRef<Map<string, { x: number; y: number; strength: number }> | null>(null);
  const setHover = useCallback((id: string | null) => { hoverIdRef.current = id; }, []);
  const setGroup = useCallback((id: GroupId) => {
    if (interactive && !playingIdRef.current && !externalPlaybackActive) setGroupId(id);
  }, [externalPlaybackActive, interactive]);
  // 取数（仅 active；与 Archipelago 各取一次，/api/tracks 有 ISR 缓存，重复成本低）。
  // J4：加 res.ok 判定 + error 态 + retry（失败不再静默 console.error、无 UI）。
  const requestRef = useRef<AbortController | null>(null);
  const loadTracks = useCallback(async () => {
    requestRef.current?.abort();
    const controller = new AbortController();
    requestRef.current = controller;
    setTracksError(false);
    try {
      const r = await fetch('/api/tracks', { signal: controller.signal });
      if (!r.ok) throw new Error(`tracks HTTP ${r.status}`);
      const degraded = r.headers.get('x-degraded');
      if (degraded) throw new Error(`tracks degraded: ${degraded}`);
      const next = cacheHomeTracksResponse(await r.json() as unknown);
      if (!next) throw new Error('tracks 响应为空或结构无效');
      snapshotRef.current = next;
      setSnapshot((current) => current?.dataVersion === next.dataVersion
        ? { ...current, writtenAt: next.writtenAt }
        : next);
    } catch (e: unknown) {
      if (e instanceof DOMException && e.name === 'AbortError') return;
      console.error('[GLSim] tracks 加载失败:', e);
      setTracksError(snapshotRef.current === null);
    }
  }, []);
  useEffect(() => {
    if (!initialized) return;
    void loadTracks();
    return () => requestRef.current?.abort();
  }, [initialized, loadTracks]);
  // 键盘 ←→ 切组（复刻 Archipelago.tsx:135-149 的并行逻辑，初始同为 A → 同步）
  useEffect(() => {
    if (!interactive) return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      const idx = GROUPS.findIndex((g) => g.id === groupId);
      if (e.key === 'ArrowRight') setGroup(GROUPS[(idx + 1) % GROUPS.length].id);
      if (e.key === 'ArrowLeft') setGroup(GROUPS[(idx - 1 + GROUPS.length) % GROUPS.length].id);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [groupId, interactive, setGroup]);
  // 涟漪事件桥：订阅 bg-ripple:wave → wavesRef（duration 秒→ms，复刻 use-wave-events.ts）
  useEffect(() => {
    if (!initialized) return;
    const onWave = (e: Event) => {
      const ce = e as CustomEvent<{ x: number; y: number; size: number; duration: number }>;
      wavesRef.current.push({
        x: ce.detail.x, y: ce.detail.y, size: ce.detail.size,
        spawnTime: performance.now(), duration: ce.detail.duration * 1000,
      });
    };
    window.addEventListener('bg-ripple:wave', onWave);
    return () => window.removeEventListener('bg-ripple:wave', onWave);
  }, [initialized]);
  // 建 sim（tracks/group 变 → 重建）；尺寸取 window（正交相机像素 1:1）
  useEffect(() => {
    // queueMicrotask 包 setState：避 React 19 react-hooks/set-state-in-effect lint（同 SphereCanvas pattern）
    if (!initialized || tracks.length === 0) {
      simRef.current?.stop();
      simRef.current = null;
      let active = true;
      queueMicrotask(() => { if (active) setNodes([]); });
      return () => { active = false; };
    }
    const w = window.innerWidth, h = window.innerHeight;
    sizeRef.current = { w, h };
    const target = Math.min(REGULAR_TRACK_COUNT, getGroupTargetCount(groupId));
    const show = limitTracksToTarget(getGroupTracks(groupId, tracks), target);
    // 切组重建球群时同时重置两个独立坐标：水面固定中线，球层级回到中性位置。
    resetWaterLine();
    resetDepthShift();
    const dataVersion = snapshot?.dataVersion ?? 'uncached';
    const { nodes: built, links, assignment } = buildGlNodes(show, groupId, dataVersion);
    simRef.current?.stop();
    const { sim, anchors } = setupGlSimulation(built, links, assignment, w, h, dataVersion);
    simRef.current = sim;
    anchorsRef.current = anchors;
    wavesRef.current = [];
    queueMicrotask(() => { if (simRef.current === sim) setNodes(sim.nodes()); });
    return () => { sim.stop(); if (simRef.current === sim) simRef.current = null; };
  }, [initialized, tracks, groupId, snapshot?.dataVersion]);
  // 建 sim 后统一追加；对象变化可以重跑协调，但只有 identity 变化才触发入退场。
  useEffect(() => {
    const sim = simRef.current;
    if (!sim) return;
    return observeEchoNode(sim, echo, groupId, snapshot?.dataVersion ?? 'uncached', sizeRef, setNodes);
  }, [echo, initialized, tracks, groupId, snapshot?.dataVersion]);
  useEffect(() => { setSimPaused(simRef.current, !sceneVisible); },
    [sceneVisible, initialized, tracks, groupId, snapshot?.dataVersion]);
  // document.hidden 时暂停 sim（性能预算：后台标签不跑物理）
  useEffect(() => {
    if (!initialized) return;
    const onVis = () => {
      const sim = simRef.current;
      if (!sim) return;
      if (document.hidden) sim.stop();
      else sim.alphaTarget(0.008).restart();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [initialized]);
  // 转屏时同步模拟、锚点和命中层使用的尺寸。
  useEffect(() => {
    if (!initialized) return;
    const onResize = () => {
      const old = sizeRef.current;
      const w = window.innerWidth, h = window.innerHeight;
      if ((w === old.w && h === old.h) || !old.w || !old.h) { sizeRef.current = { w, h }; return; }
      const sim = simRef.current, anchors = anchorsRef.current;
      if (sim && anchors) resizeGlSim(sim, nodes, anchors, w / old.w, h / old.h, w, h);
      sizeRef.current = { w, h };
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
  }, [initialized, nodes]);
  // P15-B：真实圆圈建立后再 idle 预热；切组/隐藏/离页用 AbortController 真取消。
  useEffect(() => {
    if (!initialized || nodes.length === 0 || tracks.length === 0) return;
    const target = Math.min(REGULAR_TRACK_COUNT, getGroupTargetCount(groupId));
    const padded = limitTracksToTarget(getGroupTracks(groupId, tracks), target);
    return scheduleAudioPrewarm(padded);
  }, [initialized, tracks, groupId, nodes.length]);
  return {
    toggleEcho: featured && (() => toggleCurrentEcho(simRef.current, echo, featured.toggle)), echoPlayingId: featured?.playingId,
    ready: nodes.length > 0,
    loading: nodes.length === 0 && !tracksError,
    error: tracksError,
    retry: loadTracks,
    groupId,
    nodes, simRef, wavesRef, playingIdRef, hoverIdRef, sizeRef, setHover, setGroup, toggle,
  };
}
