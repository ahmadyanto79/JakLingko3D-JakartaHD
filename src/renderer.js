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

    const floatExt = gl.getExtension('EXT_color_buffer_float');
    gl.getExtension('OES_texture_float_linear');

    const S = window.SHADERS;
    const shadowProg = createProgram(gl, S.SHADOW_VERT, S.SHADOW_FRAG);
    const skyProg    = createProgram(gl, S.SKY_VERT, S.SKY_FRAG);
    const pbrProg    = createProgram(gl, S.PBR_VERT, S.PBR_FRAG);
    const ssaoProg   = createProgram(gl, S.QUAD_VERT, S.SSAO_FRAG);
    const compProg   = createProgram(gl, S.QUAD_VERT, S.COMPOSITE_FRAG);

    const uShadow = getUniforms(gl, shadowProg, ['uModel', 'uLightVP', 'uTime']);
    const uSky    = getUniforms(gl, skyProg, ['uInvVP', 'uCamPos', 'uSunDir', 'uSunColor', 'uSkyZenith', 'uSkyHorizon', 'uGroundHaze', 'uTime', 'uNightFactor']);
    const uPBR    = getUniforms(gl, pbrProg, [
      'uModel', 'uNormalMat', 'uVP', 'uLightVP', 'uTime', 'uShadowMap', 'uTex', 'uHasTex',
      'uCamPos', 'uSunDir', 'uSunColor', 'uFillDir', 'uFillColor', 'uSkyColor', 'uGroundColor',
      'uNightFactor', 'uHeadPosL', 'uHeadPosR', 'uHeadDir', 'uHeadPower', 'uCabinLightPos', 'uCabinPower', 'uIsVehicle',
      'uTint', 'uTint2', 'uSkinTint'
    ]);
    const uSSAO   = getUniforms(gl, ssaoProg, ['uDepthTex', 'uInvProj', 'uProj', 'uResolution']);
    const uComp   = getUniforms(gl, compProg, ['uSceneTex', 'uSsaoTex', 'uDepthTex', 'uResolution', 'uExposure', 'uUseSSAO']);

    // Dummy 1x1 white texture
    const whiteTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, whiteTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255]));

    const emptyVAO = gl.createVertexArray();

    // Shadow Map FBO (1536x1536 crisp & fast)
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

      const sw = Math.max(128, Math.floor(w * 0.4));
      const sh = Math.max(96, Math.floor(h * 0.4));
      ssaoTex = createTex(gl.RGBA8, sw, sh, gl.RGBA, gl.UNSIGNED_BYTE, true);
      ssaoFBO = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, ssaoFBO);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, ssaoTex, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }

    resize(canvas.width || 1280, canvas.height || 720);

    // Time-of-Day Presets (Default: Sore Cerah / Golden Afternoon — balanced dual lights, backlit tarps, mirror chrome vs matte rust)
    const TIME_PRESETS = [
      {
        name: 'Sore Cerah',
        sunDir: [0.68, 0.42, 0.58],
        sunColor: [2.85, 2.18, 1.48],
        fillDir: [-0.65, 0.48, -0.55],
        fillColor: [0.78, 1.04, 1.42],
        skyZenith: [0.12, 0.36, 0.78],
        skyHorizon: [0.92, 0.72, 0.56],
        skyAmbient: [0.42, 0.50, 0.64],
        groundAmbient: [0.16, 0.14, 0.12],
        nightFactor: 0.0,
        exposure: 1.08
      },
      {
        name: 'Pagi Jakarta',
        sunDir: [-0.72, 0.46, 0.48],
        sunColor: [2.70, 2.35, 1.92],
        fillDir: [0.68, 0.50, -0.45],
        fillColor: [0.80, 1.08, 1.42],
        skyZenith: [0.14, 0.46, 0.90],
        skyHorizon: [0.76, 0.86, 0.95],
        skyAmbient: [0.48, 0.58, 0.72],
        groundAmbient: [0.16, 0.15, 0.14],
        nightFactor: 0.0,
        exposure: 1.04
      },
      {
        name: 'Siang Terik',
        sunDir: [0.32, 0.88, 0.35],
        sunColor: [2.80, 2.68, 2.48],
        fillDir: [-0.45, 0.48, -0.65],
        fillColor: [0.82, 1.02, 1.36],
        skyZenith: [0.10, 0.42, 0.88],
        skyHorizon: [0.68, 0.82, 0.94],
        skyAmbient: [0.50, 0.62, 0.76],
        groundAmbient: [0.20, 0.18, 0.16],
        nightFactor: 0.0,
        exposure: 0.96
      },
      {
        name: 'Malam Syahdu',
        sunDir: [-0.55, 0.58, -0.60],
        sunColor: [0.42, 0.56, 0.88],
        fillDir: [0.55, 0.48, 0.60],
        fillColor: [0.32, 0.38, 0.56],
        skyZenith: [0.02, 0.04, 0.10],
        skyHorizon: [0.07, 0.10, 0.18],
        skyAmbient: [0.10, 0.14, 0.24],
        groundAmbient: [0.06, 0.06, 0.08],
        nightFactor: 0.92,
        exposure: 1.28
      }
    ];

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
        time, camPos, camTarget, fov, timeIdx, qualitySSAO,
        drawCallsOpaque, drawCallsTransparent, shadowCasters,
        headPosL, headPosR, headDir, headPower, cabinPos, cabinPower, focusTarget
      } = scene;

      const tp = TIME_PRESETS[timeIdx % TIME_PRESETS.length];
      const sdLen = Math.hypot(...tp.sunDir);
      const sunDir = tp.sunDir.map(v => v / sdLen);
      const fdLen = Math.hypot(...tp.fillDir);
      const fillDir = tp.fillDir.map(v => v / fdLen);

      // Compute Camera Matrices
      mat4Perspective(proj, fov, w / h, 0.25, 900.0);
      mat4Invert(invProj, proj);
      mat4LookAt(view, camPos, camTarget, [0, 1, 0]);
      mat4Mul(vp, proj, view);
      mat4Invert(invVP, vp);

      // Compute Texel-Snapped Sun Shadow Ortho Matrix centered on Angkot
      const shadowExtent = 68.0;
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
      gl.uniform3fv(uSky.uSunColor, tp.sunColor);
      gl.uniform3fv(uSky.uSkyZenith, tp.skyZenith);
      gl.uniform3fv(uSky.uSkyHorizon, tp.skyHorizon);
      gl.uniform3fv(uSky.uGroundHaze, tp.groundAmbient);
      gl.uniform1f(uSky.uTime, time);
      gl.uniform1f(uSky.uNightFactor, tp.nightFactor);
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
      gl.uniform3fv(uPBR.uSunColor, tp.sunColor);
      gl.uniform3fv(uPBR.uFillDir, fillDir);
      gl.uniform3fv(uPBR.uFillColor, tp.fillColor);
      gl.uniform3fv(uPBR.uSkyColor, tp.skyAmbient);
      gl.uniform3fv(uPBR.uGroundColor, tp.groundAmbient);
      gl.uniform1f(uPBR.uNightFactor, tp.nightFactor);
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
      gl.depthMask(true);
      gl.disable(gl.BLEND);
      gl.enable(gl.CULL_FACE);

      // === PASS 3: 0.4x-RES SCREEN-SPACE CREVICE AO ("semua celah jadi gelap") ===
      if (qualitySSAO) {
        const sw = Math.max(128, Math.floor(w * 0.4));
        const sh = Math.max(96, Math.floor(h * 0.4));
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

    return { gl, resize, render, TIME_PRESETS };
  }

  return { createRenderer };
})();
