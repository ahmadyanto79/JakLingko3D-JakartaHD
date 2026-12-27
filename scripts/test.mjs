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

// Verify GLSL #version 300 es headers & required grass/rain/smoke shaders in shaders.js
const shaderCtx = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(root, 'src/shaders.js'), 'utf8'), shaderCtx);
for (const reqShader of [
  'SHADOW_VERT', 'SKY_VERT', 'SKY_FRAG', 'PBR_VERT', 'PBR_FRAG',
  'GRASS_VERT', 'GRASS_FRAG', 'RAIN_VERT', 'RAIN_FRAG', 'SPLASH_VERT', 'SPLASH_FRAG', 'SMOKE_VERT', 'SMOKE_FRAG'
]) {
  if (!shaderCtx.window.SHADERS[reqShader]) throw new Error(`Missing shader ${reqShader}`);
}
for (const [k, v] of Object.entries(shaderCtx.window.SHADERS)) {
  if (!v.startsWith('#version 300 es')) {
    throw new Error(`Shader ${k} must start with '#version 300 es'`);
  }
}

// Verify HUD markup removes clutter buttons, places Camera/Settings right by Minimap, and uses new PNG app logo
const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
for (const removedId of ['id="btnRoutes"', 'id="btnDoor"', 'id="btnLights"', 'id="btnTime"', 'id="btnWeather"', 'id="chkAutoTime"']) {
  if (indexHtml.includes(removedId)) throw new Error(`HUD control ${removedId} should have been removed cleanly`);
}
const trMatch = indexHtml.match(/<div class="hud-tr">([\s\S]*?)<div class="hud-bl">/);
if (!trMatch || !trMatch[1].includes('id="btnCam"') || !trMatch[1].includes('id="btnAudio"') || !trMatch[1].includes('id="minimap"')) {
  throw new Error('Expected btnCam, btnAudio, and minimap grouped inside .hud-tr');
}
if (!indexHtml.includes('href="./public/icon-64.png"') || !indexHtml.includes('id="appLogo"')) {
  throw new Error('Expected updated PNG favicon and appLogo inside index.html');
}
for (const relAsset of [
  'public/icon-64.png', 'public/icon-192.png', 'public/icon-512.png', 'public/apple-touch-icon.png',
  'public/android-res/mipmap-xxxhdpi/ic_launcher.png', 'public/android-res/mipmap-xxxhdpi/ic_launcher_foreground.png'
]) {
  if (!fs.existsSync(path.join(root, relAsset))) throw new Error(`Missing required logo asset: ${relAsset}`);
}
const manifestJson = JSON.parse(fs.readFileSync(path.join(root, 'public/manifest.webmanifest'), 'utf8'));
if (!manifestJson.icons?.some(ic => ic.src === './icon-512.png' && ic.type === 'image/png')) {
  throw new Error('Expected manifest.webmanifest to reference ./icon-512.png');
}

// Runtime WebGL2 Simulation Test: 24h Cycle, Auto Headlights, Animated Grass, Elevated Flyovers, Fountain & Wet Wheel Splashes
let rainInstDraws = 0;
let smokeInstDraws = 0;
let grassInstDraws = 0;
let uniformMatrixCount = 0;
let matrixNanErrors = 0;
let activeProgTag = '';
const drawnTexts = [];
const stubCtx2D = new Proxy({
  createLinearGradient: () => ({ addColorStop() {} }),
  createRadialGradient: () => ({ addColorStop() {} }),
  measureText: (t) => ({ width: (t || '').length * 7 }),
  fillText: (text, x, y) => { drawnTexts.push({ text: String(text), x, y }); },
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
    if (prop === 'createShader') return () => ({ src: '' });
    if (prop === 'shaderSource') return (s, src) => { if (s) s.src = src; };
    if (prop === 'createProgram') return () => ({ tag: '' });
    if (prop === 'attachShader') return (prog, sh) => {
      if (prog && sh?.src) {
        if (sh.src.includes('aInst0')) prog.tag = 'SMOKE';
        else if (sh.src.includes('streakLen')) prog.tag = 'RAIN';
        else if (sh.src.includes('onRoadHeight')) prog.tag = 'SPLASH';
        else if (sh.src.includes('uGrassMask')) prog.tag = 'GRASS';
      }
    };
    if (prop === 'useProgram') return (prog) => { activeProgTag = prog?.tag || ''; };
    if (prop === 'createBuffer' || prop === 'createVertexArray' || prop === 'createTexture' || prop === 'createFramebuffer' || prop === 'getUniformLocation') return () => ({});
    if (prop === 'getShaderParameter' || prop === 'getProgramParameter' || prop === 'getExtension') return () => true;
    if (prop === 'drawArraysInstanced') return (_mode, _first, _count, primCount) => {
      if (activeProgTag === 'RAIN') rainInstDraws += primCount;
      else if (activeProgTag === 'SMOKE') smokeInstDraws += primCount;
      else if (activeProgTag === 'GRASS') grassInstDraws += primCount;
    };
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
const winListeners = {};
const simCtx = {
  window: {
    devicePixelRatio: 1, innerWidth: 854, innerHeight: 390,
    visualViewport: { width: 854, height: 390, addEventListener() {} },
    matchMedia: () => ({ matches: true }),
    addEventListener(type, fn) { (winListeners[type] ||= []).push(fn); },
    navigator: { maxTouchPoints: 5 },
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
const mockWorld = simCtx.window.CITY.buildJakartaWorld(stubGL);
if (!mockWorld.concreteMesh || !mockWorld.flyoverRoadMesh || !mockWorld.asphaltMesh || !mockWorld.grassMaskTex || !mockWorld.fountainCenter) {
  throw new Error('Expected concreteMesh, flyoverRoadMesh, asphaltMesh, grassMaskTex, and fountainCenter on Jakarta world');
}
if (typeof simCtx.window.TEX.createAsphaltTex !== 'function') {
  throw new Error('Missing high-res TEX.createAsphaltTex generator');
}
const mockTrafficMeshes = simCtx.window.ANGKOT.buildTrafficMeshes(stubGL);
for (const pKey of ['plateCar', 'plateSedan', 'plateSUV', 'platePickup', 'plateJakAI', 'plateBus', 'plateMotor']) {
  if (!mockTrafficMeshes[pKey]) throw new Error(`Missing AI vehicle license plate mesh: ${pKey}`);
}
const mockAngkotMeshes = simCtx.window.ANGKOT.buildAngkotMeshes(stubGL, 'clean');
for (const mKey of ['body', 'trim', 'wiper', 'door', 'doorGlass', 'glass', 'led', 'plates', 'steer', 'headMesh', 'tailMesh', 'brakeMesh', 'seinL', 'seinR', 'wheel', 'contactQuad']) {
  if (!mockAngkotMeshes[mKey]) throw new Error(`Missing HiAce player mesh: ${mKey}`);
}
// Check uneven continuous road surface variation (>= 0 everywhere on main roads)
let minRoadH = 999, maxRoadH = -999;
for (let s = -40; s <= 40; s += 2.5) {
  const h = simCtx.window.CITY.getGroundHeight(0, s);
  if (h < minRoadH) minRoadH = h;
  if (h > maxRoadH) maxRoadH = h;
}
if (minRoadH < 0 || (maxRoadH - minRoadH) < 0.015) {
  throw new Error(`Expected non-negative uneven road height variation, got min=${minRoadH}, max=${maxRoadH}`);
}

drawnTexts.length = 0;
simCtx.window.GAME.startApp();
if (typeof rafCb !== 'function') throw new Error('startApp did not schedule renderFrame');
const sideJak = drawnTexts.some(t => t.text.includes('JakLingko') && t.y < 512);
const frontJak = drawnTexts.some(t => t.text.includes('JakLingko') && t.y >= 512 && t.x < 512);
const rearJak = drawnTexts.some(t => t.text.includes('JakLingko') && t.y >= 512 && t.x >= 512);
if (!sideJak || !frontJak || !rearJak) {
  throw new Error(`Expected JakLingko text on side (${sideJak}), front (${frontJak}), and rear (${rearJak}) HiAce livery zones`);
}

// Verify astronomical solar & lunar trajectories across 24h
const renderer = simCtx.window.RENDERER.createRenderer(mkEl('test-gl'));
const noonAtm = renderer.evalAtmosphere(12.0, 0);
const midnightAtm = renderer.evalAtmosphere(0.0, 0);
if (noonAtm.trueSunDir[1] < 0.8 || midnightAtm.moonDir[1] < 0.8) {
  throw new Error(`Invalid sun/moon zenith vectors: noonSunY=${noonAtm.trueSunDir[1]}, midMoonY=${midnightAtm.moonDir[1]}`);
}

// Run 4400 frames (220s @ 50ms): verifies auto headlights ON/OFF, elevated flyovers, 24h periods, infrequent rain, Becek -> dry, animated grass & exhaust!
const seenPeriods = new Set();
let maxRainInstanced = 0;
let initialDryFrames = 0;
let sawRainState = false;
let sawBecekAfterRain = false;
let sawDryAfterRain = false;
let sawIntermediateCanopyDraw = false;
let sawLightsOn = false;
let sawLightsOff = false;
let maxElevatedCount = 0;
let simMs = 0;
for (let f = 0; f < 4400; f++) {
  simMs += 50;
  const beforeRain = rainInstDraws;
  rafCb(simMs);
  const dbg = simCtx.window.GAME.getDebugState();
  const deltaRain = rainInstDraws - beforeRain;
  if (deltaRain > maxRainInstanced) maxRainInstanced = deltaRain;
  if (!sawRainState && deltaRain === 0) initialDryFrames++;
  if (dbg) {
    seenPeriods.add(dbg.period);
    if (dbg.elevatedTrafficCount > maxElevatedCount) maxElevatedCount = dbg.elevatedTrafficCount;
    if (dbg.headlights) sawLightsOn = true;
    else sawLightsOff = true;
    if (dbg.rainLevel > 0.45) sawRainState = true;
    if (sawRainState && dbg.rainLevel <= 0.10 && dbg.wetness > 0.14) sawBecekAfterRain = true;
    if (sawRainState && deltaRain === 0 && dbg.wetness <= 0.14) sawDryAfterRain = true;
  }
  if (deltaRain > 180 && deltaRain < 1800) sawIntermediateCanopyDraw = true;
}
if (matrixNanErrors > 0) throw new Error(`Detected ${matrixNanErrors} NaN matrix elements during simulation!`);
if (maxElevatedCount < 28) throw new Error(`Expected >= 28 elevated flyover vehicles, got ${maxElevatedCount}`);
if (!sawLightsOn || !sawLightsOff) throw new Error(`Expected automatic headlights ON & OFF cycle (on=${sawLightsOn}, off=${sawLightsOff})`);
if (initialDryFrames < 1200) throw new Error(`Rain started too early! Expected rare initial dry stretch >= 60s (${initialDryFrames} frames)`);
if (maxRainInstanced < 500 || !sawRainState || !sawBecekAfterRain || !sawDryAfterRain || !sawIntermediateCanopyDraw) {
  throw new Error(`Expected infrequent dry->rain->Becek->dry cycle (maxRain=${maxRainInstanced}, sawRain=${sawRainState}, becek=${sawBecekAfterRain}, dryAfter=${sawDryAfterRain})`);
}
if (smokeInstDraws < 1000) {
  throw new Error(`Expected continuous instanced vehicle exhaust smoke draws, got ${smokeInstDraws}`);
}
if (grassInstDraws < 100000) {
  throw new Error(`Expected continuous instanced 3D grass draws, got ${grassInstDraws}`);
}
for (const reqP of ['Pagi', 'Siang', 'Sore', 'Malam']) {
  if (!seenPeriods.has(reqP)) throw new Error(`Automatic 24h cycle did not visit period: ${reqP}`);
}

// Verify active HiAce driving mechanics: wheel spin, steering angle, uneven-road suspension, brake light & left/right signals!
function emitKey(type, key) {
  for (const fn of (winListeners[type] || [])) fn({ key, preventDefault() {} });
}
if (typeof elements.btnStartGame?.onclick === 'function') elements.btnStartGame.onclick();
const startSpin = simCtx.window.GAME.getDebugState().wheelSpin;
let maxSuspPitch = 0, maxSuspRoll = 0, maxSuspOff = 0, sawAutoSeinL = false;
emitKey('keydown', 'w');
emitKey('keydown', 'a');
for (let f = 0; f < 45; f++) {
  simMs += 50;
  rafCb(simMs);
  const d = simCtx.window.GAME.getDebugState();
  maxSuspPitch = Math.max(maxSuspPitch, Math.abs(d.pitch));
  maxSuspRoll = Math.max(maxSuspRoll, Math.abs(d.roll));
  maxSuspOff = Math.max(maxSuspOff, Math.abs(d.suspOffset));
  if (d.seinL && !d.seinR) sawAutoSeinL = true;
}
const driveDbg = simCtx.window.GAME.getDebugState();
if (driveDbg.wheelSpin - startSpin < 5.0 || driveDbg.steer < 0.25) {
  throw new Error(`Expected HiAce wheel rotation and left steer, got spinDelta=${driveDbg.wheelSpin - startSpin}, steer=${driveDbg.steer}`);
}
if (maxSuspPitch < 0.008 || maxSuspRoll < 0.005 || maxSuspOff < 0.002) {
  throw new Error(`Expected active HiAce suspension motion over uneven road, got pitch=${maxSuspPitch}, roll=${maxSuspRoll}, offset=${maxSuspOff}`);
}
if (!sawAutoSeinL) throw new Error('Expected left turn signal (seinL) to activate when steering left');
emitKey('keyup', 'w');
emitKey('keyup', 'a');
emitKey('keydown', 's');
emitKey('keydown', 'c');
for (let f = 0; f < 10; f++) {
  simMs += 50;
  rafCb(simMs);
}
const brakeDbg = simCtx.window.GAME.getDebugState();
if (!brakeDbg.braking || !brakeDbg.seinR || brakeDbg.seinL) {
  throw new Error(`Expected brake light ON and right turn signal ON, got braking=${brakeDbg.braking}, seinL=${brakeDbg.seinL}, seinR=${brakeDbg.seinR}`);
}
if ((brakeDbg.crowdCount || 0) < 180) {
  throw new Error(`Expected >= 180 sidewalk pedestrians, got ${brakeDbg.crowdCount}`);
}
if (!shaderCtx.window.SHADERS.SKY_FRAG.includes('cirrusUV') || !shaderCtx.window.SHADERS.PBR_FRAG.includes('poisson[9]') || !shaderCtx.window.SHADERS.SSAO_FRAG.includes('12.0')) {
  throw new Error('Missing upgraded multi-layer clouds, 9-tap Poisson shadows, or 12-tap SSAO shader passes');
}

console.log(`Test passed: ${srcFiles.length} JS modules checked, ${routes.length} routes + round-trips verified, 24h cycle (${[...seenPeriods].join('/')}), auto-lights, ${brakeDbg.crowdCount} sidewalk pedestrians, ${maxElevatedCount} elevated flyover vehicles, ${grassInstDraws} grass inst, infrequent rain (${initialDryFrames} dry -> ${maxRainInstanced} rain -> Becek -> dry), ${smokeInstDraws} smoke/splash inst, HiAce steering/suspension/brake/sein verified, ${uniformMatrixCount} matrix checks, 0 NaNs.`);
