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
  }
  fs.writeFileSync(stylesPath, styles, 'utf8');
}

function findMainActivity(dir) {
  if (!fs.existsSync(dir)) return null;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      const found = findMainActivity(p);
      if (found) return found;
    } else if (entry.name === 'MainActivity.java') {
      return p;
    }
  }
  return null;
}

const mainActPath = findMainActivity(path.join(process.cwd(), 'android/app/src/main/java'));
if (mainActPath) {
  let java = fs.readFileSync(mainActPath, 'utf8');
  const pkgMatch = java.match(/^package\s+([^;]+);/m);
  const pkgLine = pkgMatch ? `package ${pkgMatch[1]};` : 'package id.jakarta.jaklingko3d;';
  const patchedJava = `${pkgLine}

import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.WindowManager;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
  private void applyImmersiveFullscreen() {
    WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
      WindowManager.LayoutParams lp = getWindow().getAttributes();
      lp.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
      getWindow().setAttributes(lp);
    }
    View decor = getWindow().getDecorView();
    WindowInsetsControllerCompat ctrl = WindowCompat.getInsetsController(getWindow(), decor);
    if (ctrl != null) {
      ctrl.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
      ctrl.hide(WindowInsetsCompat.Type.systemBars());
    }
  }

  @Override
  protected void onCreate(Bundle savedInstanceState) {
    super.onCreate(savedInstanceState);
    applyImmersiveFullscreen();
  }

  @Override
  public void onWindowFocusChanged(boolean hasFocus) {
    super.onWindowFocusChanged(hasFocus);
    if (hasFocus) {
      applyImmersiveFullscreen();
    }
  }
}
`;
  fs.writeFileSync(mainActPath, patchedJava, 'utf8');
  console.log(`Patched ${mainActPath} (sticky immersive fullscreen + cutout shortEdges).`);
}

const androidResSrc = path.join(process.cwd(), 'public/android-res');
const androidResDst = path.join(process.cwd(), 'android/app/src/main/res');
if (fs.existsSync(androidResSrc) && fs.existsSync(androidResDst)) {
  for (const entry of fs.readdirSync(androidResSrc, { withFileTypes: true })) {
    if (!entry.isDirectory() || !entry.name.startsWith('mipmap-')) continue;
    const srcSub = path.join(androidResSrc, entry.name);
    const dstSub = path.join(androidResDst, entry.name);
    fs.mkdirSync(dstSub, { recursive: true });
    for (const f of fs.readdirSync(srcSub)) {
      fs.copyFileSync(path.join(srcSub, f), path.join(dstSub, f));
    }
  }
  const valuesDir = path.join(androidResDst, 'values');
  fs.mkdirSync(valuesDir, { recursive: true });
  const bgPath = path.join(valuesDir, 'ic_launcher_background.xml');
  fs.writeFileSync(bgPath, '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#041B44</color>\n</resources>\n', 'utf8');
  // Ensure mipmap-anydpi-v26 uses #041B44 background cleanly even if Capacitor template defines drawable background
  const anydpiDir = path.join(androidResDst, 'mipmap-anydpi-v26');
  if (fs.existsSync(anydpiDir)) {
    const adaptiveXml = `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/ic_launcher_background"/>
    <foreground android:drawable="@mipmap/ic_launcher_foreground"/>
</adaptive-icon>
`;
    fs.writeFileSync(path.join(anydpiDir, 'ic_launcher.xml'), adaptiveXml, 'utf8');
    fs.writeFileSync(path.join(anydpiDir, 'ic_launcher_round.xml'), adaptiveXml, 'utf8');
  }
  console.log('Applied custom VirJakLingko3D launcher icons to Android mipmap-* & adaptive icon XMLs.');
}

console.log('Patched AndroidManifest.xml (sensorLandscape), styles.xml (fullscreen), and custom app icons.');
