import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const distDir = path.join(root, 'dist');
fs.mkdirSync(distDir, { recursive: true });

let html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const scripts = [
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

const toDataUri = (relPath, mime = 'image/png') => {
  const buf = fs.readFileSync(path.join(root, relPath));
  return `data:${mime};base64,${buf.toString('base64')}`;
};

const combined = scripts
  .map(s => `/* === ${s} === */\n` + fs.readFileSync(path.join(root, s), 'utf8'))
  .join('\n\n');

const bundleWithJs = html.replace(
  /<!-- Scripts -->[\s\S]*?<script src="\.\/src\/game\.js"><\/script>/,
  `<script>\n${combined}\n</script>`
);

// Write standalone single-file HTML (inline PNG logos so file:// offline mode has zero missing assets)
const standaloneHtml = bundleWithJs
  .replaceAll('./public/icon-64.png', toDataUri('public/icon-64.png'))
  .replaceAll('./public/apple-touch-icon.png', toDataUri('public/apple-touch-icon.png'))
  .replaceAll('./public/icon-192.png', toDataUri('public/icon-192.png'));
fs.writeFileSync(path.join(distDir, 'virjaklingko3d.html'), standaloneHtml, 'utf8');

// Inject PWA manifest + Service Worker registration for GitHub Pages / Capacitor Web App dist/index.html
const pwaMeta = `  <link rel="manifest" href="./manifest.webmanifest" />\n  <meta name="theme-color" content="#0284c7" />\n`;
const pwaSw = `<script>
    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
      window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
    }
  </script>\n</body>`;

const webAppHtml = bundleWithJs
  .replaceAll('./public/', './')
  .replace('</head>', `${pwaMeta}</head>`)
  .replace('</body>', pwaSw);

fs.writeFileSync(path.join(distDir, 'index.html'), webAppHtml, 'utf8');
fs.writeFileSync(path.join(distDir, '404.html'), webAppHtml, 'utf8');
fs.writeFileSync(path.join(distDir, '.nojekyll'), '', 'utf8');

// Copy PWA & App Logo assets
for (const asset of ['manifest.webmanifest', 'sw.js', 'icon-512.png', 'icon-192.png', 'icon-64.png', 'apple-touch-icon.png', 'icon.svg']) {
  const srcPath = path.join(root, 'public', asset);
  if (fs.existsSync(srcPath)) {
    fs.copyFileSync(srcPath, path.join(distDir, asset));
  }
}

console.log(`Build complete -> dist/index.html (${webAppHtml.length} bytes) & dist/virjaklingko3d.html (${standaloneHtml.length} bytes)`);
