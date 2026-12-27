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
  'src/angkot.js',
  'src/city.js',
  'src/audio.js',
  'src/renderer.js',
  'src/game.js'
];

for (const file of srcFiles) {
  execFileSync(process.execPath, ['--check', path.join(root, file)], { stdio: 'inherit' });
}

// Verify Jakarta route database integrity
const ctx = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(root, 'src/routes.js'), 'utf8'), ctx);
const routes = ctx.window.JAKLINGKO_ROUTES;
if (!Array.isArray(routes) || routes.length < 90) {
  throw new Error(`Expected >= 90 JakLingko routes, got ${routes?.length}`);
}

const regions = new Set(routes.map(r => r.region));
for (const reqRegion of ['Pusat', 'Selatan', 'Timur', 'Barat', 'Utara']) {
  if (!regions.has(reqRegion)) throw new Error(`Missing Jakarta region: ${reqRegion}`);
}

// Verify GLSL #version 300 es headers in shaders.js
const shaderCtx = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(root, 'src/shaders.js'), 'utf8'), shaderCtx);
for (const [k, v] of Object.entries(shaderCtx.window.SHADERS)) {
  if (!v.startsWith('#version 300 es')) {
    throw new Error(`Shader ${k} must start with '#version 300 es'`);
  }
}

console.log(`Test passed: ${srcFiles.length} JS modules checked, ${routes.length} Jakarta routes verified across ${regions.size} regions.`);
