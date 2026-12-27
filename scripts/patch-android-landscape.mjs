import fs from 'node:fs';
import path from 'node:path';

const manifestPath = path.join(process.cwd(), 'android/app/src/main/AndroidManifest.xml');
let manifest = fs.readFileSync(manifestPath, 'utf8');

if (/android:screenOrientation="[^"]*"/.test(manifest)) {
  manifest = manifest.replace(/android:screenOrientation="[^"]*"/, 'android:screenOrientation="sensorLandscape"');
} else {
  manifest = manifest.replace(
    'android:name=".MainActivity"',
    'android:name=".MainActivity" android:screenOrientation="sensorLandscape"'
  );
}
fs.writeFileSync(manifestPath, manifest, 'utf8');

const stylesPath = path.join(process.cwd(), 'android/app/src/main/res/values/styles.xml');
if (fs.existsSync(stylesPath)) {
  let styles = fs.readFileSync(stylesPath, 'utf8');
  if (!styles.includes('android:windowFullscreen')) {
    styles = styles.replace(
      /<\/style>/g,
      '    <item name="android:windowFullscreen">true</item>\n    </style>'
    );
    fs.writeFileSync(stylesPath, styles, 'utf8');
  }
}

console.log('Patched AndroidManifest.xml (sensorLandscape) & styles.xml (fullscreen).');
