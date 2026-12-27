import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const root = process.cwd();
const srcFiles = [
  'src/math.js',
  'src/routes.js',
  'src/shaders.js',
  'src/textures.js',
  'src/meshes.js',
  'src/characters.js',
  'src/angkot.js',
  'src/city.js',
  'src/audio.js',
  'src/renderer.js',
  'src/game.js'
];

for (const file of srcFiles) {
  execFileSync(process.execPath, ['--check', path.join(root, file)], { stdio: 'inherit' });
}

// Verify Jakarta route database + city route builder integrity across all routes
const ctx = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(root, 'src/math.js'), 'utf8'), ctx);
vm.runInNewContext(fs.readFileSync(path.join(root, 'src/meshes.js'), 'utf8'), ctx);
vm.runInNewContext(fs.readFileSync(path.join(root, 'src/routes.js'), 'utf8'), ctx);
vm.runInNewContext(fs.readFileSync(path.join(root, 'src/city.js'), 'utf8'), ctx);

const routes = ctx.window.JAKLINGKO_ROUTES;
if (!Array.isArray(routes) || routes.length < 90) {
  throw new Error(`Expected >= 90 JakLingko routes, got ${routes?.length}`);
}

const regions = new Set(routes.map(r => r.region));
for (const reqRegion of ['Pusat', 'Selatan', 'Timur', 'Barat', 'Utara']) {
  if (!regions.has(reqRegion)) throw new Error(`Missing Jakarta region: ${reqRegion}`);
}

for (let i = 0; i < routes.length; i++) {
  const rd = ctx.window.CITY.buildRouteStops(routes[i], i);
  if (!Number.isFinite(rd.spawnX) || !Number.isFinite(rd.spawnZ) || rd.stops.length !== routes[i].stops.length) {
    throw new Error(`Invalid route stop geometry on route ${routes[i].code}`);
  }
  const ret = ctx.window.CITY.buildReturnRouteStops(rd, routes[i], true);
  if (!ret.stops.length || !Number.isFinite(ret.spawnX)) {
    throw new Error(`Invalid return route on route ${routes[i].code}`);
  }
}

// Verify GLSL #version 300 es headers & required rain shaders in shaders.js
const shaderCtx = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(root, 'src/shaders.js'), 'utf8'), shaderCtx);
for (const reqShader of ['SHADOW_VERT', 'SKY_VERT', 'SKY_FRAG', 'PBR_VERT', 'PBR_FRAG', 'RAIN_VERT', 'RAIN_FRAG', 'SPLASH_VERT', 'SPLASH_FRAG']) {
  if (!shaderCtx.window.SHADERS[reqShader]) throw new Error(`Missing shader ${reqShader}`);
}
for (const [k, v] of Object.entries(shaderCtx.window.SHADERS)) {
  if (!v.startsWith('#version 300 es')) {
    throw new Error(`Shader ${k} must start with '#version 300 es'`);
  }
}

// Runtime WebGL2 Simulation Test: 24h Pagi->Siang->Sore->Malam, Rain/Puddles, Non-Teleporting Umbrellas, Wipers
let instancedDrawCount = 0;
let uniformMatrixCount = 0;
let matrixNanErrors = 0;
const stubCtx2D = new Proxy({
  createLinearGradient: () => ({ addColorStop() {} }),
  createRadialGradient: () => ({ addColorStop() {} }),
  measureText: (t) => ({ width: (t || '').length * 7 }),
  getImageData: () => ({ data: new Uint8ClampedArray(64) })
}, {
  get(target, prop) {
    if (prop in target) return target[prop];
    if (prop === 'fillStyle' || prop === 'strokeStyle' || prop === 'font' || prop === 'textAlign' || prop === 'textBaseline') return '';
    return () => {};
  }
});
const stubGL = new Proxy({}, {
  get(_, prop) {
    if (prop === 'createShader' || prop === 'createProgram' || prop === 'createBuffer' || prop === 'createVertexArray' || prop === 'createTexture' || prop === 'createFramebuffer' || prop === 'getUniformLocation') return () => ({});
    if (prop === 'getShaderParameter' || prop === 'getProgramParameter' || prop === 'getExtension') return () => true;
    if (prop === 'drawArraysInstanced') return (_mode, _first, _count, primCount) => { instancedDrawCount += primCount; };
    if (prop === 'uniformMatrix4fv') return (_loc, _tr, data) => {
      uniformMatrixCount++;
      for (let i = 0; i < data.length; i++) if (!Number.isFinite(data[i])) matrixNanErrors++;
    };
    return () => 0;
  }
});
const elements = {};
function mkEl(id) {
  return {
    id, style: {}, classList: { add() {}, remove() {}, toggle() { return false; }, contains() { return false; } },
    addEventListener() {}, dataset: { region: 'Semua' }, value: '0', checked: true, innerHTML: '', textContent: '',
    appendChild() {}, getContext: (t) => t === 'webgl2' ? stubGL : stubCtx2D, width: 854, height: 390
  };
}
let rafCb = null;
const simCtx = {
  window: {
    devicePixelRatio: 1, innerWidth: 854, innerHeight: 390,
    visualViewport: { width: 854, height: 390, addEventListener() {} },
    matchMedia: () => ({ matches: true }),
    addEventListener() {}, navigator: { maxTouchPoints: 5 },
    AudioContext: null, webkitAudioContext: null
  },
  document: {
    documentElement: { requestFullscreen: async () => {} },
    body: { classList: { toggle() {}, add() {}, remove() {} } },
    addEventListener() {},
    getElementById: (id) => (elements[id] ||= mkEl(id)),
    createElement: (tag) => tag === 'canvas' ? mkEl('_c_' + Math.random()) : mkEl('_e_' + Math.random()),
    querySelectorAll: () => []
  },
  requestAnimationFrame: (cb) => { rafCb = cb; },
  performance: { now: () => 0 },
  navigator: { maxTouchPoints: 5 },
  screen: { orientation: { lock: async () => {} } },
  console, Math, Float32Array, Uint16Array, Uint32Array, Uint8Array, Set, Map, Promise, Number, String, Array, Object, setTimeout: () => {}
};
simCtx.window.window = simCtx.window;
for (const file of srcFiles) {
  vm.runInNewContext(fs.readFileSync(path.join(root, file), 'utf8'), simCtx);
}
simCtx.window.GAME.startApp();
if (typeof rafCb !== 'function') throw new Error('startApp did not schedule renderFrame');

// Run frames cleanly through Pagi -> Siang -> Sore -> Malam AND Dry -> Rain -> Dry!
const seenPeriods = new Set();
let maxRainInstanced = 0;
let sawRainState = false;
let sawDryAfterRain = false;
let sawIntermediateCanopyDraw = false;
let simMs = 0;
for (let f = 0; f < 3400; f++) {
  simMs += 50;
  const beforeInst = instancedDrawCount;
  rafCb(simMs);
  const deltaInst = instancedDrawCount - beforeInst;
  if (deltaInst > maxRainInstanced) maxRainInstanced = deltaInst;
  const btnTxt = elements.btnTime?.textContent || '';
  for (const p of ['Pagi', 'Siang', 'Sore', 'Malam']) if (btnTxt.includes(p)) seenPeriods.add(p);
  const wTxt = elements.btnWeather?.textContent || '';
  if (wTxt.includes('Hujan')) sawRainState = true;
  if (sawRainState && deltaInst === 0) sawDryAfterRain = true;
  if (deltaInst > 180 && deltaInst < 1800) sawIntermediateCanopyDraw = true;
}
if (matrixNanErrors > 0) throw new Error(`Detected ${matrixNanErrors} NaN matrix elements during simulation!`);
if (maxRainInstanced < 500 || !sawRainState || !sawDryAfterRain || !sawIntermediateCanopyDraw) {
  throw new Error(`Expected smooth dry->rain->dry transitions (maxInst=${maxRainInstanced}, sawRain=${sawRainState}, dryAfter=${sawDryAfterRain})`);
}
for (const reqP of ['Pagi', 'Siang', 'Sore', 'Malam']) {
  if (!seenPeriods.has(reqP)) throw new Error(`Automatic 24h cycle did not visit period: ${reqP}`);
}

console.log(`Test passed: ${srcFiles.length} JS modules checked, ${routes.length} routes + round-trips verified, 24h auto-cycle (${[...seenPeriods].join('/')}), dry->rain->dry (${maxRainInstanced} max rain inst), ${uniformMatrixCount} matrix checks, 0 NaNs.`);
