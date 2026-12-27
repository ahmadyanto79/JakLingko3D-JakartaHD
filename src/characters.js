// Realistic Sculpted & Articulated 3D Jakarta Human Characters (Supir, Penumpang, Warga)
window.CHARACTERS = (() => {
  const { lerp, clamp, mat4FromTRS } = window.M3D;

  const SKIN_TONES = [
    [0.86, 0.69, 0.56], // Kuning langsat
    [0.78, 0.58, 0.44], // Sawo matang cerah
    [0.68, 0.48, 0.35], // Sawo matang
    [0.54, 0.37, 0.27], // Sawo gelap
    [0.89, 0.74, 0.62], // Cerah hangat
    [0.73, 0.53, 0.40]  // Coklat sedang
  ];

  // Realistic Everyday Jakarta Wardrobe (Batik, Kemeja Kerja, Kaos, Jaket, Tunik)
  const OUTFIT_PRESETS = [
    { outfitType: 0, shirt: [0.64, 0.20, 0.22], pants: [0.16, 0.18, 0.24], hair: [0.10, 0.08, 0.08], headType: 0 }, // Batik merah hati + celana gelap
    { outfitType: 1, shirt: [0.88, 0.91, 0.95], pants: [0.15, 0.17, 0.22], hair: [0.12, 0.09, 0.08], headType: 0 }, // Kemeja putih kantoran + lanyard
    { outfitType: 3, shirt: [0.18, 0.38, 0.56], pants: [0.22, 0.28, 0.38], hair: [0.14, 0.10, 0.08], headType: 2 }, // Blus biru denim + rambut panjang
    { outfitType: 2, shirt: [0.22, 0.24, 0.28], pants: [0.18, 0.22, 0.30], hair: [0.58, 0.24, 0.28], headType: 1 }, // Jaket gelap + hijab maroon
    { outfitType: 0, shirt: [0.20, 0.44, 0.38], pants: [0.26, 0.24, 0.22], hair: [0.11, 0.09, 0.08], headType: 0 }, // Batik emerald + celana abu/coklat
    { outfitType: 3, shirt: [0.76, 0.58, 0.26], pants: [0.17, 0.21, 0.30], hair: [0.80, 0.72, 0.62], headType: 1 }, // Tunik mustard + hijab cream
    { outfitType: 1, shirt: [0.58, 0.74, 0.88], pants: [0.14, 0.16, 0.20], hair: [0.12, 0.10, 0.09], headType: 3 }, // Kemeja biru muda + topi
    { outfitType: 2, shirt: [0.46, 0.22, 0.18], pants: [0.20, 0.20, 0.22], hair: [0.10, 0.08, 0.07], headType: 2 }, // Jaket maroon + jeans gelap
    { outfitType: 3, shirt: [0.34, 0.46, 0.32], pants: [0.28, 0.25, 0.20], hair: [0.24, 0.36, 0.34], headType: 1 }, // Kaos sage + hijab teal
    { outfitType: 0, shirt: [0.26, 0.32, 0.52], pants: [0.16, 0.16, 0.19], hair: [0.10, 0.09, 0.08], headType: 0 }, // Batik indigo + celana hitam
    { outfitType: 2, shirt: [0.32, 0.34, 0.38], pants: [0.18, 0.22, 0.32], hair: [0.15, 0.11, 0.09], headType: 2 }, // Hoodie abu + jeans
    { outfitType: 1, shirt: [0.78, 0.76, 0.72], pants: [0.24, 0.20, 0.18], hair: [0.54, 0.28, 0.36], headType: 1 }  // Kemeja krem + hijab dusty rose
  ];

  const UMBRELLA_COLORS = [
    [0.10, 0.22, 0.44], // Navy Midnight
    [0.13, 0.14, 0.17], // Charcoal Black
    [0.54, 0.12, 0.16], // Maroon Merah Hati
    [0.10, 0.36, 0.24], // Hijau Botol
    [0.14, 0.42, 0.52], // Teal Slate
    [0.64, 0.44, 0.12]  // Mustard
  ];

  function buildCharacterLibrary(gl) {
    const { MeshBuilder } = window.MESHES;
    const faceTex = window.TEX.createFaceTex(gl);
    const clothTex = window.TEX.createClothAtlasTex(gl);

    const clothMatBase = { matType: 0, rough: 0.86, metal: 0.0, texId: 8 };
    const uvQuadrants = [
      [0.01, 0.01, 0.48, 0.48], // 0: Batik
      [0.51, 0.01, 0.48, 0.48], // 1: Kemeja + Lanyard
      [0.01, 0.51, 0.48, 0.48], // 2: Jaket / Hoodie
      [0.51, 0.51, 0.48, 0.48]  // 3: Kaos / Tunik
    ];

    // 1. Sculpted Torso + Pelvis Mesh Variants (Origin at hip center y=0; top collar at y=0.54)
    function makeTorso(quadIdx, isJacket = false) {
      const mb = new MeshBuilder();
      const uvRect = uvQuadrants[quadIdx];
      const bulk = isJacket ? 1.07 : 1.0;

      mb.addSculptedLoft(0, 0, [
        { y: -0.05, rx: 0.145, rz: 0.095, ao: 0.32 },
        { y:  0.02, rx: 0.148, rz: 0.100, ao: 0.52 },
        { y:  0.06, rx: 0.142, rz: 0.096, ao: 0.62 }
      ], 12, [0.94, 0.94, 0.96], { ...clothMatBase, tintSlot: 2.0, uvRect: [0.55, 0.55, 0.40, 0.40] });

      mb.addSculptedLoft(0, 0, [
        { y: 0.035, rx: 0.146, rz: 0.100, ao: 0.35 },
        { y: 0.072, rx: 0.146, rz: 0.100, ao: 0.55 }
      ], 12, [0.12, 0.10, 0.09], { matType: 0, rough: 0.55 });
      mb.addBox(0, 0.054, 0.102, 0.045, 0.034, 0.015, [0.92, 0.94, 0.98], { matType: 1, rough: 0.06, metal: 0.96 });

      mb.addSculptedLoft(0, 0, [
        { y: 0.055, rx: 0.144 * bulk, rz: 0.098 * bulk, cz: 0.002, v: 0.95, ao: 0.48 },
        { y: 0.17,  rx: 0.140 * bulk, rz: 0.096 * bulk, cz: 0.004, v: 0.72, ao: 0.66 },
        { y: 0.32,  rx: 0.168 * bulk, rz: 0.114 * bulk, cz: 0.008, v: 0.42, ao: 0.88 },
        { y: 0.46,  rx: 0.195 * bulk, rz: 0.104 * bulk, cz: 0.000, v: 0.18, ao: 0.98 },
        { y: 0.525, rx: 0.115 * bulk, rz: 0.082 * bulk, cz: -0.004, v: 0.05, ao: 0.92 },
        { y: 0.545, rx: 0.064,        rz: 0.062,        cz: -0.006, v: 0.02, ao: 0.75 }
      ], 14, [0.96, 0.96, 0.96], { ...clothMatBase, tintSlot: 1.0, uvRect });

      mb.addSculptedLoft(0, -0.005, [
        { y: 0.515, rx: 0.086, rz: 0.080, ao: 0.65 },
        { y: 0.562, rx: 0.070, rz: 0.070, ao: 0.95 }
      ], 12, [0.92, 0.92, 0.94], { ...clothMatBase, tintSlot: 1.0, uvRect });

      return mb.build(gl);
    }

    const torsos = [
      makeTorso(0, false),
      makeTorso(1, false),
      makeTorso(2, true),
      makeTorso(3, false)
    ];

    // 2. Sculpted Realistic Head & Neck Mesh (faceTex, tintSlot: 3.0)
    const headMb = new MeshBuilder();
    headMb.addSculptedHead(0, 0.16, 0, 1.0);
    const faceHead = headMb.build(gl);

    // 3. Detailed Hair & Headwear Variants
    const hairs = [];
    {
      const mb = new MeshBuilder();
      mb.addSculptedLoft(0, -0.006, [
        { y: 0.13, rx: 0.086, rz: 0.095, cz: -0.014, ao: 0.45 },
        { y: 0.19, rx: 0.092, rz: 0.104, cz: -0.012, ao: 0.70 },
        { y: 0.24, rx: 0.088, rz: 0.102, cz: -0.004, ao: 0.92 },
        { y: 0.285, rx: 0.062, rz: 0.076, cz: 0.000, ao: 1.0 },
        { y: 0.302, rx: 0.020, rz: 0.024, cz: 0.000, ao: 1.0 }
      ], 14, [0.95, 0.95, 0.95], { rough: 0.85, tintSlot: 2.0 });
      mb.addBox(-0.078, 0.18, 0.010, 0.022, 0.068, 0.044, [0.95, 0.95, 0.95], { rough: 0.85, tintSlot: 2.0 });
      mb.addBox( 0.078, 0.18, 0.010, 0.022, 0.068, 0.044, [0.95, 0.95, 0.95], { rough: 0.85, tintSlot: 2.0 });
      hairs.push(mb.build(gl));
    }
    {
      const mb = new MeshBuilder();
      mb.addSculptedLoft(0, -0.012, [
        { y: 0.02, rx: 0.125, rz: 0.092, cz: -0.002, ao: 0.45 },
        { y: 0.09, rx: 0.084, rz: 0.082, cz: -0.010, ao: 0.65 },
        { y: 0.18, rx: 0.096, rz: 0.106, cz: -0.014, ao: 0.85 },
        { y: 0.25, rx: 0.094, rz: 0.106, cz: -0.006, ao: 0.98 },
        { y: 0.295, rx: 0.060, rz: 0.072, cz: -0.002, ao: 1.0 },
        { y: 0.308, rx: 0.018, rz: 0.020, cz: -0.002, ao: 1.0 }
      ], 14, [0.96, 0.96, 0.96], { ...clothMatBase, tintSlot: 2.0, uvRect: [0.55, 0.55, 0.40, 0.40] });
      hairs.push(mb.build(gl));
    }
    {
      const mb = new MeshBuilder();
      mb.addSculptedLoft(0, -0.016, [
        { y: 0.01, rx: 0.108, rz: 0.084, cz: -0.024, ao: 0.42 },
        { y: 0.12, rx: 0.098, rz: 0.094, cz: -0.018, ao: 0.68 },
        { y: 0.21, rx: 0.095, rz: 0.106, cz: -0.010, ao: 0.88 },
        { y: 0.27, rx: 0.084, rz: 0.096, cz: -0.002, ao: 0.98 },
        { y: 0.302, rx: 0.022, rz: 0.024, cz: 0.0, ao: 1.0 }
      ], 14, [0.95, 0.95, 0.95], { rough: 0.78, tintSlot: 2.0 });
      hairs.push(mb.build(gl));
    }
    {
      const mb = new MeshBuilder();
      mb.addSculptedLoft(0, -0.006, [
        { y: 0.15, rx: 0.086, rz: 0.094, cz: -0.014, ao: 0.5 },
        { y: 0.22, rx: 0.092, rz: 0.104, cz: -0.008, ao: 0.8 },
        { y: 0.26, rx: 0.082, rz: 0.092, cz: 0.000, ao: 0.9 }
      ], 12, [0.12, 0.10, 0.09], { rough: 0.85 });
      mb.addSculptedLoft(0, -0.002, [
        { y: 0.22, rx: 0.096, rz: 0.108, ao: 0.75 },
        { y: 0.275, rx: 0.084, rz: 0.096, ao: 0.96 },
        { y: 0.305, rx: 0.032, rz: 0.036, ao: 1.0 }
      ], 14, [0.06, 0.22, 0.44], { rough: 0.82 });
      mb.addBox(0, 0.225, 0.115, 0.145, 0.014, 0.10, [0.05, 0.19, 0.38], { rough: 0.78, aoTop: 1.0, aoBot: 0.45 });
      hairs.push(mb.build(gl));
    }

    // 4. Sculpted Articulated Limbs
    const upperArmMb = new MeshBuilder();
    upperArmMb.addSculptedLoft(0, 0, [
      { y: -0.27, rx: 0.042, rz: 0.044, ao: 0.60 },
      { y: -0.14, rx: 0.048, rz: 0.050, ao: 0.82 },
      { y: -0.02, rx: 0.054, rz: 0.054, ao: 0.95 },
      { y:  0.035, rx: 0.036, rz: 0.036, ao: 0.98 }
    ], 10, [0.96, 0.96, 0.96], { ...clothMatBase, tintSlot: 1.0, uvRect: [0.55, 0.55, 0.40, 0.40] });
    const upperArm = upperArmMb.build(gl);

    const forearmMb = new MeshBuilder();
    forearmMb.addSculptedLoft(0, 0, [
      { y: -0.21, rx: 0.030, rz: 0.030, ao: 0.75 },
      { y: -0.10, rx: 0.038, rz: 0.038, ao: 0.88 },
      { y:  0.00, rx: 0.041, rz: 0.041, ao: 0.95 },
      { y:  0.025, rx: 0.026, rz: 0.026, ao: 0.95 }
    ], 10, [0.96, 0.94, 0.92], { matType: 0, rough: 0.65, texId: 8, tintSlot: 3.0, uvRect: [0.02, 0.15, 0.12, 0.12] });
    forearmMb.addBox(0, -0.255, 0.008, 0.026, 0.082, 0.058, [0.96, 0.94, 0.92],
      { matType: 0, rough: 0.65, texId: 8, tintSlot: 3.0, uvOff: [0.05, 0.25], uvScaleBox: [0.05, 0.05], aoTop: 0.95, aoBot: 0.6 });
    const forearm = forearmMb.build(gl);

    const thighMb = new MeshBuilder();
    thighMb.addSculptedLoft(0, 0, [
      { y: -0.42, rx: 0.056, rz: 0.058, ao: 0.58 },
      { y: -0.22, rx: 0.068, rz: 0.072, ao: 0.78 },
      { y: -0.02, rx: 0.075, rz: 0.080, ao: 0.88 },
      { y:  0.04, rx: 0.048, rz: 0.052, ao: 0.90 }
    ], 10, [0.95, 0.95, 0.96], { ...clothMatBase, tintSlot: 2.0, uvRect: [0.55, 0.55, 0.40, 0.40] });
    const thigh = thighMb.build(gl);

    const shinMb = new MeshBuilder();
    shinMb.addSculptedLoft(0, 0, [
      { y: -0.37, rx: 0.042, rz: 0.044, ao: 0.42 },
      { y: -0.18, rx: 0.054, rz: 0.058, ao: 0.65 },
      { y:  0.00, rx: 0.056, rz: 0.058, ao: 0.75 },
      { y:  0.03, rx: 0.038, rz: 0.040, ao: 0.78 }
    ], 10, [0.95, 0.95, 0.96], { ...clothMatBase, tintSlot: 2.0, uvRect: [0.55, 0.55, 0.40, 0.40] });
    shinMb.addBox(0, -0.398, 0.045, 0.092, 0.054, 0.215, [0.16, 0.17, 0.20], { rough: 0.78, aoTop: 0.85, aoBot: 0.35 });
    shinMb.addBox(0, -0.431, 0.048, 0.096, 0.022, 0.222, [0.90, 0.91, 0.93], { rough: 0.60, aoTop: 0.75, aoBot: 0.22 });
    const shin = shinMb.build(gl);

    const bagMb = new MeshBuilder();
    bagMb.addBox(0, 0.29, -0.15, 0.25, 0.34, 0.13, [0.18, 0.22, 0.28], { rough: 0.85, aoTop: 0.95, aoBot: 0.40 });
    bagMb.addBox(0, 0.22, -0.22, 0.21, 0.17, 0.035, [0.12, 0.14, 0.18], { rough: 0.82, aoTop: 0.9, aoBot: 0.35 });
    bagMb.addBox(0, 0.31, -0.222, 0.16, 0.015, 0.01, [0.90, 0.92, 0.96], { matType: 1, rough: 0.1 });
    const backpack = bagMb.build(gl);

    // 5. Realistic Articulated Umbrella Meshes (Handle/Shaft pivot at fist (0,0,0), Canopy pivot at ferrule tip (0,0,0)!)
    const umbShaftMb = new MeshBuilder();
    const chrome = { matType: 1, rough: 0.04, metal: 0.98 };
    // Ergonomic dark matte grip handle
    umbShaftMb.addCylinder(0, -0.02, 0, 0.018, 0.017, 0.12, 8, 'y', [0.10, 0.10, 0.12], { rough: 0.68 });
    umbShaftMb.addBox(0, -0.075, -0.025, 0.024, 0.024, 0.055, [0.10, 0.10, 0.12], { rough: 0.68 });
    // Sleek steel shaft + runner collar + ferrule spike
    umbShaftMb.addCylinder(0, 0.41, 0, 0.010, 0.010, 0.78, 8, 'y', [0.88, 0.92, 0.96], chrome);
    umbShaftMb.addCylinder(0, 0.56, 0, 0.016, 0.016, 0.035, 8, 'y', [0.92, 0.94, 0.98], chrome);
    umbShaftMb.addCylinder(0, 0.815, 0, 0.005, 0.014, 0.06, 8, 'y', [0.92, 0.94, 0.98], chrome);
    const umbrellaShaft = umbShaftMb.build(gl);

    const umbCanopyMb = new MeshBuilder();
    // 8-ribbed dome extending downward from tip apex (y=0.01) to outer edge rim (y=-0.19, r=0.54)
    // Scaling Y up & XZ down transforms it continuously from a slim folded wrap into a wide umbrella dome!
    umbCanopyMb.addSculptedLoft(0, 0, [
      { y: -0.195, rx: 0.54, rz: 0.54, ao: 0.56 },
      { y: -0.135, rx: 0.48, rz: 0.48, ao: 0.74 },
      { y: -0.068, rx: 0.36, rz: 0.36, ao: 0.88 },
      { y: -0.020, rx: 0.19, rz: 0.19, ao: 0.96 },
      { y:  0.008, rx: 0.025, rz: 0.025, ao: 1.0 }
    ], 8, [0.96, 0.96, 0.98], { rough: 0.24, metal: 0.06, tintSlot: 1.0 });
    // Internal metallic ribs visible from underside
    for (let r = 0; r < 8; r++) {
      const a = (r / 8) * Math.PI * 2;
      const rxp = Math.sin(a) * 0.26;
      const rzp = Math.cos(a) * 0.26;
      umbCanopyMb.addBox(rxp, -0.095, rzp, 0.014, 0.012, 0.014, [0.18, 0.20, 0.24], { rough: 0.4, metal: 0.8 });
    }
    const umbrellaCanopy = umbCanopyMb.build(gl);

    // Per-frame dynamic Mat4 pool
    const mPool = [];
    let poolIdx = 0;
    function beginFrame() { poolIdx = 0; }
    function nextMat() {
      if (poolIdx >= mPool.length) mPool.push(new Float32Array(16));
      return mPool[poolIdx++];
    }

    function smoothStep01(x) {
      const t = clamp(x, 0, 1);
      return t * t * (3 - 2 * t);
    }

    // Articulated Multi-Part Human Renderer
    function renderHuman(opaque, shadowCasters, p) {
      const {
        x, y, z, yaw,
        pitch = 0, roll = 0,
        scale = 1.0,
        walkPhase = 0,
        walkAmp = 0,
        sitFactor = 0,
        waveAmp = 0,
        driveSteer = null,
        outfitType = 0,
        headType = 0,
        shirtCol = [0.2, 0.4, 0.7],
        pantsCol = [0.18, 0.20, 0.25],
        skinCol = SKIN_TONES[1],
        hairCol = [0.12, 0.10, 0.09],
        hasBag = false,
        hideHead = false,
        castShadow = true,
        simpleLOD = false,
        umbEquip = 0,
        umbRaise = 0,
        umbOpen = 0,
        umbColor = UMBRELLA_COLORS[0]
      } = p;

      const fx = Math.sin(yaw), fz = Math.cos(yaw);
      const rx = Math.cos(yaw), rz = -Math.sin(yaw);

      const walkBob = Math.abs(Math.sin(walkPhase)) * 0.026 * walkAmp * (1.0 - sitFactor);
      const hipOffset = lerp(0.85, 0.04, sitFactor) * scale + walkBob;
      const hipX = x;
      const hipY = y + hipOffset;
      const hipZ = z;

      const torsoPitch = pitch + lerp(0.04 * walkAmp, -0.08, sitFactor);
      const torsoTwist = Math.sin(walkPhase) * 0.07 * walkAmp * (1.0 - sitFactor) * (1.0 - umbRaise * 0.5);

      // 1. Torso
      const mTorso = mat4FromTRS(nextMat(), hipX, hipY, hipZ, torsoPitch, yaw + torsoTwist, roll, scale, scale, scale);
      opaque.push({ mesh: torsos[outfitType % torsos.length], model: mTorso, tex: clothTex, tint: shirtCol, tint2: pantsCol });
      if (castShadow) shadowCasters.push({ mesh: torsos[outfitType % torsos.length], model: mTorso });

      if (hasBag && sitFactor < 0.5) {
        opaque.push({ mesh: backpack, model: mTorso });
      }

      // 2. Sculpted Head & Hair/Hijab/Cap
      const headOffsetF = Math.sin(torsoPitch) * 0.52 * scale;
      const headX = hipX + fx * headOffsetF;
      const headY = hipY + Math.cos(torsoPitch) * 0.52 * scale;
      const headZ = hipZ + fz * headOffsetF;
      const headLook = waveAmp > 0.1 ? Math.sin(walkPhase * 0.6) * 0.18 : 0.0;

      if (!hideHead) {
        const mHead = mat4FromTRS(nextMat(), headX, headY, headZ, pitch * 0.5, yaw + headLook, roll, scale, scale, scale);
        opaque.push({ mesh: faceHead, model: mHead, tex: faceTex, skinTint: skinCol });
        opaque.push({ mesh: hairs[headType % hairs.length], model: mHead, tex: clothTex, tint2: hairCol });
        if (castShadow) shadowCasters.push({ mesh: faceHead, model: mHead });
      }

      // 3. Articulated Legs
      const legStride = Math.sin(walkPhase) * 0.54 * walkAmp * (1.0 - sitFactor);
      const sitThigh = -1.52;
      const sitShin  =  0.04;

      [-1, 1].forEach(side => {
        const stride = side > 0 ? legStride : -legStride;
        const thighPitch = lerp(stride, sitThigh, sitFactor) + pitch * (1.0 - sitFactor);
        const kneeBend = side > 0
          ? Math.max(0, Math.sin(walkPhase + 0.5)) * 0.58 * walkAmp
          : Math.max(0, Math.sin(walkPhase + Math.PI + 0.5)) * 0.58 * walkAmp;
        const shinPitch = lerp(stride + kneeBend, sitShin, sitFactor);

        const lx = hipX + rx * (side * 0.092 * scale);
        const ly = hipY - 0.02 * scale;
        const lz = hipZ + rz * (side * 0.092 * scale);

        const mThigh = mat4FromTRS(nextMat(), lx, ly, lz, thighPitch, yaw, roll, scale, scale, scale);
        opaque.push({ mesh: thigh, model: mThigh, tex: clothTex, tint2: pantsCol });
        if (castShadow) shadowCasters.push({ mesh: thigh, model: mThigh });

        if (!simpleLOD) {
          const kneeFwd = -0.40 * Math.sin(thighPitch) * scale;
          const kneeDown = -0.40 * Math.cos(thighPitch) * scale;
          const kx = lx + fx * kneeFwd;
          const ky = ly + kneeDown;
          const kz = lz + fz * kneeFwd;
          const mShin = mat4FromTRS(nextMat(), kx, ky, kz, shinPitch, yaw, roll, scale, scale, scale);
          opaque.push({ mesh: shin, model: mShin, tex: clothTex, tint2: pantsCol });
          if (castShadow) shadowCasters.push({ mesh: shin, model: mShin });
        }
      });

      // 4. Articulated Arms + Right-Hand Umbrella Carry!
      const armSwing = Math.sin(walkPhase) * 0.44 * walkAmp * (1.0 - sitFactor);
      const eqEase = smoothStep01(umbEquip);
      const rsEase = smoothStep01(umbRaise);
      const opEase = smoothStep01(umbOpen);

      [-1, 1].forEach(side => {
        let uPitch = 0, uRoll = side * 0.08, fPitch = -0.25;
        const sw = side > 0 ? -armSwing : armSwing;

        if (driveSteer !== null) {
          const stShift = side * driveSteer * 0.18;
          uPitch = -0.74 + stShift;
          uRoll = -side * 0.14;
          fPitch = -1.52 + stShift;
        } else if (sitFactor > 0.5) {
          uPitch = -0.28;
          uRoll = side * 0.06;
          fPitch = -1.15;
        } else if (waveAmp > 0.05 && side < 0 && umbEquip < 0.05) {
          uPitch = -2.15;
          uRoll = -0.35 - Math.sin(walkPhase * 1.4) * 0.22 * waveAmp;
          fPitch = -2.65 - Math.sin(walkPhase * 1.4) * 0.25 * waveAmp;
        } else if (side < 0 && eqEase > 0.005) {
          // Right hand transitions smoothly from walking swing -> reaching low hip -> holding umbrella upright overhead!
          const wUPitch = sw;
          const wFPitch = sw - 0.30 - Math.max(0, -sw) * 0.45;
          const lowUPitch = 0.22;
          const lowFPitch = -0.46;
          const highUPitch = -0.58 + Math.sin(walkPhase) * 0.03 * walkAmp;
          const highFPitch = -2.32 + Math.sin(walkPhase) * 0.03 * walkAmp;

          const reachUP = lerp(wUPitch, lowUPitch, eqEase);
          const reachFP = lerp(wFPitch, lowFPitch, eqEase);
          uPitch = lerp(reachUP, highUPitch, rsEase);
          fPitch = lerp(reachFP, highFPitch, rsEase);
          uRoll = lerp(side * 0.08, lerp(-0.12, -0.04, rsEase), eqEase);
        } else {
          uPitch = sw;
          fPitch = sw - 0.30 - Math.max(0, -sw) * 0.45;
        }

        const shFwd = Math.sin(torsoPitch) * 0.44 * scale;
        const sx = hipX + rx * (side * 0.205 * scale) + fx * shFwd;
        const sy = hipY + Math.cos(torsoPitch) * 0.44 * scale;
        const sz = hipZ + rz * (side * 0.205 * scale) + fz * shFwd;
        const armYaw = yaw + torsoTwist;

        const mArm = mat4FromTRS(nextMat(), sx, sy, sz, uPitch, armYaw, roll + uRoll, scale, scale, scale);
        opaque.push({ mesh: upperArm, model: mArm, tex: clothTex, tint: shirtCol });

        const holdUmb = (side < 0 && eqEase > 0.04 && sitFactor < 0.35);
        if (!simpleLOD || holdUmb) {
          // Read exact scaled local -Y vector from mArm column 1!
          const ex = mArm[12] - mArm[4] * 0.25;
          const ey = mArm[13] - mArm[5] * 0.25;
          const ez = mArm[14] - mArm[6] * 0.25;
          const mFore = mat4FromTRS(nextMat(), ex, ey, ez, fPitch, armYaw, roll + uRoll * 0.6, scale, scale, scale);
          opaque.push({ mesh: forearm, model: mFore, tex: faceTex, skinTint: skinCol });

          if (holdUmb) {
            // Compute exact right fist grip position at (0, -0.255, 0) in mFore!
            const hx = mFore[12] - mFore[4] * 0.255;
            const hy = mFore[13] - mFore[5] * 0.255;
            const hz = mFore[14] - mFore[6] * 0.255;
            const umbPitch = lerp(-1.22, -0.24, rsEase) + Math.sin(walkPhase) * 0.03 * walkAmp * rsEase;
            const umbRoll = lerp(-0.18, -0.14, rsEase);
            const shaftLen = lerp(0.18, 1.0, eqEase) * scale;

            const mShaft = mat4FromTRS(nextMat(), hx, hy, hz, umbPitch, yaw, umbRoll, scale, shaftLen, scale);
            opaque.push({ mesh: umbrellaShaft, model: mShaft });

            // Ferrule tip sits at local +0.785 along Y of mShaft (note column 1 includes shaftLen!)
            const tipX = mShaft[12] + mShaft[4] * 0.785;
            const tipY = mShaft[13] + mShaft[5] * 0.785;
            const tipZ = mShaft[14] + mShaft[6] * 0.785;
            const cSpread = lerp(0.09, 1.0, opEase) * lerp(0.4, 1.0, eqEase) * scale;
            const cHeight = lerp(1.88, 1.0, opEase) * lerp(0.22, 1.0, eqEase) * scale;
            const mCanopy = mat4FromTRS(nextMat(), tipX, tipY, tipZ, umbPitch, yaw, umbRoll, cSpread, cHeight, cSpread);
            opaque.push({ mesh: umbrellaCanopy, model: mCanopy, tint: umbColor, doubleSided: true });
            if (castShadow && opEase > 0.25) {
              shadowCasters.push({ mesh: umbrellaCanopy, model: mCanopy });
            }
          }
        }
      });
    }

    function dispose() {
      const { disposeMesh } = window.MESHES;
      torsos.forEach(m => disposeMesh(gl, m));
      hairs.forEach(m => disposeMesh(gl, m));
      [faceHead, upperArm, forearm, thigh, shin, backpack, umbrellaShaft, umbrellaCanopy].forEach(m => disposeMesh(gl, m));
      gl.deleteTexture(faceTex);
      gl.deleteTexture(clothTex);
    }

    return { beginFrame, renderHuman, dispose, SKIN_TONES, OUTFIT_PRESETS, UMBRELLA_COLORS };
  }

  return { buildCharacterLibrary, SKIN_TONES, OUTFIT_PRESETS, UMBRELLA_COLORS };
})();
