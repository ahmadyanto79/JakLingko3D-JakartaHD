// GLSL ES 3.00 Shaders: Shadow, Sky, Cook-Torrance PBR (Chrome/Rust/Tarp/Dual-Light/Rim), SSAO, Composite
window.SHADERS = {
  SHADOW_VERT: `#version 300 es
precision highp float;
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNorm;
layout(location=2) in vec2 aUV;
layout(location=3) in vec3 aColor;
layout(location=4) in float aAO;
layout(location=5) in vec4 aMat;
layout(location=6) in vec4 aExtra;

uniform mat4 uModel;
uniform mat4 uLightVP;
uniform float uTime;

void main() {
  vec3 pos = aPos;
  vec4 wp = uModel * vec4(pos, 1.0);
  if (abs(aMat.x - 3.0) < 0.2 && aExtra.w > 0.01) {
    float wave = sin(uTime * 2.6 + wp.x * 1.9 + wp.z * 1.5) * 0.024 * aExtra.w;
    wp.y += wave;
    wp.x += wave * 0.35;
  }
  gl_Position = uLightVP * wp;
}`,

  SHADOW_FRAG: `#version 300 es
precision highp float;
void main() {}`,

  SKY_VERT: `#version 300 es
precision highp float;
out vec2 vUV;
void main() {
  vec2 pos = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  vUV = pos;
  gl_Position = vec4(pos * 2.0 - 1.0, 0.9999, 1.0);
}`,

  SKY_FRAG: `#version 300 es
precision highp float;
in vec2 vUV;
uniform mat4 uInvVP;
uniform vec3 uCamPos;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec3 uSkyZenith;
uniform vec3 uSkyHorizon;
uniform vec3 uGroundHaze;
uniform float uTime;
uniform float uNightFactor;

out vec4 fragColor;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p *= 2.05;
    a *= 0.5;
  }
  return v;
}

void main() {
  vec4 ndc = vec4(vUV * 2.0 - 1.0, 1.0, 1.0);
  vec4 worldFar = uInvVP * ndc;
  vec3 dir = normalize(worldFar.xyz / worldFar.w - uCamPos);

  float h = clamp(dir.y, -0.2, 1.0);
  float up = clamp(dir.y, 0.0, 1.0);
  vec3 col = mix(uSkyHorizon, uSkyZenith, pow(up, 0.55));
  if (dir.y < 0.0) {
    col = mix(uSkyHorizon, uGroundHaze, clamp(-dir.y * 4.5, 0.0, 1.0));
  }

  // Atmospheric sun glow & crisp solar disc
  float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
  col += uSunColor * pow(sunDot, 7.0) * (0.42 - 0.30 * uNightFactor);
  col += uSunColor * pow(sunDot, 96.0) * (1.2 - 0.9 * uNightFactor);
  float disc = smoothstep(0.99935, 0.99975, sunDot);
  col += uSunColor * disc * (6.0 * (1.0 - uNightFactor));

  // Tropical Jakarta clouds
  if (dir.y > 0.015) {
    vec2 cloudUV = dir.xz / (dir.y + 0.14) * 1.15 + vec2(uTime * 0.008, uTime * 0.003);
    float c = fbm(cloudUV);
    float cloudMask = smoothstep(0.46, 0.78, c) * smoothstep(0.015, 0.18, dir.y);
    vec3 cloudLit = mix(uSkyHorizon * 1.15, vec3(1.0, 0.96, 0.90) * (1.0 - 0.72 * uNightFactor), 0.7);
    cloudLit += uSunColor * pow(sunDot, 6.0) * 0.45;
    col = mix(col, cloudLit, cloudMask * (0.68 - 0.32 * uNightFactor));
  }

  // Stars at night
  if (uNightFactor > 0.25 && dir.y > 0.05) {
    vec2 starCell = floor(dir.xz / (dir.y + 0.35) * 120.0);
    float s = hash21(starCell);
    if (s > 0.993) {
      float twinkle = 0.6 + 0.4 * sin(uTime * 3.0 + s * 100.0);
      col += vec3(0.85, 0.92, 1.0) * twinkle * uNightFactor * smoothstep(0.05, 0.3, dir.y) * 1.3;
    }
  }

  // Distant Jakarta skyline silhouette ring
  float az = atan(dir.z, dir.x);
  float towerH = 0.018 + 0.042 * step(0.58, hash21(vec2(floor(az * 24.0), 1.0)))
                       + 0.032 * step(0.75, hash21(vec2(floor(az * 42.0), 3.0)));
  if (dir.y > -0.02 && dir.y < towerH) {
    float mask = smoothstep(towerH, towerH - 0.004, dir.y);
    vec3 skySil = mix(uSkyHorizon * 0.58, vec3(0.05, 0.08, 0.14), 0.35 + 0.5 * uNightFactor);
    col = mix(col, skySil, mask * 0.75);
  }

  fragColor = vec4(col, 1.0);
}`,

  PBR_VERT: `#version 300 es
precision highp float;
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNorm;
layout(location=2) in vec2 aUV;
layout(location=3) in vec3 aColor;
layout(location=4) in float aAO;
layout(location=5) in vec4 aMat;   // x: matType (0=std,1=chrome,2=rust,3=tarp,4=glass,5=emissive), y: rough, z: metal, w: texId
layout(location=6) in vec4 aExtra; // x: emissive, y: uvScale, z: bumpScale, w: tarpWind

uniform mat4 uModel;
uniform mat4 uNormalMat;
uniform mat4 uVP;
uniform mat4 uLightVP;
uniform float uTime;

out vec3 vWorldPos;
out vec3 vNormal;
out vec2 vUV;
out vec3 vColor;
out float vAO;
out vec4 vMat;
out vec4 vExtra;
out vec4 vLightPos;

void main() {
  vec3 pos = aPos;
  vec3 norm = aNorm;
  vec4 wp = uModel * vec4(pos, 1.0);

  // Subtle cloth/tarp wind flutter for translucent tarps (matType == 3)
  if (abs(aMat.x - 3.0) < 0.2 && aExtra.w > 0.01) {
    float ph = uTime * 2.6 + wp.x * 1.9 + wp.z * 1.5;
    float wave = sin(ph) * 0.024 * aExtra.w;
    wp.y += wave;
    wp.x += wave * 0.3;
    norm = normalize(norm + vec3(cos(ph) * 0.14 * aExtra.w, 0.0, sin(ph * 1.1) * 0.14 * aExtra.w));
  }

  vWorldPos = wp.xyz;
  vNormal = normalize((uNormalMat * vec4(norm, 0.0)).xyz);
  vUV = aUV;
  vColor = aColor;
  vAO = aAO;
  vMat = aMat;
  vExtra = aExtra;
  vLightPos = uLightVP * wp;
  gl_Position = uVP * wp;
}`,

  PBR_FRAG: `#version 300 es
precision highp float;
precision highp sampler2D;

in vec3 vWorldPos;
in vec3 vNormal;
in vec2 vUV;
in vec3 vColor;
in float vAO;
in vec4 vMat;
in vec4 vExtra;
in vec4 vLightPos;

uniform sampler2D uShadowMap;
uniform sampler2D uTex;
uniform float uHasTex;

uniform vec3 uCamPos;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec3 uFillDir;
uniform vec3 uFillColor;
uniform vec3 uSkyColor;
uniform vec3 uGroundColor;
uniform float uNightFactor;
uniform float uTime;

// Angkot Dual Headlights + Interior Cabin Light
uniform vec3 uHeadPosL;
uniform vec3 uHeadPosR;
uniform vec3 uHeadDir;
uniform float uHeadPower;
uniform vec3 uCabinLightPos;
uniform float uCabinPower;
uniform float uIsVehicle;
uniform vec3 uTint;
uniform vec3 uTint2;
uniform vec3 uSkinTint;

out vec4 fragColor;

const float PI = 3.14159265359;

float hash21(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 34.23);
  return fract(p.x * p.y);
}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}

float fbm2(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 3; i++) {
    v += a * vnoise(p);
    p *= 2.13;
    a *= 0.5;
  }
  return v;
}

// // Procedural High-Contrast Environment Map for Mirror Chrome & Glass Reflections
vec3 sampleEnv(vec3 R, float rough) {
  float up = clamp(R.y, 0.0, 1.0);
  vec3 zenithCol = mix(vec3(0.06, 0.22, 0.56), vec3(0.01, 0.02, 0.05), uNightFactor);
  vec3 horizCol  = mix(vec3(0.72, 0.58, 0.48), vec3(0.06, 0.09, 0.16), uNightFactor);
  vec3 sky = mix(horizCol, zenithCol, pow(max(up, 0.0001), 0.55));
  if (R.y < 0.0) {
    // Dark asphalt & lane line reflection below horizon for genuine chrome contrast!
    float stripe = smoothstep(0.95, 0.995, abs(sin(R.x * 10.0)));
    vec3 gDark = mix(vec3(0.025, 0.028, 0.034), vec3(0.012, 0.014, 0.018), uNightFactor);
    sky = mix(gDark, vec3(0.35, 0.32, 0.24), stripe * (1.0 - rough) * 0.55);
  } else {
    // Crisp dark skyline silhouette reflected on chrome horizon band
    float az = atan(R.z, R.x);
    float bldg = step(0.42, hash21(vec2(floor(az * 20.0), 2.0))) * 0.19;
    if (R.y < bldg) {
      float litWin = step(0.74, hash21(vec2(floor(az * 44.0), floor(R.y * 70.0))));
      sky = mix(vec3(0.04, 0.05, 0.08), vec3(1.0, 0.78, 0.42) * (0.25 + 0.75 * uNightFactor), litWin * 0.55);
    }
  }
  // Sharp Sun specular highlight + opposing cool rim lobe on Chrome
  float sDot = max(dot(R, normalize(uSunDir)), 0.0);
  float expSun = mix(240.0, 14.0, rough * rough);
  sky += uSunColor * pow(max(sDot, 0.0001), expSun) * mix(4.2, 0.4, rough) * (1.0 - 0.75 * uNightFactor);
  float fDot = max(dot(R, normalize(uFillDir)), 0.0);
  sky += uFillColor * pow(max(fDot, 0.0001), mix(36.0, 5.0, rough)) * 0.95;
  return sky;
}

float calcShadow(vec4 lightSpacePos, vec3 N, vec3 L) {
  vec3 proj = lightSpacePos.xyz / lightSpacePos.w;
  proj = proj * 0.5 + 0.5;
  if (proj.x < 0.01 || proj.x > 0.99 || proj.y < 0.01 || proj.y > 0.99 || proj.z > 1.0) {
    return 1.0;
  }
  float cosTheta = clamp(dot(N, L), 0.0, 1.0);
  float bias = max(0.0014 * (1.0 - cosTheta), 0.00038);
  vec2 ts = 1.15 / vec2(textureSize(uShadowMap, 0));
  // Fast 5-tap rotated cross PCF shadow (sharp & 2x faster than 3x3!)
  float shadow = 0.0;
  vec2 taps[5] = vec2[](vec2(0.0, 0.0), vec2(-1.0, -0.5), vec2(1.0, 0.5), vec2(-0.5, 1.0), vec2(0.5, -1.0));
  for (int i = 0; i < 5; i++) {
    float pcfDepth = texture(uShadowMap, proj.xy + taps[i] * ts).r;
    shadow += (proj.z - bias > pcfDepth) ? 0.0 : 1.0;
  }
  return shadow * 0.2;
}

float DistributionGGX(vec3 N, vec3 H, float roughness) {
  float a = roughness * roughness;
  float a2 = a * a;
  float NdotH = max(dot(N, H), 0.0);
  float NdotH2 = NdotH * NdotH;
  float denom = (NdotH2 * (a2 - 1.0) + 1.0);
  denom = PI * denom * denom;
  return a2 / max(denom, 0.0001);
}

float GeometrySchlickGGX(float NdotV, float roughness) {
  float r = (roughness + 1.0);
  float k = (r * r) / 8.0;
  return NdotV / (NdotV * (1.0 - k) + k);
}

float GeometrySmith(vec3 N, vec3 V, vec3 L, float roughness) {
  return GeometrySchlickGGX(max(dot(N, V), 0.0), roughness) *
         GeometrySchlickGGX(max(dot(N, L), 0.0), roughness);
}

vec3 fresnelSchlick(float cosTheta, vec3 F0) {
  return F0 + (1.0 - F0) * pow(clamp(1.0 - cosTheta, 0.0001, 1.0), 5.0);
}

vec3 evalSpot(vec3 worldPos, vec3 N, vec3 V, vec3 lightPos, vec3 lightDir, float power, vec3 albedo, float rough, float metal) {
  if (power <= 0.01) return vec3(0.0);
  vec3 toFrag = worldPos - lightPos;
  float dist = length(toFrag);
  if (dist > 46.0 || dist < 0.05) return vec3(0.0);
  vec3 L_in = toFrag / dist;
  float cone = dot(L_in, normalize(lightDir));
  float spot = smoothstep(0.80, 0.95, cone);
  if (spot <= 0.001) return vec3(0.0);
  float atten = spot * power / (1.0 + 0.05 * dist + 0.012 * dist * dist);
  vec3 L = -L_in;
  float NdotL = max(dot(N, L), 0.0);
  vec3 H = normalize(V + L);
  float spec = pow(max(dot(N, H), 0.0001), mix(16.0, 96.0, 1.0 - rough));
  vec3 lightCol = vec3(1.0, 0.94, 0.80) * 3.4;
  return (albedo * (1.0 - metal * 0.7) * NdotL + vec3(spec) * mix(0.15, 0.85, 1.0 - rough)) * lightCol * atten;
}

void main() {
  vec3 N = normalize(vNormal);
  vec3 V = normalize(uCamPos - vWorldPos);
  float distCam = length(uCamPos - vWorldPos);

  float matType = vMat.x;
  float rough = clamp(vMat.y, 0.04, 0.98);
  float metal = clamp(vMat.z, 0.0, 1.0);
  float texId = vMat.w;

  // Convert stylized sRGB-authored vertex color into true linear space for crisp ACES contrast!
  vec3 tintSrgb = vec3(1.0);
  bool isSkinFrag = false;
  if (abs(matType - 3.0) > 0.2) {
    if (abs(vExtra.w - 1.0) < 0.2) tintSrgb = uTint;
    else if (abs(vExtra.w - 2.0) < 0.2) tintSrgb = uTint2;
    else if (abs(vExtra.w - 3.0) < 0.2) { tintSrgb = uSkinTint; isSkinFrag = true; }
  }
  vec3 albedo = pow(max(vColor * tintSrgb, vec3(0.001)), vec3(1.75));
  float localAO = pow(clamp(vAO, 0.06, 1.0), 1.55);
  float emissive = vExtra.x;

  // Optional Texture Map (Livery / Architectural Facades / Genteng / Paving / Foliage / Face / Cloth)
  if (uHasTex > 0.5) {
    vec4 tCol = texture(uTex, vUV);
    vec3 tLin = pow(max(tCol.rgb, vec3(0.001)), vec3(1.85));
    albedo = albedo * tLin * 1.08;
    float texLum = dot(tCol.rgb, vec3(0.3, 0.59, 0.11));
    if (abs(texId - 8.0) > 0.2) {
      localAO *= mix(0.50, 1.0, smoothstep(0.03, 0.22, texLum));
    }

    if (abs(texId - 6.0) < 0.2) {
      // Skyscraper Curtain Wall: Dark/blue panes reflect sky & sun, concrete spandrels stay matte!
      float isGlass = smoothstep(0.06, 0.22, tCol.b - tCol.r * 0.65);
      vec3 envW = sampleEnv(reflect(-V, N), 0.08);
      albedo = mix(albedo, mix(albedo, envW, 0.58), isGlass);
      rough = mix(0.72, 0.07, isGlass);
      metal = mix(0.12, 0.65, isGlass);
    } else if (abs(texId - 7.0) < 0.2) {
      // Micro-bump relief derived from texture luminance gradient (Genteng, Batu Alam, Conblock, Wood)
      float eps = 1.0 / 512.0;
      float lR = dot(texture(uTex, vUV + vec2(eps, 0.0)).rgb, vec3(0.33));
      float lU = dot(texture(uTex, vUV + vec2(0.0, eps)).rgb, vec3(0.33));
      vec3 bVec = vec3((texLum - lR) * 1.6, (texLum - lU) * 1.6, 0.0);
      N = normalize(N + bVec * 0.35);
    }
  }

  // Procedural HD Detail per texId & Material Type
  if (abs(texId - 1.0) < 0.2) {
    // Deep Dark Jakarta Asphalt with aggregate micro-grain
    vec2 wp = vWorldPos.xz;
    float grain = vnoise(wp * 14.0) * 0.22 + vnoise(wp * 42.0) * 0.12;
    albedo = vec3(0.032, 0.035, 0.041) * (0.82 + grain);
    rough = clamp(0.76 + (vnoise(wp * 3.2) - 0.5) * 0.18, 0.58, 0.95);
    N = normalize(N + vec3((vnoise(wp * 20.0) - 0.5) * 0.07, 0.0, (vnoise(wp * 20.0 + 9.2) - 0.5) * 0.07));
  } else if (abs(texId - 2.0) < 0.2) {
    // Sidewalk Conblock Paving with deep dark joints
    vec2 tileUV = fract(vWorldPos.xz * 1.4);
    float seam = min(smoothstep(0.0, 0.07, tileUV.x) * smoothstep(1.0, 0.93, tileUV.x),
                     smoothstep(0.0, 0.07, tileUV.y) * smoothstep(1.0, 0.93, tileUV.y));
    float tileVar = 0.88 + 0.18 * hash21(floor(vWorldPos.xz * 1.4));
    albedo *= tileVar * mix(0.28, 1.0, seam);
    localAO *= mix(0.25, 1.0, seam);
  } else if (abs(texId - 3.0) < 0.2) {
    // Anti-Aliased Skyscraper Curtain Wall Windows (Zero Moiré!)
    vec2 bUV = vUV * max(vExtra.y, 1.0);
    vec2 cell = fract(bUV);
    vec2 cid = floor(bUV);
    vec2 fw = max(fwidth(bUV), vec2(0.02));
    float fadeAA = 1.0 - smoothstep(75.0, 220.0, distCam);
    float frameX = smoothstep(0.14 - fw.x, 0.14 + fw.x, cell.x) * smoothstep(0.86 + fw.x, 0.86 - fw.x, cell.x);
    float frameY = smoothstep(0.18 - fw.y, 0.18 + fw.y, cell.y) * smoothstep(0.84 + fw.y, 0.84 - fw.y, cell.y);
    float frame = mix(0.55, frameX * frameY, fadeAA);
    float frameGap = min(smoothstep(0.0, 0.09, cell.x) * smoothstep(1.0, 0.91, cell.x),
                         smoothstep(0.0, 0.09, cell.y) * smoothstep(1.0, 0.91, cell.y));
    localAO *= mix(0.40, 1.0, mix(0.8, frameGap, fadeAA));
    if (frame > 0.35) {
      float rnd = hash21(cid + floor(vWorldPos.xz * 0.1));
      vec3 R_win = reflect(-V, N);
      vec3 winEnv = sampleEnv(R_win, 0.08);
      vec3 glassCol = mix(vec3(0.03, 0.08, 0.14), winEnv, 0.72);
      float litRoom = step(0.56, rnd) * (0.14 + 0.86 * uNightFactor);
      glassCol += vec3(1.0, 0.82, 0.48) * litRoom * 0.62;
      albedo = mix(albedo * 0.55, glassCol, frame);
      rough = mix(0.65, 0.08, frame);
      metal = mix(0.1, 0.70, frame);
    }
  } else if (abs(texId - 4.0) < 0.2) {
    // Terracotta Genteng Roof Tiles
    vec2 gUV = fract(vUV * max(vExtra.y, 4.0));
    float ridge = smoothstep(0.0, 0.18, gUV.x) * smoothstep(1.0, 0.82, gUV.x);
    float rowShadow = smoothstep(0.0, 0.18, gUV.y);
    albedo *= mix(0.55, 1.06, ridge) * mix(0.42, 1.0, rowShadow);
    localAO *= mix(0.38, 1.0, rowShadow);
  } else if (abs(texId - 5.0) < 0.2) {
    // Corrugated Zinc Roof (Seng)
    float wave = sin(vUV.x * max(vExtra.y, 12.0) * 6.2831);
    N = normalize(N + vec3(wave * 0.18, 0.0, 0.0));
    albedo *= 0.82 + 0.18 * wave;
    localAO *= mix(0.52, 1.0, wave * 0.5 + 0.5);
  }

  // === MATERIAL SPECIALIZATION: CHROME vs RUST vs TARP vs GLASS ===
  if (abs(matType - 1.0) < 0.2) {
    // CHROME: Mirror-like specular metal, ultra-low roughness
    metal = 0.99;
    rough = 0.04;
    albedo = vec3(0.92, 0.95, 0.99);
  } else if (abs(matType - 2.0) < 0.2) {
    // RUST: Matte rough pitted iron oxide, low metalness, strong micro-bump
    vec3 rCoord = vWorldPos * 7.5 + vec3(vUV * 4.0, 0.0);
    float rn1 = fbm2(rCoord.xy + rCoord.z * 0.7);
    float rn2 = vnoise(rCoord.xz * 4.2);
    vec3 rustDark = vec3(0.09, 0.024, 0.008);
    vec3 rustMid  = vec3(0.28, 0.072, 0.018);
    vec3 rustLit  = vec3(0.48, 0.145, 0.035);
    vec3 rustCol  = mix(rustDark, mix(rustMid, rustLit, smoothstep(0.42, 0.85, rn2)), smoothstep(0.20, 0.75, rn1));
    albedo = mix(albedo * 0.35, rustCol, 0.88);
    metal = mix(0.08, 0.22, rn2);
    rough = mix(0.86, 0.98, rn1);
    vec3 pert = vec3(rn1 - 0.5, (rn2 - 0.5) * 0.5, (vnoise(rCoord.yz * 5.0) - 0.5)) * 0.42;
    N = normalize(N + pert);
    localAO *= mix(0.55, 1.0, rn1);
  } else if (abs(matType - 3.0) < 0.2) {
    // TARP (TERPAL): Woven PE pattern + glowing solar subsurface transmission
    vec2 wUV = vUV * 18.0;
    float weave = 0.84 + 0.16 * sin(wUV.x * 6.2831) * sin(wUV.y * 6.2831);
    albedo *= weave;
    rough = 0.48;
    metal = 0.0;
  } else if (abs(matType - 4.0) < 0.2) {
    // VEHICLE GLASS: Crisp sky/city reflection
    rough = 0.035;
    metal = 0.15;
  }

  // Contact Shadow Decal fast-path ("kendaraan Napak di jalan")
  if (abs(matType - 6.0) < 0.2) {
    float sa = texture(uTex, vUV).a;
    fragColor = vec4(0.015, 0.016, 0.02, sa * 0.92);
    return;
  }

  // Emissive fast-path (Headlights, brake lights, LED route sign, warung bulbs)
  if (abs(matType - 5.0) < 0.2 || emissive > 0.4) {
    vec3 emCol = pow(max(vColor * tintSrgb, vec3(0.001)), vec3(1.2)) * max(emissive, 1.2);
    if (uHasTex > 0.5) emCol = texture(uTex, vUV).rgb * max(emissive, 1.2);
    fragColor = vec4(emCol, 1.0);
    return;
  }

  // === COOK-TORRANCE PBR + DUAL-LIGHT + RIM + SUN-BACKLIT TARP ===
  vec3 F0 = mix(vec3(0.04), albedo, metal);
  if (abs(matType - 4.0) < 0.2) F0 = vec3(0.12);

  vec3 L1 = normalize(uSunDir);
  vec3 L2 = normalize(uFillDir);
  float shadow = calcShadow(vLightPos, N, L1);

  // Light 1: Warm Key Sunlight
  vec3 H1 = normalize(V + L1);
  float NdotL1 = max(dot(N, L1), 0.0);
  float NdotV  = max(dot(N, V), 0.001);
  float NDF1   = DistributionGGX(N, H1, rough);
  float G1     = GeometrySmith(N, V, L1, rough);
  vec3 F1      = fresnelSchlick(max(dot(H1, V), 0.0), F0);
  vec3 spec1   = (NDF1 * G1 * F1) / max(4.0 * NdotV * NdotL1, 0.001);
  vec3 kD1     = (1.0 - F1) * (1.0 - metal);
  vec3 Lo1     = (kD1 * albedo / PI + spec1) * uSunColor * NdotL1 * shadow;

  // Light 2: Opposing Sky-Bounce Counter-Fill (Dual Light Rig so shadow side is sculpted!)
  vec3 H2 = normalize(V + L2);
  float NdotL2 = max(dot(N, L2), 0.0);
  float NDF2   = DistributionGGX(N, H2, rough);
  float G2     = GeometrySmith(N, V, L2, rough);
  vec3 F2      = fresnelSchlick(max(dot(H2, V), 0.0), F0);
  vec3 spec2   = (NDF2 * G2 * F2) / max(4.0 * NdotV * NdotL2, 0.001);
  vec3 kD2     = (1.0 - F2) * (1.0 - metal);
  vec3 Lo2     = (kD2 * albedo / PI + spec2) * uFillColor * NdotL2;

  // Hemisphere Sky + Asphalt Bounce Ambient + IBL Reflections (Chrome gleams mirror-bright!)
  vec3 hemi = mix(uGroundColor, uSkyColor, N.y * 0.5 + 0.5);
  vec3 R = reflect(-V, N);
  vec3 envRefl = sampleEnv(R, rough);
  vec3 F_env = fresnelSchlick(NdotV, F0);
  vec3 kD_env = (1.0 - F_env) * (1.0 - metal);

  float iblStrength = (abs(matType - 1.0) < 0.2) ? 1.45 : (abs(matType - 4.0) < 0.2 ? 1.2 : mix(0.24, 0.9, metal));
  vec3 ambient = (kD_env * albedo * hemi * 0.72 + envRefl * F_env * iblStrength) * localAO;

  // === SUBSURFACE SUNLIGHT PENETRATION ON TARP ("Terpal nyala ditembus matahari") ===
  vec3 tarpGlow = vec3(0.0);
  if (abs(matType - 3.0) < 0.2) {
    vec3 H_back = normalize(L1 + N * 0.35);
    float backScatter = pow(clamp(dot(V, -H_back), 0.0, 1.0), 2.0);
    float wrapSun = clamp(dot(-N, L1) * 0.55 + 0.45, 0.0, 1.0);
    float topSun = clamp(L1.y * 1.4 + 0.38, 0.15, 1.0);
    float sunTransmit = (backScatter * 2.4 + wrapSun * 1.05) * topSun * (1.0 - 0.75 * uNightFactor);
    // Keep saturated translucent tarp glow (avoid desaturating to pale white!)
    tarpGlow = pow(max(vColor, vec3(0.01)), vec3(1.2)) * uSunColor * sunTransmit * 0.95;
    tarpGlow += pow(max(vColor, vec3(0.01)), vec3(1.2)) * vec3(1.0, 0.62, 0.25) * (0.20 + 0.85 * uNightFactor) * max(0.0, -N.y * 0.5 + 0.5);
  }

  // === BALANCED ALL-EDGE RIM LIGHTING ("Semua pinggiran jadi kelihatan, cahaya seimbang") ===
  float rimPow = pow(max(1.0 - NdotV, 0.0001), uIsVehicle > 0.5 ? 2.6 : 3.5);
  float rimWeight = uIsVehicle > 0.5 ? 0.58 : 0.20;
  vec3 rimTint = mix(uFillColor * 0.95, uSunColor * 0.75, clamp(dot(N, L1) * 0.5 + 0.5, 0.0, 1.0));
  vec3 rimLight = rimTint * rimPow * rimWeight * mix(vec3(0.32), albedo + vec3(0.28), 0.55) * localAO;

  // === ANGKOT TWIN HEADLIGHTS + CABIN DOME LIGHT ===
  vec3 spotLights = evalSpot(vWorldPos, N, V, uHeadPosL, uHeadDir, uHeadPower, albedo, rough, metal)
                  + evalSpot(vWorldPos, N, V, uHeadPosR, uHeadDir, uHeadPower, albedo, rough, metal);

  if (uCabinPower > 0.01) {
    float cDist = length(vWorldPos - uCabinLightPos);
    if (cDist < 3.2) {
      float cAtt = uCabinPower / (1.0 + 0.7 * cDist * cDist);
      spotLights += albedo * vec3(1.0, 0.88, 0.68) * cAtt * 0.70;
    }
  }

  // Combine all balanced lighting
  vec3 skinSSS = isSkinFrag ? albedo * vec3(0.42, 0.14, 0.07) * smoothstep(-0.25, 0.65, dot(N, L1)) * shadow : vec3(0.0);
  vec3 color = ambient + (Lo1 + Lo2) * mix(0.45, 1.0, localAO) + tarpGlow + rimLight + spotLights + skinSSS;

  // Subtle atmospheric distance fog blending cleanly into Jakarta horizon
  float fog = smoothstep(200.0, 620.0, distCam);
  color = mix(color, uSkyColor * 0.85, fog * 0.74);

  float outAlpha = 1.0;
  if (abs(matType - 4.0) < 0.2) {
    outAlpha = mix(0.22, 0.74, pow(max(1.0 - NdotV, 0.0001), 2.1));
  } else if (abs(matType - 7.0) < 0.2) {
    outAlpha = clamp(vExtra.z, 0.0, 0.85);
    color = mix(uSkyColor, vColor, 0.55) * 0.82;
  }
  fragColor = vec4(color, outAlpha);
}`,

  QUAD_VERT: `#version 300 es
precision highp float;
out vec2 vUV;
void main() {
  vec2 pos = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  vUV = pos;
  gl_Position = vec4(pos * 2.0 - 1.0, 0.0, 1.0);
}`,

  // Pass 3: Fast 6-Tap Golden-Angle Screen-Space Crevice AO ("semua celah jadi gelap")
  SSAO_FRAG: `#version 300 es
precision highp float;
precision highp sampler2D;
in vec2 vUV;

uniform sampler2D uDepthTex;
uniform mat4 uInvProj;
uniform mat4 uProj;
uniform vec2 uResolution;

out vec4 fragColor;

vec3 getViewPos(vec2 uv) {
  float d = texture(uDepthTex, clamp(uv, 0.001, 0.999)).r;
  vec4 ndc = vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0);
  vec4 vp = uInvProj * ndc;
  return vp.xyz / vp.w;
}

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

void main() {
  float depth = texture(uDepthTex, vUV).r;
  if (depth >= 0.9996) {
    fragColor = vec4(1.0);
    return;
  }

  vec3 P = getViewPos(vUV);
  float dist = -P.z;
  float fade = 1.0 - smoothstep(42.0, 105.0, dist);
  if (fade <= 0.01) {
    fragColor = vec4(1.0);
    return;
  }

  vec2 px = 1.0 / uResolution;
  vec3 Pl = getViewPos(vUV - vec2(px.x, 0.0));
  vec3 Pr = getViewPos(vUV + vec2(px.x, 0.0));
  vec3 Pd = getViewPos(vUV - vec2(0.0, px.y));
  vec3 Pu = getViewPos(vUV + vec2(0.0, px.y));

  vec3 dX = (abs(Pr.z - P.z) < abs(P.z - Pl.z)) ? (Pr - P) : (P - Pl);
  vec3 dY = (abs(Pu.z - P.z) < abs(P.z - Pd.z)) ? (Pu - P) : (P - Pd);
  vec3 N = normalize(cross(dX, dY));

  float angleOff = hash12(gl_FragCoord.xy) * 6.2831853;
  float occ = 0.0;
  float radius = clamp(0.60 + dist * 0.012, 0.45, 1.35);

  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    float ang = angleOff + fi * 2.3999632;
    float rFrac = (fi + 0.5) / 6.0;
    vec3 dir = normalize(vec3(cos(ang) * sqrt(rFrac), sin(ang) * sqrt(rFrac), 0.35 + 0.5 * rFrac));
    if (dot(dir, N) < 0.0) dir = -dir;

    vec3 samplePos = P + dir * radius * (0.28 + 0.72 * rFrac);
    vec4 offset = uProj * vec4(samplePos, 1.0);
    vec2 sampleUV = (offset.xy / offset.w) * 0.5 + 0.5;
    if (sampleUV.x < 0.0 || sampleUV.x > 1.0 || sampleUV.y < 0.0 || sampleUV.y > 1.0) continue;

    vec3 hitPos = getViewPos(sampleUV);
    float dz = hitPos.z - samplePos.z;
    float rangeCheck = smoothstep(0.0, 1.0, radius / max(abs(P.z - hitPos.z), 0.001));
    float bias = 0.032 + dist * 0.0012;
    if (dz > bias) {
      occ += rangeCheck * smoothstep(bias, bias + 0.24, dz);
    }
  }

  float ao = 1.0 - (occ / 6.0) * 1.55 * fade;
  ao = clamp(pow(max(ao, 0.0001), 1.4), 0.14, 1.0);
  fragColor = vec4(ao, ao, ao, 1.0);
}`,

  // Pass 4: Fast 5-Tap Bilateral SSAO Blur + Subtle Bloom + Balanced ACES Filmic Tone Mapping
  COMPOSITE_FRAG: `#version 300 es
precision highp float;
precision highp sampler2D;
in vec2 vUV;

uniform sampler2D uSceneTex;
uniform sampler2D uSsaoTex;
uniform sampler2D uDepthTex;
uniform vec2 uResolution;
uniform float uExposure;
uniform float uUseSSAO;

out vec4 fragColor;

vec3 acesToneMap(vec3 x) {
  float a = 2.51;
  float b = 0.03;
  float c = 2.43;
  float d = 0.59;
  float e = 0.14;
  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
}

void main() {
  vec3 hdr = texture(uSceneTex, vUV).rgb;
  float depthCenter = texture(uDepthTex, vUV).r;

  float ao = 1.0;
  if (uUseSSAO > 0.5 && depthCenter < 0.9996) {
    vec2 px = 1.45 / (uResolution * 0.4);
    float sumAO = texture(uSsaoTex, vUV).r * 1.5;
    float sumW = 1.5;
    vec2 bOff[4] = vec2[](vec2(-1.0, 0.0), vec2(1.0, 0.0), vec2(0.0, -1.0), vec2(0.0, 1.0));
    for (int i = 0; i < 4; i++) {
      vec2 suv = clamp(vUV + bOff[i] * px, 0.001, 0.999);
      float d = texture(uDepthTex, suv).r;
      float w = exp(-abs(d - depthCenter) * 1600.0);
      sumAO += texture(uSsaoTex, suv).r * w;
      sumW += w;
    }
    ao = sumAO / max(sumW, 0.0001);
  }

  float lum = dot(hdr, vec3(0.2126, 0.7152, 0.0722));
  float emissiveProtect = smoothstep(1.4, 3.2, lum);
  hdr *= mix(ao, 1.0, emissiveProtect * 0.85);

  vec2 bPx = 2.8 / uResolution;
  vec3 bloom = vec3(0.0);
  vec2 offsets[4] = vec2[](vec2(-1.0, -1.0), vec2(1.0, -1.0), vec2(-1.0, 1.0), vec2(1.0, 1.0));
  for (int i = 0; i < 4; i++) {
    vec3 s = texture(uSceneTex, clamp(vUV + offsets[i] * bPx, 0.001, 0.999)).rgb;
    bloom += max(s - vec3(1.20), vec3(0.0)) * 0.30;
  }
  hdr += bloom * 0.22;

  vec3 mapped = acesToneMap(hdr * uExposure);
  mapped = pow(max(mapped, vec3(0.0001)), vec3(1.0 / 2.2));

  vec2 vc = vUV * 2.0 - 1.0;
  float vig = 1.0 - dot(vc, vc) * 0.07;
  mapped *= clamp(vig, 0.86, 1.0);

  fragColor = vec4(mapped, 1.0);
}`
};
