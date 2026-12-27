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
uniform vec3 uTrueSunDir;
uniform vec3 uMoonDir;
uniform vec3 uSunColor;
uniform vec3 uSkyZenith;
uniform vec3 uSkyHorizon;
uniform vec3 uGroundHaze;
uniform float uTime;
uniform float uNightFactor;
uniform float uRain;
uniform float uWetness;

out vec4 fragColor;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

vec2 hash22(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.xx + p3.yz) * p3.zy);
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

float starLayer(vec2 uv, float density, float scaleRad) {
  vec2 gv = uv * density;
  vec2 id = floor(gv);
  vec2 f = fract(gv);
  vec2 rnd = hash22(id);
  if (rnd.x < 0.86) return 0.0;
  vec2 starPos = vec2(0.22 + 0.56 * rnd.y, 0.22 + 0.56 * fract(rnd.x * 13.7));
  float d = length(f - starPos);
  float twinkle = 0.65 + 0.35 * sin(uTime * (2.2 + rnd.x * 4.5) + rnd.y * 42.0);
  float rad = scaleRad * (0.6 + 0.8 * fract(rnd.x * 7.3));
  return smoothstep(rad, 0.0, d) * twinkle * (0.55 + 0.75 * fract(rnd.y * 19.1));
}

void main() {
  vec4 ndc = vec4(vUV * 2.0 - 1.0, 1.0, 1.0);
  vec4 worldFar = uInvVP * ndc;
  vec3 dir = normalize(worldFar.xyz / worldFar.w - uCamPos);

  float up = clamp(dir.y, 0.0, 1.0);
  vec3 zen = mix(uSkyZenith, mix(vec3(0.11, 0.14, 0.19), vec3(0.015, 0.02, 0.035), uNightFactor), uRain * 0.78);
  vec3 hor = mix(uSkyHorizon, mix(vec3(0.32, 0.36, 0.42), vec3(0.04, 0.055, 0.09), uNightFactor), uRain * 0.72);
  vec3 col = mix(hor, zen, pow(up, 0.42));
  if (dir.y < 0.0) {
    col = mix(hor, uGroundHaze, clamp(-dir.y * 4.5, 0.0, 1.0));
  }

  vec3 trueS = normalize(uTrueSunDir);
  vec3 mDir = normalize(uMoonDir);
  float sunDot = max(dot(dir, trueS), 0.0);
  float sunElev = trueS.y;
  float twilightBand = smoothstep(-0.14, 0.04, sunElev) * (1.0 - smoothstep(0.08, 0.42, sunElev));
  vec3 sunHorizonWarm = mix(vec3(1.0, 0.44, 0.14), vec3(1.0, 0.72, 0.36), clamp(sunElev * 3.0 + 0.3, 0.0, 1.0));
  col += sunHorizonWarm * pow(sunDot, 3.5) * pow(1.0 - up, 1.8) * twilightBand * (0.72 * (1.0 - uRain * 0.78));

  // Crisp Night Stars + Subtle Milky Way Dust Band (bright when clear, hidden when cloudy/raining)
  float starFade = smoothstep(0.18, 0.72, uNightFactor) * (1.0 - smoothstep(-0.02, 0.12, sunElev)) * (1.0 - uRain * 0.96);
  if (starFade > 0.01 && dir.y > 0.02) {
    vec2 skyProj = dir.xz / (dir.y + 0.42);
    float horizonAtten = smoothstep(0.02, 0.24, dir.y);
    float mwBand = exp(-pow((dir.x * 0.65 - dir.z * 0.75 + 0.18) * 3.2, 2.0));
    float mwDust = fbm(skyProj * 2.2 + vec2(3.1, 7.4));
    col += vec3(0.045, 0.068, 0.12) * mwBand * mwDust * starFade * horizonAtten;

    float sBright = starLayer(skyProj + vec2(0.13, 0.27), 34.0, 0.095);
    float sFine   = starLayer(skyProj + vec2(4.71, 2.19), 76.0, 0.085);
    vec2 tintRnd = hash22(floor((skyProj + vec2(0.13, 0.27)) * 34.0));
    vec3 starHue = mix(vec3(0.76, 0.88, 1.0), vec3(1.0, 0.88, 0.72), tintRnd.x);
    col += starHue * (sBright * 1.45 + sFine * 0.72) * starFade * horizonAtten;
  }

  // Real Sunrise-to-Sunset Solar Disc + Atmospheric Mie Corona
  float sunVis = smoothstep(-0.045, 0.04, sunElev) * (1.0 - uRain * 0.90);
  if (sunVis > 0.005) {
    vec3 discCol = mix(vec3(1.0, 0.46, 0.14), vec3(1.0, 0.96, 0.88), smoothstep(0.0, 0.36, sunElev));
    vec3 haloCol = mix(vec3(1.0, 0.56, 0.24), uSunColor * 0.58 + vec3(0.35), smoothstep(0.0, 0.35, sunElev));
    col += haloCol * (pow(sunDot, 7.0) * 0.38 + pow(sunDot, 64.0) * 0.88) * sunVis;
    float disc = smoothstep(0.99935, 0.99976, dot(dir, trueS));
    col += discCol * disc * (8.5 * sunVis);
  }

  // Real Textured Moonrise-to-Moonset Lunar Disc + Crater Relief + Corona Halo
  float moonVis = smoothstep(-0.045, 0.055, mDir.y) * smoothstep(0.08, 0.52, uNightFactor) * (1.0 - uRain * 0.92);
  float moonDot = max(dot(dir, mDir), 0.0);
  if (moonVis > 0.005) {
    col += vec3(0.44, 0.62, 0.96) * (pow(moonDot, 12.0) * 0.18 + pow(moonDot, 96.0) * 0.56) * moonVis;
    if (moonDot > 0.9985) {
      vec3 refUp = abs(mDir.y) > 0.95 ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0);
      vec3 mRight = normalize(cross(refUp, mDir));
      vec3 mUp = cross(mDir, mRight);
      vec2 mUV = vec2(dot(dir, mRight), dot(dir, mUp)) / 0.025;
      float r2 = dot(mUV, mUV);
      if (r2 < 1.0) {
        float edge = smoothstep(1.0, 0.84, sqrt(r2));
        float nz = sqrt(max(1.0 - r2, 0.001));
        vec3 sphN = vec3(mUV.x, mUV.y, nz);
        float maria = smoothstep(0.32, 0.68, fbm(mUV * 2.5 + vec2(1.4, -0.8)));
        float craters = fbm(mUV * 8.2 + vec2(4.2, 2.1));
        float mAlb = mix(0.92, 0.56, maria) * (0.80 + 0.36 * craters);
        float phaseLit = smoothstep(-0.22, 0.42, dot(sphN, normalize(vec3(0.62, 0.28, 0.72)))) * (0.22 + 0.78 * nz);
        vec3 moonSurface = vec3(0.92, 0.95, 1.0) * mAlb * (0.16 + 1.85 * phaseLit);
        col = mix(col, moonSurface, edge * moonVis);
      }
    }
  }

  // Realistic Two-Layer Drifting Jakarta Clouds (High Feathery Cirrus + 3D Sun-Lit Self-Shaded Cumulus Puffs)
  if (dir.y > 0.008) {
    float drift = mix(0.0075, 0.024, uRain);
    float hMask = smoothstep(0.008, 0.14, dir.y);

    // Layer A: High-altitude wispy cirrus streaks catching sunlight against azure blue sky
    vec2 cirrusUV = (dir.xz / (dir.y + 0.28)) * vec2(0.85, 2.15) + vec2(uTime * 0.0042, uTime * 0.0020);
    float cirRaw = fbm(cirrusUV) * 0.65 + (1.0 - abs(noise(cirrusUV * 2.7) * 2.0 - 1.0)) * 0.35;
    float cirMask = smoothstep(0.56, 0.86, cirRaw) * hMask * (1.0 - uRain * 0.82) * (1.0 - 0.72 * uNightFactor);
    vec3 cirCol = mix(vec3(0.94, 0.97, 1.0), sunHorizonWarm, twilightBand * 0.55);
    col = mix(col, cirCol, cirMask * 0.42);

    // Layer B: Billowy Cumulus Cloud Deck with Directional Sun-Step Shadowing & Silver Lining!
    float curvY = dir.y + 0.15 + 0.06 * (1.0 - up);
    vec2 cloudUV = dir.xz / curvY * 1.18 + vec2(uTime * drift, uTime * drift * 0.38);
    float cBase = fbm(cloudUV);
    float cPuff = 1.0 - abs(noise(cloudUV * 2.35 + vec2(3.7, 1.9)) * 2.0 - 1.0);
    float cFine = noise(cloudUV * 5.2 - vec2(1.4, 4.1));
    float c = cBase * 0.56 + cPuff * 0.30 + cFine * 0.14;

    // Sample offset toward sun direction for self-shadowed cloud bellies vs sunlit top crests!
    vec2 sunStep = normalize(trueS.xz + vec2(0.001, 0.001)) * 0.14;
    float cSun = fbm(cloudUV + sunStep) * 0.62 + (1.0 - abs(noise((cloudUV + sunStep) * 2.35 + vec2(3.7, 1.9)) * 2.0 - 1.0)) * 0.38;
    float cloudLitFactor = clamp(0.50 + (c - cSun) * 2.8 + up * 0.18, 0.16, 1.0);

    float thr = mix(0.47, 0.14, uRain);
    float cloudMask = smoothstep(thr, 0.78, c) * hMask;
    float thinEdge = smoothstep(thr, thr + 0.14, c) * (1.0 - smoothstep(thr + 0.14, 0.80, c));

    vec3 cloudShadowCol = mix(hor * 0.86 + vec3(0.04, 0.08, 0.14), vec3(0.04, 0.06, 0.10), uNightFactor);
    vec3 cloudCrestCol  = mix(vec3(1.0, 0.99, 0.96), vec3(0.24, 0.30, 0.44), uNightFactor);
    cloudCrestCol += mix(sunHorizonWarm, uSunColor * 0.52, smoothstep(0.0, 0.36, max(0.0, sunElev))) * (0.28 + 0.52 * pow(sunDot, 5.0)) * sunVis;
    cloudCrestCol += vec3(0.32, 0.44, 0.68) * pow(moonDot, 8.0) * (0.38 * moonVis);
    vec3 clearCloud = mix(cloudShadowCol, cloudCrestCol, cloudLitFactor) + vec3(1.0, 0.95, 0.84) * pow(sunDot, 10.0) * thinEdge * sunVis * 0.65;

    vec3 stormShadow = mix(vec3(0.10, 0.12, 0.17), vec3(0.02, 0.03, 0.05), uNightFactor);
    vec3 stormCrest  = mix(vec3(0.24, 0.28, 0.35), vec3(0.05, 0.07, 0.10), uNightFactor) + hor * 0.22;
    vec3 stormCloud  = mix(stormShadow, stormCrest, cloudLitFactor);

    vec3 cloudLit = mix(clearCloud, stormCloud, uRain * 0.88);
    float cloudOpacity = mix(0.84 - 0.54 * uNightFactor, 0.94, uRain);
    col = mix(col, cloudLit, cloudMask * cloudOpacity);
  }

  // Distant Jakarta skyline silhouette ring + rain horizon curtain
  float az = atan(dir.z, dir.x);
  float towerH = 0.018 + 0.042 * step(0.58, hash21(vec2(floor(az * 24.0), 1.0)))
                       + 0.032 * step(0.75, hash21(vec2(floor(az * 42.0), 3.0)));
  if (dir.y > -0.02 && dir.y < towerH) {
    float mask = smoothstep(towerH, towerH - 0.004, dir.y);
    vec3 skySil = mix(hor * 0.58, vec3(0.05, 0.08, 0.14), 0.35 + 0.5 * uNightFactor);
    col = mix(col, skySil, mask * (0.75 - 0.35 * uRain));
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
uniform vec3 uTrueSunDir;
uniform vec3 uMoonDir;
uniform vec3 uSunColor;
uniform vec3 uFillDir;
uniform vec3 uFillColor;
uniform vec3 uSkyColor;
uniform vec3 uGroundColor;
uniform float uNightFactor;
uniform float uTime;
uniform float uRain;
uniform float uWetness;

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

vec2 calcRainRipples(vec2 wp, float t) {
  vec2 normSum = vec2(0.0);
  for (int k = 0; k < 2; k++) {
    float sc = (k == 0) ? 1.55 : 2.75;
    vec2 p = wp * sc + vec2(float(k) * 17.3, float(k) * 9.1);
    vec2 cell = floor(p);
    vec2 f = fract(p);
    float rnd = hash21(cell);
    float rnd2 = hash21(cell + vec2(31.7, 12.4));
    float age = fract(t * 1.45 + rnd);
    vec2 center = vec2(0.22 + 0.56 * rnd2, 0.22 + 0.56 * fract(rnd * 7.13));
    vec2 diff = f - center;
    float d = length(diff);
    float ringPos = age * 0.45;
    float band = smoothstep(0.13, 0.0, abs(d - ringPos)) * smoothstep(1.0, 0.0, age) * step(0.22, rnd);
    float wave = sin((d - ringPos) * 56.0) * band;
    if (d > 0.002) {
      normSum += (diff / d) * wave;
    }
  }
  return normSum;
}

// Procedural High-Contrast Environment Map for Mirror Chrome, Vehicle Windows, Puddles, Sun/Moon & Neon Skyline
vec3 sampleEnv(vec3 R, float rough) {
  float up = clamp(R.y, 0.0, 1.0);
  vec3 zenithCol = mix(vec3(0.04, 0.30, 0.86), vec3(0.01, 0.02, 0.05), uNightFactor);
  vec3 horizCol  = mix(vec3(0.48, 0.74, 0.98), vec3(0.06, 0.09, 0.16), uNightFactor);
  zenithCol = mix(zenithCol, mix(vec3(0.12, 0.15, 0.20), vec3(0.02, 0.03, 0.05), uNightFactor), uRain * 0.72);
  horizCol  = mix(horizCol,  mix(vec3(0.32, 0.36, 0.42), vec3(0.05, 0.07, 0.11), uNightFactor), uRain * 0.68);
  vec3 sky = mix(horizCol, zenithCol, pow(max(up, 0.0001), 0.44));
  if (R.y > 0.02) {
    vec2 rCloudUV = R.xz / (R.y + 0.16) * 1.15 + vec2(uTime * 0.008, uTime * 0.003);
    float rc = fbm2(rCloudUV);
    float rCloudMask = smoothstep(0.47, 0.77, rc) * smoothstep(0.02, 0.18, R.y) * (1.0 - 0.76 * uNightFactor) * (1.0 - uRain * 0.72);
    vec3 rCloudCol = mix(vec3(1.0, 0.99, 0.96), vec3(0.42, 0.46, 0.54), rough);
    sky = mix(sky, rCloudCol, rCloudMask * mix(0.86, 0.32, rough));
  }
  if (R.y < 0.0) {
    float stripe = smoothstep(0.95, 0.995, abs(sin(R.x * 10.0)));
    vec3 gDark = mix(vec3(0.028, 0.032, 0.038), vec3(0.012, 0.014, 0.018), uNightFactor);
    sky = mix(gDark, vec3(0.35, 0.32, 0.24), stripe * (1.0 - rough) * 0.55);
  } else {
    float az = atan(R.z, R.x);
    float bldg = step(0.42, hash21(vec2(floor(az * 20.0), 2.0))) * 0.20;
    if (R.y < bldg) {
      float litWin = step(0.58, hash21(vec2(floor(az * 46.0), floor(R.y * 74.0))));
      vec3 winGlow = mix(vec3(1.0, 0.80, 0.42), vec3(0.30, 0.85, 1.0), step(0.84, hash21(vec2(floor(az * 20.0), floor(R.y * 30.0)))));
      sky = mix(vec3(0.04, 0.055, 0.085), winGlow * (0.22 + 1.15 * uNightFactor), litWin);
    }
  }
  vec3 trueS = normalize(uTrueSunDir);
  float sunVis = smoothstep(-0.04, 0.08, trueS.y) * (1.0 - uRain * 0.84);
  float sDot = max(dot(R, trueS), 0.0);
  float expSun = mix(420.0, 14.0, rough * rough);
  vec3 sunRefCol = mix(vec3(1.0, 0.52, 0.18), uSunColor, smoothstep(0.0, 0.35, max(0.0, trueS.y)));
  sky += sunRefCol * pow(max(sDot, 0.0001), expSun) * mix(6.4, 0.45, rough) * sunVis;

  vec3 mDir = normalize(uMoonDir);
  float moonVis = smoothstep(-0.04, 0.08, mDir.y) * smoothstep(0.10, 0.52, uNightFactor) * (1.0 - uRain * 0.88);
  float mDot = max(dot(R, mDir), 0.0);
  sky += vec3(0.56, 0.72, 1.0) * pow(max(mDot, 0.0001), mix(260.0, 12.0, rough * rough)) * mix(2.2, 0.25, rough) * moonVis;

  float fDot = max(dot(R, normalize(uFillDir)), 0.0);
  sky += uFillColor * pow(max(fDot, 0.0001), mix(36.0, 5.0, rough)) * 0.85;
  return sky;
}

float calcShadow(vec4 lightSpacePos, vec3 N, vec3 L) {
  vec3 proj = lightSpacePos.xyz / lightSpacePos.w;
  proj = proj * 0.5 + 0.5;
  if (proj.x < 0.01 || proj.x > 0.99 || proj.y < 0.01 || proj.y > 0.99 || proj.z > 1.0) {
    return 1.0;
  }
  float cosTheta = clamp(dot(N, L), 0.0, 1.0);
  float bias = max(0.0012 * (1.0 - cosTheta), 0.00034);
  vec2 ts = 1.45 / vec2(textureSize(uShadowMap, 0));
  float ang = hash21(gl_FragCoord.xy) * 6.2831853;
  float s = sin(ang), c = cos(ang);
  mat2 rot = mat2(c, -s, s, c);

  vec2 poisson[9] = vec2[](
    vec2( 0.000,  0.000),
    vec2(-0.613,  0.224), vec2( 0.585, -0.251),
    vec2(-0.231, -0.598), vec2( 0.244,  0.591),
    vec2(-0.912, -0.342), vec2( 0.892,  0.371),
    vec2( 0.356, -0.899), vec2(-0.372,  0.884)
  );
  float shadow = 0.0;
  for (int i = 0; i < 9; i++) {
    vec2 uvOff = (rot * poisson[i]) * ts;
    float pcfDepth = texture(uShadowMap, proj.xy + uvOff).r;
    shadow += (proj.z - bias > pcfDepth) ? 0.0 : 1.0;
  }
  float rawShadow = shadow / 9.0;
  float edgeX = min(smoothstep(0.01, 0.07, proj.x), smoothstep(0.99, 0.93, proj.x));
  float edgeY = min(smoothstep(0.01, 0.07, proj.y), smoothstep(0.99, 0.93, proj.y));
  return mix(1.0, rawShadow, edgeX * edgeY);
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
  if (dist > 48.0 || dist < 0.05) return vec3(0.0);
  vec3 L_in = toFrag / dist;
  float cone = dot(L_in, normalize(lightDir));
  float spot = smoothstep(0.79, 0.95, cone);
  if (spot <= 0.001) return vec3(0.0);
  float atten = spot * power / (1.0 + 0.045 * dist + 0.011 * dist * dist);
  vec3 L = -L_in;
  float NdotL = max(dot(N, L), 0.0);
  vec3 H = normalize(V + L);
  float spec = pow(max(dot(N, H), 0.0001), mix(16.0, 140.0, 1.0 - rough));
  vec3 lightCol = vec3(1.0, 0.94, 0.80) * 3.4;
  return (albedo * (1.0 - metal * 0.7) * NdotL + vec3(spec) * mix(0.15, 1.15, 1.0 - rough)) * lightCol * atten;
}

void main() {
  vec3 N = normalize(vNormal);
  vec3 V = normalize(uCamPos - vWorldPos);
  float distCam = length(uCamPos - vWorldPos);

  float matType = vMat.x;
  float rough = clamp(vMat.y, 0.04, 0.98);
  float metal = clamp(vMat.z, 0.0, 1.0);
  float texId = vMat.w;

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
  vec3 nightEmit = vec3(0.0);

  if (uHasTex > 0.5) {
    vec4 tCol = texture(uTex, vUV);
    vec3 tLin = pow(max(tCol.rgb, vec3(0.001)), vec3(1.85));
    albedo = albedo * tLin * 1.08;
    float texLum = dot(tCol.rgb, vec3(0.3, 0.59, 0.11));
    if (abs(texId - 8.0) > 0.2) {
      localAO *= mix(0.50, 1.0, smoothstep(0.03, 0.22, texLum));
    }

    if (abs(texId - 6.0) < 0.2) {
      float isGlass = smoothstep(0.06, 0.22, tCol.b - tCol.r * 0.65);
      vec3 envW = sampleEnv(reflect(-V, N), 0.08);
      albedo = mix(albedo, mix(albedo, envW, 0.58), isGlass);
      rough = mix(0.72, 0.07, isGlass);
      metal = mix(0.12, 0.65, isGlass);
      float nGlowMask = smoothstep(0.08, 0.58, max(uNightFactor, uRain * 0.35));
      if (isGlass > 0.22 && nGlowMask > 0.01) {
        vec2 winId = floor(vec2((vWorldPos.x + vWorldPos.z) * 0.38, vWorldPos.y * 0.31));
        float wRnd = hash21(winId + floor(vWorldPos.xz * 0.05));
        float litOffice = step(0.32, wRnd);
        vec3 offTone = mix(vec3(1.0, 0.80, 0.42), vec3(0.76, 0.92, 1.0), step(0.68, wRnd));
        nightEmit += offTone * litOffice * isGlass * nGlowMask * (0.70 + 0.60 * fract(wRnd * 7.1));
      }
    } else if (abs(texId - 7.0) < 0.2) {
      float eps = 1.0 / 1024.0;
      float lR = dot(texture(uTex, vUV + vec2(eps, 0.0)).rgb, vec3(0.33));
      float lU = dot(texture(uTex, vUV + vec2(0.0, eps)).rgb, vec3(0.33));
      vec3 bVec = vec3((texLum - lR) * 2.1, (texLum - lU) * 2.1, 0.0);
      N = normalize(N + bVec * 0.44);
    }
  }

  float wetPuddle = 0.0;
  float waterSheen = 0.0;

  // Procedural HD Detail + 1024x1024 Asphalt Texture + Realistic Wet Puddles ("becekan")
  if (abs(texId - 1.0) < 0.2) {
    vec2 wp = vWorldPos.xz;
    float grain = vnoise(wp * 14.0) * 0.22 + vnoise(wp * 42.0) * 0.12;
    if (uHasTex > 0.5) {
      albedo *= (0.86 + grain * 0.42);
      float epsA = 1.0 / 1024.0;
      float aC = dot(texture(uTex, vUV).rgb, vec3(0.33));
      float aR = dot(texture(uTex, vUV + vec2(epsA, 0.0)).rgb, vec3(0.33));
      float aU = dot(texture(uTex, vUV + vec2(0.0, epsA)).rgb, vec3(0.33));
      float bAmp = mix(1.0, 0.05, clamp(uWetness * 0.85, 0.0, 1.0));
      N = normalize(N + vec3((aC - aR) * 0.65 * bAmp, 0.0, (aC - aU) * 0.65 * bAmp));
    } else {
      albedo = vec3(0.032, 0.035, 0.041) * (0.82 + grain);
    }
    rough = clamp(0.76 + (vnoise(wp * 3.2) - 0.5) * 0.18, 0.58, 0.95);
    float puddleBase = fbm2(wp * 0.068) * 0.70 + vnoise(wp * 0.22) * 0.30;
    wetPuddle = smoothstep(0.68 - uWetness * 0.40, 0.84 - uWetness * 0.26, puddleBase) * smoothstep(0.02, 0.42, uWetness);
    float puddleRim = smoothstep(0.58 - uWetness * 0.38, 0.70 - uWetness * 0.35, puddleBase) * (1.0 - wetPuddle) * smoothstep(0.04, 0.40, uWetness);
    float dampFilm = smoothstep(0.18, 0.92, uWetness);
    float grainAmp = mix(1.0, 0.04, wetPuddle);
    N = normalize(N + vec3((vnoise(wp * 20.0) - 0.5) * 0.07 * grainAmp, 0.0, (vnoise(wp * 20.0 + 9.2) - 0.5) * 0.07 * grainAmp));
    if (uWetness > 0.01) {
      albedo *= mix(1.0, 0.36, clamp(dampFilm * 0.95 + puddleRim * 0.65 + wetPuddle, 0.0, 1.0));
      rough = mix(rough, 0.24, dampFilm * 0.85);
      rough = mix(rough, 0.022, wetPuddle);
      waterSheen = max(dampFilm * 0.24, wetPuddle * 1.48);
      if (uRain > 0.02 && distCam < 75.0) {
        vec2 rip = calcRainRipples(wp, uTime) * uRain * mix(0.06, 0.32, wetPuddle) * (1.0 - smoothstep(45.0, 75.0, distCam));
        N = normalize(N + vec3(rip.x, 0.0, rip.y));
      }
    }
  } else if (abs(texId - 9.0) < 0.2) {
    // Organic Multi-Layer Lawn & Tropical Turf Detail (replacing flat green terrain!)
    vec2 wp = vWorldPos.xz;
    float tuft = vnoise(wp * 6.5) * 0.55 + vnoise(wp * 19.0) * 0.30 + vnoise(wp * 48.0) * 0.15;
    float patchN = fbm2(wp * 0.14);
    float dryClover = smoothstep(0.56, 0.86, patchN);
    vec3 lushGrass = mix(vec3(0.055, 0.145, 0.032), vec3(0.115, 0.255, 0.052), tuft);
    vec3 warmGrass = mix(vec3(0.105, 0.195, 0.042), vec3(0.165, 0.275, 0.062), tuft);
    albedo = mix(lushGrass, warmGrass, dryClover * 0.65);
    localAO *= mix(0.68, 1.05, tuft);
    N = normalize(N + vec3((tuft - 0.5) * 0.16, 0.0, (vnoise(wp * 21.0 + 4.7) - 0.5) * 0.16));
    rough = clamp(0.88 - uWetness * 0.34, 0.42, 0.94);
    if (uWetness > 0.02) {
      albedo *= mix(1.0, 0.64, uWetness * 0.85);
      waterSheen = uWetness * 0.24;
    }
  } else if (abs(texId - 2.0) < 0.2) {
    vec2 tileUV = fract(vWorldPos.xz * 1.4);
    float seam = min(smoothstep(0.0, 0.07, tileUV.x) * smoothstep(1.0, 0.93, tileUV.x),
                     smoothstep(0.0, 0.07, tileUV.y) * smoothstep(1.0, 0.93, tileUV.y));
    float tileVar = 0.88 + 0.18 * hash21(floor(vWorldPos.xz * 1.4));
    albedo *= tileVar * mix(0.28, 1.0, seam);
    localAO *= mix(0.25, 1.0, seam);
    if (uWetness > 0.01) {
      float pNoise = fbm2(vWorldPos.xz * 0.12);
      wetPuddle = smoothstep(0.58 - uWetness * 0.26, 0.78 - uWetness * 0.20, pNoise) * uWetness;
      albedo *= mix(1.0, 0.56, uWetness * 0.9);
      rough = mix(rough, mix(0.32, 0.06, wetPuddle), uWetness * 0.9);
      waterSheen = mix(0.16 * uWetness, 0.95, wetPuddle);
    }
  } else if (abs(texId - 3.0) < 0.2) {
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
      float litRoom = step(0.56, rnd) * (0.14 + 0.86 * max(uNightFactor, uRain * 0.45));
      glassCol += vec3(1.0, 0.82, 0.48) * litRoom * 0.62;
      albedo = mix(albedo * 0.55, glassCol, frame);
      rough = mix(0.65, 0.08, frame);
      metal = mix(0.1, 0.70, frame);
    }
  } else if (abs(texId - 4.0) < 0.2) {
    vec2 gUV = fract(vUV * max(vExtra.y, 4.0));
    float ridge = smoothstep(0.0, 0.18, gUV.x) * smoothstep(1.0, 0.82, gUV.x);
    float rowShadow = smoothstep(0.0, 0.18, gUV.y);
    albedo *= mix(0.55, 1.06, ridge) * mix(0.42, 1.0, rowShadow);
    localAO *= mix(0.38, 1.0, rowShadow);
  } else if (abs(texId - 5.0) < 0.2) {
    float wave = sin(vUV.x * max(vExtra.y, 12.0) * 6.2831);
    N = normalize(N + vec3(wave * 0.18, 0.0, 0.0));
    albedo *= 0.82 + 0.18 * wave;
    localAO *= mix(0.52, 1.0, wave * 0.5 + 0.5);
  }

  // General wet road markings / sidewalks / vehicle wet sheen
  if (uWetness > 0.02 && abs(matType) < 0.2 && N.y > 0.55 && abs(texId - 1.0) > 0.2 && abs(texId - 9.0) > 0.2) {
    if (uIsVehicle > 0.5) {
      rough = mix(rough, 0.07, uWetness * 0.65);
      waterSheen = max(waterSheen, uWetness * 0.35);
    } else if (vWorldPos.y < 0.35) {
      float pN = fbm2(vWorldPos.xz * 0.09);
      float damp = smoothstep(0.40 - uWetness * 0.25, 0.76 - uWetness * 0.2, pN) * uWetness;
      albedo *= mix(1.0, 0.54, damp * 0.85);
      rough = mix(rough, mix(0.28, 0.06, damp), uWetness);
      waterSheen = max(waterSheen, damp * 0.95);
    }
  }

  // === MATERIAL SPECIALIZATION: CHROME vs RUST vs TARP vs GLASS vs ANIMATED FOUNTAIN WATER ===
  if (abs(matType - 1.0) < 0.2) {
    metal = 0.99;
    rough = 0.04;
    albedo = vec3(0.92, 0.95, 0.99);
  } else if (abs(matType - 2.0) < 0.2) {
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
    vec2 wUV = vUV * 18.0;
    float weave = 0.84 + 0.16 * sin(wUV.x * 6.2831) * sin(wUV.y * 6.2831);
    albedo *= weave;
    rough = mix(0.48, 0.16, uWetness * 0.8);
    metal = 0.0;
  } else if (abs(matType - 4.0) < 0.2) {
    rough = 0.024;
    metal = 0.20;
  } else if (abs(matType - 8.0) < 0.2) {
    float nGlowMask = smoothstep(0.10, 0.62, max(uNightFactor, uRain * 0.38));
    vec3 wEnv = sampleEnv(reflect(-V, N), 0.06);
    float isWarmWin = smoothstep(0.35, 0.85, vColor.r * vColor.g);
    vec3 dayGlass = mix(albedo * 0.42, mix(vec3(0.03, 0.08, 0.14), wEnv, 0.65), isWarmWin * 0.85);
    albedo = mix(dayGlass, albedo * 0.75, nGlowMask);
    rough = mix(0.05, 0.12, nGlowMask);
    metal = mix(0.68, 0.18, nGlowMask);
    nightEmit += pow(max(vColor * tintSrgb, vec3(0.001)), vec3(1.15)) * max(emissive, 1.8) * nGlowMask;
  } else if (abs(matType - 9.0) < 0.2) {
    // Bundaran HI Animated Rippling Pool Water + Underwater Night Lights
    vec2 fp = vWorldPos.xz - vec2(110.0, 110.0);
    float rad = length(fp);
    vec2 radDir = rad > 0.01 ? (fp / rad) : vec2(1.0, 0.0);
    float wave1 = sin(rad * 3.4 - uTime * 4.8);
    float wave2 = cos(rad * 6.2 - uTime * 7.2 + sin(atan(fp.y, fp.x) * 6.0));
    float jetRip = sin(length(fp - radDir * 10.5) * 8.0 - uTime * 6.5) * exp(-abs(rad - 10.5) * 0.55);
    vec2 nOff = radDir * (wave1 * 0.14 + wave2 * 0.08 + jetRip * 0.16);
    nOff += vec2(sin(fp.y * 2.5 + uTime * 3.1), cos(fp.x * 2.7 - uTime * 2.8)) * 0.06;
    N = normalize(vec3(nOff.x, 1.0, nOff.y));
    float foamRing = smoothstep(0.85, 0.22, abs(rad - 5.2)) * (0.45 + 0.55 * sin(uTime * 5.0 + atan(fp.y, fp.x) * 8.0))
                   + smoothstep(0.95, 0.25, abs(rad - 11.0)) * (0.45 + 0.55 * cos(uTime * 4.5 + atan(fp.y, fp.x) * 10.0));
    albedo = mix(vec3(0.018, 0.14, 0.175), vec3(0.32, 0.58, 0.62), clamp(foamRing * 0.65, 0.0, 0.85));
    rough = 0.025;
    metal = 0.10;
    waterSheen = 1.65;
    float uplight = exp(-abs(rad - 5.2) * 0.75) * 1.15 + exp(-abs(rad - 11.0) * 0.70) * 0.95;
    float nPoolMask = 0.22 + 0.88 * smoothstep(0.10, 0.60, max(uNightFactor, uRain * 0.35));
    vec3 poolLampCol = mix(vec3(0.12, 0.92, 1.0), vec3(1.0, 0.78, 0.28), 0.5 + 0.5 * sin(uTime * 1.1 + atan(fp.y, fp.x) * 3.0));
    nightEmit += poolLampCol * uplight * nPoolMask;
  }

  if (abs(matType - 6.0) < 0.2) {
    float sa = texture(uTex, vUV).a;
    fragColor = vec4(0.015, 0.016, 0.02, sa * 0.92);
    return;
  }

  if (abs(matType - 5.0) < 0.2 || (emissive > 0.4 && abs(matType - 8.0) > 0.2)) {
    vec3 emCol = pow(max(vColor * tintSrgb, vec3(0.001)), vec3(1.2)) * max(emissive, 1.2);
    if (uHasTex > 0.5) emCol = texture(uTex, vUV).rgb * max(emissive, 1.2);
    fragColor = vec4(emCol, 1.0);
    return;
  }

  // === COOK-TORRANCE PBR + DUAL-LIGHT + RIM + VEHICLE GLASS REFLECTIONS ===
  vec3 F0 = mix(vec3(0.04 + waterSheen * 0.045), albedo, metal);
  if (abs(matType - 4.0) < 0.2) F0 = vec3(0.18);

  vec3 L1 = normalize(uSunDir);
  vec3 L2 = normalize(uFillDir);
  float shadow = calcShadow(vLightPos, N, L1);

  vec3 H1 = normalize(V + L1);
  float NdotL1 = max(dot(N, L1), 0.0);
  float NdotV  = max(dot(N, V), 0.001);
  float NDF1   = DistributionGGX(N, H1, rough);
  float G1     = GeometrySmith(N, V, L1, rough);
  vec3 F1      = fresnelSchlick(max(dot(H1, V), 0.0), F0);
  vec3 spec1   = (NDF1 * G1 * F1) / max(4.0 * NdotV * NdotL1, 0.001);
  vec3 kD1     = (1.0 - F1) * (1.0 - metal);
  vec3 Lo1     = (kD1 * albedo / PI + spec1) * uSunColor * NdotL1 * shadow;

  vec3 H2 = normalize(V + L2);
  float NdotL2 = max(dot(N, L2), 0.0);
  float NDF2   = DistributionGGX(N, H2, rough);
  float G2     = GeometrySmith(N, V, L2, rough);
  vec3 F2      = fresnelSchlick(max(dot(H2, V), 0.0), F0);
  vec3 spec2   = (NDF2 * G2 * F2) / max(4.0 * NdotV * NdotL2, 0.001);
  vec3 kD2     = (1.0 - F2) * (1.0 - metal);
  vec3 Lo2     = (kD2 * albedo / PI + spec2) * uFillColor * NdotL2;

  vec3 hemi = mix(uGroundColor, uSkyColor, N.y * 0.5 + 0.5);
  vec3 R = reflect(-V, N);
  vec3 envRefl = sampleEnv(R, rough);
  vec3 F_env = fresnelSchlick(NdotV, F0);
  vec3 kD_env = (1.0 - F_env) * (1.0 - metal);

  float iblStrength = (abs(matType - 1.0) < 0.2) ? 1.45 : (abs(matType - 4.0) < 0.2 ? 1.72 : mix(0.26, 0.92, metal) + waterSheen);
  vec3 coatAdd = vec3(0.0);
  if (uIsVehicle > 0.5 && abs(matType) < 0.2 && metal < 0.45 && rough < 0.55) {
    float cNDF = DistributionGGX(N, H1, 0.065);
    float cF = 0.045 + 0.955 * pow(clamp(1.0 - max(dot(H1, V), 0.0001), 0.0001, 1.0), 5.0);
    float cFresV = 0.045 + 0.955 * pow(clamp(1.0 - NdotV, 0.0001, 1.0), 5.0);
    coatAdd = vec3(cNDF * cF * 0.22) * uSunColor * NdotL1 * shadow + sampleEnv(R, 0.05) * cFresV * 0.78;
  } else if (abs(matType - 4.0) < 0.2) {
    float gFresV = 0.08 + 0.92 * pow(clamp(1.0 - NdotV, 0.0001, 1.0), 3.6);
    coatAdd = envRefl * gFresV * 0.48 + vec3(DistributionGGX(N, H1, 0.032)) * uSunColor * NdotL1 * shadow * 0.14;
  }
  vec3 ambient = (kD_env * albedo * hemi * 0.72 + envRefl * F_env * iblStrength + coatAdd) * localAO;

  vec3 tarpGlow = vec3(0.0);
  if (abs(matType - 3.0) < 0.2) {
    vec3 H_back = normalize(L1 + N * 0.35);
    float backScatter = pow(clamp(dot(V, -H_back), 0.0, 1.0), 2.0);
    float wrapSun = clamp(dot(-N, L1) * 0.55 + 0.45, 0.0, 1.0);
    float topSun = clamp(L1.y * 1.4 + 0.38, 0.15, 1.0);
    float sunTransmit = (backScatter * 2.4 + wrapSun * 1.05) * topSun * (1.0 - 0.75 * uNightFactor) * (1.0 - 0.55 * uRain);
    tarpGlow = pow(max(vColor, vec3(0.01)), vec3(1.2)) * uSunColor * sunTransmit * 0.95;
    tarpGlow += pow(max(vColor, vec3(0.01)), vec3(1.2)) * vec3(1.0, 0.62, 0.25) * (0.20 + 0.85 * uNightFactor) * max(0.0, -N.y * 0.5 + 0.5);
  }

  float rimPow = pow(max(1.0 - NdotV, 0.0001), uIsVehicle > 0.5 ? 2.6 : 3.5);
  float rimWeight = uIsVehicle > 0.5 ? 0.58 : 0.20;
  vec3 rimTint = mix(uFillColor * 0.95, uSunColor * 0.75, clamp(dot(N, L1) * 0.5 + 0.5, 0.0, 1.0));
  vec3 rimLight = rimTint * rimPow * rimWeight * mix(vec3(0.32), albedo + vec3(0.28), 0.55) * localAO;

  vec3 spotLights = evalSpot(vWorldPos, N, V, uHeadPosL, uHeadDir, uHeadPower, albedo, rough, metal)
                  + evalSpot(vWorldPos, N, V, uHeadPosR, uHeadDir, uHeadPower, albedo, rough, metal);

  if (uCabinPower > 0.01) {
    float cDist = length(vWorldPos - uCabinLightPos);
    if (cDist < 3.2) {
      float cAtt = uCabinPower / (1.0 + 0.7 * cDist * cDist);
      spotLights += albedo * vec3(1.0, 0.88, 0.68) * cAtt * 0.70;
    }
  }

  vec3 skinSSS = isSkinFrag ? albedo * vec3(0.42, 0.14, 0.07) * smoothstep(-0.25, 0.65, dot(N, L1)) * shadow * (1.0 - uRain * 0.6) : vec3(0.0);
  vec3 color = ambient + (Lo1 + Lo2) * mix(0.45, 1.0, localAO) + tarpGlow + rimLight + spotLights + skinSSS + nightEmit;

  // Dynamic Weather Fog (rich monsoon clarity so buildings & vehicles remain razor-sharp HD!)
  float fogNear = mix(220.0, 130.0, uRain * 0.65);
  float fogFar  = mix(650.0, 410.0, uRain * 0.60);
  float fog = smoothstep(fogNear, fogFar, distCam);
  vec3 fogCol = mix(uSkyColor * 0.88, mix(vec3(0.22, 0.27, 0.35), vec3(0.04, 0.055, 0.09), uNightFactor), uRain * 0.65);
  color = mix(color, fogCol, fog * mix(0.70, 0.78, uRain));

  float outAlpha = 1.0;
  if (abs(matType - 4.0) < 0.2) {
    float reflGlint = clamp(dot(spec1 + coatAdd, vec3(0.33)) * 0.12, 0.0, 0.24);
    outAlpha = clamp(mix(0.15, 0.60, pow(max(1.0 - NdotV, 0.0001), 1.95)) + reflGlint, 0.15, 0.78);
  } else if (abs(matType - 7.0) < 0.2) {
    outAlpha = clamp(vExtra.z, 0.0, 0.85);
    color = mix(uSkyColor, vColor, 0.55) * 0.82;
  }
  fragColor = vec4(color, outAlpha);
}`,

  // Instanced 3D Rain Streaks & Ground Ripples (Slender crisp HD droplets)
  RAIN_VERT: `#version 300 es
precision highp float;
uniform mat4 uVP;
uniform vec3 uCamPos;
uniform vec3 uCamTarget;
uniform float uTime;
uniform float uRain;

out vec2 vUV;
out vec3 vWorldPos;
out float vSeed;

float h1(float n) { return fract(sin(n * 127.1 + 311.7) * 43758.5453123); }

void main() {
  int vid = gl_VertexID;
  vec2 quad[6] = vec2[](
    vec2(0.0, 0.0), vec2(1.0, 0.0), vec2(1.0, 1.0),
    vec2(0.0, 0.0), vec2(1.0, 1.0), vec2(0.0, 1.0)
  );
  vec2 q = quad[vid];
  vUV = q;

  float fi = float(gl_InstanceID);
  float r1 = h1(fi);
  float r2 = h1(fi * 1.37 + 19.3);
  float r3 = h1(fi * 2.11 + 73.1);
  vSeed = r1;

  vec3 fDir = normalize(vec3(uCamTarget.x - uCamPos.x, 0.0, uCamTarget.z - uCamPos.z) + vec3(0.0001, 0.0, 0.0));
  vec3 boxC = vec3(uCamPos.x, 8.5, uCamPos.z) + fDir * 13.5;
  vec3 span = vec3(44.0, 19.0, 44.0);
  vec3 vel = vec3(2.0 + sin(uTime * 0.55) * 0.85, -19.5 - r2 * 6.0, 1.0);

  vec3 start = vec3(r1 * span.x, r2 * span.y, r3 * span.z) + vel * uTime;
  vec3 rel = mod(start - (boxC - span * 0.5), span) - span * 0.5;
  vec3 dropPos = boxC + rel;

  float streakLen = 0.58 + r3 * 0.42;
  vec3 dirVel = normalize(vel);
  vec3 toCam = normalize(uCamPos - dropPos);
  vec3 side = normalize(cross(toCam, dirVel));
  float dist = length(uCamPos - dropPos);
  float halfW = 0.0055 + dist * 0.00038;

  vec3 wp = dropPos + dirVel * (q.y * streakLen) + side * ((q.x - 0.5) * 2.0 * halfW);
  vWorldPos = wp;
  gl_Position = uVP * vec4(wp, 1.0);
}`,

  RAIN_FRAG: `#version 300 es
precision highp float;
in vec2 vUV;
in vec3 vWorldPos;
in float vSeed;

uniform vec3 uCamPos;
uniform vec3 uSkyColor;
uniform vec3 uSunColor;
uniform float uNightFactor;
uniform float uRain;
uniform vec3 uHeadPosL;
uniform vec3 uHeadPosR;
uniform vec3 uHeadDir;
uniform float uHeadPower;

out vec4 fragColor;

float headLit(vec3 wp, vec3 lPos) {
  if (uHeadPower <= 0.05) return 0.0;
  vec3 toP = wp - lPos;
  float d = length(toP);
  if (d > 38.0 || d < 0.1) return 0.0;
  float cone = dot(toP / d, normalize(uHeadDir));
  return smoothstep(0.80, 0.96, cone) * uHeadPower / (1.0 + 0.08 * d + 0.01 * d * d);
}

void main() {
  if (vWorldPos.y < 0.04) discard;
  float coreX = exp(-abs(vUV.x - 0.5) * 9.5);
  float taperY = smoothstep(0.0, 0.25, vUV.y) * smoothstep(1.0, 0.45, vUV.y);
  float dist = length(uCamPos - vWorldPos);
  float distFade = (1.0 - smoothstep(16.0, 34.0, dist)) * smoothstep(1.1, 2.6, dist);
  float hl = headLit(vWorldPos, uHeadPosL) + headLit(vWorldPos, uHeadPosR);
  vec3 baseCol = mix(uSkyColor * 1.4 + vec3(0.45, 0.54, 0.66), vec3(0.65, 0.72, 0.82), 0.35);
  baseCol *= (1.0 - 0.65 * uNightFactor);
  baseCol += uSunColor * (0.14 * (1.0 - uNightFactor));
  baseCol += vec3(1.0, 0.94, 0.80) * hl * 1.15;
  float alpha = coreX * taperY * distFade * uRain * (0.24 + 0.20 * fract(vSeed * 3.7) + min(0.32, hl * 0.38));
  if (alpha < 0.01) discard;
  fragColor = vec4(baseCol, alpha);
}`,

  SPLASH_VERT: `#version 300 es
precision highp float;
uniform mat4 uVP;
uniform vec3 uCamPos;
uniform vec3 uCamTarget;
uniform float uTime;

out vec2 vUV;
out float vAge;
out float vDist;
out float vKind;

float h1(float n) { return fract(sin(n * 127.1 + 311.7) * 43758.5453123); }

float onRoadHeight(vec2 p) {
  float dMin = min(
    min(min(abs(p.x + 440.0), abs(p.x + 220.0)), min(abs(p.x), min(abs(p.x - 220.0), abs(p.x - 440.0)))),
    min(min(abs(p.y + 440.0), abs(p.y + 220.0)), min(abs(p.y), min(abs(p.y - 220.0), abs(p.y - 440.0))))
  );
  return dMin < 8.1 ? 0.024 : 0.184;
}

void main() {
  vec2 quad[6] = vec2[](
    vec2(-1.0, -1.0), vec2(1.0, -1.0), vec2(1.0, 1.0),
    vec2(-1.0, -1.0), vec2(1.0, 1.0), vec2(-1.0, 1.0)
  );
  vec2 q = quad[gl_VertexID];
  vUV = q;

  float fi = float(gl_InstanceID);
  float r0 = h1(fi);
  float cycle = floor(uTime * 2.1 + r0 * 17.0);
  vAge = fract(uTime * 2.1 + r0 * 17.0);
  vKind = float(gl_InstanceID % 3 == 2);

  vec3 fDir = normalize(vec3(uCamTarget.x - uCamPos.x, 0.0, uCamTarget.z - uCamPos.z) + vec3(0.0001, 0.0, 0.0));
  vec2 boxC = uCamPos.xz + fDir.xz * 12.0;
  float span = 38.0;
  vec2 seedXZ = vec2(h1(fi * 1.3 + cycle * 0.7), h1(fi * 2.7 + cycle * 1.1)) * span;
  vec2 rel = mod(seedXZ - (boxC - span * 0.5), span) - span * 0.5;
  vec2 xz = boxC + rel;

  float gy = onRoadHeight(xz);
  vec3 wp;
  if (vKind > 0.5) {
    // Vertical bouncing water droplet splash crown
    vec3 center = vec3(xz.x, gy + sin(vAge * 3.14159) * (0.08 + r0 * 0.09), xz.y);
    vec3 toCam = normalize(vec3(uCamPos.x - center.x, 0.0, uCamPos.z - center.z) + vec3(0.0001, 0.0, 0.0));
    vec3 side = vec3(-toCam.z, 0.0, toCam.x);
    float crownW = 0.055 + vAge * 0.08;
    float crownH = 0.065 + (1.0 - vAge) * 0.04;
    wp = center + side * (q.x * crownW) + vec3(0.0, (q.y * 0.5 + 0.5) * crownH, 0.0);
  } else {
    float rad = 0.038 + vAge * 0.16;
    wp = vec3(xz.x + q.x * rad, gy, xz.y + q.y * rad);
  }
  vDist = length(uCamPos - wp);
  gl_Position = uVP * vec4(wp, 1.0);
}`,

  SPLASH_FRAG: `#version 300 es
precision highp float;
in vec2 vUV;
in float vAge;
in float vDist;
in float vKind;

uniform float uRain;
uniform vec3 uSkyColor;
uniform float uNightFactor;

out vec4 fragColor;

void main() {
  float fade = (1.0 - vAge) * (1.0 - smoothstep(11.0, 27.0, vDist)) * uRain;
  float alpha = 0.0;
  if (vKind > 0.5) {
    // Three tiny crown splash droplets arcing upward on impact
    vec2 u = vec2(vUV.x, vUV.y);
    float dL = length(u - vec2(-0.55 - vAge * 0.25, -0.1 + sin(vAge * 3.14) * 0.45));
    float dC = length(u - vec2( 0.0,                 0.2 + sin(vAge * 3.14) * 0.65));
    float dR = length(u - vec2( 0.55 + vAge * 0.25, -0.1 + sin(vAge * 3.14) * 0.45));
    float drops = smoothstep(0.28, 0.05, dL) + smoothstep(0.28, 0.05, dC) + smoothstep(0.28, 0.05, dR);
    alpha = clamp(drops, 0.0, 1.0) * fade * 0.48;
  } else {
    float r = length(vUV);
    float ring = smoothstep(0.18, 0.0, abs(r - 0.74));
    alpha = ring * fade * 0.36;
  }
  if (alpha < 0.01) discard;
  vec3 col = mix(uSkyColor + vec3(0.48), vec3(0.62, 0.74, 0.86), 0.42) * (1.0 - 0.58 * uNightFactor);
  fragColor = vec4(col, alpha);
}`,

  SMOKE_VERT: `#version 300 es
precision highp float;
layout(location=0) in vec4 aInst0; // xyz: worldPos, w: size
layout(location=1) in vec4 aInst1; // x: age(0..1), y: alpha, z: kind(0=exhaust,1=waterSpray), w: seed

uniform mat4 uVP;
uniform vec3 uCamPos;

out vec2 vUV;
out float vAge;
out float vAlpha;
out float vKind;
out float vSeed;

void main() {
  vec2 quad[6] = vec2[](
    vec2(-1.0, -1.0), vec2(1.0, -1.0), vec2(1.0, 1.0),
    vec2(-1.0, -1.0), vec2(1.0, 1.0), vec2(-1.0, 1.0)
  );
  vec2 q = quad[gl_VertexID];
  vUV = q;
  vAge = aInst1.x;
  vAlpha = aInst1.y;
  vKind = aInst1.z;
  vSeed = aInst1.w;

  vec3 center = aInst0.xyz;
  vec3 toCam = normalize(uCamPos - center + vec3(0.0001, 0.0, 0.0));
  vec3 upRef = abs(toCam.y) > 0.94 ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0);
  vec3 right = normalize(cross(upRef, toCam));
  vec3 up = cross(toCam, right);

  float rad = aInst0.w * 0.5;
  vec3 wp = center + right * (q.x * rad) + up * (q.y * rad);
  gl_Position = uVP * vec4(wp, 1.0);
}`,

  SMOKE_FRAG: `#version 300 es
precision highp float;
in vec2 vUV;
in float vAge;
in float vAlpha;
in float vKind;
in float vSeed;

uniform vec3 uSkyColor;
uniform vec3 uSunColor;
uniform float uNightFactor;

out vec4 fragColor;

float hashP(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 34.23);
  return fract(p.x * p.y);
}

float noiseP(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hashP(i), hashP(i + vec2(1.0, 0.0)), f.x),
    mix(hashP(i + vec2(0.0, 1.0)), hashP(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}

void main() {
  float ang = vSeed * 6.28318 + vAge * 1.6;
  mat2 rot = mat2(cos(ang), -sin(ang), sin(ang), cos(ang));
  vec2 ruv = rot * vUV;
  float n1 = noiseP(ruv * 2.4 + vec2(vSeed * 19.0, vAge * 1.8));
  float n2 = noiseP(ruv * 4.8 - vec2(vAge * 2.5, vSeed * 7.0));
  float wisp = n1 * 0.65 + n2 * 0.35;
  vec2 warpUV = vUV + (vec2(n1, n2) - 0.5) * 0.35;
  float rad2 = dot(warpUV, warpUV);
  float soft = exp(-rad2 * 3.6) * smoothstep(1.0, 0.25, sqrt(rad2));

  vec3 lit = (uSkyColor * 0.85 + uSunColor * 0.28 + vec3(0.06)) * (1.0 - 0.55 * uNightFactor);
  vec3 col;
  float alpha;
  if (vKind >= 1.5) {
    // Crisp pressurized fountain water droplets & flying wheel splash drops
    float radD = length(vUV);
    float dropCore = smoothstep(0.88, 0.14, radD);
    vec3 nightFnt = mix(vec3(0.18, 0.92, 1.0), vec3(1.0, 0.86, 0.42), fract(vSeed * 3.7)) * 0.85 * uNightFactor;
    col = mix(vec3(0.74, 0.91, 1.0), vec3(0.98, 1.0, 1.0), dropCore) * (lit * 0.85 + vec3(0.32)) + nightFnt;
    alpha = dropCore * vAlpha * (1.0 - vAge * 0.88);
  } else if (vKind > 0.5) {
    // Tire water spray mist & bright droplets
    float sparkle = smoothstep(0.66, 0.90, n2);
    col = mix(vec3(0.74, 0.85, 0.95), vec3(0.95, 0.98, 1.0), sparkle) * (lit * 0.72 + vec3(0.34));
    alpha = soft * (0.48 + 0.52 * wisp) * vAlpha * (1.0 - vAge);
  } else {
    // Vehicle exhaust puff: warmer dark charcoal-grey near pipe -> cooler light mist as it disperses
    vec3 denseCol = vec3(0.30, 0.31, 0.34);
    vec3 thinCol  = vec3(0.68, 0.72, 0.77);
    col = mix(denseCol, thinCol, smoothstep(0.08, 0.75, vAge)) * (lit * 0.72 + vec3(0.24));
    alpha = soft * (0.52 + 0.48 * wisp) * vAlpha * smoothstep(0.0, 0.14, vAge) * (1.0 - vAge);
  }
  if (alpha < 0.008) discard;
  fragColor = vec4(col, alpha);
}`,

  // Instanced Wind-Swaying Realistic 3D Grass Blades across Parks, Yards & Landmarks
  GRASS_VERT: `#version 300 es
precision highp float;

uniform mat4 uVP;
uniform vec3 uCamPos;
uniform vec3 uCamTarget;
uniform float uTime;
uniform sampler2D uGrassMask;
uniform float uHasGrassMask;

out float vHeight;
out float vSeed;
out float vDist;
out vec3 vWorldPos;

float hashG(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 34.23);
  return fract(p.x * p.y);
}

void main() {
  const float CELL = 0.54;
  const int DIM = 68;
  int id = gl_InstanceID;
  int gx = id % DIM;
  int gz = id / DIM;

  vec2 centerCell = floor(uCamTarget.xz / CELL);
  vec2 cell = centerCell + vec2(float(gx - DIM / 2), float(gz - DIM / 2));

  float r1 = hashG(cell);
  float r2 = hashG(cell + vec2(17.3, 41.9));
  float r3 = hashG(cell + vec2(53.1, 11.7));

  vec2 clumpXZ = (cell + vec2(0.14 + r1 * 0.72, 0.14 + r2 * 0.72)) * CELL;
  float distCam = length(clumpXZ - uCamPos.xz);
  vec2 mUV = (clumpXZ + 460.0) / 920.0;
  float mask = (uHasGrassMask > 0.5) ? texture(uGrassMask, clamp(mUV, 0.001, 0.999)).r : 0.0;

  if (mask < 0.5 || mUV.x <= 0.0 || mUV.x >= 1.0 || mUV.y <= 0.0 || mUV.y >= 1.0 || distCam > 44.0) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    vHeight = 0.0;
    vSeed = 0.0;
    vDist = 999.0;
    vWorldPos = vec3(0.0);
    return;
  }

  // 3 slender diverging blades per grass clump (18 vertices = 6 triangles)
  int bladeIdx = gl_VertexID / 6;
  int lv = gl_VertexID - bladeIdx * 6;
  float side = (lv == 0 || lv == 2 || lv == 3) ? -1.0 : 1.0;
  float tY   = (lv == 0 || lv == 1 || lv == 3) ? 0.0 : 1.0;
  float fBlade = float(bladeIdx);

  float bRand = fract(r3 * (1.7 + fBlade * 2.13) + r1 * 0.67);
  vec2 bladeRoot = clumpXZ + vec2(cos(fBlade * 2.094 + r1 * 6.28), sin(fBlade * 2.094 + r1 * 6.28)) * (0.04 + 0.04 * r2);

  float taper = mix(1.0, 0.08, tY);
  float distFade = 1.0 - smoothstep(30.0, 44.0, distCam);
  float bladeW = (0.020 + 0.014 * bRand) * taper;
  float bladeH = (0.16 + 0.19 * fract(r1 * 5.3 + fBlade * 0.37 + r2)) * distFade;

  float yaw = r3 * 3.14159 + fBlade * 1.0472;
  vec2 latXZ = vec2(cos(yaw), sin(yaw));
  vec2 leanDir = vec2(-latXZ.y, latXZ.x);

  // Natural splay + multi-frequency wind gust swaying tips cleanly
  float splay = (0.045 + 0.045 * bRand) * (tY * tY);
  float gust1 = sin(uTime * 2.40 + bladeRoot.x * 0.25 + bladeRoot.y * 0.19 + bRand * 1.5);
  float gust2 = cos(uTime * 4.30 - bladeRoot.x * 0.52 + bladeRoot.y * 0.56);
  vec2 windXZ = vec2(0.11, 0.075) * (gust1 * 0.72 + gust2 * 0.28) * bladeH * 2.6 * (tY * tY);
  vec2 bendXZ = leanDir * splay + windXZ;

  vec3 wp = vec3(
    bladeRoot.x + latXZ.x * side * bladeW + bendXZ.x,
    0.174 + tY * bladeH - dot(bendXZ, bendXZ) * 0.15,
    bladeRoot.y + latXZ.y * side * bladeW + bendXZ.y
  );

  vHeight = tY;
  vSeed = bRand;
  vDist = distCam;
  vWorldPos = wp;
  gl_Position = uVP * vec4(wp, 1.0);
}`,

  GRASS_FRAG: `#version 300 es
precision highp float;

in float vHeight;
in float vSeed;
in float vDist;
in vec3 vWorldPos;

uniform vec3 uCamPos;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec3 uSkyColor;
uniform vec3 uGroundColor;
uniform float uNightFactor;
uniform float uWetness;

out vec4 fragColor;

void main() {
  if (vDist > 44.0) discard;

  vec3 rootCol = mix(vec3(0.028, 0.078, 0.018), vec3(0.048, 0.105, 0.024), vSeed);
  vec3 tipCol  = mix(vec3(0.095, 0.245, 0.048), vec3(0.185, 0.305, 0.062), fract(vSeed * 4.3));
  vec3 albedo = mix(rootCol, tipCol, smoothstep(0.0, 1.0, vHeight));
  albedo *= mix(1.0, 0.65, uWetness * 0.85);

  float rootAO = mix(0.24, 1.0, smoothstep(0.0, 0.58, vHeight));
  vec3 N = normalize(vec3(0.16 * sin(vSeed * 12.0), 0.92, 0.16 * cos(vSeed * 12.0)));
  vec3 L = normalize(uSunDir);
  vec3 V = normalize(uCamPos - vWorldPos);

  float diff = clamp(dot(N, L) * 0.55 + 0.45, 0.0, 1.0);
  float sss = pow(clamp(dot(V, -L), 0.0, 1.0), 2.5) * vHeight * (1.0 - uNightFactor * 0.75);
  vec3 amb = mix(uGroundColor, uSkyColor, 0.42 + 0.48 * vHeight) * 0.78;
  vec3 col = (albedo * (amb + uSunColor * diff * 0.55) + vec3(0.26, 0.38, 0.07) * sss * uSunColor * 0.42) * rootAO;

  fragColor = vec4(col, 1.0);
}`,

  QUAD_VERT: `#version 300 es
precision highp float;
out vec2 vUV;
void main() {
  vec2 pos = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  vUV = pos;
  gl_Position = vec4(pos * 2.0 - 1.0, 0.0, 1.0);
}`,

  // Pass 3: Clean 0.5x-Res Crevice SSAO ("semua celah jadi gelap") using exact depth texel normals!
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
  float fade = 1.0 - smoothstep(52.0, 125.0, dist);
  if (fade <= 0.01) {
    fragColor = vec4(1.0);
    return;
  }

  vec2 px = 1.0 / vec2(textureSize(uDepthTex, 0));
  vec3 Pl = getViewPos(vUV - vec2(px.x, 0.0));
  vec3 Pr = getViewPos(vUV + vec2(px.x, 0.0));
  vec3 Pd = getViewPos(vUV - vec2(0.0, px.y));
  vec3 Pu = getViewPos(vUV + vec2(0.0, px.y));

  vec3 dX = (abs(Pr.z - P.z) < abs(P.z - Pl.z)) ? (Pr - P) : (P - Pl);
  vec3 dY = (abs(Pu.z - P.z) < abs(P.z - Pd.z)) ? (Pu - P) : (P - Pd);
  vec3 N = normalize(cross(dX, dY));

  float angleOff = hash12(gl_FragCoord.xy) * 6.2831853;
  float occ = 0.0;
  float radius = clamp(0.45 + dist * 0.014, 0.38, 1.38);

  for (int i = 0; i < 12; i++) {
    float fi = float(i);
    float ang = angleOff + fi * 2.3999632;
    float rFrac = (fi + 0.5) / 12.0;
    vec3 dir = normalize(vec3(cos(ang) * sqrt(rFrac), sin(ang) * sqrt(rFrac), 0.32 + 0.55 * rFrac));
    if (dot(dir, N) < 0.0) dir = -dir;

    float sampleRad = radius * (0.20 + 0.80 * rFrac * rFrac);
    vec3 samplePos = P + dir * sampleRad;
    vec4 offset = uProj * vec4(samplePos, 1.0);
    vec2 sampleUV = (offset.xy / offset.w) * 0.5 + 0.5;
    if (sampleUV.x < 0.0 || sampleUV.x > 1.0 || sampleUV.y < 0.0 || sampleUV.y > 1.0) continue;

    vec3 hitPos = getViewPos(sampleUV);
    float dz = hitPos.z - samplePos.z;
    float rangeCheck = smoothstep(0.0, 1.0, radius / max(abs(P.z - hitPos.z), 0.001));
    float bias = 0.036 + dist * 0.0013;
    if (dz > bias) {
      occ += rangeCheck * smoothstep(bias, bias + 0.26, dz);
    }
  }

  float ao = 1.0 - (occ / 12.0) * 1.62 * fade;
  ao = clamp(pow(max(ao, 0.0001), 1.45), 0.14, 1.0);
  fragColor = vec4(ao, ao, ao, 1.0);
}`,

  // Pass 4: Bilateral SSAO + Bloom + ACES Tone Map + Rich Color Punch + Single-Pass FXAA Edge Smoothing (No "pecah" jagged edges!)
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

float fastEdgeLuma(vec3 hdr) {
  vec3 c = acesToneMap(hdr * uExposure);
  return sqrt(clamp(dot(c, vec3(0.299, 0.587, 0.114)), 0.0, 1.0));
}

void main() {
  vec2 texel = 1.0 / uResolution;
  vec3 hdrC = texture(uSceneTex, vUV).rgb;
  float depthCenter = texture(uDepthTex, vUV).r;

  float ao = 1.0;
  if (uUseSSAO > 0.5 && depthCenter < 0.9996) {
    vec2 px = 1.15 / (uResolution * 0.5);
    float sumAO = 0.0;
    float sumW = 0.0;
    for (int dx = -1; dx <= 1; dx++) {
      for (int dy = -1; dy <= 1; dy++) {
        vec2 suv = clamp(vUV + vec2(float(dx), float(dy)) * px, 0.001, 0.999);
        float d = texture(uDepthTex, suv).r;
        float spatialW = (dx == 0 && dy == 0) ? 1.5 : 1.0;
        float w = spatialW * exp(-abs(d - depthCenter) * 2200.0);
        sumAO += texture(uSsaoTex, suv).r * w;
        sumW += w;
      }
    }
    ao = sumAO / max(sumW, 0.0001);
  }

  float lum = dot(hdrC, vec3(0.2126, 0.7152, 0.0722));
  float emissiveProtect = smoothstep(1.4, 3.2, lum);
  float aoScale = mix(ao, 1.0, emissiveProtect * 0.85);
  hdrC *= aoScale;

  vec2 bPx = 2.4 / uResolution;
  vec3 bloom = vec3(0.0);
  vec2 offsets[4] = vec2[](vec2(-1.0, -1.0), vec2(1.0, -1.0), vec2(-1.0, 1.0), vec2(1.0, 1.0));
  for (int i = 0; i < 4; i++) {
    vec3 s = texture(uSceneTex, clamp(vUV + offsets[i] * bPx, 0.001, 0.999)).rgb;
    bloom += max(s - vec3(1.18), vec3(0.0)) * 0.30;
  }
  vec3 bloomAdd = bloom * 0.22;
  hdrC += bloomAdd;

  // Fast single-pow FXAA edge smoothing ("tetap mateng di HD, tidak pecah")
  float lM  = fastEdgeLuma(hdrC);
  float lNW = fastEdgeLuma(texture(uSceneTex, clamp(vUV + vec2(-1.0, -1.0) * texel, 0.001, 0.999)).rgb * ao);
  float lNE = fastEdgeLuma(texture(uSceneTex, clamp(vUV + vec2( 1.0, -1.0) * texel, 0.001, 0.999)).rgb * ao);
  float lSW = fastEdgeLuma(texture(uSceneTex, clamp(vUV + vec2(-1.0,  1.0) * texel, 0.001, 0.999)).rgb * ao);
  float lSE = fastEdgeLuma(texture(uSceneTex, clamp(vUV + vec2( 1.0,  1.0) * texel, 0.001, 0.999)).rgb * ao);
  float lMin = min(lM, min(min(lNW, lNE), min(lSW, lSE)));
  float lMax = max(lM, max(max(lNW, lNE), max(lSW, lSE)));

  vec3 hdrOut = hdrC;
  if (lMax - lMin > max(0.045, lMax * 0.12)) {
    vec2 dir;
    dir.x = -((lNW + lNE) - (lSW + lSE));
    dir.y =  ((lNW + lSW) - (lNE + lSE));
    float dirReduce = max((lNW + lNE + lSW + lSE) * 0.03125, 0.0078125);
    float rcpDirMin = 1.0 / (min(abs(dir.x), abs(dir.y)) + dirReduce);
    dir = clamp(dir * rcpDirMin, vec2(-3.5), vec2(3.5)) * texel;
    vec3 sA = texture(uSceneTex, clamp(vUV + dir * -0.32, 0.001, 0.999)).rgb * aoScale + bloomAdd;
    vec3 sB = texture(uSceneTex, clamp(vUV + dir *  0.32, 0.001, 0.999)).rgb * aoScale + bloomAdd;
    hdrOut = mix(hdrC, 0.5 * (sA + sB), 0.78);
  }

  vec3 mapped = acesToneMap(hdrOut * uExposure);
  vec3 outCol = pow(max(mapped, vec3(0.0001)), vec3(1.0 / 2.2));
  float outLum = dot(outCol, vec3(0.299, 0.587, 0.114));
  outCol = clamp(mix(vec3(outLum), outCol, 1.09), 0.0, 1.0);

  vec2 vc = vUV * 2.0 - 1.0;
  float vig = 1.0 - dot(vc, vc) * 0.06;
  outCol *= clamp(vig, 0.88, 1.0);

  fragColor = vec4(outCol, 1.0);
}`
};
