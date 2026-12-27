// Procedural Photorealistic PBR Canvas Textures for Jakarta Buildings, Perumahan, PKL, Foliage, & Angkot
window.TEX = (() => {
  function createGLTex(gl, canvas, repeat = false) {
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    const ext = gl.getExtension('EXT_texture_filter_anisotropic');
    if (ext) {
      const maxAniso = Math.min(8, gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT));
      gl.texParameterf(gl.TEXTURE_2D, ext.TEXTURE_MAX_ANISOTROPY_EXT, maxAniso);
    }
    gl.bindTexture(gl.TEXTURE_2D, null);
    return tex;
  }

  function hash(x, y) {
    const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
    return s - Math.floor(s);
  }

  // 1. Realistic Jakarta Glass & Concrete Curtain Wall Skyscraper Texture (512x512, repeatable)
  function createSkyscraperTex(gl) {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 512;
    const ctx = c.getContext('2d');

    // Architectural precast spandrel concrete base
    ctx.fillStyle = '#333b44';
    ctx.fillRect(0, 0, 512, 512);

    const cols = 8, rows = 4;
    const cw = 512 / cols, ch = 512 / rows;
    for (let r = 0; r < rows; r++) {
      // Concrete floor spandrel band with subtle rain streaks
      const sy = r * ch;
      const spGrad = ctx.createLinearGradient(0, sy, 0, sy + ch * 0.28);
      spGrad.addColorStop(0, '#4a535e');
      spGrad.addColorStop(1, '#2b323a');
      ctx.fillStyle = spGrad;
      ctx.fillRect(0, sy, 512, ch * 0.28);

      for (let col = 0; col < cols; col++) {
        const x = col * cw + 4;
        const y = sy + ch * 0.28 + 3;
        const w = cw - 8;
        const h = ch * 0.72 - 6;

        // Dark anodized mullion recess shadow
        ctx.fillStyle = '#11161c';
        ctx.fillRect(x - 2, y - 2, w + 4, h + 4);

        // Realistic glass pane with sky gradient & interior room depth
        const rnd = hash(col + 3, r * 7 + 1);
        const gGrad = ctx.createLinearGradient(x, y, x, y + h);
        if (rnd > 0.62) {
          // Warm interior office lighting visible behind tinted glass
          gGrad.addColorStop(0, '#4c6578');
          gGrad.addColorStop(0.45, '#596b6e');
          gGrad.addColorStop(1, '#7a6c52');
        } else {
          gGrad.addColorStop(0, '#2a4459');
          gGrad.addColorStop(0.6, '#1c2f3f');
          gGrad.addColorStop(1, '#121e28');
        }
        ctx.fillStyle = gGrad;
        ctx.fillRect(x, y, w, h);

        // Interior venetian blinds / ceiling light strip
        if (rnd > 0.35) {
          ctx.fillStyle = 'rgba(255, 240, 210, 0.14)';
          ctx.fillRect(x + 3, y + 4, w - 6, 4);
        }
        ctx.fillStyle = 'rgba(18, 28, 38, 0.32)';
        const blindH = Math.floor(rnd * h * 0.45);
        for (let by = 0; by < blindH; by += 5) {
          ctx.fillRect(x, y + by, w, 2);
        }
      }
    }
    // Subtle vertical rain-weathering noise
    for (let i = 0; i < 600; i++) {
      const rx = hash(i, 9) * 512;
      const ry = hash(i, 21) * 512;
      ctx.fillStyle = `rgba(15, 20, 25, ${0.04 + hash(i, 4) * 0.08})`;
      ctx.fillRect(rx, ry, 2, 14 + hash(i, 7) * 32);
    }
    return createGLTex(gl, c, true);
  }

  // 2. Realistic Indonesian Stucco Plaster + Natural Batu Alam + Tropical Weathering (512x512)
  function createWallPlasterTex(gl) {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 512;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#ddd8ce';
    ctx.fillRect(0, 0, 512, 512);

    // Fine cement stucco grain & blotchy tropical humidity patina
    for (let i = 0; i < 3200; i++) {
      const x = hash(i, 1) * 512;
      const y = hash(i, 2) * 512;
      const s = 2 + hash(i, 3) * 14;
      const dark = hash(i, 4) > 0.5;
      ctx.fillStyle = dark ? 'rgba(60, 54, 46, 0.045)' : 'rgba(255, 252, 245, 0.05)';
      ctx.fillRect(x, y, s, s);
    }
    // Subtle horizontal concrete form joints
    ctx.fillStyle = 'rgba(40, 38, 34, 0.14)';
    for (let y = 128; y < 512; y += 128) {
      ctx.fillRect(0, y, 512, 2);
    }
    // Damp weathering gradient near bottom/eaves
    const damp = ctx.createLinearGradient(0, 360, 0, 512);
    damp.addColorStop(0, 'rgba(38, 42, 32, 0)');
    damp.addColorStop(1, 'rgba(32, 36, 26, 0.34)');
    ctx.fillStyle = damp;
    ctx.fillRect(0, 360, 512, 152);
    return createGLTex(gl, c, true);
  }

  // 3. Realistic Terracotta Clay Genteng Roof Tiles (512x512, repeatable)
  function createGentengTex(gl) {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 512;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#4a1c0e';
    ctx.fillRect(0, 0, 512, 512);

    const cols = 12, rows = 10;
    const tw = 512 / cols, th = 512 / rows;
    for (let r = 0; r < rows; r++) {
      for (let col = 0; col < cols; col++) {
        const x = col * tw;
        const y = r * th;
        const v = hash(col * 13 + r, r * 7 + col);
        const cr = Math.floor(148 + v * 46);
        const cg = Math.floor(58 + v * 28);
        const cb = Math.floor(30 + v * 16);
        const grad = ctx.createLinearGradient(x, y, x + tw, y);
        grad.addColorStop(0, `rgb(${cr - 38},${cg - 20},${cb - 12})`);
        grad.addColorStop(0.35, `rgb(${cr + 16},${cg + 10},${cb + 6})`);
        grad.addColorStop(0.75, `rgb(${cr},${cg},${cb})`);
        grad.addColorStop(1, `rgb(${cr - 45},${cg - 24},${cb - 14})`);
        ctx.fillStyle = grad;
        ctx.fillRect(x + 1, y + 2, tw - 2, th - 4);

        // Dark shadow lip beneath overlapping tile row!
        ctx.fillStyle = 'rgba(18, 8, 4, 0.55)';
        ctx.fillRect(x, y + th - 5, tw, 5);

        // Occasional weathered moss speck
        if (v > 0.78) {
          ctx.fillStyle = 'rgba(42, 58, 28, 0.32)';
          ctx.fillRect(x + 4, y + 6, tw * 0.4, th * 0.35);
        }
      }
    }
    return createGLTex(gl, c, true);
  }

  // 4. Realistic Jakarta Sidewalk Conblock Paving (512x512, repeatable)
  function createSidewalkTex(gl) {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 512;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#3d3c39'; // dark mortar gaps
    ctx.fillRect(0, 0, 512, 512);

    const cols = 8, rows = 16;
    const pw = 512 / cols, ph = 512 / rows;
    for (let r = 0; r < rows; r++) {
      const offset = (r % 2) * (pw * 0.5);
      for (let col = -1; col <= cols; col++) {
        const x = col * pw + offset;
        const y = r * ph;
        const v = hash(col + r * 3, r + col * 7);
        const shade = Math.floor(118 + v * 36);
        const warm = Math.floor(v * 10);
        ctx.fillStyle = `rgb(${shade + warm}, ${shade + 2}, ${shade - 4})`;
        ctx.fillRect(x + 2, y + 2, pw - 4, ph - 4);
        // Subtle inner bevel highlight
        ctx.fillStyle = 'rgba(255,255,255,0.08)';
        ctx.fillRect(x + 2, y + 2, pw - 4, 2);
      }
    }
    // Dirt & weathered foot-wear specks
    for (let i = 0; i < 900; i++) {
      ctx.fillStyle = `rgba(30, 28, 24, ${0.06 + hash(i, 12) * 0.1})`;
      ctx.fillRect(hash(i, 3) * 512, hash(i, 5) * 512, 4 + hash(i, 8) * 10, 4 + hash(i, 9) * 10);
    }
    return createGLTex(gl, c, true);
  }

  // 5. Realistic Tropical Botanical Leaf Canopy Texture (512x512, repeatable)
  function createFoliageTex(gl) {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 512;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#142b12';
    ctx.fillRect(0, 0, 512, 512);

    // Paint hundreds of overlapping organic leaves with dark inner depth & sunlit outer tips
    for (let i = 0; i < 1400; i++) {
      const lx = hash(i, 1) * 512;
      const ly = hash(i, 2) * 512;
      const ang = hash(i, 3) * Math.PI * 2;
      const rad = 7 + hash(i, 4) * 12;
      const depth = i / 1400;
      const g = Math.floor(42 + depth * 82 + hash(i, 5) * 28);
      const r = Math.floor(22 + depth * 44 + hash(i, 6) * 16);
      const b = Math.floor(14 + depth * 22);
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(ang);
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.beginPath();
      ctx.ellipse(0, 0, rad, rad * 0.52, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    return createGLTex(gl, c, true);
  }

  // 6. Realistic Teak Wood & Brushed Metal for PKL Gerobak & House Doors (512x512)
  function createWoodTex(gl) {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 512;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#5c3a21';
    ctx.fillRect(0, 0, 512, 512);

    for (let p = 0; p < 8; p++) {
      const py = p * 64;
      const v = hash(p, 5);
      ctx.fillStyle = `rgb(${Math.floor(84 + v * 32)}, ${Math.floor(52 + v * 20)}, ${Math.floor(28 + v * 14)})`;
      ctx.fillRect(0, py + 2, 512, 60);
      // Wood grain fibers
      for (let g = 0; g < 18; g++) {
        ctx.fillStyle = `rgba(32, 16, 6, ${0.08 + hash(p * 20 + g, 7) * 0.14})`;
        ctx.fillRect(0, py + 4 + g * 3.1, 512, 1.5);
      }
      // Plank crevice shadow
      ctx.fillStyle = 'rgba(18, 9, 4, 0.72)';
      ctx.fillRect(0, py, 512, 3);
    }
    return createGLTex(gl, c, true);
  }

  // 7. Realistic Natural Stone (Batu Alam) for House Pillars & Pagar (512x512)
  function createStoneTex(gl) {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 512;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#2c2c2a';
    ctx.fillRect(0, 0, 512, 512);

    const rows = 10;
    const rh = 512 / rows;
    for (let r = 0; r < rows; r++) {
      let x = -(hash(r, 1) * 40);
      while (x < 512) {
        const w = 52 + hash(x, r) * 68;
        const v = hash(x + r, r * 11);
        const s = Math.floor(68 + v * 46);
        ctx.fillStyle = `rgb(${s + 4}, ${s + 2}, ${s - 2})`;
        ctx.fillRect(x + 2, r * rh + 2, w - 4, rh - 4);
        ctx.fillStyle = 'rgba(255,255,255,0.06)';
        ctx.fillRect(x + 2, r * rh + 2, w - 4, 2);
        x += w;
      }
    }
    return createGLTex(gl, c, true);
  }

  // 8. JakLingko Mikrotrans Livery Texture (1024x512)
  function createAngkotLivery(gl, style = 'jaklingko') {
    const c = document.createElement('canvas');
    c.width = 1024; c.height = 512;
    const ctx = c.getContext('2d');

    if (style === 'classic') {
      ctx.fillStyle = '#0d6efd';
      ctx.fillRect(0, 0, 1024, 512);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(0, 0, 1024, 150);
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(0, 260, 1024, 24);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(0, 286, 1024, 10);
    } else {
      const bgGrad = ctx.createLinearGradient(0, 0, 0, 512);
      bgGrad.addColorStop(0, '#f8fbff');
      bgGrad.addColorStop(0.55, '#eef5fc');
      bgGrad.addColorStop(1, '#dce9f7');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, 1024, 512);

      ctx.fillStyle = '#0284c7';
      ctx.beginPath();
      ctx.moveTo(0, 315);
      ctx.bezierCurveTo(280, 250, 620, 355, 1024, 265);
      ctx.lineTo(1024, 512); ctx.lineTo(0, 512); ctx.closePath(); ctx.fill();

      ctx.fillStyle = '#0ea5e9';
      ctx.beginPath();
      ctx.moveTo(0, 350);
      ctx.bezierCurveTo(320, 290, 680, 385, 1024, 305);
      ctx.lineTo(1024, 375);
      ctx.bezierCurveTo(660, 420, 310, 340, 0, 395);
      ctx.closePath(); ctx.fill();

      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.moveTo(40, 296);
      ctx.bezierCurveTo(280, 232, 610, 336, 980, 252);
      ctx.lineTo(980, 266);
      ctx.bezierCurveTo(610, 350, 280, 246, 40, 310);
      ctx.closePath(); ctx.fill();

      ctx.fillStyle = '#10b981';
      for (let i = 0; i < 6; i++) ctx.fillRect(720 + i * 28, 224 - i * 4, 18, 12);
    }

    ctx.strokeStyle = 'rgba(12, 18, 28, 0.78)';
    ctx.lineWidth = 4;
    [250, 560, 880].forEach(x => { ctx.beginPath(); ctx.moveTo(x, 45); ctx.lineTo(x, 470); ctx.stroke(); });
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(20, 215); ctx.lineTo(1000, 215); ctx.stroke();
    ctx.fillStyle = '#111827'; ctx.fillRect(560, 212, 340, 8);

    ctx.fillStyle = style === 'classic' ? '#ffffff' : '#0369a1';
    ctx.font = 'bold 42px system-ui, sans-serif';
    ctx.fillText(style === 'classic' ? 'MIKROLET JAKARTA' : 'JAKLINGKO', 310, 200);
    ctx.fillStyle = style === 'classic' ? '#fde047' : '#0f172a';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText(style === 'classic' ? 'ANGKUTAN UMUM RESMI' : 'MIKROTRANS  •  RP 0 TAP KARTU', 312, 238);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.fillText('TRANSJAKARTA FEEDER  |  AC  •  CCTV  •  GPS', 72, 435);

    ctx.fillStyle = '#cbd5e1'; ctx.fillRect(805, 315, 42, 34);
    ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 3; ctx.strokeRect(805, 315, 42, 34);
    ctx.fillStyle = '#0f172a';
    for (let i = 0; i < 5; i++) ctx.fillRect(910, 290 + i * 11, 56, 5);

    const grime = ctx.createLinearGradient(0, 440, 0, 512);
    grime.addColorStop(0, 'rgba(35, 30, 24, 0)');
    grime.addColorStop(1, 'rgba(35, 30, 24, 0.36)');
    ctx.fillStyle = grime; ctx.fillRect(0, 440, 1024, 72);
    return createGLTex(gl, c, false);
  }

  function createLedBoard(gl) {
    const canvas = document.createElement('canvas');
    canvas.width = 512; canvas.height = 128;
    const tex = createGLTex(gl, canvas, false);
    return { canvas, tex };
  }

  function updateLedBoard(gl, board, route) {
    const { canvas, tex } = board;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#060a10'; ctx.fillRect(0, 0, 512, 128);
    ctx.fillStyle = 'rgba(20, 40, 60, 0.35)';
    for (let x = 0; x < 512; x += 8) ctx.fillRect(x, 0, 1, 128);

    ctx.fillStyle = '#00d2ff'; ctx.fillRect(10, 12, 148, 104);
    ctx.fillStyle = '#04121f'; ctx.font = '900 36px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(route.code, 84, 65);

    ctx.fillStyle = '#ffb703'; ctx.textAlign = 'left'; ctx.font = 'bold 26px system-ui, sans-serif';
    const parts = route.name.split('–').map(s => s.trim());
    ctx.fillText(parts[0] || route.name, 174, 44);
    ctx.fillStyle = '#fff3b0'; ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText('→ ' + (parts[1] || 'JAKARTA'), 174, 88);

    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.bindTexture(gl.TEXTURE_2D, null);
  }

  // 9. Realistic Weathered Indonesian PKL Warung Banner Texture (512x160)
  function createWarungBannerTex(gl) {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 160;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#f2c12e'; ctx.fillRect(0, 0, 512, 160);
    ctx.fillStyle = '#b91c1c'; ctx.fillRect(0, 0, 512, 42);
    ctx.fillStyle = '#15803d'; ctx.fillRect(0, 122, 512, 38);

    // Subtle fabric fold shadows & street dust
    for (let x = 0; x < 512; x += 64) {
      const f = ctx.createLinearGradient(x, 0, x + 64, 0);
      f.addColorStop(0, 'rgba(0,0,0,0.12)');
      f.addColorStop(0.5, 'rgba(255,255,255,0.06)');
      f.addColorStop(1, 'rgba(0,0,0,0.12)');
      ctx.fillStyle = f; ctx.fillRect(x, 0, 64, 160);
    }

    // Illustrated catfish / chicken silhouette badge on left
    ctx.fillStyle = '#7c2d12';
    ctx.beginPath(); ctx.ellipse(54, 82, 34, 16, -0.15, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fed7aa';
    ctx.font = '900 13px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('KHAS', 54, 86);

    ctx.fillStyle = '#fffbeb';
    ctx.font = '900 22px system-ui, sans-serif';
    ctx.fillText('WARUNG LAMONGAN MAS JOKO', 268, 28);
    ctx.fillStyle = '#991b1b';
    ctx.font = '900 26px system-ui, sans-serif';
    ctx.fillText('PECEL LELE • AYAM • SOTO', 286, 90);
    ctx.fillStyle = '#fef08a';
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.fillText('NASI UDUK  •  BEBEK GORENG  •  ES TEH', 256, 146);

    // Bottom road dust & corner tie grommets
    const dust = ctx.createLinearGradient(0, 120, 0, 160);
    dust.addColorStop(0, 'rgba(30,22,14,0)');
    dust.addColorStop(1, 'rgba(30,22,14,0.28)');
    ctx.fillStyle = dust; ctx.fillRect(0, 120, 512, 40);
    return createGLTex(gl, c, false);
  }

  function createPlateTex(gl) {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 64;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#eab308'; ctx.fillRect(0, 0, 256, 64);
    ctx.strokeStyle = '#111827'; ctx.lineWidth = 5; ctx.strokeRect(4, 4, 248, 56);
    ctx.fillStyle = '#0f172a'; ctx.font = '900 30px monospace'; ctx.textAlign = 'center';
    ctx.fillText('B 1842 WTX', 128, 38);
    ctx.font = 'bold 12px monospace';
    ctx.fillText('08 • 28', 128, 55);
    return createGLTex(gl, c, false);
  }

  function createContactShadowTex(gl) {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 256, 256);
    const g = ctx.createRadialGradient(128, 128, 22, 128, 128, 124);
    g.addColorStop(0, 'rgba(0, 0, 0, 0.90)');
    g.addColorStop(0.55, 'rgba(0, 0, 0, 0.58)');
    g.addColorStop(0.85, 'rgba(0, 0, 0, 0.18)');
    g.addColorStop(1, 'rgba(0, 0, 0, 0.0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 256, 256);
    return createGLTex(gl, c, false);
  }

  return {
    createSkyscraperTex, createWallPlasterTex, createGentengTex, createSidewalkTex,
    createFoliageTex, createWoodTex, createStoneTex,
    createAngkotLivery, createLedBoard, updateLedBoard,
    createWarungBannerTex, createPlateTex, createContactShadowTex
  };
})();
