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

const combined = scripts
  .map(s => `/* === ${s} === */\n` + fs.readFileSync(path.join(root, s), 'utf8'))
  .join('\n\n');

const standaloneHtml = html.replace(
  /<!-- Scripts -->[\s\S]*?<script src="\.\/src\/game\.js"><\/script>/,
  `<script>\n${combined}\n</script>`
);

// Write standalone single-file HTML (works directly from disk/file://)
fs.writeFileSync(path.join(distDir, 'jaklingko_3d_jakarta.html'), standaloneHtml, 'utf8');

// Inject PWA manifest + Service Worker registration for GitHub Pages / Web App dist/index.html
const pwaMeta = `  <link rel="manifest" href="./manifest.webmanifest" />\n  <meta name="theme-color" content="#0284c7" />\n`;
const pwaSw = `<script>
    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
      window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
    }
  </script>\n</body>`;

const webAppHtml = standaloneHtml
  .replace('</head>', `${pwaMeta}</head>`)
  .replace('</body>', pwaSw);

fs.writeFileSync(path.join(distDir, 'index.html'), webAppHtml, 'utf8');
fs.writeFileSync(path.join(distDir, '404.html'), webAppHtml, 'utf8');
fs.writeFileSync(path.join(distDir, '.nojekyll'), '', 'utf8');

// Copy PWA assets
for (const asset of ['manifest.webmanifest', 'sw.js', 'icon.svg']) {
  const srcPath = path.join(root, 'public', asset);
  if (fs.existsSync(srcPath)) {
    fs.copyFileSync(srcPath, path.join(distDir, asset));
  }
}

console.log(`Build complete -> dist/index.html (${webAppHtml.length} bytes) & dist/jaklingko_3d_jakarta.html (${standaloneHtml.length} bytes)`);
