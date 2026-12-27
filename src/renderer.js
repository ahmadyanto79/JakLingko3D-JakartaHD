// WebGL2 HD Renderer: Shadow Map (PCF), Forward PBR + Chrome/Rust/Tarp/Dual-Light, SSAO Crevice Pass, Bilateral Composite + ACES Tone Map
window.RENDERER = (() => {
  const { mat4Identity, mat4Mul, mat4Perspective, mat4Ortho, mat4LookAt, mat4Invert, mat4FromTRS } = window.M3D;

  function compileShader(gl, type, src) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      console.error('Shader error:', gl.getShaderInfoLog(sh), src.slice(0, 300));
    }
    return sh;
  }

  function createProgram(gl, vsSrc, fsSrc) {
    const p = gl.createProgram();
    gl.attachShader(p, compileShader(gl, gl.VERTEX_SHADER, vsSrc));
    gl.attachShader(p, compileShader(gl, gl.FRAGMENT_SHADER, fsSrc));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      console.error('Program link error:', gl.getProgramInfoLog(p));
    }
    return p;
  }

  function getUniforms(gl, prog, names) {
    const u = {};
    names.forEach(n => { u[n] = gl.getUniformLocation(prog, n); });
    return u;
  }

  function createRenderer(canvas) {
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('WebGL2 tidak didukung oleh browser ini.');

    const floatExt = gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float');
    gl.getExtension('OES_texture_float_linear');
    gl.getExtension('OES_texture_half_float_linear');

    const S = window.SHADERS;
    const shadowProg = createProgram(gl, S.SHADOW_VERT, S.SHADOW_FRAG);
    const skyProg    = createProgram(gl, S.SKY_VERT, S.SKY_FRAG);
    const pbrProg    = createProgram(gl, S.PBR_VERT, S.PBR_FRAG);
    const grassProg  = createProgram(gl, S.GRASS_VERT, S.GRASS_FRAG);
    const rainProg   = createProgram(gl, S.RAIN_VERT, S.RAIN_FRAG);
    const splashProg = createProgram(gl, S.SPLASH_VERT, S.SPLASH_FRAG);
    const smokeProg  = createProgram(gl, S.SMOKE_VERT, S.SMOKE_FRAG);
    const ssaoProg   = createProgram(gl, S.QUAD_VERT, S.SSAO_FRAG);
    const compProg   = createProgram(gl, S.QUAD_VERT, S.COMPOSITE_FRAG);

    const uShadow = getUniforms(gl, shadowProg, ['uModel', 'uLightVP', 'uTime']);
    const uSky    = getUniforms(gl, skyProg, ['uInvVP', 'uCamPos', 'uSunDir', 'uTrueSunDir', 'uMoonDir', 'uSunColor', 'uSkyZenith', 'uSkyHorizon', 'uGroundHaze', 'uTime', 'uNightFactor', 'uRain', 'uWetness']);
    const uPBR    = getUniforms(gl, pbrProg, [
      'uModel', 'uNormalMat', 'uVP', 'uLightVP', 'uTime', 'uShadowMap', 'uTex', 'uHasTex',
      'uCamPos', 'uSunDir', 'uTrueSunDir', 'uMoonDir', 'uSunColor', 'uFillDir', 'uFillColor', 'uSkyColor', 'uGroundColor',
      'uNightFactor', 'uRain', 'uWetness', 'uHeadPosL', 'uHeadPosR', 'uHeadDir', 'uHeadPower', 'uCabinLightPos', 'uCabinPower', 'uIsVehicle',
      'uTint', 'uTint2', 'uSkinTint'
    ]);
    const uGrass  = getUniforms(gl, grassProg, [
      'uVP', 'uCamPos', 'uCamTarget', 'uTime', 'uGrassMask', 'uHasGrassMask',
      'uSunDir', 'uSunColor', 'uSkyColor', 'uGroundColor', 'uNightFactor', 'uWetness'
    ]);
    const uRain   = getUniforms(gl, rainProg, [
      'uVP', 'uCamPos', 'uCamTarget', 'uTime', 'uRain', 'uSkyColor', 'uSunColor', 'uNightFactor',
      'uHeadPosL', 'uHeadPosR', 'uHeadDir', 'uHeadPower'
    ]);
    const uSplash = getUniforms(gl, splashProg, ['uVP', 'uCamPos', 'uCamTarget', 'uTime', 'uRain', 'uSkyColor', 'uNightFactor']);
    const uSmoke  = getUniforms(gl, smokeProg, ['uVP', 'uCamPos', 'uSkyColor', 'uSunColor', 'uNightFactor']);
    const uSSAO   = getUniforms(gl, ssaoProg, ['uDepthTex', 'uInvProj', 'uProj', 'uResolution']);
    const uComp   = getUniforms(gl, compProg, ['uSceneTex', 'uSsaoTex', 'uDepthTex', 'uResolution', 'uExposure', 'uUseSSAO']);

    // Dummy 1x1 white texture
    const whiteTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, whiteTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255]));

    const emptyVAO = gl.createVertexArray();

    // Instanced Exhaust Smoke, Tire Splashes & Fountain Droplet Buffer (up to 640 soft puffs/droplets)
    const MAX_SMOKE = 640;
    const smokeData = new Float32Array(MAX_SMOKE * 8);
    const smokeVAO = gl.createVertexArray();
    const smokeBuf = gl.createBuffer();
    gl.bindVertexArray(smokeVAO);
    gl.bindBuffer(gl.ARRAY_BUFFER, smokeBuf);
    gl.bufferData(gl.ARRAY_BUFFER, smokeData.byteLength, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 32, 0);
    gl.vertexAttribDivisor(0, 1);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, 16);
    gl.vertexAttribDivisor(1, 1);
    gl.bindVertexArray(null);

    // Shadow Map FBO (1536x1536 crisp HD over tight 54m extent)
    const SHADOW_RES = 1536;
    const shadowTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, shadowTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, SHADOW_RES, SHADOW_RES, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    const shadowFBO = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, shadowFBO);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shadowTex, 0);
    gl.drawBuffers([gl.NONE]);
    gl.readBuffer(gl.NONE);

    // Scene HDR/Color + Depth FBO + Fast 0.4x-Res SSAO FBO
    let w = 1280, h = 720;
    let sceneFBO = null, sceneColorTex = null, sceneDepthTex = null;
    let ssaoFBO = null, ssaoTex = null;

    function createTex(internalFmt, width, height, fmt, type, linear = true) {
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, internalFmt, width, height, 0, fmt, type, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, linear ? gl.LINEAR : gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, linear ? gl.LINEAR : gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return t;
    }

    function resize(newW, newH) {
      w = Math.max(320, Math.floor(newW));
      h = Math.max(240, Math.floor(newH));
      if (sceneFBO) {
        gl.deleteFramebuffer(sceneFBO); gl.deleteTexture(sceneColorTex); gl.deleteTexture(sceneDepthTex);
        gl.deleteFramebuffer(ssaoFBO); gl.deleteTexture(ssaoTex);
      }
      const useFloat = Boolean(floatExt);
      sceneColorTex = createTex(useFloat ? gl.RGBA16F : gl.RGBA8, w, h, gl.RGBA, useFloat ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, true);
      sceneDepthTex = createTex(gl.DEPTH_COMPONENT24, w, h, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, false);
      sceneFBO = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, sceneFBO);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, sceneColorTex, 0);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, sceneDepthTex, 0);
      if (useFloat && typeof gl.checkFramebufferStatus === 'function' && gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
        gl.deleteTexture(sceneColorTex);
        sceneColorTex = createTex(gl.RGBA8, w, h, gl.RGBA, gl.UNSIGNED_BYTE, true);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, sceneColorTex, 0);
      }

      const sw = Math.max(160, Math.floor(w * 0.5));
      const sh = Math.max(120, Math.floor(h * 0.5));
      ssaoTex = createTex(gl.RGBA8, sw, sh, gl.RGBA, gl.UNSIGNED_BYTE, true);
      ssaoFBO = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, ssaoFBO);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, ssaoTex, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }

    resize(canvas.width || 1280, canvas.height || 720);

    // Continuous 24h Jakarta Atmosphere Keyframes (Pagi -> Siang -> Sore -> Malam Otomatis!)
    const TIME_KEYFRAMES = [
      {
        h: 0.0, name: 'Malam',
        sunDir: [-0.52, 0.58, -0.62], sunColor: [0.40, 0.54, 0.86],
        fillDir: [0.55, 0.48, 0.60],  fillColor: [0.30, 0.36, 0.54],
        skyZenith: [0.015, 0.032, 0.088], skyHorizon: [0.06, 0.09, 0.16],
        skyAmbient: [0.09, 0.13, 0.22], groundAmbient: [0.055, 0.058, 0.075],
        nightFactor: 0.94, exposure: 1.30
      },
      {
        h: 5.1, name: 'Pagi',
        sunDir: [-0.82, 0.28, 0.38], sunColor: [1.55, 1.02, 0.78],
        fillDir: [0.68, 0.52, -0.42], fillColor: [0.46, 0.60, 0.88],
        skyZenith: [0.08, 0.18, 0.44], skyHorizon: [0.66, 0.48, 0.46],
        skyAmbient: [0.28, 0.32, 0.46], groundAmbient: [0.11, 0.10, 0.11],
        nightFactor: 0.48, exposure: 1.18
      },
      {
        h: 7.4, name: 'Pagi',
        sunDir: [-0.72, 0.46, 0.48], sunColor: [2.72, 2.38, 1.94],
        fillDir: [0.68, 0.50, -0.45], fillColor: [0.80, 1.08, 1.42],
        skyZenith: [0.14, 0.46, 0.90], skyHorizon: [0.78, 0.87, 0.96],
        skyAmbient: [0.48, 0.58, 0.72], groundAmbient: [0.16, 0.15, 0.14],
        nightFactor: 0.0, exposure: 1.04
      },
      {
        h: 12.5, name: 'Siang',
        sunDir: [0.26, 0.89, 0.36], sunColor: [2.84, 2.70, 2.50],
        fillDir: [-0.45, 0.48, -0.65], fillColor: [0.82, 1.02, 1.36],
        skyZenith: [0.10, 0.42, 0.88], skyHorizon: [0.68, 0.82, 0.94],
        skyAmbient: [0.50, 0.62, 0.76], groundAmbient: [0.20, 0.18, 0.16],
        nightFactor: 0.0, exposure: 0.96
      },
      {
        h: 16.6, name: 'Sore',
        sunDir: [0.68, 0.42, 0.58], sunColor: [2.85, 2.18, 1.48],
        fillDir: [-0.65, 0.48, -0.55], fillColor: [0.78, 1.04, 1.42],
        skyZenith: [0.12, 0.36, 0.78], skyHorizon: [0.92, 0.72, 0.56],
        skyAmbient: [0.42, 0.50, 0.64], groundAmbient: [0.16, 0.14, 0.12],
        nightFactor: 0.0, exposure: 1.08
      },
      {
        h: 18.2, name: 'Sore',
        sunDir: [0.84, 0.27, 0.42], sunColor: [2.25, 1.15, 0.58],
        fillDir: [-0.62, 0.50, -0.45], fillColor: [0.54, 0.68, 1.04],
        skyZenith: [0.07, 0.16, 0.38], skyHorizon: [0.84, 0.42, 0.28],
        skyAmbient: [0.28, 0.28, 0.40], groundAmbient: [0.11, 0.09, 0.09],
        nightFactor: 0.42, exposure: 1.18
      },
      {
        h: 19.8, name: 'Malam',
        sunDir: [-0.55, 0.58, -0.60], sunColor: [0.42, 0.56, 0.88],
        fillDir: [0.55, 0.48, 0.60], fillColor: [0.32, 0.38, 0.56],
        skyZenith: [0.02, 0.04, 0.10], skyHorizon: [0.07, 0.10, 0.18],
        skyAmbient: [0.10, 0.14, 0.24], groundAmbient: [0.06, 0.06, 0.08],
        nightFactor: 0.92, exposure: 1.28
      },
      {
        h: 24.0, name: 'Malam',
        sunDir: [-0.52, 0.58, -0.62], sunColor: [0.40, 0.54, 0.86],
        fillDir: [0.55, 0.48, 0.60],  fillColor: [0.30, 0.36, 0.54],
        skyZenith: [0.015, 0.032, 0.088], skyHorizon: [0.06, 0.09, 0.16],
        skyAmbient: [0.09, 0.13, 0.22], groundAmbient: [0.055, 0.058, 0.075],
        nightFactor: 0.94, exposure: 1.30
      }
    ];

    const TIME_PRESETS = [
      TIME_KEYFRAMES[2], // Pagi Jakarta
      TIME_KEYFRAMES[3], // Siang Terik
      TIME_KEYFRAMES[4], // Sore Cerah
      TIME_KEYFRAMES[6]  // Malam Syahdu
    ];

    function mixVec3(a, b, t) {
      return [
        a[0] + (b[0] - a[0]) * t,
        a[1] + (b[1] - a[1]) * t,
        a[2] + (b[2] - a[2]) * t
      ];
    }

    function getPeriodName(clockHour) {
      const h24 = ((clockHour % 24) + 24) % 24;
      if (h24 >= 5.0 && h24 < 10.0) return 'Pagi';
      if (h24 >= 10.0 && h24 < 15.0) return 'Siang';
      if (h24 >= 15.0 && h24 < 18.5) return 'Sore';
      return 'Malam';
    }

    function evalAtmosphere(clockHour, rainLevel = 0) {
      const h24 = ((clockHour % 24) + 24) % 24;
      let a = TIME_KEYFRAMES[0], b = TIME_KEYFRAMES[1];
      for (let i = 0; i < TIME_KEYFRAMES.length - 1; i++) {
        if (h24 >= TIME_KEYFRAMES[i].h && h24 <= TIME_KEYFRAMES[i + 1].h) {
          a = TIME_KEYFRAMES[i];
          b = TIME_KEYFRAMES[i + 1];
          break;
        }
      }
      const span = Math.max(0.001, b.h - a.h);
      const rawT = (h24 - a.h) / span;
      const t = 0.5 - 0.5 * Math.cos(rawT * Math.PI);

      // True Astronomical Sun Trajectory (06:00 Sunrise East -> 12:00 Zenith -> 18:00 Sunset West)
      const sunAngle = ((h24 - 6.0) / 24.0) * Math.PI * 2.0;
      const sxRaw = Math.cos(sunAngle) * 0.97;
      const syRaw = Math.sin(sunAngle);
      const szRaw = 0.22;
      const sdTrueLen = Math.hypot(sxRaw, syRaw, szRaw) || 1;
      const trueSunDir = [sxRaw / sdTrueLen, syRaw / sdTrueLen, szRaw / sdTrueLen];

      // True Lunar Trajectory (18:00 Moonrise East -> 00:00 Zenith -> 06:00 Moonset West)
      const moonAngle = ((h24 - 18.0) / 24.0) * Math.PI * 2.0;
      const mxRaw = Math.cos(moonAngle) * 0.96;
      const myRaw = Math.sin(moonAngle);
      const mzRaw = -0.24;
      const mdLen = Math.hypot(mxRaw, myRaw, mzRaw) || 1;
      const moonDir = [mxRaw / mdLen, myRaw / mdLen, mzRaw / mdLen];

      // Key light / shadow caster blends smoothly from Sun (Day) to Moon (Night)
      const nightBlend = Math.max(0, Math.min(1, (-trueSunDir[1] + 0.08) / 0.18));
      const keyX = trueSunDir[0] * (1 - nightBlend) + moonDir[0] * nightBlend;
      const keyY = Math.max(0.14, trueSunDir[1] * (1 - nightBlend) + moonDir[1] * nightBlend);
      const keyZ = trueSunDir[2] * (1 - nightBlend) + moonDir[2] * nightBlend;
      const kdLen = Math.hypot(keyX, keyY, keyZ) || 1;
      const sunDir = [keyX / kdLen, keyY / kdLen, keyZ / kdLen];

      let fillDir = mixVec3(a.fillDir, b.fillDir, t);
      const fdLen = Math.hypot(fillDir[0], fillDir[1], fillDir[2]) || 1;
      fillDir = [fillDir[0] / fdLen, fillDir[1] / fdLen, fillDir[2] / fdLen];

      const nightFactor = a.nightFactor + (b.nightFactor - a.nightFactor) * t;
      const sunScale = 1.0 - rainLevel * 0.42;
      const rawSun = mixVec3(a.sunColor, b.sunColor, t);
      const sunColor = [rawSun[0] * sunScale, rawSun[1] * sunScale, rawSun[2] * sunScale];

      const rawFill = mixVec3(a.fillColor, b.fillColor, t);
      const rainFill = [0.40 * (1 - nightFactor * 0.58), 0.52 * (1 - nightFactor * 0.52), 0.72 * (1 - nightFactor * 0.42)];
      const fillColor = mixVec3(rawFill, rainFill, rainLevel * 0.52);

      const rawSkyAmb = mixVec3(a.skyAmbient, b.skyAmbient, t);
      const rainSkyAmb = mixVec3([0.24, 0.30, 0.42], [0.06, 0.085, 0.15], nightFactor);
      const skyAmbient = mixVec3(rawSkyAmb, rainSkyAmb, rainLevel * 0.52);

      const exposure = (a.exposure + (b.exposure - a.exposure) * t) + rainLevel * 0.04;

      return {
        name: getPeriodName(h24),
        sunDir,
        trueSunDir,
        moonDir,
        sunColor,
        fillDir,
        fillColor,
        skyZenith: mixVec3(a.skyZenith, b.skyZenith, t),
        skyHorizon: mixVec3(a.skyHorizon, b.skyHorizon, t),
        skyAmbient,
        groundAmbient: mixVec3(a.groundAmbient, b.groundAmbient, t),
        nightFactor,
        exposure
      };
    }

    const proj = mat4Identity();
    const invProj = mat4Identity();
    const view = mat4Identity();
    const vp = mat4Identity();
    const invVP = mat4Identity();
    const lightView = mat4Identity();
    const lightProj = mat4Identity();
    const lightVP = mat4Identity();
    const normalMat = mat4Identity();
    const idMat = mat4Identity();

    function drawMesh(vaoInfo) {
      gl.bindVertexArray(vaoInfo.vao);
      gl.drawElements(gl.TRIANGLES, vaoInfo.count, vaoInfo.indexType, 0);
    }

    function render(scene) {
      const {
        time, camPos, camTarget, fov, timeIdx = 0, clockHour, rainLevel = 0, wetness = 0, qualitySSAO,
        drawCallsOpaque, drawCallsTransparent, shadowCasters, particles = [], grassMaskTex = null,
        headPosL, headPosR, headDir, headPower, cabinPos, cabinPower, focusTarget
      } = scene;

      const tp = (typeof clockHour === 'number' && Number.isFinite(clockHour))
        ? evalAtmosphere(clockHour, rainLevel)
        : evalAtmosphere(TIME_PRESETS[timeIdx % TIME_PRESETS.length].h, rainLevel);

      const sunDir = tp.sunDir;
      const fillDir = tp.fillDir;

      // Compute Camera Matrices
      mat4Perspective(proj, fov, w / h, 0.25, 900.0);
      mat4Invert(invProj, proj);
      mat4LookAt(view, camPos, camTarget, [0, 1, 0]);
      mat4Mul(vp, proj, view);
      mat4Invert(invVP, vp);

      // Compute Texel-Snapped Sun Shadow Ortho Matrix centered on Angkot
      const shadowExtent = 54.0;
      const texelSize = (shadowExtent * 2) / SHADOW_RES;
      const snapX = Math.floor(focusTarget[0] / texelSize) * texelSize;
      const snapZ = Math.floor(focusTarget[2] / texelSize) * texelSize;
      const lEye = [snapX + sunDir[0] * 110, sunDir[1] * 110, snapZ + sunDir[2] * 110];
      mat4LookAt(lightView, lEye, [snapX, 0, snapZ], [0, 1, 0]);
      mat4Ortho(lightProj, -shadowExtent, shadowExtent, -shadowExtent, shadowExtent, 5.0, 250.0);
      mat4Mul(lightVP, lightProj, lightView);

      // === PASS 1: SUN SHADOW DEPTH MAP ===
      gl.bindFramebuffer(gl.FRAMEBUFFER, shadowFBO);
      gl.viewport(0, 0, SHADOW_RES, SHADOW_RES);
      gl.colorMask(false, false, false, false);
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(true);
      gl.enable(gl.CULL_FACE);
      gl.cullFace(gl.BACK);
      gl.clear(gl.DEPTH_BUFFER_BIT);

      gl.useProgram(shadowProg);
      gl.uniformMatrix4fv(uShadow.uLightVP, false, lightVP);
      gl.uniform1f(uShadow.uTime, time);

      for (let i = 0; i < shadowCasters.length; i++) {
        const dc = shadowCasters[i];
        gl.uniformMatrix4fv(uShadow.uModel, false, dc.model || idMat);
        drawMesh(dc.mesh);
      }
      gl.colorMask(true, true, true, true);

      // === PASS 2: FORWARD PBR SCENE PASS ===
      gl.bindFramebuffer(gl.FRAMEBUFFER, sceneFBO);
      gl.viewport(0, 0, w, h);
      gl.clearColor(0, 0, 0, 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

      // Sky Dome
      gl.depthFunc(gl.LEQUAL);
      gl.disable(gl.CULL_FACE);
      gl.useProgram(skyProg);
      gl.uniformMatrix4fv(uSky.uInvVP, false, invVP);
      gl.uniform3fv(uSky.uCamPos, camPos);
      gl.uniform3fv(uSky.uSunDir, sunDir);
      gl.uniform3fv(uSky.uTrueSunDir, tp.trueSunDir);
      gl.uniform3fv(uSky.uMoonDir, tp.moonDir);
      gl.uniform3fv(uSky.uSunColor, tp.sunColor);
      gl.uniform3fv(uSky.uSkyZenith, tp.skyZenith);
      gl.uniform3fv(uSky.uSkyHorizon, tp.skyHorizon);
      gl.uniform3fv(uSky.uGroundHaze, tp.groundAmbient);
      gl.uniform1f(uSky.uTime, time);
      gl.uniform1f(uSky.uNightFactor, tp.nightFactor);
      gl.uniform1f(uSky.uRain, rainLevel);
      gl.uniform1f(uSky.uWetness, wetness);
      gl.bindVertexArray(emptyVAO);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      // Opaque PBR Meshes
      gl.depthFunc(gl.LESS);
      gl.enable(gl.CULL_FACE);
      gl.cullFace(gl.BACK);
      gl.useProgram(pbrProg);
      gl.uniformMatrix4fv(uPBR.uVP, false, vp);
      gl.uniformMatrix4fv(uPBR.uLightVP, false, lightVP);
      gl.uniform1f(uPBR.uTime, time);
      gl.uniform3fv(uPBR.uCamPos, camPos);
      gl.uniform3fv(uPBR.uSunDir, sunDir);
      gl.uniform3fv(uPBR.uTrueSunDir, tp.trueSunDir);
      gl.uniform3fv(uPBR.uMoonDir, tp.moonDir);
      gl.uniform3fv(uPBR.uSunColor, tp.sunColor);
      gl.uniform3fv(uPBR.uFillDir, fillDir);
      gl.uniform3fv(uPBR.uFillColor, tp.fillColor);
      gl.uniform3fv(uPBR.uSkyColor, tp.skyAmbient);
      gl.uniform3fv(uPBR.uGroundColor, tp.groundAmbient);
      gl.uniform1f(uPBR.uNightFactor, tp.nightFactor);
      gl.uniform1f(uPBR.uRain, rainLevel);
      gl.uniform1f(uPBR.uWetness, wetness);
      gl.uniform3fv(uPBR.uHeadPosL, headPosL);
      gl.uniform3fv(uPBR.uHeadPosR, headPosR);
      gl.uniform3fv(uPBR.uHeadDir, headDir);
      gl.uniform1f(uPBR.uHeadPower, headPower);
      gl.uniform3fv(uPBR.uCabinLightPos, cabinPos);
      gl.uniform1f(uPBR.uCabinPower, cabinPower);

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, shadowTex);
      gl.uniform1i(uPBR.uShadowMap, 0);

      const defaultWhite = [1, 1, 1];
      function setNormalMat(m, hasModel) {
        if (hasModel) {
          mat4Invert(normalMat, m);
          const n01 = normalMat[1], n02 = normalMat[2], n12 = normalMat[6];
          normalMat[1] = normalMat[4]; normalMat[4] = n01;
          normalMat[2] = normalMat[8]; normalMat[8] = n02;
          normalMat[6] = normalMat[9]; normalMat[9] = n12;
          normalMat[3] = normalMat[7] = normalMat[11] = normalMat[12] = normalMat[13] = normalMat[14] = 0;
          normalMat[15] = 1;
          gl.uniformMatrix4fv(uPBR.uNormalMat, false, normalMat);
        } else {
          gl.uniformMatrix4fv(uPBR.uNormalMat, false, idMat);
        }
      }

      for (let i = 0; i < drawCallsOpaque.length; i++) {
        const dc = drawCallsOpaque[i];
        const m = dc.model || idMat;
        gl.uniformMatrix4fv(uPBR.uModel, false, m);
        setNormalMat(m, Boolean(dc.model));
        gl.uniform1f(uPBR.uIsVehicle, dc.isVehicle ? 1.0 : 0.0);
        gl.uniform3fv(uPBR.uTint, dc.tint || defaultWhite);
        gl.uniform3fv(uPBR.uTint2, dc.tint2 || defaultWhite);
        gl.uniform3fv(uPBR.uSkinTint, dc.skinTint || defaultWhite);
        if (dc.doubleSided) gl.disable(gl.CULL_FACE); else gl.enable(gl.CULL_FACE);

        gl.activeTexture(gl.TEXTURE1);
        if (dc.tex) {
          gl.bindTexture(gl.TEXTURE_2D, dc.tex);
          gl.uniform1f(uPBR.uHasTex, 1.0);
        } else {
          gl.bindTexture(gl.TEXTURE_2D, whiteTex);
          gl.uniform1f(uPBR.uHasTex, 0.0);
        }
        gl.uniform1i(uPBR.uTex, 1);
        drawMesh(dc.mesh);
      }
      gl.enable(gl.CULL_FACE);

      // Animated 3D Wind-Swaying Grass Blades (Parks, Monas, Bundaran HI, Housing Yards)
      if (grassMaskTex) {
        gl.disable(gl.CULL_FACE);
        gl.bindVertexArray(emptyVAO);
        gl.useProgram(grassProg);
        gl.uniformMatrix4fv(uGrass.uVP, false, vp);
        gl.uniform3fv(uGrass.uCamPos, camPos);
        gl.uniform3fv(uGrass.uCamTarget, camTarget);
        gl.uniform1f(uGrass.uTime, time);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, grassMaskTex);
        gl.uniform1i(uGrass.uGrassMask, 0);
        gl.uniform1f(uGrass.uHasGrassMask, 1.0);
        gl.uniform3fv(uGrass.uSunDir, sunDir);
        gl.uniform3fv(uGrass.uSunColor, tp.sunColor);
        gl.uniform3fv(uGrass.uSkyColor, tp.skyAmbient);
        gl.uniform3fv(uGrass.uGroundColor, tp.groundAmbient);
        gl.uniform1f(uGrass.uNightFactor, tp.nightFactor);
        gl.uniform1f(uGrass.uWetness, wetness);
        gl.drawArraysInstanced(gl.TRIANGLES, 0, 18, 4624);
        gl.bindVertexArray(null);
        gl.enable(gl.CULL_FACE);
      }

      // Transparent / Ground Contact Shadows & Glass Pass
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      for (let i = 0; i < drawCallsTransparent.length; i++) {
        const dc = drawCallsTransparent[i];
        const m = dc.model || idMat;
        gl.uniformMatrix4fv(uPBR.uModel, false, m);
        setNormalMat(m, Boolean(dc.model));
        gl.uniform1f(uPBR.uIsVehicle, dc.isVehicle ? 1.0 : 0.0);
        gl.uniform3fv(uPBR.uTint, dc.tint || defaultWhite);
        gl.uniform3fv(uPBR.uTint2, dc.tint2 || defaultWhite);
        gl.uniform3fv(uPBR.uSkinTint, dc.skinTint || defaultWhite);
        if (dc.doubleSided) gl.disable(gl.CULL_FACE); else gl.enable(gl.CULL_FACE);
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, dc.tex || whiteTex);
        gl.uniform1f(uPBR.uHasTex, dc.tex ? 1.0 : 0.0);
        gl.uniform1i(uPBR.uTex, 1);
        drawMesh(dc.mesh);
      }

      // === PASS 2B: INSTANCED EXHAUST SMOKE, TIRE SPRAY & FALLING RAIN/SPLASHES ===
      if (particles.length > 0) {
        const pCount = Math.min(MAX_SMOKE, particles.length);
        for (let i = 0; i < pCount; i++) {
          const p = particles[i];
          const b = i * 8;
          smokeData[b]     = p.x;
          smokeData[b + 1] = p.y;
          smokeData[b + 2] = p.z;
          smokeData[b + 3] = p.size;
          smokeData[b + 4] = p.age;
          smokeData[b + 5] = p.alpha;
          smokeData[b + 6] = p.kind;
          smokeData[b + 7] = p.seed;
        }
        gl.disable(gl.CULL_FACE);
        gl.bindVertexArray(smokeVAO);
        gl.bindBuffer(gl.ARRAY_BUFFER, smokeBuf);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, smokeData.subarray(0, pCount * 8));
        gl.useProgram(smokeProg);
        gl.uniformMatrix4fv(uSmoke.uVP, false, vp);
        gl.uniform3fv(uSmoke.uCamPos, camPos);
        gl.uniform3fv(uSmoke.uSkyColor, tp.skyAmbient);
        gl.uniform3fv(uSmoke.uSunColor, tp.sunColor);
        gl.uniform1f(uSmoke.uNightFactor, tp.nightFactor);
        gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, pCount);
        gl.bindVertexArray(null);
      }

      if (rainLevel > 0.015) {
        gl.disable(gl.CULL_FACE);
        gl.bindVertexArray(emptyVAO);

        // Ground Splash Rings + Crown Impact Droplets
        gl.useProgram(splashProg);
        gl.uniformMatrix4fv(uSplash.uVP, false, vp);
        gl.uniform3fv(uSplash.uCamPos, camPos);
        gl.uniform3fv(uSplash.uCamTarget, camTarget);
        gl.uniform1f(uSplash.uTime, time);
        gl.uniform1f(uSplash.uRain, rainLevel);
        gl.uniform3fv(uSplash.uSkyColor, tp.skyAmbient);
        gl.uniform1f(uSplash.uNightFactor, tp.nightFactor);
        gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, Math.floor(80 + rainLevel * 560));

        // 3D Falling Rain Streaks catching Headlights
        gl.useProgram(rainProg);
        gl.uniformMatrix4fv(uRain.uVP, false, vp);
        gl.uniform3fv(uRain.uCamPos, camPos);
        gl.uniform3fv(uRain.uCamTarget, camTarget);
        gl.uniform1f(uRain.uTime, time);
        gl.uniform1f(uRain.uRain, rainLevel);
        gl.uniform3fv(uRain.uSkyColor, tp.skyAmbient);
        gl.uniform3fv(uRain.uSunColor, tp.sunColor);
        gl.uniform1f(uRain.uNightFactor, tp.nightFactor);
        gl.uniform3fv(uRain.uHeadPosL, headPosL);
        gl.uniform3fv(uRain.uHeadPosR, headPosR);
        gl.uniform3fv(uRain.uHeadDir, headDir);
        gl.uniform1f(uRain.uHeadPower, headPower);
        gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, Math.floor(180 + rainLevel * 1850));
      }

      gl.depthMask(true);
      gl.disable(gl.BLEND);
      gl.enable(gl.CULL_FACE);

      // === PASS 3: 0.5x-RES SCREEN-SPACE CREVICE AO ("semua celah jadi gelap") ===
      if (qualitySSAO) {
        const sw = Math.max(160, Math.floor(w * 0.5));
        const sh = Math.max(120, Math.floor(h * 0.5));
        gl.bindFramebuffer(gl.FRAMEBUFFER, ssaoFBO);
        gl.viewport(0, 0, sw, sh);
        gl.disable(gl.DEPTH_TEST);
        gl.useProgram(ssaoProg);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, sceneDepthTex);
        gl.uniform1i(uSSAO.uDepthTex, 0);
        gl.uniformMatrix4fv(uSSAO.uInvProj, false, invProj);
        gl.uniformMatrix4fv(uSSAO.uProj, false, proj);
        gl.uniform2f(uSSAO.uResolution, sw, sh);
        gl.bindVertexArray(emptyVAO);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }

      // === PASS 4: BILATERAL COMPOSITE + BLOOM + BALANCED ACES TONE MAPPING ===
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, w, h);
      gl.disable(gl.DEPTH_TEST);
      gl.useProgram(compProg);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, sceneColorTex); gl.uniform1i(uComp.uSceneTex, 0);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, ssaoTex);       gl.uniform1i(uComp.uSsaoTex, 1);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, sceneDepthTex); gl.uniform1i(uComp.uDepthTex, 2);
      gl.uniform2f(uComp.uResolution, w, h);
      gl.uniform1f(uComp.uExposure, tp.exposure);
      gl.uniform1f(uComp.uUseSSAO, qualitySSAO ? 1.0 : 0.0);
      gl.bindVertexArray(emptyVAO);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    return { gl, resize, render, TIME_PRESETS, evalAtmosphere, getPeriodName };
  }

  return { createRenderer };
})();
