import assert from 'node:assert/strict';
import test from 'node:test';
import { setImmediate as nextTurn } from 'node:timers/promises';
import * as three from 'three';
import { load } from '../p23/regressions/load.cjs';

test('R09 异步载入前卸载不再注册按键，正常载入后清理同一监听', async () => {
  for (const unmountFirst of [true, false]) {
    const listeners = new Map();
    const node = {};
    const keys = [];
    const played = [];
    let cleanup;
    const { default: Layer } = load('src/components/animations-svg/SvgAnimationLayer.tsx', {
      'react': {
        useEffect: run => { cleanup = run(); },
        useRef: () => ({ current: node }),
        useState: value => [value, (next) => { keys.push(Array.from(next)); }],
      },
      'react/jsx-runtime': { jsx: () => null, jsxs: () => null },
      './palettes': { PALETTE_KEYS: ['grey'] },
      './engine': { getRegisteredKeys: () => ['a'], trigger: (...args) => played.push(args) },
    }, {
      window: {
        addEventListener: (event, callback) => listeners.set(event, callback),
        removeEventListener: (event, callback) => {
          assert.equal(listeners.get(event), callback);
          listeners.delete(event);
        },
      },
    });
    Layer({});
    if (unmountFirst) cleanup();
    await nextTurn();
    if (unmountFirst) {
      assert.equal(listeners.size, 0);
      assert.deepEqual(keys, []);
    } else {
      assert.deepEqual(keys, [['a']]);
      listeners.get('keydown')({ key: 'A', repeat: false });
      assert.deepEqual(played, [[node, 'a', 'grey']]);
      cleanup();
      assert.equal(listeners.size, 0);
    }
  }
});

test('R10 旧版球体按缩放和平移后的中心与半径决定是否保留', () => {
  const ref = current => ({ current });
  const point = { id: 'point', x: 120, y: 80, radius: 10 };
  const transforms = [];
  const element = { style: {}, setAttribute: (_name, value) => transforms.push(value) };
  let tick;
  let cleanup;
  let stopped = false;
  let matrix = { a: 2, d: 2, e: 0, f: 0 };
  const { useSphereSim } = load('src/components/archipelago/hooks/use-sphere-sim.ts', {
    'react': { useRef: ref, useEffect: run => { cleanup = run(); } },
    '../sphere-sim-setup': {
      setupSimulation: (_nodes, _links, _w, _h, _assignment, _groups, callback) => {
        tick = callback;
        return { stop() { stopped = true; } };
      },
      attachDrag() {}, pushSpheresByWaves() {},
    },
    './use-sphere-zoom': {}, './use-mouse-tilt': { lerpMouseSmooth: () => ({ x: 0, y: 0 }) },
    '../sphere-config': {}, './pond/use-audio-energy': {}, './pond/use-play-sphere-pos': {},
    './use-layer-wave': { useLayerWave: () => ref(new Map()) },
    '../render/render-helpers': { tiltCoef: () => 0, getLastActivityTime: () => 1, initActivityTracking() {} },
    '../render/render-links': { renderLinks() {} }, '../render/render-eclipse-moon': { renderEclipseMoon() {} },
  }, { window: { dispatchEvent() {} }, Event, performance: { now: () => 1 } });
  const effects = { viewportCull: true };
  useSphereSim({
    svgRef: ref({ clientWidth: 100, clientHeight: 100 }), zoomGRef: ref({ getCTM: () => matrix }),
    simNodes: [point], simLinks: [], assignment: new Map(), clusterCount: 1, zMap: new Map(),
    nodeRefMap: ref(new Map([[point.id, element]])), eclipseGRef: ref(null), wavesRef: ref([]),
    mouseRef: ref({ x: 0, y: 0 }), mouseInsideRef: ref(false), zoomKRef: ref(2), vanishRef: ref({ x: 0, y: 0 }),
    playingIdRef: ref(null), effects, simRef: ref(null),
  });
  tick();
  assert.equal(element.style.display, 'none');
  assert.equal(transforms.length, 0);
  matrix = { ...matrix, e: -72, f: -80 };
  tick();
  assert.equal(element.style.display, '');
  assert.equal(transforms.length, 1);
  matrix = { ...matrix, f: 40 };
  tick();
  assert.equal(element.style.display, 'none');
  effects.viewportCull = false;
  tick();
  assert.equal(element.style.display, '');
  cleanup();
  assert.equal(stopped, true);
});

test('R26 实际 Three.js 对象发出材质和几何体释放事件', () => {
  const { makeQuadScene } = load('src/components/pond-gl/water/water-distort-setup.ts', {
    three, './spike/ripple-spike-shaders': { quadVert: 'void main() {}' }, './water-distort-shaders': {},
  });
  const quad = makeQuadScene('void main() {}', {});
  const events = [];
  quad.mat.addEventListener('dispose', () => events.push('material'));
  quad.scene.children[0].geometry.addEventListener('dispose', () => events.push('geometry'));
  quad.dispose();
  assert.deepEqual(events, ['geometry', 'material']);
});

test('R27 P9 重播使用新声部身份，原微光消费者仍能再次提交', () => {
  let now = 0;
  const performance = { now: () => now };
  const tuning = { getP9EffectValue: (_id, key, fallback) => key === 'ratio' ? 1 : fallback,
    getP9FamilyValue: (_id, _key, value) => value };
  const { triggerP9Effect, getP9Voices, resetP9Runtime } = load('src/components/pond-gl-test3/p9/runtime/p9-state.ts', {
    '../../reduced-motion': { prefersReducedMotion: () => false }, '../../showcase/showcase-state': {},
    '../registry': { findP9Effect: () => ({ id: 'effect', number: 1, accent: 'local', duration: 10 }) },
    '../tuning/p9-tuning-store': tuning,
  }, { performance, window: { dispatchEvent() {} }, CustomEvent });
  const { modulateP9Mote } = load('src/components/pond-gl-test3/p9/consumers/p9-motes.ts', {
    '../tuning/p9-tuning-store': tuning, '../runtime/p9-sampler': { getP9Mode: () => undefined },
    '../runtime/p9-visual-math': {}, './p9-petals': {},
  }, { performance });
  const mote = (voice) => {
    const motes = voice ? [{ mode: 'motes-ingest', voice, progress: 0.8, motion: 1 }] : [];
    return modulateP9Mote(2, 0.2, 0.3, { lanes: { motes, petals: [], water: [], scene: [] } }, { x: 0.5, y: 0.5 });
  };
  assert.equal(triggerP9Effect('a').accepted, true);
  const first = getP9Voices(0)[0];
  assert.equal(mote(first).alpha, 0);
  resetP9Runtime();
  assert.equal(getP9Voices(0).length, 0);
  now = 5000;
  assert.ok(mote().alpha > 0);
  assert.equal(triggerP9Effect('a').accepted, true);
  const second = getP9Voices(5)[0];
  assert.notEqual(first.seed, second.seed);
  assert.equal(mote(second).alpha, 0);
});

test('R31 新旧 GL 都刷新 d3-force 已缓存的双轴锚点', async () => {
  const d3 = await import('d3-force');
  for (const directory of ['pond-gl', 'pond-gl-test3']) {
    const { resizeGlSim } = load(`src/components/${directory}/spheres/gl-sim-setup.ts`, {
      'd3-force': d3, '@/src/components/archipelago/sphere-config': {},
      './simulation/nodes': {}, '@/src/features/home-pond/layout-seed': {}, '../special36/special36-step': {},
    });
    const point = { id: 'point', x: 40, y: 90 };
    const anchors = new Map([['point', { x: 40, y: 90, strength: 1 }]]);
    const sim = d3.forceSimulation([point]).stop().alphaDecay(0)
      .force('cluster-x', d3.forceX(p => anchors.get(p.id).x).strength(1))
      .force('cluster-y', d3.forceY(p => anchors.get(p.id).y).strength(1));
    try {
      resizeGlSim(sim, [point], anchors, 2, 0.5, 400, 200);
      sim.stop().alpha(1).tick();
      assert.equal(point.x, 80);
      assert.equal(point.y, 45);
      assert.equal(point.vx, 0);
      assert.equal(point.vy, 0);
    } finally { sim.stop(); }
  }
});

test('R40 每次转场仅排一帧，清理后旧回调无法继续排帧或查询页面', () => {
  const pending = new Map();
  const changes = [];
  const cancelled = [];
  let sequence = 0;
  let cleanup;
  const { useRoutePresence } = load('src/components/pond-shell/motion/use-route-presence.ts', {
    'react': { useRef: value => ({ current: value }), useLayoutEffect: run => { cleanup = run(); } },
    './route-scroll': {},
    './scene-presence': {
      POND_ROUTES: ['home'], getScenePresence: () => 1, interpolatePresence: () => 1,
      setScenePresence: (...args) => changes.push(args),
    },
  }, {
    performance: { now: () => 0 },
    document: { querySelectorAll: () => [] },
    requestAnimationFrame: run => { pending.set(++sequence, run); return sequence; },
    cancelAnimationFrame: id => { cancelled.push(id); pending.delete(id); },
  });
  useRoutePresence({ interactiveOwner: 'home' }, 100, '/');
  assert.equal(pending.size, 1);
  const callback = pending.get(1);
  cleanup();
  const count = changes.length;
  callback(20);
  assert.equal(changes.length, count);
  assert.deepEqual(cancelled, [1]);
  assert.equal(pending.size, 0);
});
