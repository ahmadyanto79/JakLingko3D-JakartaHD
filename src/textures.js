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

  // 1. High-Res 1024x1024 Jakarta Glass & Concrete Curtain Wall Skyscraper Texture
  function createSkyscraperTex(gl) {
    const S = 1024;
    const c = document.createElement('canvas');
    c.width = S; c.height = S;
    const ctx = c.getContext('2d');

    ctx.fillStyle = '#333b44';
    ctx.fillRect(0, 0, S, S);
    for (let i = 0; i < 4800; i++) {
      ctx.fillStyle = hash(i, 17) > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(10,14,18,0.05)';
      ctx.fillRect(hash(i, 18) * S, hash(i, 19) * S, 3, 3);
    }

    const cols = 8, rows = 4;
    const cw = S / cols, ch = S / rows;
    for (let r = 0; r < rows; r++) {
      const sy = r * ch;
      const spGrad = ctx.createLinearGradient(0, sy, 0, sy + ch * 0.28);
      spGrad.addColorStop(0, '#545f6c');
      spGrad.addColorStop(0.5, '#3b434e');
      spGrad.addColorStop(1, '#262d35');
      ctx.fillStyle = spGrad;
      ctx.fillRect(0, sy, S, ch * 0.28);

      // Architectural spandrel drip-edge reveal & louver ribs
      ctx.fillStyle = 'rgba(12, 16, 20, 0.45)';
      ctx.fillRect(0, sy + ch * 0.26, S, 4);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.fillRect(0, sy + 2, S, 2);

      for (let col = 0; col < cols; col++) {
        const x = col * cw + 8;
        const y = sy + ch * 0.28 + 6;
        const w = cw - 16;
        const h = ch * 0.72 - 12;

        // Deep anodized aluminum frame & recessed sill shadow
        ctx.fillStyle = '#0e1319';
        ctx.fillRect(x - 4, y - 4, w + 8, h + 8);
        ctx.fillStyle = '#606d7c';
        ctx.fillRect(x - 2, y + h, w + 4, 3);

        // Realistic glass pane with sky gradient & interior office ceiling/blinds depth
        const rnd = hash(col + 3, r * 7 + 1);
        const gGrad = ctx.createLinearGradient(x, y, x, y + h);
        if (rnd > 0.62) {
          gGrad.addColorStop(0, '#4f6d84');
          gGrad.addColorStop(0.45, '#5a727a');
          gGrad.addColorStop(1, '#7a6c52');
        } else {
          gGrad.addColorStop(0, '#2a4a66');
          gGrad.addColorStop(0.55, '#1b3144');
          gGrad.addColorStop(1, '#101d28');
        }
        ctx.fillStyle = gGrad;
        ctx.fillRect(x, y, w, h);

        // Diagonal specular reflection glint across double-pane glass
        const glint = ctx.createLinearGradient(x, y, x + w, y + h * 0.7);
        glint.addColorStop(0, 'rgba(190, 225, 255, 0.14)');
        glint.addColorStop(0.45, 'rgba(190, 225, 255, 0.02)');
        glint.addColorStop(1, 'rgba(0, 0, 0, 0.10)');
        ctx.fillStyle = glint;
        ctx.fillRect(x, y, w, h);

        // Vertical transom mullion + ceiling fluorescent tube strip
        ctx.fillStyle = 'rgba(15, 22, 30, 0.45)';
        ctx.fillRect(x + w * 0.5 - 2, y, 4, h);
        if (rnd > 0.35) {
          ctx.fillStyle = 'rgba(255, 244, 214, 0.18)';
          ctx.fillRect(x + 6, y + 7, w - 12, 6);
        }
        ctx.fillStyle = 'rgba(16, 26, 36, 0.34)';
        const blindH = Math.floor(rnd * h * 0.45);
        for (let by = 0; by < blindH; by += 7) {
          ctx.fillRect(x, y + by, w, 3);
        }
      }
    }
    for (let i = 0; i < 1200; i++) {
      const rx = hash(i, 9) * S;
      const ry = hash(i, 21) * S;
      ctx.fillStyle = `rgba(15, 20, 25, ${0.03 + hash(i, 4) * 0.07})`;
      ctx.fillRect(rx, ry, 2, 16 + hash(i, 7) * 44);
    }
    return createGLTex(gl, c, true);
  }

  // 2. High-Res 1024x1024 Indonesian Stucco Plaster + Architectural Reveals + Weathering
  function createWallPlasterTex(gl) {
    const S = 1024;
    const c = document.createElement('canvas');
    c.width = S; c.height = S;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#ddd8ce';
    ctx.fillRect(0, 0, S, S);

    // Multi-scale mineral stucco grain & subtle blotchy patina
    for (let i = 0; i < 9500; i++) {
      const x = hash(i, 1) * S;
      const y = hash(i, 2) * S;
      const s = 2 + hash(i, 3) * 18;
      const dark = hash(i, 4) > 0.5;
      ctx.fillStyle = dark ? 'rgba(54, 48, 40, 0.045)' : 'rgba(255, 252, 245, 0.05)';
      ctx.fillRect(x, y, s, s);
    }
    // Fine plaster hairline micro-cracks & concrete form joints
    ctx.fillStyle = 'rgba(34, 32, 28, 0.22)';
    for (let y = 256; y < S; y += 256) {
      ctx.fillRect(0, y, S, 3);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.fillRect(0, y + 3, S, 2);
      ctx.fillStyle = 'rgba(34, 32, 28, 0.22)';
    }
    ctx.fillStyle = 'rgba(42, 38, 34, 0.10)';
    for (let x = 256; x < S; x += 256) {
      ctx.fillRect(x, 0, 2, S);
    }
    const damp = ctx.createLinearGradient(0, 720, 0, S);
    damp.addColorStop(0, 'rgba(38, 42, 32, 0)');
    damp.addColorStop(1, 'rgba(30, 34, 24, 0.36)');
    ctx.fillStyle = damp;
    ctx.fillRect(0, 720, S, S - 720);
    return createGLTex(gl, c, true);
  }

  // 3. High-Res 1024x1024 Terracotta Clay Genteng Roof Tiles
  function createGentengTex(gl) {
    const S = 1024;
    const c = document.createElement('canvas');
    c.width = S; c.height = S;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#4a1c0e';
    ctx.fillRect(0, 0, S, S);

    const cols = 12, rows = 10;
    const tw = S / cols, th = S / rows;
    for (let r = 0; r < rows; r++) {
      for (let col = 0; col < cols; col++) {
        const x = col * tw;
        const y = r * th;
        const v = hash(col * 13 + r, r * 7 + col);
        const cr = Math.floor(148 + v * 46);
        const cg = Math.floor(58 + v * 28);
        const cb = Math.floor(30 + v * 16);
        const grad = ctx.createLinearGradient(x, y, x + tw, y);
        grad.addColorStop(0, `rgb(${cr - 40},${cg - 22},${cb - 12})`);
        grad.addColorStop(0.35, `rgb(${cr + 18},${cg + 12},${cb + 8})`);
        grad.addColorStop(0.75, `rgb(${cr},${cg},${cb})`);
        grad.addColorStop(1, `rgb(${cr - 46},${cg - 24},${cb - 14})`);
        ctx.fillStyle = grad;
        ctx.fillRect(x + 2, y + 3, tw - 4, th - 6);

        ctx.fillStyle = 'rgba(16, 7, 3, 0.58)';
        ctx.fillRect(x, y + th - 8, tw, 8);
        ctx.fillStyle = 'rgba(255, 220, 190, 0.10)';
        ctx.fillRect(x + 4, y + 4, tw * 0.35, 3);

        if (v > 0.78) {
          ctx.fillStyle = 'rgba(42, 58, 28, 0.34)';
          ctx.fillRect(x + 8, y + 12, tw * 0.4, th * 0.35);
        }
      }
    }
    return createGLTex(gl, c, true);
  }

  // 4. High-Res 1024x1024 Jakarta Sidewalk Conblock Paving
  function createSidewalkTex(gl) {
    const S = 1024;
    const c = document.createElement('canvas');
    c.width = S; c.height = S;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#363532';
    ctx.fillRect(0, 0, S, S);

    const cols = 8, rows = 16;
    const pw = S / cols, ph = S / rows;
    for (let r = 0; r < rows; r++) {
      const offset = (r % 2) * (pw * 0.5);
      for (let col = -1; col <= cols; col++) {
        const x = col * pw + offset;
        const y = r * ph;
        const v = hash(col + r * 3, r + col * 7);
        const shade = Math.floor(118 + v * 36);
        const warm = Math.floor(v * 10);
        ctx.fillStyle = `rgb(${shade + warm}, ${shade + 2}, ${shade - 4})`;
        ctx.fillRect(x + 3, y + 3, pw - 6, ph - 6);
        ctx.fillStyle = 'rgba(255,255,255,0.12)';
        ctx.fillRect(x + 3, y + 3, pw - 6, 3);
        ctx.fillStyle = 'rgba(18,16,14,0.18)';
        ctx.fillRect(x + 3, y + ph - 6, pw - 6, 3);
      }
    }
    for (let i = 0; i < 2400; i++) {
      ctx.fillStyle = `rgba(30, 28, 24, ${0.05 + hash(i, 12) * 0.09})`;
      ctx.fillRect(hash(i, 3) * S, hash(i, 5) * S, 4 + hash(i, 8) * 14, 4 + hash(i, 9) * 14);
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
      for (let g = 0; g < 18; g++) {
        ctx.fillStyle = `rgba(32, 16, 6, ${0.08 + hash(p * 20 + g, 7) * 0.14})`;
        ctx.fillRect(0, py + 4 + g * 3.1, 512, 1.5);
      }
      ctx.fillStyle = 'rgba(18, 9, 4, 0.72)';
      ctx.fillRect(0, py, 512, 3);
    }
    return createGLTex(gl, c, true);
  }

  // 7. High-Res 1024x1024 Natural Stone (Batu Alam) for House Pillars & Pagar
  function createStoneTex(gl) {
    const S = 1024;
    const c = document.createElement('canvas');
    c.width = S; c.height = S;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#282826';
    ctx.fillRect(0, 0, S, S);

    const rows = 12;
    const rh = S / rows;
    for (let r = 0; r < rows; r++) {
      let x = -(hash(r, 1) * 70);
      while (x < S) {
        const w = 96 + hash(x, r) * 124;
        const v = hash(x + r, r * 11);
        const s = Math.floor(68 + v * 48);
        ctx.fillStyle = `rgb(${s + 4}, ${s + 2}, ${s - 2})`;
        ctx.fillRect(x + 3, r * rh + 3, w - 6, rh - 6);
        ctx.fillStyle = 'rgba(255,255,255,0.09)';
        ctx.fillRect(x + 3, r * rh + 3, w - 6, 3);
        ctx.fillStyle = 'rgba(14,14,12,0.22)';
        ctx.fillRect(x + 3, (r + 1) * rh - 6, w - 6, 3);
        for (let k = 0; k < 28; k++) {
          ctx.fillStyle = hash(k, x + r) > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.08)';
          ctx.fillRect(x + 6 + hash(k, 3) * (w - 14), r * rh + 6 + hash(k, 5) * (rh - 14), 5, 4);
        }
        x += w;
      }
    }
    return createGLTex(gl, c, true);
  }

  // 8. JakLingko Mikrotrans Toyota HiAce Livery Texture (1024x1024: Top=SideWrap, BL=FrontHood/Fascia, BR=RearTailgate)
  function createAngkotLivery(gl, style = 'jaklingko') {
    const c = document.createElement('canvas');
    c.width = 1024; c.height = 1024;
    const ctx = c.getContext('2d');
    const isClassic = style === 'classic';

    function drawJakLogo(cx, cy, scale = 1.0, lightMode = false) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(scale, scale);
      // Iconic stylized Mikrotrans multi-ribbon swoosh mark
      const ribbons = [
        { col: '#0284c7', y: -12, w: 34 },
        { col: '#0ea5e9', y: 0,   w: 42 },
        { col: '#f97316', y: 12,  w: 28 }
      ];
      ribbons.forEach((rb, i) => {
        ctx.fillStyle = rb.col;
        ctx.beginPath();
        ctx.roundRect ? ctx.roundRect(-195, rb.y - 5, rb.w, 8, 4) : ctx.fillRect(-195, rb.y - 5, rb.w, 8);
        ctx.fill();
      });
      ctx.fillStyle = lightMode ? '#ffffff' : '#0369a1';
      ctx.font = '900 48px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(isClassic ? 'MIKROLET JAKARTA' : 'JakLingko', -144, -2);
      ctx.fillStyle = lightMode ? '#fde047' : '#0f172a';
      ctx.font = 'bold 17px system-ui, sans-serif';
      ctx.fillText(isClassic ? 'ANGKUTAN UMUM RESMI DKI' : 'MIKROTRANS  •  RP 0 TAP KARTU', -142, 28);
      ctx.restore();
    }

    // === ZONE A: SIDE PANELS (y: 0..512, u: 0..1, v: 0.0..0.5) ===
    // Pearl White upper body + rich Deep Sky/Ocean Blue bottom skirt!
    const topGrad = ctx.createLinearGradient(0, 0, 0, 260);
    topGrad.addColorStop(0, isClassic ? '#0ea5e9' : '#ffffff');
    topGrad.addColorStop(1, isClassic ? '#0284c7' : '#eff6fc');
    ctx.fillStyle = topGrad;
    ctx.fillRect(0, 0, 1024, 262);

    const botGrad = ctx.createLinearGradient(0, 250, 0, 512);
    botGrad.addColorStop(0, isClassic ? '#0284c7' : '#0284c7');
    botGrad.addColorStop(0.55, '#0369a1');
    botGrad.addColorStop(1, '#074978');
    ctx.fillStyle = botGrad;
    ctx.fillRect(0, 252, 1024, 260);

    // Sweeping JakLingko side wave + crisp orange/aqua belt stripe
    ctx.fillStyle = isClassic ? '#dc2626' : '#f97316';
    ctx.beginPath();
    ctx.moveTo(0, 246);
    ctx.bezierCurveTo(260, 224, 660, 272, 1024, 236);
    ctx.lineTo(1024, 252);
    ctx.bezierCurveTo(660, 288, 260, 240, 0, 262);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = isClassic ? '#facc15' : '#38bdf8';
    ctx.beginPath();
    ctx.moveTo(0, 262);
    ctx.bezierCurveTo(260, 240, 660, 288, 1024, 252);
    ctx.lineTo(1024, 274);
    ctx.bezierCurveTo(660, 310, 260, 262, 0, 284);
    ctx.closePath();
    ctx.fill();

    // Subtle HiAce sliding door & body panel shutlines + fuel cap & side vents
    ctx.strokeStyle = 'rgba(10, 20, 34, 0.58)';
    ctx.lineWidth = 4;
    [245, 650, 910].forEach(px => {
      ctx.beginPath(); ctx.moveTo(px, 24); ctx.lineTo(px, 488); ctx.stroke();
    });
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(262, 232, 378, 7); // sliding rail channel trim
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(830, 318, 44, 34);
    ctx.strokeRect(830, 318, 44, 34);

    // Side JakLingko Branding clearly readable on white side band + fleet footer on blue bottom
    drawJakLogo(515, 138, 1.05, isClassic);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('TRANSJAKARTA FEEDER  |  AC  •  CCTV  •  GPS', 512, 412);

    // Road dust/weathering gradient along bottom rocker edge
    const sideGrime = ctx.createLinearGradient(0, 445, 0, 512);
    sideGrime.addColorStop(0, 'rgba(20, 24, 30, 0)');
    sideGrime.addColorStop(1, 'rgba(20, 24, 30, 0.34)');
    ctx.fillStyle = sideGrime;
    ctx.fillRect(0, 445, 1024, 67);

    // === ZONE B: FRONT HIACE SEMI-BONNET HOOD & FASCIA (x: 0..512, y: 512..1024, u: 0..0.5, v: 0.5..1.0) ===
    ctx.fillStyle = isClassic ? '#0ea5e9' : '#f8fbff';
    ctx.fillRect(0, 512, 512, 260); // White Upper Hood & Nose
    const frontBot = ctx.createLinearGradient(0, 772, 0, 1024);
    frontBot.addColorStop(0, '#0284c7');
    frontBot.addColorStop(1, '#074978');
    ctx.fillStyle = frontBot;
    ctx.fillRect(0, 772, 512, 252); // Blue Lower Bumper Fascia
    ctx.fillStyle = isClassic ? '#facc15' : '#f97316';
    ctx.fillRect(0, 760, 512, 14);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(0, 774, 512, 10);
    // Bold Centered "JakLingko" Logo right on Front HiAce Hood!
    ctx.save();
    ctx.fillStyle = isClassic ? '#ffffff' : '#0369a1';
    ctx.font = '900 58px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(isClassic ? 'MIKROLET' : 'JakLingko', 256, 636);
    ctx.fillStyle = isClassic ? '#fde047' : '#0f172a';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText('MIKROTRANS JAKARTA', 256, 692);
    ctx.restore();

    // === ZONE C: REAR TAILGATE (x: 512..1024, y: 512..1024, u: 0.5..1.0, v: 0.5..1.0) ===
    ctx.fillStyle = isClassic ? '#0ea5e9' : '#f8fbff';
    ctx.fillRect(512, 512, 512, 255); // White Upper Tailgate
    ctx.fillStyle = frontBot;
    ctx.fillRect(512, 767, 512, 257); // Blue Lower Rear Gate & Bumper
    ctx.fillStyle = isClassic ? '#dc2626' : '#f97316';
    ctx.fillRect(512, 755, 512, 14);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(512, 769, 512, 10);
    ctx.fillStyle = isClassic ? '#ffffff' : '#0369a1';
    ctx.font = '900 48px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(isClassic ? 'MIKROLET' : 'JakLingko', 768, 630);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText('UTAMAKAN KESELAMATAN', 768, 868);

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

  // 10. Realistic Indonesian Human Face Texture (512x512, neutral light base multiplied by uSkinTint)
  function createFaceTex(gl) {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 512;
    const ctx = c.getContext('2d');

    // Neutral light warm base (actual skin tone comes from uSkinTint)
    ctx.fillStyle = '#f2eae4';
    ctx.fillRect(0, 0, 512, 512);

    // Soft forehead, temple & cheek sculptural contour shading
    const templeL = ctx.createRadialGradient(90, 220, 10, 90, 220, 130);
    templeL.addColorStop(0, 'rgba(130, 88, 72, 0.18)');
    templeL.addColorStop(1, 'rgba(130, 88, 72, 0)');
    ctx.fillStyle = templeL; ctx.fillRect(0, 0, 512, 512);

    const templeR = ctx.createRadialGradient(422, 220, 10, 422, 220, 130);
    templeR.addColorStop(0, 'rgba(130, 88, 72, 0.18)');
    templeR.addColorStop(1, 'rgba(130, 88, 72, 0)');
    ctx.fillStyle = templeR; ctx.fillRect(0, 0, 512, 512);

    // Subtle warm cheek & nose blush
    [[176, 268, 46], [336, 268, 46], [256, 262, 34]].forEach(([bx, by, br]) => {
      const g = ctx.createRadialGradient(bx, by, 4, bx, by, br);
      g.addColorStop(0, 'rgba(205, 118, 104, 0.16)');
      g.addColorStop(1, 'rgba(205, 118, 104, 0)');
      ctx.fillStyle = g; ctx.fillRect(bx - br, by - br, br * 2, br * 2);
    });

    // Nose bridge soft specular & under-nose / nostril shadow
    const noseHi = ctx.createLinearGradient(256, 200, 256, 290);
    noseHi.addColorStop(0, 'rgba(255, 250, 246, 0.22)');
    noseHi.addColorStop(1, 'rgba(255, 250, 246, 0.0)');
    ctx.fillStyle = noseHi; ctx.fillRect(247, 202, 18, 76);

    ctx.fillStyle = 'rgba(72, 42, 34, 0.34)';
    ctx.beginPath(); ctx.ellipse(244, 290, 8, 5, -0.2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(268, 290, 8, 5, 0.2, 0, Math.PI * 2); ctx.fill();
    const noseBot = ctx.createRadialGradient(256, 295, 2, 256, 295, 26);
    noseBot.addColorStop(0, 'rgba(110, 68, 54, 0.22)');
    noseBot.addColorStop(1, 'rgba(110, 68, 54, 0)');
    ctx.fillStyle = noseBot; ctx.fillRect(226, 270, 60, 48);

    // Subtle skin pores / micro-texture noise so skin isn't plastic
    for (let i = 0; i < 1400; i++) {
      const px = hash(i, 71) * 512;
      const py = hash(i, 83) * 512;
      ctx.fillStyle = hash(i, 91) > 0.5 ? 'rgba(90, 58, 44, 0.028)' : 'rgba(255, 248, 242, 0.03)';
      ctx.fillRect(px, py, 2, 2);
    }

    // Natural Arched Eyebrows & Realistic Eyes (left center ~196, right center ~316, y ~216)
    [-1, 1].forEach(side => {
      const ex = 256 + side * 62;
      const ey = 216;

      // Upper eye socket soft crease shadow
      const sock = ctx.createRadialGradient(ex, ey - 6, 4, ex, ey - 4, 38);
      sock.addColorStop(0, 'rgba(95, 58, 46, 0.26)');
      sock.addColorStop(1, 'rgba(95, 58, 46, 0)');
      ctx.fillStyle = sock; ctx.fillRect(ex - 42, ey - 42, 84, 72);

      // Tapered eyebrow
      ctx.save();
      ctx.strokeStyle = '#251a14';
      ctx.lineWidth = 7.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(ex - side * 26, ey - 24);
      ctx.quadraticCurveTo(ex + side * 2, ey - 31, ex + side * 28, ey - 22);
      ctx.stroke();
      ctx.restore();

      // Eyelid crease line
      ctx.strokeStyle = 'rgba(85, 48, 36, 0.45)';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(ex - 24, ey - 6);
      ctx.quadraticCurveTo(ex, ey - 17, ex + 24, ey - 5);
      ctx.stroke();

      // Shaded almond sclera (warm off-white, shaded at edges)
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(ex - 24, ey + 1);
      ctx.quadraticCurveTo(ex, ey - 13, ex + 24, ey + 1);
      ctx.quadraticCurveTo(ex, ey + 11, ex - 24, ey + 1);
      ctx.closePath();
      ctx.fillStyle = '#ece6e0';
      ctx.fill();
      ctx.clip();

      // Rich dark brown Indonesian iris + pupil + highlight catchlight
      const irisGrad = ctx.createRadialGradient(ex, ey, 2, ex, ey, 11);
      irisGrad.addColorStop(0, '#120b08');
      irisGrad.addColorStop(0.45, '#3b2114');
      irisGrad.addColorStop(0.88, '#28150c');
      irisGrad.addColorStop(1, '#180c07');
      ctx.fillStyle = irisGrad;
      ctx.beginPath(); ctx.arc(ex, ey, 10.5, 0, Math.PI * 2); ctx.fill();

      ctx.fillStyle = '#090605';
      ctx.beginPath(); ctx.arc(ex, ey, 4.8, 0, Math.PI * 2); ctx.fill();

      // Subtle cornea catchlight
      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.beginPath(); ctx.arc(ex - 3.2, ey - 3.2, 2.2, 0, Math.PI * 2); ctx.fill();

      // Upper lid cast shadow across top of eyeball
      ctx.fillStyle = 'rgba(42, 24, 18, 0.25)';
      ctx.fillRect(ex - 26, ey - 14, 52, 8);
      ctx.restore();

      // Crisp upper lash line + gentle lower lash shadow
      ctx.strokeStyle = '#1b110d';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(ex - 25, ey + 1);
      ctx.quadraticCurveTo(ex, ey - 13, ex + 25, ey + 1);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(85, 50, 38, 0.30)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(ex - 20, ey + 3);
      ctx.quadraticCurveTo(ex, ey + 11, ex + 20, ey + 3);
      ctx.stroke();
    });

    // Natural Sculpted Lips (v around 344)
    ctx.fillStyle = 'rgba(178, 96, 90, 0.85)';
    ctx.beginPath();
    ctx.moveTo(222, 344);
    ctx.quadraticCurveTo(240, 331, 256, 336);
    ctx.quadraticCurveTo(272, 331, 290, 344);
    ctx.quadraticCurveTo(256, 358, 222, 344);
    ctx.fill();

    // Subtle lip crease line & lower lip fullness shadow
    ctx.strokeStyle = 'rgba(92, 38, 36, 0.72)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(223, 344);
    ctx.quadraticCurveTo(256, 348, 289, 344);
    ctx.stroke();

    const chinSh = ctx.createRadialGradient(256, 368, 2, 256, 368, 34);
    chinSh.addColorStop(0, 'rgba(105, 62, 48, 0.20)');
    chinSh.addColorStop(1, 'rgba(105, 62, 48, 0)');
    ctx.fillStyle = chinSh; ctx.fillRect(216, 346, 80, 56);

    // Subtle neck shadow at very bottom
    const neckG = ctx.createLinearGradient(0, 420, 0, 512);
    neckG.addColorStop(0, 'rgba(85, 50, 38, 0)');
    neckG.addColorStop(1, 'rgba(85, 50, 38, 0.28)');
    ctx.fillStyle = neckG; ctx.fillRect(0, 420, 512, 92);

    return createGLTex(gl, c, false);
  }

  // 11. Realistic Everyday Indonesian Clothing & Fabric Atlas (512x512, 4 Quadrants: Batik, Kemeja+Lanyard, Jaket/Ojol, Kaos/Denim)
  function createClothAtlasTex(gl) {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 512;
    const ctx = c.getContext('2d');

    // Quadrant 0 (TL: 0..256, 0..256): Batik Modern Nusantara + Collar/Button Placket
    ctx.fillStyle = '#e8e6e1';
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 12; y < 256; y += 28) {
      for (let x = 12; x < 256; x += 28) {
        ctx.strokeStyle = 'rgba(42, 34, 28, 0.28)';
        ctx.lineWidth = 2.0;
        ctx.beginPath(); ctx.arc(x, y, 9, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = 'rgba(180, 145, 78, 0.25)';
        ctx.beginPath(); ctx.arc(x + 14, y + 14, 4, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.fillStyle = 'rgba(28, 26, 24, 0.16)';
    ctx.fillRect(123, 0, 10, 256); // center button placket
    for (let b = 26; b < 240; b += 38) {
      ctx.fillStyle = 'rgba(240, 240, 238, 0.85)';
      ctx.beginPath(); ctx.arc(128, b, 3.2, 0, Math.PI * 2); ctx.fill();
    }

    // Quadrant 1 (TR: 256..512, 0..256): Kemeja Kerja / Seragam + Pocket + Commuter Lanyard
    ctx.fillStyle = '#eef0f3';
    ctx.fillRect(256, 0, 256, 256);
    ctx.fillStyle = 'rgba(30, 38, 48, 0.12)';
    for (let y = 0; y < 256; y += 6) ctx.fillRect(256, y, 256, 1);
    ctx.fillStyle = 'rgba(20, 26, 36, 0.16)';
    ctx.fillRect(380, 0, 8, 256);
    ctx.strokeStyle = 'rgba(30, 36, 46, 0.26)';
    ctx.lineWidth = 2;
    ctx.strokeRect(410, 76, 46, 54); // chest pocket
    // Lanyard ID card strap
    ctx.strokeStyle = 'rgba(14, 116, 144, 0.65)';
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(334, 0); ctx.lineTo(384, 142); ctx.lineTo(434, 0); ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(370, 138, 28, 38);
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(374, 143, 20, 9);

    // Quadrant 2 (BL: 0..256, 256..512): Jaket / Hoodie / Ojol Streetwear w/ Zipper & Reflective Tape
    ctx.fillStyle = '#dcdde0';
    ctx.fillRect(0, 256, 256, 256);
    for (let i = 0; i < 1800; i++) {
      ctx.fillStyle = hash(i, 41) > 0.5 ? 'rgba(20,24,28,0.05)' : 'rgba(255,255,255,0.04)';
      ctx.fillRect(hash(i, 42) * 256, 256 + hash(i, 43) * 256, 3, 2);
    }
    ctx.fillStyle = '#20262e';
    ctx.fillRect(124, 256, 8, 256); // center zipper
    ctx.fillStyle = 'rgba(240, 245, 250, 0.52)'; // reflective chest strip
    ctx.fillRect(0, 376, 256, 10);

    // Quadrant 3 (BR: 256..512, 256..512): Casual Cotton Knit / Denim Twill & Waist Creases
    ctx.fillStyle = '#e6e8ec';
    ctx.fillRect(256, 256, 256, 256);
    for (let i = 0; i < 2000; i++) {
      ctx.fillStyle = hash(i, 61) > 0.5 ? 'rgba(20,24,32,0.055)' : 'rgba(255,255,255,0.04)';
      ctx.fillRect(256 + hash(i, 62) * 256, 256 + hash(i, 63) * 256, 4, 2);
    }
    // Natural horizontal fabric folds
    for (let f = 290; f < 500; f += 44) {
      const fg = ctx.createLinearGradient(256, f, 256, f + 18);
      fg.addColorStop(0, 'rgba(20, 24, 30, 0)');
      fg.addColorStop(0.5, 'rgba(20, 24, 30, 0.14)');
      fg.addColorStop(1, 'rgba(20, 24, 30, 0)');
      ctx.fillStyle = fg; ctx.fillRect(256, f, 256, 18);
    }

    return createGLTex(gl, c, false);
  }

  // 12. High-Res 1024x1024 Weathered Precast Concrete Viaduct / Flyover Texture
  function createConcreteTex(gl) {
    const S = 1024;
    const c = document.createElement('canvas');
    c.width = S; c.height = S;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#a3a6aa';
    ctx.fillRect(0, 0, S, S);

    for (let i = 0; i < 12000; i++) {
      const dark = hash(i, 71) > 0.45;
      ctx.fillStyle = dark ? 'rgba(55,58,64,0.12)' : 'rgba(235,238,242,0.10)';
      ctx.fillRect(hash(i, 72) * S, hash(i, 73) * S, 2 + hash(i, 74) * 6, 2 + hash(i, 75) * 5);
    }

    ctx.strokeStyle = 'rgba(38,42,48,0.38)';
    ctx.lineWidth = 4;
    for (let y = 0; y < S; y += 256) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(S, y); ctx.stroke();
    }
    for (let x = 0; x < S; x += 512) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, S); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(36,40,46,0.46)';
    for (let y = 64; y < S; y += 128) {
      for (let x = 128; x < S; x += 256) {
        ctx.beginPath(); ctx.arc(x, y, 5.5, 0, Math.PI * 2); ctx.fill();
      }
    }

    for (let x = 32; x < S; x += 68) {
      const g = ctx.createLinearGradient(x, 0, x, 360);
      g.addColorStop(0, 'rgba(28,32,38,0.20)');
      g.addColorStop(1, 'rgba(28,32,38,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x, 0, 10 + hash(x, 79) * 18, 360);
    }
    return createGLTex(gl, c, true);
  }

  // 13. High-Res 1024x1024 Jakarta Asphalt Road Texture (Fine Granite Aggregate, Tire Wear Tracks & Bitumen Seams)
  function createAsphaltTex(gl) {
    const S = 1024;
    const c = document.createElement('canvas');
    c.width = S; c.height = S;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#9e9f9d'; // White/neutral base multiplier so shader albedo tones cleanly!
    ctx.fillRect(0, 0, S, S);

    // Subtle tire-polished wheel wear tracks per traffic lane (`u ~ 0.14..0.38` & `0.62..0.86`)
    const drawWearBand = (cx, bw) => {
      const g = ctx.createLinearGradient(cx - bw, 0, cx + bw, 0);
      g.addColorStop(0, 'rgba(40,42,46,0)');
      g.addColorStop(0.5, 'rgba(44,46,52,0.24)');
      g.addColorStop(1, 'rgba(40,42,46,0)');
      ctx.fillStyle = g;
      ctx.fillRect(cx - bw, 0, bw * 2, S);
    };
    drawWearBand(S * 0.20, 48);
    drawWearBand(S * 0.34, 48);
    drawWearBand(S * 0.66, 48);
    drawWearBand(S * 0.80, 48);

    // Fine multi-scale basalt & quartz asphalt stone aggregate
    for (let i = 0; i < 24000; i++) {
      const ax = hash(i, 91) * S;
      const ay = hash(i, 92) * S;
      const sz = 1.4 + hash(i, 93) * 2.8;
      const tone = hash(i, 94);
      ctx.fillStyle = tone > 0.72 ? 'rgba(235,238,242,0.22)' : (tone > 0.34 ? 'rgba(65,68,74,0.24)' : 'rgba(28,30,34,0.28)');
      ctx.fillRect(ax, ay, sz, sz);
    }

    // Center paving machine seam & subtle bitumen crack repairs
    ctx.fillStyle = 'rgba(26,28,32,0.34)';
    ctx.fillRect(S * 0.5 - 2, 0, 4, S);
    ctx.strokeStyle = 'rgba(22,24,28,0.42)';
    ctx.lineWidth = 2.2;
    for (let k = 0; k < 14; k++) {
      let cx = hash(k, 101) * S;
      let cy = hash(k, 102) * S;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      for (let s = 0; s < 5; s++) {
        cx += (hash(k * 9 + s, 103) - 0.5) * 44;
        cy += 22 + hash(k * 9 + s, 104) * 34;
        ctx.lineTo(cx, cy);
      }
      ctx.stroke();
    }
    // Roadside gutter grit along outer road shoulders (`x < 28` & `x > S - 28`)
    const curbL = ctx.createLinearGradient(0, 0, 34, 0);
    curbL.addColorStop(0, 'rgba(54,48,40,0.36)');
    curbL.addColorStop(1, 'rgba(54,48,40,0)');
    ctx.fillStyle = curbL; ctx.fillRect(0, 0, 34, S);
    const curbR = ctx.createLinearGradient(S - 34, 0, S, 0);
    curbR.addColorStop(0, 'rgba(54,48,40,0)');
    curbR.addColorStop(1, 'rgba(54,48,40,0.36)');
    ctx.fillStyle = curbR; ctx.fillRect(S - 34, 0, 34, S);

    return createGLTex(gl, c, true);
  }

  // 14. Lush Multi-Tone Indonesian Park Grass Texture (512x512, repeatable)
  function createGrassTex(gl) {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 512;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#3c6e26';
    ctx.fillRect(0, 0, 512, 512);

    for (let i = 0; i < 6500; i++) {
      const t = hash(i, 81);
      ctx.fillStyle = t > 0.65 ? 'rgba(130, 185, 68, 0.28)' : (t > 0.3 ? 'rgba(44, 88, 22, 0.32)' : 'rgba(92, 68, 34, 0.16)');
      ctx.fillRect(hash(i, 82) * 512, hash(i, 83) * 512, 2 + hash(i, 84) * 3, 4 + hash(i, 85) * 6);
    }
    return createGLTex(gl, c, true);
  }

  // 15. Indonesian Vehicle License Plate Atlas (512x512: 4 crisp authentic plates for AI Traffic & Motors)
  function createAIPlateTex(gl) {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 512;
    const ctx = c.getContext('2d');

    const plates = [
      { bg: '#11161d', fg: '#f8fafc', brd: '#e2e8f0', num: 'B 1942 PJA', exp: '08 • 29' }, // Row 0: Private Sedan/MPV
      { bg: '#0f172a', fg: '#ffffff', brd: '#cbd5e1', num: 'B 2714 KZX', exp: '11 • 28' }, // Row 1: SUV / Private Motor
      { bg: '#eab308', fg: '#111827', brd: '#1e293b', num: 'B 7418 JKT', exp: '05 • 29' }, // Row 2: Angkot / JakLingko
      { bg: '#facc15', fg: '#0f172a', brd: '#111827', num: 'B 4902 TJP', exp: '03 • 30' }  // Row 3: Bus / PickupNiaga
    ];

    plates.forEach((p, r) => {
      const y0 = r * 128;
      ctx.fillStyle = p.bg;
      ctx.fillRect(0, y0, 512, 128);
      ctx.strokeStyle = p.brd;
      ctx.lineWidth = 8;
      ctx.strokeRect(10, y0 + 10, 492, 108);

      // Authentic embossed bolt studs + subtle metallic sheen
      ctx.fillStyle = 'rgba(180,190,205,0.65)';
      ctx.beginPath(); ctx.arc(96, y0 + 28, 5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(416, y0 + 28, 5, 0, Math.PI * 2); ctx.fill();

      ctx.fillStyle = p.fg;
      ctx.font = '900 56px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(p.num, 256, y0 + 74);
      ctx.font = 'bold 22px monospace';
      ctx.fillText(p.exp, 256, y0 + 104);
    });

    return createGLTex(gl, c, false);
  }

  return {
    createSkyscraperTex, createWallPlasterTex, createGentengTex, createSidewalkTex,
    createFoliageTex, createWoodTex, createStoneTex, createConcreteTex, createAsphaltTex, createGrassTex,
    createAngkotLivery, createLedBoard, updateLedBoard,
    createWarungBannerTex, createPlateTex, createAIPlateTex, createContactShadowTex,
    createFaceTex, createClothAtlasTex
  };
})();
