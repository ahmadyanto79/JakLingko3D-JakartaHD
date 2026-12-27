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

console.log('Patched AndroidManifest.xml (sensorLandscape) & styles.xml (fullscreen).');
