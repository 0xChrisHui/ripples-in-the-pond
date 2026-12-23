'use client';
import {
  forceSimulation,
  forceManyBody,
  forceCollide,
  forceCenter,
  forceLink,
  forceX,
  forceY,
  type Simulation,
  type ForceCenter,
  type ForceX,
  type ForceY,
} from 'd3-force';
import {
  CFG,
  hashStr,
  halton,
  type SimLink,
} from '@/src/components/archipelago/sphere-config';
import type { GlPhysNode } from './simulation/nodes';
export { buildGlNodes, type GlPhysNode } from './simulation/nodes';
import { layoutUnit } from '@/src/features/home-pond/layout-seed';
import { getSpecial36Presence } from '../special36/special36-step';
import { driveBySteps } from '../frame/stepped-sim';
/**
 * G4 — GL 球的 d3-force sim builder（无 SVG 耦合版）。
 *
 * 力参数 1:1 **快照**自 `src/components/archipelago/sphere-sim-setup.ts`
 * （红线：该文件只读，故把参数复制到此并注明出处行号）。
 * G4 只复刻"默认态"基础漂浮，不接 Lane C 物理（springBack/viscous/breeze 默认就是 false）。
 * 与 SVG 版唯一差异：tick 只做边界 clamp，不写任何 DOM —— GL 用 R3F useFrame 直接读 node.x/y。
 */
const ALPHA_BASELINE = 0.008; // 出处 sphere-sim-setup.ts:25（持续漂浮 baseline alpha）
const PAD = 20;               // 出处 sphere-sim-setup.ts:26（边界内缩）

/** cluster 锚点（绝对 px）；resize 时随尺寸等比缩放，故单列类型供 resizeGlSim 用 */
type ClusterAnchor = { x: number; y: number; strength: number };

/** 只在身份入退场缩放 #36；自然隐现仍沿用完整碰撞半径。 */
function collisionRadius(node: GlPhysNode): number {
  const radius = node.radius * 1.1 + 8;
  if (!node.echo) return radius;
  const { phase, value } = getSpecial36Presence(node);
  return radius * (phase === 'arriving' || phase === 'leaving' || phase === 'removed' ? value : 1);
}

/** 建 sim（力参数快照自 sphere-sim-setup.ts:34-133，去掉 onTick 的 SVG 写入）。
 *  返回 anchors（cluster 锚点 Map）供 J2 resizeGlSim 等比缩放——否则 cluster 力把球拉回旧 px。 */
export function setupGlSimulation(
  nodes: GlPhysNode[],
  links: SimLink<GlPhysNode>[],
  assignment: Map<string, number>,
  width: number,
  height: number,
  dataVersion = 'legacy',
): { sim: Simulation<GlPhysNode, SimLink<GlPhysNode>>; anchors: Map<string, ClusterAnchor> } {
  const cx = width / 2;
  const cy = height / 2;

  // cluster anchor（含 size<=2 的 30% 外圈逻辑）— 出处 sphere-sim-setup.ts:50-62
  const clusterCount = Math.max(...Array.from(assignment.values()), 0) + 1;
  const clusterSizes = Array.from({ length: clusterCount }, () => 0);
  assignment.forEach((cid) => { if (cid >= 0 && cid < clusterCount) clusterSizes[cid]++; });
  const clusterAnchors = Array.from({ length: Math.max(clusterCount, 1) }, (_, i) => {
    const memberIds = nodes.filter((node) => assignment.get(node.id) === i).map((node) => node.id).sort();
    const isOuter = (clusterSizes[i] ?? 0) <= 2 && layoutUnit(
      dataVersion, nodes[0]?.groupId ?? 'A', 'outer', ...memberIds,
    ) < 0.30;
    const range = isOuter ? 0.60 : 0.36;
    const offset = isOuter ? 0.20 : 0.32;
    return { x: width * (offset + halton(i + 1, 2) * range), y: height * (offset + halton(i + 1, 3) * range) };
  });

  // anchorMap + 初始落点（jitter ±15，strength 0.18）— 出处 sphere-sim-setup.ts:64-82
  const anchorMap = new Map<string, ClusterAnchor>();
  nodes.forEach((n) => {
    const c = assignment.get(n.id) ?? 0;
    const a = clusterAnchors[c] ?? { x: cx, y: cy };
    const h = hashStr(n.id);
    const ax = a.x + (((h >>> 5) % 30) - 15);
    const ay = a.y + (((h >>> 13) % 30) - 15);
    anchorMap.set(n.id, { x: ax, y: ay, strength: 0.18 });
    n.x = ax; n.y = ay; n.vx = 0; n.vy = 0;
    delete n.fx; delete n.fy;
  });

  // 拖过的球让出大部分 cluster 拉力（其余 0.18）— 出处 sphere-sim-setup.ts:85-90
  // 第36特殊圆自主漂流（special36-step），不受 cluster 锚点牵引
  const strengthOf = (d: GlPhysNode) => d.echo ? 0
    : d._dragLoose ? 0.025 : (anchorMap.get(d.id)?.strength ?? 0.1);

  // 保留原生 center 的全部参数与 resize 接口，只让普通球参与质心计算和位移。
  const center = forceCenter<GlPhysNode>(cx, cy).strength(0.03);
  const initializeCenter = center.initialize;
  center.initialize = (current, random) => initializeCenter(current.filter((n) => !n.echo), random);

  // charge/link/collide/cluster/center 全部 viscous=off 档（默认态）— 出处 sphere-sim-setup.ts:94-114
  const sim = forceSimulation<GlPhysNode>(nodes)
    .force('link', forceLink<GlPhysNode, SimLink<GlPhysNode>>(links)
      .id((d) => d.id)
      .distance((d) => CFG.linkBaseDist + (1 - d.correlation) * CFG.linkVariance)
      .strength((d) => d.correlation * 0.30))
    .force('charge', forceManyBody<GlPhysNode>().strength((d) => -(70 * (0.6 + d.importance * 0.8))))
    .force('collide', forceCollide<GlPhysNode>().radius(collisionRadius).strength(0.85).iterations(4))
    .force('cluster-x', forceX<GlPhysNode>((d) => anchorMap.get(d.id)?.x ?? cx).strength(strengthOf))
    .force('cluster-y', forceY<GlPhysNode>((d) => anchorMap.get(d.id)?.y ?? cy).strength(strengthOf))
    .force('center', center)
    .alphaDecay(0.016)
    .velocityDecay(0.5)
    .alphaTarget(ALPHA_BASELINE)
    .alpha(0.3);

  // tick：仅边界 clamp（不写 DOM）— 出处 sphere-sim-setup.ts:124-128
  sim.on('tick', () => {
    sim.nodes().forEach((n) => {
      if (n.fx != null || n.fy != null) return;
      if (n.x != null) n.x = Math.max(PAD, Math.min(width - PAD, n.x));
      if (n.y != null) n.y = Math.max(PAD, Math.min(height - PAD, n.y));
    });
  });

  driveBySteps(sim); // 改由水塘帧时钟推进：高刷新率屏不加速，隐藏时可整体暂停
  return { sim, anchors: anchorMap };
}

/**
 * J2 — 窗口/转屏后把 sim 适配到新尺寸：等比缩放节点位置 + cluster 锚点（否则 cluster 力把球拉回旧 px），
 * 更新中心力 + 边界 clamp 到新宽高。配合 SphereInstances 相机跟随 sizeRef → GL 球与 DOM 命中层保持对齐。
 */
export function resizeGlSim(
  sim: Simulation<GlPhysNode, SimLink<GlPhysNode>>,
  nodes: GlPhysNode[],
  anchors: Map<string, ClusterAnchor>,
  sx: number,
  sy: number,
  width: number,
  height: number,
): void {
  for (const n of nodes) {
    if (n.x != null) n.x *= sx;
    if (n.y != null) n.y *= sy;
    if (n.fx != null) n.fx *= sx;
    if (n.fy != null) n.fy *= sy;
  }
  anchors.forEach((a) => { a.x *= sx; a.y *= sy; });
  (sim.force('cluster-x') as ForceX<GlPhysNode> | undefined)?.x(n => anchors.get(n.id)?.x ?? width / 2);
  (sim.force('cluster-y') as ForceY<GlPhysNode> | undefined)?.y(n => anchors.get(n.id)?.y ?? height / 2);
  const center = sim.force('center') as ForceCenter<GlPhysNode> | undefined;
  if (center) center.x(width / 2).y(height / 2);
  // 边界 clamp 重注册到新宽高（旧 tick 闭包捕获的是旧 width/height）
  sim.on('tick', () => {
    sim.nodes().forEach((n) => {
      if (n.fx != null || n.fy != null) return;
      if (n.x != null) n.x = Math.max(PAD, Math.min(width - PAD, n.x));
      if (n.y != null) n.y = Math.max(PAD, Math.min(height - PAD, n.y));
    });
  });
  sim.alpha(0.12).restart();
}

/**
 * 拖拽写 fx/fy / 释放（模块级函数：命令式 mutate sim 节点，避开 react-hooks/immutability
 * 对组件内改 prop 的限制——sim 节点本就是 d3 拥有的可变状态，与 SVG attachDrag 同语义）。
 */
export function setNodeDrag(node: GlPhysNode, x: number, y: number): void {
  node.fx = x;
  node.fy = y;
}
export function endNodeDrag(node: GlPhysNode): void {
  node.fx = null;
  node.fy = null;
  node._dragLoose = true; // 拖过的球弱回弹（出处 sphere-sim-setup.ts:209）
}

// 背景涟漪推球（BgWave / pushGlSpheresByWaves）已拆到 ./gl-sim-waves（J2 加 resizeGlSim 后撞 220 行硬线）。
