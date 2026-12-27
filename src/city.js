// Realistic 3D Jakarta City Generator (Chunked Spatial Batches, Fixed Halts/Winding, PKL Spots, Macet vs Lancar Profiles & Round-Trip Routes)
window.CITY = (() => {
  const { MeshBuilder } = window.MESHES;
  const GRID = [-440, -220, 0, 220, 440];
  const ROAD_HALF = 8.0;     // 16m asphalt road
  const SIDEWALK_OUT = 11.8; // 3.8m sidewalks each side
  const CURB_Y = 0.16;

  // Authentic Jakarta Corridor Traffic Profiles (CBD & Pasar corridors macet padat, arterials/outer lanes lancar!)
  // True = MACET PADAT, False = JALAN LANCAR
  const MACET_HORIZ = [false, true, true, false, false];  // z = -220, z = 0 (Tanah Abang - Thamrin - Senen) MACET!
  const MACET_VERT  = [false, false, true, true, false];  // x = 0 (Sudirman - Harmoni - Kota), x = 220 MACET!

  function isRoadCongested(horiz, gridIdx, posAlong = 0) {
    // Downtown/central segments of marked arteries jam heavily; outer suburban fringes move smoothly!
    const base = horiz ? MACET_HORIZ[gridIdx] : MACET_VERT[gridIdx];
    if (base && Math.abs(posAlong) < 340) return true;
    // Also occasional bottleneck near Pasar / Junction (-220..0) on gridIdx=1 horiz
    if (!horiz && gridIdx === 1 && posAlong > -180 && posAlong < 80) return true;
    return false;
  }

  function makeRng(seed) {
    let s = seed | 0;
    return () => {
      s = (s * 1664525 + 1013904223) | 0;
      return ((s >>> 0) / 4294967296);
    };
  }

  function isOnMainRoad(x, z) {
    for (let i = 0; i < GRID.length; i++) {
      if (Math.abs(x - GRID[i]) <= ROAD_HALF || Math.abs(z - GRID[i]) <= ROAD_HALF) return true;
    }
    return false;
  }

  const speedBumps = [];
  function getGroundHeight(x, z) {
    for (let i = 0; i < speedBumps.length; i++) {
      const b = speedBumps[i];
      const dx = Math.abs(x - b.x);
      const dz = Math.abs(z - b.z);
      if (b.axis === 'z' && dx < 7.2 && dz < 0.85) return 0.08 * Math.cos((dz / 0.85) * Math.PI * 0.5);
      if (b.axis === 'x' && dz < 7.2 && dx < 0.85) return 0.08 * Math.cos((dx / 0.85) * Math.PI * 0.5);
    }
    if (isOnMainRoad(x, z)) {
      const waveA = 0.016 * Math.max(0, Math.sin(x * 0.24 + z * 0.19));
      const waveB = 0.014 * Math.max(0, Math.cos(x * 0.41 - z * 0.33));
      const seamZ = Math.pow(Math.max(0, Math.sin(z * 0.52 + x * 0.08)), 6) * 0.022;
      const seamX = Math.pow(Math.max(0, Math.sin(x * 0.52 - z * 0.09)), 6) * 0.018;
      return waveA + waveB + seamZ + seamX;
    }
    return CURB_Y;
  }

  function buildJakartaWorld(gl) {
    const rng = makeRng(202612);
    speedBumps.length = 0;

    // Global Base Roadway Mesh (Turf, Markings, Crosswalks, Speed Bumps) + Dedicated High-Res Asphalt + Elevated Viaduct Meshes
    const roadBaseMesh = new MeshBuilder();
    const asphaltMesh = new MeshBuilder();
    const flyoverRoadMesh = new MeshBuilder();
    const concreteMesh = new MeshBuilder();
    const colliders = [];     // AABB colliders: buildings, fenced yards, Monas, Bundaran HI
    const circleObs = [];     // Smooth circular obstacles: trees, light poles, bridge portal columns, fountain basin
    const pklSpots = [];      // { x, z, dirX, dirZ, kind } for live crowd/vendors
    const sidewalkLoops = []; // Per block sidewalk square bounds { x0, x1, z0, z1 }

    // 512x512 World Grass Mask (1 texel ~ 1.8m across [-460, 460]): guarantees zero 3D grass blades poke through roads, sidewalks, buildings, or pools!
    const GM_RES = 512;
    const grassMaskBytes = new Uint8Array(GM_RES * GM_RES);
    function stampGrassRect(x0, z0, x1, z1, val) {
      const ix0 = Math.max(0, Math.floor(((x0 + 460) / 920) * GM_RES));
      const ix1 = Math.min(GM_RES - 1, Math.ceil(((x1 + 460) / 920) * GM_RES));
      const iz0 = Math.max(0, Math.floor(((z0 + 460) / 920) * GM_RES));
      const iz1 = Math.min(GM_RES - 1, Math.ceil(((z1 + 460) / 920) * GM_RES));
      for (let z = iz0; z <= iz1; z++) {
        const row = z * GM_RES;
        for (let x = ix0; x <= ix1; x++) grassMaskBytes[row + x] = val;
      }
    }
    function stampGrassCircle(cx, cz, rad, val) {
      const r2 = rad * rad;
      const ix0 = Math.max(0, Math.floor(((cx - rad + 460) / 920) * GM_RES));
      const ix1 = Math.min(GM_RES - 1, Math.ceil(((cx + rad + 460) / 920) * GM_RES));
      const iz0 = Math.max(0, Math.floor(((cz - rad + 460) / 920) * GM_RES));
      const iz1 = Math.min(GM_RES - 1, Math.ceil(((cz + rad + 460) / 920) * GM_RES));
      for (let z = iz0; z <= iz1; z++) {
        const wz = (z + 0.5) * (920 / GM_RES) - 460;
        const dz = wz - cz;
        const row = z * GM_RES;
        for (let x = ix0; x <= ix1; x++) {
          const wx = (x + 0.5) * (920 / GM_RES) - 460;
          const dx = wx - cx;
          if (dx * dx + dz * dz <= r2) grassMaskBytes[row + x] = val;
        }
      }
    }

    const asphaltCol = [0.22, 0.23, 0.25];
    const chromeMat  = { matType: 1, rough: 0.04, metal: 0.99 };
    const rustMat    = { matType: 2, rough: 0.92, metal: 0.18 };
    const skyMat     = { texId: 6, rough: 0.20, metal: 0.40, tileUV: 0.08 };
    const wallMat    = { texId: 7, rough: 0.84, metal: 0.02, tileUV: 0.18 };
    const stoneMat   = { texId: 7, rough: 0.88, metal: 0.04, tileUV: 0.35 };
    const concMat    = { texId: 7, rough: 0.84, metal: 0.04, tileUV: 0.16 };
    const gentengMat = { texId: 7, rough: 0.72, metal: 0.04 };
    const woodMat    = { texId: 7, rough: 0.68, metal: 0.02, tileUV: 0.45 };
    const paveMat    = { texId: 7, rough: 0.86, metal: 0.02, tileUV: 0.32 };
    const leafMat    = { texId: 7, rough: 0.88, metal: 0.0 };
    const grassMat   = { texId: 9, rough: 0.90, metal: 0.0, aoTop: 0.90, aoBot: 0.45 };

    // 1. Base City Ground Plane & Subdivided High-Res Textured Asphalt Roads (15cm clear below asphalt -> zero Z-fighting!)
    roadBaseMesh.addBox(0, -0.25, 0, 1280, 0.20, 1280, [0.14, 0.26, 0.08], { ...grassMat, aoTop: 0.88, aoBot: 0.5 });

    const roadSegs = [-520, -312, -104, 104, 312, 520];
    for (let g of GRID) {
      for (let s = 0; s < roadSegs.length - 1; s++) {
        const a = roadSegs[s], b = roadSegs[s + 1];
        const v0 = (a + 520) / 16.0, v1 = (b + 520) / 16.0;
        // North-South Road (normal strictly +Y = CCW)
        asphaltMesh.addQuad(
          [g - ROAD_HALF, 0.003, b], [g + ROAD_HALF, 0.003, b],
          [g + ROAD_HALF, 0.003, a], [g - ROAD_HALF, 0.003, a],
          [0, 1, 0], [[0, v1], [1, v1], [1, v0], [0, v0]], asphaltCol, [0.82, 0.82, 0.82, 0.82], { texId: 1, rough: 0.78 }
        );
        // East-West Road (+Y CCW, U along lane width so wheel tracks follow road!)
        asphaltMesh.addQuad(
          [a, 0.001, g + ROAD_HALF], [b, 0.001, g + ROAD_HALF],
          [b, 0.001, g - ROAD_HALF], [a, 0.001, g - ROAD_HALF],
          [0, 1, 0], [[1, v0], [1, v1], [0, v1], [0, v0]], asphaltCol, [0.82, 0.82, 0.82, 0.82], { texId: 1, rough: 0.78 }
        );
      }

      for (let seg = -490; seg <= 490; seg += 14) {
        let insideInter = false;
        for (let g2 of GRID) if (Math.abs(seg - g2) < 12) insideInter = true;
        if (insideInter) continue;
        roadBaseMesh.addBox(g, 0.011, seg, 0.22, 0.008, 12.0, [0.88, 0.68, 0.10], { aoTop: 1.0, aoBot: 0.9, rough: 0.6 });
        roadBaseMesh.addBox(g - 4.0, 0.011, seg, 0.14, 0.008, 4.5, [0.88, 0.90, 0.92], { aoTop: 1.0, aoBot: 0.9, rough: 0.6 });
        roadBaseMesh.addBox(g + 4.0, 0.011, seg, 0.14, 0.008, 4.5, [0.88, 0.90, 0.92], { aoTop: 1.0, aoBot: 0.9, rough: 0.6 });

        roadBaseMesh.addBox(seg, 0.009, g, 12.0, 0.008, 0.22, [0.88, 0.68, 0.10], { aoTop: 1.0, aoBot: 0.9, rough: 0.6 });
        roadBaseMesh.addBox(seg, 0.009, g - 4.0, 4.5, 0.008, 0.14, [0.88, 0.90, 0.92], { aoTop: 1.0, aoBot: 0.9, rough: 0.6 });
        roadBaseMesh.addBox(seg, 0.009, g + 4.0, 4.5, 0.008, 0.14, [0.88, 0.90, 0.92], { aoTop: 1.0, aoBot: 0.9, rough: 0.6 });
      }
    }

    // Zebra Crossings & Intersection Traffic Signal Gantries (Signal LEDs drawn dynamically per phase!)
    const intersections = [];
    for (let ix = 0; ix < GRID.length; ix++) {
      for (let iz = 0; iz < GRID.length; iz++) {
        const gx = GRID[ix], gz = GRID[iz];
        for (let s = -6; s <= 6; s += 1.6) {
          roadBaseMesh.addBox(gx + s, 0.012, gz - 10.2, 0.75, 0.008, 2.8, [0.88, 0.90, 0.92], { aoTop: 1.0, aoBot: 0.9 });
          roadBaseMesh.addBox(gx + s, 0.012, gz + 10.2, 0.75, 0.008, 2.8, [0.88, 0.90, 0.92], { aoTop: 1.0, aoBot: 0.9 });
          roadBaseMesh.addBox(gx - 10.2, 0.012, gz + s, 2.8, 0.008, 0.75, [0.88, 0.90, 0.92], { aoTop: 1.0, aoBot: 0.9 });
          roadBaseMesh.addBox(gx + 10.2, 0.012, gz + s, 2.8, 0.008, 0.75, [0.88, 0.90, 0.92], { aoTop: 1.0, aoBot: 0.9 });
        }
        [[gx - 9.8, gz - 9.8, 1], [gx + 9.8, gz + 9.8, -1]].forEach(([px, pz, dir]) => {
          roadBaseMesh.addCylinder(px, 0.35, pz, 0.20, 0.25, 0.48, 8, 'y', [0.46, 0.20, 0.09], rustMat);
          roadBaseMesh.addCylinder(px, 3.1, pz, 0.09, 0.12, 5.4, 8, 'y', [0.22, 0.24, 0.27], { aoTop: 0.95, aoBot: 0.3, rough: 0.45, metal: 0.7 });
          roadBaseMesh.addBox(px + dir * 1.4, 5.65, pz, 2.9, 0.12, 0.12, [0.25, 0.27, 0.30], { metal: 0.7, rough: 0.4 });
          roadBaseMesh.addBox(px + dir * 2.4, 5.30, pz, 0.40, 0.96, 0.32, [0.08, 0.09, 0.10], { aoTop: 0.9, aoBot: 0.35 });
          circleObs.push({ x: px, z: pz, r: 0.4 });
        });
        intersections.push({
          gx, gz,
          phaseOffset: ((ix * 3 + iz * 5) % 4) * 4.0,
          lampNS: [gx - 7.4, 5.30, gz - 9.8],
          lampEW: [gx + 7.4, 5.30, gz + 9.8]
        });
      }
    }

    // Polisi Tidur (Speed Bumps)
    [
      { x: -220, z: -110, axis: 'z' }, { x: 220, z: 110, axis: 'z' },
      { x: -110, z: 220, axis: 'x' }, { x: 110, z: -440, axis: 'x' },
      { x: -440, z: 110, axis: 'z' }, { x: 440, z: -110, axis: 'z' }
    ].forEach(b => {
      speedBumps.push(b);
      if (b.axis === 'z') {
        for (let k = -6.4; k <= 6.4; k += 1.6) {
          const col = (Math.round(k / 1.6) % 2 === 0) ? [0.92, 0.72, 0.05] : [0.10, 0.11, 0.13];
          roadBaseMesh.addBox(b.x + k, 0.04, b.z, 1.55, 0.08, 1.1, col, { aoTop: 0.95, aoBot: 0.22, rough: 0.7 });
        }
      } else {
        for (let k = -6.4; k <= 6.4; k += 1.6) {
          const col = (Math.round(k / 1.6) % 2 === 0) ? [0.92, 0.72, 0.05] : [0.10, 0.11, 0.13];
          roadBaseMesh.addBox(b.x, 0.04, b.z + k, 1.1, 0.08, 1.55, col, { aoTop: 0.95, aoBot: 0.22, rough: 0.7 });
        }
      }
    });

    // === 2. SPATIALLY CHUNKED CITY BLOCKS (4x4 = 16 Chunks with Distance Culling!) ===
    const blockCenters = [-330, -110, 110, 330];
    const blockSize = 220 - SIDEWALK_OUT * 2; // 196.4m
    const chunks = [];

    for (let ix = 0; ix < blockCenters.length; ix++) {
      for (let iz = 0; iz < blockCenters.length; iz++) {
        const bx = blockCenters[ix];
        const bz = blockCenters[iz];

        const roadMesh       = new MeshBuilder();
        const sidewalkMesh   = new MeshBuilder();
        const skyscraperMesh = new MeshBuilder();
        const wallMesh       = new MeshBuilder();
        const stoneMesh      = new MeshBuilder();
        const gentengMesh    = new MeshBuilder();
        const woodMesh       = new MeshBuilder();
        const foliageMesh    = new MeshBuilder();
        const bannerMesh     = new MeshBuilder();

        // Conblock Sidewalk Slab + Textured Organic Lawn Base + Kanstin Curbs + Drainage
        sidewalkMesh.addBox(bx, 0.08, bz, blockSize + 7.6, 0.16, blockSize + 7.6, [0.85, 0.84, 0.82], { ...paveMat, aoTop: 0.96, aoBot: 0.22 });
        roadMesh.addBox(bx, 0.164, bz, blockSize, 0.02, blockSize, [0.18, 0.32, 0.10], grassMat);
        stampGrassRect(bx - blockSize * 0.478, bz - blockSize * 0.478, bx + blockSize * 0.478, bz + blockSize * 0.478, 255);

        const edge = (blockSize + 7.6) * 0.5;
        // Record Pedestrian Walk Loop right down the center of the 3.8m sidewalk!
        sidewalkLoops.push({
          x0: bx - edge + 1.5, x1: bx + edge - 1.5,
          z0: bz - edge + 1.5, z1: bz + edge - 1.5
        });

        for (let k = -edge + 6; k <= edge - 6; k += 8) {
          const isYel = Math.abs(Math.round(k / 8)) % 2 === 0;
          const cCol = isYel ? [0.82, 0.62, 0.06] : [0.10, 0.11, 0.13];
          roadMesh.addBox(bx + k, 0.09, bz + edge, 3.6, 0.18, 0.22, cCol, { aoTop: 0.9, aoBot: 0.14 });
          roadMesh.addBox(bx + k, 0.09, bz - edge, 3.6, 0.18, 0.22, cCol, { aoTop: 0.9, aoBot: 0.14 });
          roadMesh.addBox(bx + edge, 0.09, bz + k, 0.22, 0.18, 3.6, cCol, { aoTop: 0.9, aoBot: 0.14 });
          roadMesh.addBox(bx - edge, 0.09, bz + k, 0.22, 0.18, 3.6, cCol, { aoTop: 0.9, aoBot: 0.14 });
        }

        // Attach perimeter skyline/sidewalk strip onto outer edge chunks!
        if (iz === 0) sidewalkMesh.addBox(bx, 0.08, -520, 220, 0.16, 136, [0.85, 0.84, 0.82], { ...paveMat, aoTop: 0.95, aoBot: 0.25 });
        if (iz === 3) sidewalkMesh.addBox(bx, 0.08,  520, 220, 0.16, 136, [0.85, 0.84, 0.82], { ...paveMat, aoTop: 0.95, aoBot: 0.25 });
        if (ix === 0) sidewalkMesh.addBox(-520, 0.08, bz, 136, 0.16, 220, [0.85, 0.84, 0.82], { ...paveMat, aoTop: 0.95, aoBot: 0.25 });
        if (ix === 3) sidewalkMesh.addBox( 520, 0.08, bz, 136, 0.16, 220, [0.85, 0.84, 0.82], { ...paveMat, aoTop: 0.95, aoBot: 0.25 });

        function addTree(tx, tz, scale = 1.0, isPalm = false) {
          const baseY = CURB_Y;
          stoneMesh.addBox(tx, baseY + 0.08, tz, 1.35 * scale, 0.16, 1.35 * scale, [0.62, 0.60, 0.56], { ...stoneMat, aoTop: 0.85, aoBot: 0.2 });
          circleObs.push({ x: tx, z: tz, r: 0.55 * scale });

          if (isPalm) {
            for (let seg = 0; seg < 4; seg++) {
              const sy = baseY + (seg + 0.5) * 1.55 * scale;
              const ox = seg * 0.08 * scale;
              roadMesh.addCylinder(tx + ox, sy, tz, (0.20 - seg * 0.025) * scale, (0.23 - seg * 0.025) * scale, 1.62 * scale, 7, 'y', [0.38, 0.32, 0.26], { aoTop: 0.85, aoBot: 0.35, rough: 0.94 });
            }
            const topX = tx + 0.28 * scale, topY = baseY + 6.1 * scale;
            for (let a = 0; a < 8; a++) {
              const ang = (a / 8) * Math.PI * 2 + 0.2;
              const dx = Math.cos(ang), dz = Math.sin(ang);
              foliageMesh.addOrganicCrown(topX + dx * 1.35 * scale, topY + 0.2 * scale, tz + dz * 1.35 * scale, 1.15 * scale, 0.28 * scale, 0.55 * scale, [0.48, 0.72, 0.38], leafMat);
              foliageMesh.addOrganicCrown(topX + dx * 2.35 * scale, topY - 0.35 * scale, tz + dz * 2.35 * scale, 0.85 * scale, 0.22 * scale, 0.42 * scale, [0.42, 0.66, 0.32], leafMat);
            }
          } else {
            woodMesh.addCylinder(tx, baseY + 1.45 * scale, tz, 0.21 * scale, 0.34 * scale, 2.9 * scale, 7, 'y', [0.42, 0.32, 0.24], { ...woodMat, aoTop: 0.85, aoBot: 0.2 });
            woodMesh.addCylinder(tx - 0.42 * scale, baseY + 2.9 * scale, tz + 0.2 * scale, 0.12 * scale, 0.18 * scale, 1.5 * scale, 6, 'y', [0.42, 0.32, 0.24], woodMat);
            woodMesh.addCylinder(tx + 0.42 * scale, baseY + 3.0 * scale, tz - 0.2 * scale, 0.12 * scale, 0.18 * scale, 1.6 * scale, 6, 'y', [0.42, 0.32, 0.24], woodMat);
            foliageMesh.addOrganicCrown(tx, baseY + 4.35 * scale, tz, 2.15 * scale, 1.55 * scale, 2.05 * scale, [0.58, 0.78, 0.46], leafMat);
            foliageMesh.addOrganicCrown(tx - 1.15 * scale, baseY + 3.75 * scale, tz + 0.65 * scale, 1.45 * scale, 1.15 * scale, 1.40 * scale, [0.48, 0.70, 0.38], leafMat);
            foliageMesh.addOrganicCrown(tx + 1.10 * scale, baseY + 3.95 * scale, tz - 0.55 * scale, 1.40 * scale, 1.20 * scale, 1.45 * scale, [0.64, 0.84, 0.50], leafMat);
          }
        }

        function addPKLStall(px, pz, rotAxis, kind, rngFn) {
          const y = CURB_Y;
          const tarpColors = [
            [0.05, 0.44, 0.88], [0.92, 0.40, 0.06], [0.08, 0.58, 0.32], [0.88, 0.66, 0.08]
          ];
          const tCol = tarpColors[Math.floor(rngFn() * tarpColors.length)];
          pklSpots.push({
            x: px, z: pz,
            dirX: rotAxis === 'z' ? (px > bx ? 1 : -1) : 0,
            dirZ: rotAxis === 'x' ? (pz > bz ? 1 : -1) : 0,
            kind
          });

          if (kind === 'warung') {
            const w = rotAxis === 'z' ? 2.6 : 4.6;
            const d = rotAxis === 'z' ? 4.6 : 2.6;
            const hx = w * 0.46, hz = d * 0.46;
            [[-hx, -hz], [hx, -hz], [-hx, hz], [hx, hz]].forEach(([ox, oz]) => {
              roadMesh.addCylinder(px + ox, y + 0.28, pz + oz, 0.04, 0.055, 0.56, 6, 'y', [0.46, 0.20, 0.08], rustMat);
              roadMesh.addCylinder(px + ox, y + 1.48, pz + oz, 0.032, 0.034, 1.92, 6, 'y', [0.78, 0.80, 0.84], { aoTop: 0.9, aoBot: 0.3, rough: 0.42, metal: 0.65 });
            });
            roadMesh.addBox(px, y + 2.46, pz, rotAxis === 'z' ? 0.06 : w, 0.06, rotAxis === 'z' ? d : 0.06, [0.48, 0.22, 0.10], rustMat);
            roadMesh.addTarpSheet(px, y + 2.52, pz, w + 0.45, d + 0.45, 0.20, 4, 5, tCol, 1.35);

            const by0 = y + 0.90, by1 = y + 1.88;
            if (rotAxis === 'z') {
              const spX = px + (px > bx ? -1.22 : 1.22);
              const z0 = pz - d * 0.45, z1 = pz + d * 0.45;
              bannerMesh.addQuad([spX,by0,z1],[spX,by0,z0],[spX,by1,z0],[spX,by1,z1],[1,0,0],[[0,1],[1,1],[1,0],[0,0]],[1,1,1],[0.45,0.45,0.95,0.95]);
              bannerMesh.addQuad([spX-0.02,by0,z0],[spX-0.02,by0,z1],[spX-0.02,by1,z1],[spX-0.02,by1,z0],[-1,0,0],[[0,1],[1,1],[1,0],[0,0]],[1,1,1],[0.45,0.45,0.95,0.95]);
            } else {
              const spZ = pz + (pz > bz ? -1.22 : 1.22);
              const x0 = px - w * 0.45, x1 = px + w * 0.45;
              bannerMesh.addQuad([x0,by0,spZ],[x1,by0,spZ],[x1,by1,spZ],[x0,by1,spZ],[0,0,1],[[0,1],[1,1],[1,0],[0,0]],[1,1,1],[0.45,0.45,0.95,0.95]);
              bannerMesh.addQuad([x1,by0,spZ-0.02],[x0,by0,spZ-0.02],[x0,by1,spZ-0.02],[x1,by1,spZ-0.02],[0,0,-1],[[0,1],[1,1],[1,0],[0,0]],[1,1,1],[0.45,0.45,0.95,0.95]);
            }

            const tw = rotAxis === 'z' ? 0.78 : 2.15;
            const td = rotAxis === 'z' ? 2.15 : 0.78;
            woodMesh.addBox(px, y + 0.74, pz, tw, 0.05, td, [0.85, 0.74, 0.58], woodMat);
            roadMesh.addBox(px, y + 0.77, pz, tw * 0.72, 0.015, td * 0.82, [0.82, 0.16, 0.14], { rough: 0.45 });
            [[-tw*0.42, -td*0.42], [tw*0.42, -td*0.42], [-tw*0.42, td*0.42], [tw*0.42, td*0.42]].forEach(([lx, lz]) => {
              woodMesh.addBox(px + lx, y + 0.36, pz + lz, 0.06, 0.72, 0.06, [0.55, 0.42, 0.28], woodMat);
            });
            roadMesh.addCylinder(px + 0.1, y + 0.86, pz - 0.15, 0.04, 0.045, 0.18, 6, 'y', [0.18, 0.08, 0.04], { rough: 0.2 });
            roadMesh.addCylinder(px - 0.08, y + 0.84, pz + 0.1, 0.045, 0.045, 0.12, 6, 'y', [0.82, 0.14, 0.08], { rough: 0.25 });

            const bxOff = rotAxis === 'z' ? -0.78 : 0;
            const bzOff = rotAxis === 'z' ? 0 : -0.78;
            woodMesh.addBox(px + bxOff, y + 0.44, pz + bzOff, rotAxis === 'z' ? 0.32 : 1.95, 0.05, rotAxis === 'z' ? 1.95 : 0.32, [0.78, 0.62, 0.44], woodMat);
            const stoolCols = [[0.86, 0.16, 0.14], [0.12, 0.44, 0.84]];
            for (let s = 0; s < 3; s++) {
              const off = (s - 1) * 0.85;
              const sx = rotAxis === 'z' ? px + 0.74 : px + off;
              const sz = rotAxis === 'z' ? pz + off : pz + 0.74;
              roadMesh.addCylinder(sx, y + 0.23, sz, 0.14, 0.17, 0.46, 8, 'y', stoolCols[s % 2], { aoTop: 0.92, aoBot: 0.22, rough: 0.38 });
            }
            const stX = rotAxis === 'z' ? px : px + w * 0.34;
            const stZ = rotAxis === 'z' ? pz + d * 0.34 : pz;
            woodMesh.addBox(stX, y + 0.45, stZ, 0.68, 0.86, 0.62, [0.72, 0.56, 0.38], woodMat);
            roadMesh.addCylinder(stX, y + 0.94, stZ, 0.24, 0.18, 0.14, 10, 'y', [0.95, 0.97, 1.0], chromeMat);
            roadMesh.addCylinder(stX + 0.45, y + 0.24, stZ + 0.15, 0.16, 0.16, 0.44, 8, 'y', [0.16, 0.68, 0.26], { aoTop: 0.9, aoBot: 0.25, rough: 0.45 });
            roadMesh.addCylinder(px, y + 2.04, pz, 0.06, 0.22, 0.12, 8, 'y', [0.85, 0.20, 0.12], { aoTop: 0.9, aoBot: 0.4 });
            roadMesh.addCylinder(px, y + 1.96, pz, 0.06, 0.05, 0.12, 6, 'y', [1.0, 0.86, 0.48], { matType: 8, emissive: 3.6 });
            colliders.push({ x0: px - w * 0.45, z0: pz - d * 0.45, x1: px + w * 0.45, z1: pz + d * 0.45 });
          } else {
            const gw = rotAxis === 'z' ? 0.96 : 1.85;
            const gd = rotAxis === 'z' ? 1.85 : 0.96;
            [-gw * 0.50, gw * 0.50].forEach(wx => {
              roadMesh.addCylinder(px + wx, y + 0.26, pz, 0.26, 0.26, 0.06, 12, 'x', [0.08, 0.09, 0.10], { rough: 0.88, aoBot: 0.25 });
              roadMesh.addCylinder(px + wx, y + 0.26, pz, 0.18, 0.18, 0.07, 10, 'x', [0.92, 0.94, 0.98], chromeMat);
            });
            roadMesh.addBox(px, y + 0.36, pz, gw * 0.84, 0.09, gd * 0.88, [0.46, 0.19, 0.08], rustMat);
            woodMesh.addBox(px, y + 0.86, pz, gw, 0.88, gd, [0.82, 0.66, 0.46], woodMat);
            roadMesh.addBox(px, y + 0.48, pz, gw + 0.02, 0.14, gd + 0.02, [0.06, 0.44, 0.78], { aoTop: 0.85, aoBot: 0.25, rough: 0.5 });
            const etZ = rotAxis === 'z' ? pz + 0.34 : pz;
            const etX = rotAxis === 'z' ? px : px + 0.34;
            roadMesh.addBox(etX, y + 1.62, etZ, gw * 0.88, 0.62, gd * 0.46, [0.72, 0.86, 0.94], { matType: 4, rough: 0.06, aoTop: 1.0, aoBot: 0.5 });
            roadMesh.addBox(etX, y + 1.86, etZ, gw * 0.76, 0.08, gd * 0.22, [1.0, 0.92, 0.68], { matType: 8, emissive: 2.6 });
            roadMesh.addBox(etX, y + 1.94, etZ, gw * 0.92, 0.05, gd * 0.50, [0.90, 0.92, 0.95], chromeMat);
            const potX = rotAxis === 'z' ? px : px - 0.42;
            const potZ = rotAxis === 'z' ? pz - 0.42 : pz;
            roadMesh.addCylinder(potX, y + 1.50, potZ, 0.26, 0.25, 0.44, 12, 'y', [0.96, 0.98, 1.0], chromeMat);
            roadMesh.addBox(etX, y + 2.12, etZ, 0.28, 0.34, 0.28, [0.08, 0.48, 0.88], { rough: 0.32, metal: 0.55 });
            roadMesh.addCylinder(px, y + 2.0, pz, 0.025, 0.028, 1.5, 6, 'y', [0.90, 0.92, 0.95], chromeMat);
            roadMesh.addOctagonalUmbrella(px, y + 2.58, pz, 1.45, 0.52, tCol, 1.15);
            circleObs.push({ x: px, z: pz, r: 0.95 });
          }
        }

        function addFramedWindow(wx, wy, wz, winW, winH, axis, glowCol, emStr = 2.3) {
          const fw = 0.08;
          if (axis === 'z') {
            // Outer white/dark aluminum window frame + sill + 4-pane interior mullions
            wallMesh.addBox(wx, wy, wz, winW + fw * 2, winH + fw * 2, 0.07, [0.88, 0.88, 0.86], { ...wallMat, aoTop: 0.85, aoBot: 0.28 });
            roadMesh.addBox(wx, wy - winH * 0.5 - 0.06, wz + 0.02, winW + fw * 3, 0.08, 0.16, [0.76, 0.75, 0.73], stoneMat);
            roadMesh.addBox(wx, wy, wz + 0.025, winW, winH, 0.04, glowCol, { matType: 8, emissive: emStr });
            // Vertical & horizontal window mullion crossbars
            roadMesh.addBox(wx, wy, wz + 0.042, 0.06, winH + 0.04, 0.04, [0.16, 0.17, 0.20], { rough: 0.45 });
            roadMesh.addBox(wx, wy + 0.04, wz + 0.042, winW + 0.04, 0.05, 0.04, [0.16, 0.17, 0.20], { rough: 0.45 });
          } else {
            wallMesh.addBox(wx, wy, wz, 0.07, winH + fw * 2, winW + fw * 2, [0.88, 0.88, 0.86], { ...wallMat, aoTop: 0.85, aoBot: 0.28 });
            roadMesh.addBox(wx + 0.02, wy - winH * 0.5 - 0.06, wz, 0.16, 0.08, winW + fw * 3, [0.76, 0.75, 0.73], stoneMat);
            roadMesh.addBox(wx + 0.025, wy, wz, 0.04, winH, winW, glowCol, { matType: 8, emissive: emStr });
            roadMesh.addBox(wx + 0.042, wy, wz, 0.04, winH + 0.04, 0.06, [0.16, 0.17, 0.20], { rough: 0.45 });
            roadMesh.addBox(wx + 0.042, wy + 0.04, wz, 0.04, 0.05, winW + 0.04, [0.16, 0.17, 0.20], { rough: 0.45 });
          }
        }

        function addHouse(hx, hz, w, d, wallH, wallCol, facingZ) {
          const y = CURB_Y;
          const dir = facingZ ? 1 : -1;
          const warmWinCol = ((Math.abs(Math.round(hx + hz)) % 3) === 0) ? [0.95, 0.92, 0.82] : [1.0, 0.80, 0.42];
          stoneMesh.addBox(hx, y + 0.32, hz, w + 0.24, 0.64, d + 0.24, [0.88, 0.86, 0.84], { ...stoneMat, aoTop: 0.85, aoBot: 0.14 });
          wallMesh.addBox(hx, y + 0.64 + (wallH - 0.64) * 0.5, hz, w, wallH - 0.64, d, wallCol, { ...wallMat, aoTop: 0.96, aoBot: 0.35 });

          const fz = hz + dir * (d * 0.5);
          const bzWall = hz - dir * (d * 0.5);
          sidewalkMesh.addBox(hx, y + 0.14, fz + dir * 1.1, w * 0.68, 0.28, 2.2, [0.88, 0.84, 0.78], { ...paveMat, aoTop: 0.9, aoBot: 0.18 });
          stoneMesh.addBox(hx - w * 0.28, y + 1.45, fz + dir * 1.95, 0.36, 2.6, 0.36, [0.86, 0.84, 0.82], { ...stoneMat, aoTop: 0.9, aoBot: 0.16 });
          stoneMesh.addBox(hx + w * 0.28, y + 1.45, fz + dir * 1.95, 0.36, 2.6, 0.36, [0.86, 0.84, 0.82], { ...stoneMat, aoTop: 0.9, aoBot: 0.16 });
          wallMesh.addBox(hx, y + 2.84, fz + dir * 1.15, w * 0.74, 0.18, 2.4, [0.92, 0.91, 0.89], { ...wallMat, aoTop: 0.95, aoBot: 0.22 });
          // Warm veranda/porch ceiling lamp that lights up every house evening–dawn
          roadMesh.addBox(hx, y + 2.71, fz + dir * 1.05, 0.42, 0.08, 0.42, [1.0, 0.86, 0.52], { matType: 8, emissive: 2.8 });

          roadMesh.addBox(hx - w * 0.18, y + 1.32, fz + dir * 0.03, 1.08, 2.22, 0.08, [0.12, 0.10, 0.09], { aoTop: 0.5, aoBot: 0.12 });
          woodMesh.addBox(hx - w * 0.18, y + 1.24, fz + dir * 0.05, 0.92, 2.02, 0.06, [0.78, 0.64, 0.52], woodMat);
          roadMesh.addBox(hx - w * 0.26, y + 1.22, fz + dir * 0.09, 0.05, 0.14, 0.05, [0.95, 0.96, 0.98], chromeMat);
          // Warm illuminated upper doorway transom glass
          roadMesh.addBox(hx - w * 0.18, y + 2.54, fz + dir * 0.05, 0.96, 0.34, 0.05, warmWinCol, { matType: 8, emissive: 2.0 });

          // Detailed 4-Pane Framed Glass Windows across ALL 4 walls (Front, Back, Left, Right)!
          const wx = hx + w * 0.20;
          addFramedWindow(wx, y + 1.62, fz + dir * 0.03, 1.66, 1.18, 'z', warmWinCol, 2.4);
          addFramedWindow(hx - w * 0.34, y + 1.68, fz + dir * 0.03, 0.98, 1.06, 'z', warmWinCol, 2.2);
          addFramedWindow(wx, y + 1.62, bzWall - dir * 0.03, 1.48, 1.08, 'z', warmWinCol, 2.2);
          addFramedWindow(hx - w * 0.24, y + 1.62, bzWall - dir * 0.03, 1.16, 1.02, 'z', warmWinCol, 2.0);
          addFramedWindow(hx + w * 0.5 + 0.03, y + 1.65, hz - d * 0.18, 1.18, 1.02, 'x', warmWinCol, 2.1);
          addFramedWindow(hx + w * 0.5 + 0.03, y + 1.65, hz + d * 0.20, 1.02, 0.96, 'x', warmWinCol, 2.0);
          addFramedWindow(hx - w * 0.5 - 0.03, y + 1.65, hz - d * 0.18, 1.18, 1.02, 'x', warmWinCol, 2.1);
          addFramedWindow(hx - w * 0.5 - 0.03, y + 1.65, hz + d * 0.20, 1.02, 0.96, 'x', warmWinCol, 2.0);
          if (wallH > 4.9) {
            // Second-story gable/attic dormer windows on tall two-story houses!
            addFramedWindow(hx, y + 3.45, fz + dir * 0.03, 1.38, 0.94, 'z', warmWinCol, 2.3);
            addFramedWindow(hx, y + 3.45, bzWall - dir * 0.03, 1.38, 0.94, 'z', warmWinCol, 2.1);
          }

          wallMesh.addBox(wx, y + 2.34, fz + dir * 0.26, 1.92, 0.12, 0.52, [0.90, 0.89, 0.86], { ...wallMat, aoTop: 0.95, aoBot: 0.2 });
          roadMesh.addBox(hx + w * 0.38, y + 2.48, fz + dir * 0.22, 0.68, 0.48, 0.28, [0.86, 0.87, 0.88], { aoTop: 0.9, aoBot: 0.35, rough: 0.45 });

          const roofPeak = 2.1 + w * 0.08;
          gentengMesh.addPitchedRoof(hx, y + wallH, hz, w + 1.5, d + 1.5, roofPeak, [0.88, 0.72, 0.62], { ...gentengMat, gableColor: wallCol });
          gentengMesh.addBox(hx, y + wallH + roofPeak + 0.04, hz, 0.32, 0.22, d + 1.55, [0.78, 0.34, 0.18], gentengMat);
          roadMesh.addCylinder(hx - w * 0.34, y + wallH + 0.85, hz - dir * d * 0.32, 0.48, 0.50, 1.15, 10, 'y', [0.92, 0.46, 0.06], { aoTop: 0.95, aoBot: 0.35, rough: 0.38 });

          const cpX = hx - w * 0.14;
          const cpZ = fz + dir * 2.6;
          roadMesh.addBox(cpX, y + 2.55, cpZ, w * 0.52, 0.07, 3.0, [0.56, 0.32, 0.22], { matType: 2, texId: 5, uvScale: 8.0, aoTop: 0.85, aoBot: 0.30 });
          roadMesh.addCylinder(cpX - w * 0.23, y + 1.28, cpZ + dir * 1.35, 0.045, 0.045, 2.54, 6, 'y', [0.46, 0.20, 0.09], rustMat);
          roadMesh.addCylinder(cpX + w * 0.23, y + 1.28, cpZ + dir * 1.35, 0.045, 0.045, 2.54, 6, 'y', [0.46, 0.20, 0.09], rustMat);

          const pagZ = fz + dir * 4.2;
          stoneMesh.addBox(hx, y + 0.28, pagZ, w + 0.8, 0.56, 0.22, [0.82, 0.80, 0.78], { ...stoneMat, aoTop: 0.85, aoBot: 0.14 });
          [-w * 0.5, -w * 0.08, w * 0.5].forEach(pxOff => {
            stoneMesh.addBox(hx + pxOff, y + 0.82, pagZ, 0.44, 1.64, 0.44, [0.85, 0.83, 0.80], { ...stoneMat, aoTop: 0.95, aoBot: 0.14 });
            roadMesh.addBox(hx + pxOff, y + 1.72, pagZ, 0.26, 0.22, 0.26, [1.0, 0.86, 0.50], { matType: 8, emissive: 2.5 });
          });
          for (let bxOff = -w * 0.45; bxOff <= w * 0.45; bxOff += 0.65) {
            if (Math.abs(bxOff + w * 0.08) < 0.35) continue;
            roadMesh.addBox(hx + bxOff, y + 0.98, pagZ, 0.05, 0.88, 0.05, [0.10, 0.11, 0.13], { metal: 0.75, rough: 0.38 });
          }
          roadMesh.addBox(hx, y + 1.38, pagZ, w + 0.4, 0.05, 0.07, [0.10, 0.11, 0.13], { metal: 0.75, rough: 0.38 });

          const minZ = Math.min(hz - d * 0.54, pagZ - 0.35);
          const maxZ = Math.max(hz + d * 0.54, pagZ + 0.35);
          colliders.push({ x0: hx - w * 0.54, z0: minZ, x1: hx + w * 0.54, z1: maxZ });
        }

        // Jakarta Luxury Shopping Mall (Grand Atrium Glass, Neon Signboards, Porte-Cochere Canopy & Illuminated Skylights!)
        function addMall(mx, mz, w, d, h, themeNeon = [0.06, 0.90, 1.0], entranceDir = 1) {
          const y = CURB_Y;
          // Granite plaza base & drive-up paved apron
          stoneMesh.addBox(mx, y + 0.24, mz, w + 6.0, 0.48, d + 6.0, [0.84, 0.82, 0.80], { ...stoneMat, aoTop: 0.92, aoBot: 0.2 });
          stampGrassRect(mx - w * 0.5 - 3.6, mz - d * 0.5 - 3.6, mx + w * 0.5 + 3.6, mz + d * 0.5 + 3.6, 0);

          // Main tiered composite stone & aluminum facade podium
          wallMesh.addBox(mx, y + h * 0.5, mz, w, h, d, [0.82, 0.84, 0.87], { ...wallMat, aoTop: 0.98, aoBot: 0.22 });
          // Stepped recessed glazed curtain gallery bands along all 4 sides + mullions!
          for (let fl = 4.2; fl < h - 2.2; fl += 5.2) {
            roadMesh.addBox(mx, y + fl, mz, w + 0.26, 2.55, d + 0.26, [0.16, 0.28, 0.38], { matType: 4, rough: 0.05 });
            roadMesh.addBox(mx, y + fl, mz, w + 0.20, 1.75, d + 0.20, [1.0, 0.88, 0.62], { matType: 8, emissive: 2.2 });
            wallMesh.addBox(mx, y + fl + 1.45, mz, w + 0.55, 0.35, d + 0.55, [0.70, 0.72, 0.75], wallMat);
          }

          // Vertical Aluminum Curtain Mullions around perimeter
          for (let ox = -w * 0.44; ox <= w * 0.44 + 0.1; ox += w * 0.22) {
            wallMesh.addBox(mx + ox, y + h * 0.5, mz, 0.52, h, d + 0.48, [0.68, 0.70, 0.74], wallMat);
          }
          for (let oz = -d * 0.44; oz <= d * 0.44 + 0.1; oz += d * 0.22) {
            wallMesh.addBox(mx, y + h * 0.5, mz + oz, w + 0.48, h, 0.52, [0.68, 0.70, 0.74], wallMat);
          }

          // Grand Entrance Curtain Glass Atrium + Golden Cove Chandelier Glow + Porte-Cochere Canopy!
          const fz = mz + entranceDir * (d * 0.5 + 0.35);
          roadMesh.addBox(mx, y + h * 0.44, fz, w * 0.48, h * 0.78, 0.75, [0.12, 0.24, 0.34], { matType: 4, rough: 0.04 });
          roadMesh.addBox(mx, y + h * 0.44, fz - entranceDir * 0.12, w * 0.44, h * 0.70, 0.35, [1.0, 0.90, 0.66], { matType: 8, emissive: 2.6 });
          roadMesh.addBox(mx, y + 4.4, fz + entranceDir * 2.4, w * 0.54, 0.32, 4.6, [0.88, 0.90, 0.94], chromeMat);
          roadMesh.addBox(mx, y + 4.55, fz + entranceDir * 4.65, w * 0.52, 0.26, 0.16, themeNeon, { matType: 8, emissive: 3.1 });
          [-w * 0.22, 0, w * 0.22].forEach(cx => {
            roadMesh.addCylinder(mx + cx, y + 2.3, fz + entranceDir * 3.8, 0.26, 0.28, 4.4, 8, 'y', [0.92, 0.94, 0.98], chromeMat);
          });

          // Giant Backlit Rooftop & Parapet Mall Signboards + Illuminated Atrium Skylight Crown!
          wallMesh.addBox(mx, y + h + 0.9, mz, w + 0.8, 1.8, d + 0.8, [0.54, 0.56, 0.60], wallMat);
          roadMesh.addBox(mx, y + h + 1.95, mz, w + 0.95, 0.38, d + 0.95, themeNeon, { matType: 8, emissive: 3.2 });
          // Glowing Front & Back Facade Mall Logos
          roadMesh.addBox(mx, y + h - 1.2, fz + entranceDir * 0.45, w * 0.46, 1.85, 0.24, [0.06, 0.08, 0.12], { rough: 0.4 });
          roadMesh.addBox(mx, y + h - 1.2, fz + entranceDir * 0.60, w * 0.42, 1.30, 0.10, themeNeon, { matType: 8, emissive: 3.4 });
          roadMesh.addBox(mx, y + h - 1.2, mz - entranceDir * (d * 0.5 + 0.55), w * 0.42, 1.30, 0.14, themeNeon, { matType: 8, emissive: 3.0 });

          // Illuminated Rooftop Glass Atrium Vault + Rooftop Chiller Units
          roadMesh.addBox(mx, y + h + 1.8, mz, w * 0.46, 2.2, d * 0.46, [0.16, 0.30, 0.42], { matType: 4, rough: 0.04 });
          roadMesh.addBox(mx, y + h + 1.6, mz, w * 0.42, 1.6, d * 0.42, [1.0, 0.88, 0.60], { matType: 8, emissive: 2.3 });
          wallMesh.addBox(mx - w * 0.32, y + h + 2.2, mz - d * 0.28, 4.2, 1.8, 3.6, [0.68, 0.70, 0.74], wallMat);

          colliders.push({ x0: mx - w * 0.54, z0: mz - d * 0.54, x1: mx + w * 0.54, z1: mz + d * 0.54 });
        }

        function addBuilding(bldgX, bldgZ, w, d, h, style, rngFn) {
          const y = CURB_Y;
          const neonPalettes = [
            [0.06, 0.90, 1.0],
            [0.14, 0.62, 1.0],
            [1.0, 0.72, 0.14],
            [0.14, 0.96, 0.62],
            [0.98, 0.26, 0.82]
          ];
          const neonCol = neonPalettes[Math.floor(rngFn() * neonPalettes.length)];
          if (style === 'skyscraper') {
            const glassTints = [[0.65, 0.78, 0.88], [0.58, 0.72, 0.82], [0.76, 0.78, 0.80], [0.68, 0.76, 0.74]];
            const col = glassTints[Math.floor(rngFn() * glassTints.length)];
            const finCol = [0.72, 0.73, 0.75];

            stoneMesh.addBox(bldgX, y + 2.6, bldgZ, w + 2.2, 5.2, d + 2.2, [0.76, 0.75, 0.73], { ...stoneMat, aoTop: 0.85, aoBot: 0.14 });
            roadMesh.addBox(bldgX, y + 2.1, bldgZ, w + 2.35, 3.4, d + 2.35, [0.10, 0.16, 0.22], { matType: 4, rough: 0.06, aoTop: 0.4, aoBot: 0.12 });
            // Illuminated night lobby glass strip
            roadMesh.addBox(bldgX, y + 1.8, bldgZ, w + 2.40, 1.9, d + 2.40, [1.0, 0.88, 0.62], { matType: 8, emissive: 1.9 });
            [-w * 0.48, 0, w * 0.48].forEach(px => {
              stoneMesh.addBox(bldgX + px, y + 2.6, bldgZ + d * 0.5 + 1.25, 1.35, 5.2, 0.65, [0.85, 0.84, 0.82], stoneMat);
              stoneMesh.addBox(bldgX + px, y + 2.6, bldgZ - d * 0.5 - 1.25, 1.35, 5.2, 0.65, [0.85, 0.84, 0.82], stoneMat);
            });
            roadMesh.addBox(bldgX, y + 4.3, bldgZ + d * 0.5 + 2.4, w * 0.45, 0.18, 2.4, [0.88, 0.91, 0.95], chromeMat);
            roadMesh.addBox(bldgX, y + 4.42, bldgZ + d * 0.5 + 3.55, w * 0.42, 0.14, 0.12, neonCol, { matType: 8, emissive: 2.6 });

            const h1 = h * 0.62, h2 = h * 0.38;
            skyscraperMesh.addBox(bldgX, y + 5.2 + h1 * 0.5, bldgZ, w, h1, d, col, { ...skyMat, aoTop: 1.0, aoBot: 0.22 });
            skyscraperMesh.addBox(bldgX, y + 5.2 + h1 + h2 * 0.5, bldgZ, w * 0.84, h2, d * 0.84, col, { ...skyMat, aoTop: 1.0, aoBot: 0.30 });

            // Visible 3D Architectural Horizontal Floor Spandrels & Window Mullions on Skyscraper Tiers!
            for (let fl = 5.4; fl < h1 - 1.5; fl += 5.4) {
              wallMesh.addBox(bldgX, y + 5.2 + fl, bldgZ, w + 0.52, 0.42, d + 0.52, finCol, wallMat);
            }
            wallMesh.addBox(bldgX, y + 5.2 + h1 * 0.5, bldgZ, w + 0.56, h1, 0.55, finCol, wallMat);
            wallMesh.addBox(bldgX, y + 5.2 + h1 * 0.5, bldgZ, 0.55, h1, d + 0.56, finCol, wallMat);
            wallMesh.addBox(bldgX, y + 5.2 + h1 + h2 * 0.5, bldgZ, w * 0.84 + 0.44, h2, 0.48, finCol, wallMat);
            wallMesh.addBox(bldgX, y + 5.2 + h1 + h2 * 0.5, bldgZ, 0.48, h2, d * 0.84 + 0.44, finCol, wallMat);

            [[-w * 0.5, -d * 0.5], [w * 0.5, -d * 0.5], [-w * 0.5, d * 0.5], [w * 0.5, d * 0.5]].forEach(([fx, fz]) => {
              wallMesh.addBox(bldgX + fx, y + 5.2 + h1 * 0.5, bldgZ + fz, 1.45, h1 + 0.6, 1.45, finCol, wallMat);
              // Corner vertical architectural neon strips shining cleanly at night
              roadMesh.addBox(bldgX + fx * 1.04, y + 5.2 + h1 * 0.5, bldgZ + fz * 1.04, 0.22, h1 - 1.2, 0.22, neonCol, { matType: 8, emissive: 2.8 });
            });
            wallMesh.addBox(bldgX, y + 5.2 + h1, bldgZ, w + 0.9, 0.85, d + 0.9, finCol, wallMat);
            // Setback mid-tower neon collar
            roadMesh.addBox(bldgX, y + 5.2 + h1 + 0.52, bldgZ, w + 1.05, 0.28, d + 1.05, neonCol, { matType: 8, emissive: 2.6 });

            const topY = y + 5.2 + h;
            wallMesh.addBox(bldgX, topY + 0.6, bldgZ, w * 0.86, 1.2, d * 0.86, [0.58, 0.60, 0.64], wallMat);
            // Rooftop crown neon signature band!
            roadMesh.addBox(bldgX, topY + 1.26, bldgZ, w * 0.88, 0.32, d * 0.88, neonCol, { matType: 8, emissive: 3.1 });
            wallMesh.addBox(bldgX - w * 0.14, topY + 2.2, bldgZ + d * 0.12, w * 0.32, 2.2, d * 0.28, [0.46, 0.48, 0.52], wallMat);
            roadMesh.addCylinder(bldgX + w * 0.16, topY + 1.8, bldgZ - d * 0.12, 0.95, 0.95, 1.2, 8, 'y', [0.76, 0.78, 0.80], chromeMat);
            roadMesh.addCylinder(bldgX, topY + 4.8, bldgZ, 0.10, 0.22, 6.2, 8, 'y', [0.95, 0.97, 1.0], chromeMat);
            roadMesh.addBox(bldgX, topY + 8.0, bldgZ, 0.35, 0.35, 0.35, [1.0, 0.12, 0.08], { matType: 5, emissive: 3.4 });
          } else {
            const rukoCols = [[0.88, 0.84, 0.76], [0.80, 0.86, 0.88], [0.88, 0.80, 0.72], [0.82, 0.86, 0.80]];
            const col = rukoCols[Math.floor(rngFn() * rukoCols.length)];
            wallMesh.addBox(bldgX, y + h * 0.5, bldgZ, w, h, d, col, { ...wallMat, aoTop: 0.96, aoBot: 0.16 });
            for (let ux = -w * 0.5; ux <= w * 0.5 + 0.1; ux += w / 3) {
              wallMesh.addBox(bldgX + ux, y + h * 0.5, bldgZ + d * 0.5 + 0.1, 0.45, h, 0.35, [0.76, 0.75, 0.72], wallMat);
            }
            for (let u = -1; u <= 1; u++) {
              const rx = bldgX + u * (w * 0.32);
              const shopNeon = neonPalettes[Math.abs(Math.floor(rngFn() * 10) + u) % neonPalettes.length];
              roadMesh.addBox(rx, y + 1.55, bldgZ + d * 0.5 + 0.06, w * 0.26, 2.95, 0.08, [0.48, 0.51, 0.55], { texId: 5, uvScale: 10.0, rough: 0.48, metal: 0.65, aoBot: 0.14 });
              // Framed 4-Pane Illuminated Upper Floor Windows (Front AND Rear walls!)
              addFramedWindow(rx, y + 5.2, bldgZ + d * 0.5 + 0.04, w * 0.20, 1.55, 'z', [1.0, 0.84, 0.48], 2.3);
              addFramedWindow(rx, y + 7.6, bldgZ + d * 0.5 + 0.04, w * 0.20, 1.55, 'z', [0.82, 0.92, 1.0], 2.1);
              addFramedWindow(rx, y + 5.2, bldgZ - d * 0.5 - 0.04, w * 0.20, 1.55, 'z', [1.0, 0.84, 0.48], 2.1);
              addFramedWindow(rx, y + 7.6, bldgZ - d * 0.5 - 0.04, w * 0.20, 1.55, 'z', [1.0, 0.82, 0.46], 1.9);
              // Glowing neon storefront signboards above ground canopy
              roadMesh.addBox(rx, y + 3.55, bldgZ + d * 0.5 + 0.16, w * 0.27, 0.42, 0.12, shopNeon, { matType: 8, emissive: 2.8 });
              roadMesh.addBox(rx + w * 0.11, y + 4.1, bldgZ + d * 0.5 + 0.24, 0.62, 0.44, 0.26, [0.86, 0.87, 0.88], { rough: 0.45 });
            }
            // Side Wall Upper Ruko Framed Windows (+X / -X)
            [-1, 1].forEach(sd => {
              addFramedWindow(bldgX + sd * (w * 0.5 + 0.04), y + 5.2, bldgZ, d * 0.28, 1.48, 'x', [1.0, 0.84, 0.48], 2.0);
              addFramedWindow(bldgX + sd * (w * 0.5 + 0.04), y + 7.6, bldgZ, d * 0.28, 1.48, 'x', [0.86, 0.94, 1.0], 1.9);
            });
            wallMesh.addBox(bldgX, y + 3.25, bldgZ + d * 0.5 + 0.9, w * 0.98, 0.22, 1.8, [0.74, 0.73, 0.70], wallMat);
            roadMesh.addBox(bldgX, y + 3.12, bldgZ + d * 0.5 + 0.85, w * 0.90, 0.05, 0.35, [1.0, 0.90, 0.68], { matType: 8, emissive: 2.4 });
            const awCols = [[0.05, 0.44, 0.84], [0.86, 0.20, 0.16], [0.08, 0.56, 0.30]];
            roadMesh.addTarpSheet(bldgX, y + 3.05, bldgZ + d * 0.5 + 1.15, w * 0.94, 1.75, 0.05, 3, 2, awCols[Math.floor(rngFn() * awCols.length)], 0.35, 0, -0.24);
            wallMesh.addBox(bldgX, y + h + 0.35, bldgZ, w + 0.3, 0.7, d + 0.3, [0.56, 0.57, 0.60], wallMat);
            roadMesh.addCylinder(bldgX - w * 0.28, y + h + 1.2, bldgZ, 0.52, 0.54, 1.25, 10, 'y', [0.04, 0.48, 0.85], { rough: 0.35 });
            roadMesh.addCylinder(bldgX + w * 0.28, y + h + 1.2, bldgZ, 0.52, 0.54, 1.25, 10, 'y', [0.92, 0.44, 0.06], { rough: 0.35 });
          }
          colliders.push({ x0: bldgX - w * 0.54, z0: bldgZ - d * 0.54, x1: bldgX + w * 0.54, z1: bldgZ + d * 0.54 });
        }

        // Landmark: TUGU MONAS JAKARTA at (110, -110) — Lush Grass + Night Architectural Floodlighting
        if (bx === 110 && bz === -110) {
          roadMesh.addBox(bx, 0.18, bz, 188, 0.08, 188, [0.16, 0.34, 0.10], grassMat);
          stampGrassRect(bx - 92, bz - 92, bx + 92, bz + 92, 255);
          // Marble Courtyard & N/S/E/W Promenade Stone Paths (clear grass!)
          stoneMesh.addBox(bx, 0.22, bz, 50, 0.12, 50, [0.86, 0.84, 0.80], { ...stoneMat, aoTop: 0.96, aoBot: 0.25 });
          stoneMesh.addBox(bx, 0.21, bz, 178, 0.09, 10, [0.84, 0.82, 0.78], stoneMat);
          stoneMesh.addBox(bx, 0.21, bz, 10, 0.09, 178, [0.84, 0.82, 0.78], stoneMat);
          stampGrassRect(bx - 26, bz - 26, bx + 26, bz + 26, 0);
          stampGrassRect(bx - 90, bz - 6.0, bx + 90, bz + 6.0, 0);
          stampGrassRect(bx - 6.0, bz - 90, bx + 6.0, bz + 90, 0);

          // Marble Chalice Base + Obelisk Shaft + Observation Balcony + Gilded Flame
          stoneMesh.addBox(bx, 0.85, bz, 44, 1.4, 44, [0.88, 0.86, 0.82], { ...stoneMat, aoTop: 1.0, aoBot: 0.2 });
          wallMesh.addBox(bx, 4.5, bz, 28, 6.2, 28, [0.92, 0.90, 0.86], { ...wallMat, aoTop: 1.0, aoBot: 0.25 });
          // Architectural Warm-Gold Night Uplight Strip washes around Chalice Gallery!
          roadMesh.addBox(bx, 7.65, bz, 28.4, 0.42, 28.4, [1.0, 0.84, 0.40], { matType: 8, emissive: 2.8 });
          roadMesh.addBox(bx, 1.65, bz, 44.3, 0.36, 44.3, [1.0, 0.82, 0.44], { matType: 8, emissive: 2.4 });
          wallMesh.addCylinder(bx, 34.0, bz, 3.4, 6.2, 54.0, 4, 'y', [0.94, 0.93, 0.90], { ...wallMat, aoTop: 1.0, aoBot: 0.35 });
          // Vertical obelisk shaft spotlight accents + observation deck halo
          [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => {
            roadMesh.addBox(bx + sx * 16.5, 1.62, bz + sz * 16.5, 1.2, 0.35, 1.2, [1.0, 0.90, 0.62], { matType: 8, emissive: 3.1 });
            roadMesh.addBox(bx + sx * 4.4, 14.5, bz + sz * 4.4, 0.28, 12.0, 0.28, [1.0, 0.86, 0.50], { matType: 8, emissive: 2.2 });
          });
          wallMesh.addBox(bx, 61.5, bz, 8.8, 1.8, 8.8, [0.92, 0.91, 0.88], wallMat);
          roadMesh.addBox(bx, 61.2, bz, 9.2, 0.42, 9.2, [1.0, 0.84, 0.30], { matType: 8, emissive: 3.0 });
          roadMesh.addCylinder(bx, 65.5, bz, 0.4, 2.2, 6.8, 10, 'y', [1.0, 0.78, 0.15], chromeMat);
          roadMesh.addBox(bx, 67.8, bz, 1.8, 2.4, 1.8, [1.0, 0.84, 0.24], { matType: 5, emissive: 3.4 });

          // Garden Pathway Bollard Lights + Royal Palm / Shade Tree Ring
          for (let dPath = -82; dPath <= 82; dPath += 18) {
            if (Math.abs(dPath) < 28) continue;
            roadMesh.addBox(bx + dPath, 0.68, bz + 5.3, 0.22, 0.88, 0.22, [0.22, 0.24, 0.28], { rough: 0.5 });
            roadMesh.addBox(bx + dPath, 1.15, bz + 5.3, 0.24, 0.22, 0.24, [1.0, 0.88, 0.56], { matType: 8, emissive: 2.6 });
            roadMesh.addBox(bx - 5.3, 0.68, bz + dPath, 0.22, 0.88, 0.22, [0.22, 0.24, 0.28], { rough: 0.5 });
            roadMesh.addBox(bx - 5.3, 1.15, bz + dPath, 0.24, 0.22, 0.24, [1.0, 0.88, 0.56], { matType: 8, emissive: 2.6 });
          }
          colliders.push({ x0: bx - 24, z0: bz - 24, x1: bx + 24, z1: bz + 24 });
          for (let a = 0; a < 14; a++) {
            const ang = (a / 14) * Math.PI * 2;
            addTree(bx + Math.cos(ang) * 68, bz + Math.sin(ang) * 68, 1.30, a % 2 === 0);
          }

        // Landmark: BUNDARAN HI + MONUMEN SELAMAT DATANG + AIR MANCUR + LUXURY JAKARTA MALLS at (110, 110) — right near Monas!
        } else if (bx === 110 && bz === 110) {
          // Landscaped Bundaran HI Park Plaza
          stoneMesh.addBox(bx, 0.20, bz, 186, 0.06, 8.5, [0.85, 0.83, 0.79], stoneMat);
          stoneMesh.addBox(bx, 0.20, bz, 8.5, 0.06, 186, [0.85, 0.83, 0.79], stoneMat);
          stampGrassRect(bx - 93, bz - 5.0, bx + 93, bz + 5.0, 0);
          stampGrassRect(bx - 5.0, bz - 93, bx + 5.0, bz + 93, 0);
          stampGrassCircle(bx, bz, 21.5, 0);

          // Granite Stepped Fountain Plaza + Circular Coping Wall + Rippling Crystal Pool Surface (matType 9)!
          stoneMesh.addCylinder(bx, 0.24, bz, 21.2, 21.8, 0.22, 28, 'y', [0.84, 0.82, 0.78], stoneMat);
          const poolSegs = 28;
          for (let s = 0; s < poolSegs; s++) {
            const a0 = (s / poolSegs) * Math.PI * 2;
            const a1 = ((s + 1) / poolSegs) * Math.PI * 2;
            const am = (a0 + a1) * 0.5;
            const px = bx + Math.cos(am) * 17.4, pz = bz + Math.sin(am) * 17.4;
            const mRimX = Math.cos(am), mRimZ = Math.sin(am);
            // Outer & inner granite coping ring (3D thick coping wall + flat top!)
            const xA = bx + Math.cos(a0) * 17.7, zA = bz + Math.sin(a0) * 17.7;
            const xB = bx + Math.cos(a1) * 17.7, zB = bz + Math.sin(a1) * 17.7;
            const xAi = bx + Math.cos(a0) * 16.9, zAi = bz + Math.sin(a0) * 16.9;
            const xBi = bx + Math.cos(a1) * 16.9, zBi = bz + Math.sin(a1) * 16.9;
            stoneMesh.addQuad(
              [xB, 0.16, zB], [xA, 0.16, zA], [xA, 0.84, zA], [xB, 0.84, zB],
              [mRimX, 0.08, mRimZ], [[0,0],[1,0],[1,1],[0,1]], [0.82, 0.80, 0.76], [0.4,0.4,1,1], stoneMat
            );
            stoneMesh.addQuad(
              [xAi, 0.16, zAi], [xBi, 0.16, zBi], [xBi, 0.84, zBi], [xAi, 0.84, zAi],
              [-mRimX, 0.08, -mRimZ], [[0,0],[1,0],[1,1],[0,1]], [0.74, 0.72, 0.68], [0.4,0.4,1,1], stoneMat
            );
            stoneMesh.addQuad(
              [xB, 0.84, zB], [xA, 0.84, zA], [xAi, 0.84, zAi], [xBi, 0.84, zBi],
              [0, 1, 0], [[0,0],[1,0],[1,1],[0,1]], [0.88, 0.86, 0.82], [1,1,1,1], stoneMat
            );
            // Glowing Rim Coping Accent Lights at night
            if (s % 2 === 0) {
              roadMesh.addBox(px, 0.88, pz, 0.55, 0.14, 0.55, [0.16, 0.90, 1.0], { matType: 8, emissive: 2.8 });
            }
            // Top-facing (+Y CCW) animated rippling turquoise fountain water disc!
            const wx0 = bx + Math.cos(a0) * 17.0, wz0 = bz + Math.sin(a0) * 17.0;
            const wx1 = bx + Math.cos(a1) * 17.0, wz1 = bz + Math.sin(a1) * 17.0;
            roadMesh.addTri(
              [bx, 0.58, bz], [wx1, 0.58, wz1], [wx0, 0.58, wz0],
              [0, 1, 0], [[0.5,0.5],[0.5 + Math.cos(a1)*0.5, 0.5 + Math.sin(a1)*0.5],[0.5 + Math.cos(a0)*0.5, 0.5 + Math.sin(a0)*0.5]],
              [0.08, 0.36, 0.42], [0.95, 0.95, 0.95], { matType: 9, rough: 0.025, metal: 0.10 }
            );
          }

          // Submerged Fountain Uplight Rings (5.2m & 11.0m) + Central Plinth + Monumen Selamat Datang!
          for (let n = 0; n < 12; n++) {
            const ang = (n / 12) * Math.PI * 2;
            const col = (n % 2 === 0) ? [0.14, 0.94, 1.0] : [1.0, 0.80, 0.28];
            roadMesh.addBox(bx + Math.cos(ang) * 11.0, 0.60, bz + Math.sin(ang) * 11.0, 0.44, 0.18, 0.44, col, { matType: 8, emissive: 2.8 });
            if (n % 2 === 0) {
              roadMesh.addBox(bx + Math.cos(ang) * 5.2, 0.60, bz + Math.sin(ang) * 5.2, 0.40, 0.22, 0.40, [0.92, 0.96, 1.0], { matType: 8, emissive: 2.6 });
            }
          }
          // Monumen Selamat Datang Twin Pylons & Welcoming Statues facing Monas (-Z)
          stoneMesh.addBox(bx, 0.92, bz, 7.6, 1.4, 7.6, [0.92, 0.91, 0.88], stoneMat);
          roadMesh.addBox(bx, 1.66, bz, 7.8, 0.24, 7.8, [1.0, 0.86, 0.46], { matType: 8, emissive: 2.9 });
          wallMesh.addCylinder(bx - 1.25, 10.6, bz, 0.42, 0.86, 18.0, 8, 'y', [0.94, 0.93, 0.90], wallMat);
          wallMesh.addCylinder(bx + 1.25, 10.6, bz, 0.42, 0.86, 18.0, 8, 'y', [0.94, 0.93, 0.90], wallMat);
          wallMesh.addBox(bx, 15.2, bz, 3.0, 0.72, 0.82, [0.90, 0.89, 0.86], wallMat);
          wallMesh.addBox(bx, 19.6, bz, 2.8, 0.95, 1.15, [0.92, 0.91, 0.88], wallMat);
          // Floodlight accents on pedestal & monument top crown
          [[-3.2, -3.2], [3.2, -3.2], [-3.2, 3.2], [3.2, 3.2]].forEach(([fx, fz]) => {
            roadMesh.addBox(bx + fx, 1.82, bz + fz, 0.48, 0.26, 0.48, [1.0, 0.90, 0.62], { matType: 8, emissive: 3.2 });
          });
          // Twin Bronze Selamat Datang Figures + Glowing Welcome Torch
          [-0.55, 0.55].forEach((sx, fi) => {
            roadMesh.addCylinder(bx + sx, 21.8, bz, 0.26, 0.34, 3.6, 8, 'y', [0.46, 0.36, 0.24], chromeMat);
            roadMesh.addCylinder(bx + sx, 24.0, bz, 0.22, 0.22, 0.46, 8, 'y', [0.46, 0.36, 0.24], chromeMat);
            roadMesh.addBox(bx + sx * 1.6, 23.8, bz - 0.55, 0.14, 1.85, 0.14, [0.46, 0.36, 0.24], chromeMat);
            if (fi === 0) {
              roadMesh.addBox(bx + sx * 1.6, 24.9, bz - 0.55, 0.36, 0.42, 0.36, [1.0, 0.82, 0.22], { matType: 5, emissive: 3.2 });
            }
          });
          circleObs.push({ x: bx, z: bz, r: 18.4 });

          // Surrounding Iconic Jakarta Shopping Malls & Luxury Tower framing Bundaran HI!
          addMall(bx - 64, bz - 64, 46, 40, 20.5, [0.06, 0.90, 1.0], 1);   // NW Grand Shopping Mall (facing HI Plaza)
          addMall(bx + 64, bz - 64, 44, 40, 18.5, [1.0, 0.72, 0.14], 1);   // NE Fashion Mall
          addMall(bx + 64, bz + 64, 44, 40, 19.5, [0.98, 0.26, 0.82], -1); // SE Entertainment Mall
          addBuilding(bx - 64, bz + 64, 36, 36, 56, 'skyscraper', rng);    // SW Executive Hotel Tower

          for (let a = 0; a < 12; a++) {
            const ang = (a / 12) * Math.PI * 2 + 0.18;
            addTree(bx + Math.cos(ang) * 34, bz + Math.sin(ang) * 34, 1.15, a % 2 === 0);
          }

        } else {
          const isCBD = Math.abs(bx) <= 120 && Math.abs(bz) <= 120;
          const isPerumahan = (ix + iz) % 2 === 1 && !isCBD;

          if (isCBD) {
            [[-54, -54], [54, -54], [-54, 54], [54, 54]].forEach(([ox, oz]) => {
              addBuilding(bx + ox, bz + oz, 26 + rng() * 12, 26 + rng() * 12, 36 + rng() * 42, 'skyscraper', rng);
            });
            // Iconic Mid-Town CBD Mall in (-110, -110) Thamrin / Sarinah District!
            if (bx === -110 && bz === -110) {
              addMall(bx, bz - 70, 38, 22, 16.5, [0.14, 0.96, 0.62], 1);
            } else {
              addBuilding(bx, bz - 74, 30, 16, 10.2, 'ruko', rng);
            }
            addHouse(bx, bz + 72, 15, 12, 4.6, [0.90, 0.86, 0.78], true);
            addHouse(bx - 72, bz, 14, 14, 4.5, [0.85, 0.89, 0.84], false);
            addTree(bx - 16, bz, 1.15, false);
            addTree(bx + 16, bz, 1.15, true);
          } else if (isPerumahan) {
            const houseCols = [
              [0.92, 0.88, 0.78], [0.84, 0.90, 0.85], [0.91, 0.82, 0.74], [0.86, 0.88, 0.92], [0.93, 0.91, 0.84]
            ];
            for (let rx = -66; rx <= 66; rx += 33) {
              for (let rz = -62; rz <= 62; rz += 40) {
                if (Math.abs(rx) < 12 && Math.abs(rz) < 12) continue;
                const col = houseCols[Math.floor(rng() * houseCols.length)];
                addHouse(bx + rx, bz + rz, 14 + rng() * 3.5, 11.5 + rng() * 3, 4.3 + rng() * 1.1, col, rz > 0);
                if (rng() > 0.35) addTree(bx + rx + 11.5, bz + rz + 8, 0.85 + rng() * 0.35, rng() > 0.65);
              }
            }
            stoneMesh.addBox(bx, 1.1, bz, 4.0, 2.0, 3.6, [0.82, 0.84, 0.80], stoneMat);
            roadMesh.addBox(bx, 2.15, bz, 2.8, 0.14, 2.8, [1.0, 0.84, 0.48], { matType: 8, emissive: 2.2 });
            roadMesh.addTarpSheet(bx, 2.5, bz, 5.0, 4.4, 0.14, 4, 4, [0.05, 0.48, 0.92], 1.1);
          } else {
            // West & North Jakarta District Malls (Taman Anggrek / Kelapa Gading style!)
            if ((bx === -330 && bz === 110) || (bx === 330 && bz === -110)) {
              addMall(bx - 48, bz - 48, 42, 34, 17.5, bx < 0 ? [0.14, 0.62, 1.0] : [1.0, 0.72, 0.14], 1);
            } else {
              addBuilding(bx - 52, bz - 52, 26, 26, 26 + rng() * 20, 'skyscraper', rng);
            }
            addBuilding(bx + 52, bz + 52, 24, 24, 22 + rng() * 18, 'skyscraper', rng);
            addBuilding(bx + 48, bz - 56, 28, 16, 10.0, 'ruko', rng);
            addBuilding(bx - 48, bz + 56, 28, 16, 10.0, 'ruko', rng);
            addHouse(bx, bz - 56, 15, 12, 4.5, [0.91, 0.87, 0.78], false);
            addHouse(bx, bz + 56, 15, 12, 4.5, [0.84, 0.89, 0.85], true);
            addHouse(bx - 56, bz, 14, 14, 4.4, [0.92, 0.84, 0.77], true);
            addHouse(bx + 56, bz, 14, 14, 4.4, [0.88, 0.89, 0.92], false);
            addTree(bx, bz, 1.2, false);
          }

          // Sidewalk edge PKL Stalls + Trees + Streetlights (kept slightly inward so Halte & pedestrian path stay clear!)
          const eN = bz - blockSize * 0.5 - 1.35;
          const eS = bz + blockSize * 0.5 + 1.35;
          const eW = bx - blockSize * 0.5 - 1.35;
          const eE = bx + blockSize * 0.5 + 1.35;

          for (let off = -78; off <= 78; off += 26) {
            if (rng() > 0.18) addPKLStall(bx + off, eN, 'x', rng() > 0.45 ? 'warung' : 'gerobak', rng);
            if (rng() > 0.18) addPKLStall(bx + off, eS, 'x', rng() > 0.45 ? 'warung' : 'gerobak', rng);
            if (rng() > 0.18) addPKLStall(eW, bz + off, 'z', rng() > 0.45 ? 'warung' : 'gerobak', rng);
            if (rng() > 0.18) addPKLStall(eE, bz + off, 'z', rng() > 0.45 ? 'warung' : 'gerobak', rng);
          }

          for (let off = -80; off <= 80; off += 40) {
            addTree(bx + off + 13, eN - 0.9, 0.92, off % 80 === 0);
            addTree(bx + off - 13, eS + 0.9, 0.92, off % 80 !== 0);
            // East-West Streetlight
            roadMesh.addCylinder(bx + off, 3.3, eN + 0.4, 0.08, 0.12, 6.4, 6, 'y', [0.32, 0.35, 0.38], { aoTop: 0.9, aoBot: 0.25, metal: 0.65, rough: 0.4 });
            roadMesh.addBox(bx + off, 6.5, eN - 0.8, 0.35, 0.14, 1.5, [0.9, 0.92, 0.95], chromeMat);
            roadMesh.addBox(bx + off, 6.40, eN - 1.3, 0.36, 0.08, 0.56, [1.0, 0.92, 0.72], { matType: 8, emissive: 3.4 });
            circleObs.push({ x: bx + off, z: eN + 0.4, r: 0.35 });
            // North-South Avenue Streetlight
            roadMesh.addCylinder(eW + 0.4, 3.3, bz + off, 0.08, 0.12, 6.4, 6, 'y', [0.32, 0.35, 0.38], { aoTop: 0.9, aoBot: 0.25, metal: 0.65, rough: 0.4 });
            roadMesh.addBox(eW - 0.8, 6.5, bz + off, 1.5, 0.14, 0.35, [0.9, 0.92, 0.95], chromeMat);
            roadMesh.addBox(eW - 1.3, 6.40, bz + off, 0.56, 0.08, 0.36, [1.0, 0.92, 0.72], { matType: 8, emissive: 3.4 });
            circleObs.push({ x: eW + 0.4, z: bz + off, r: 0.35 });
          }
        }

        // Perimeter skyline towers along block outer borders
        if (iz === 0) {
          addBuilding(bx - 50, -515, 34, 24, 24 + rng() * 38, 'skyscraper', rng);
          addBuilding(bx + 50, -515, 34, 24, 24 + rng() * 38, 'skyscraper', rng);
        }
        if (iz === 3) {
          addBuilding(bx - 50, 515, 34, 24, 24 + rng() * 38, 'skyscraper', rng);
          addBuilding(bx + 50, 515, 34, 24, 24 + rng() * 38, 'skyscraper', rng);
        }
        if (ix === 0) {
          addBuilding(-515, bz - 50, 24, 34, 24 + rng() * 38, 'skyscraper', rng);
          addBuilding(-515, bz + 50, 24, 34, 24 + rng() * 38, 'skyscraper', rng);
        }
        if (ix === 3) {
          addBuilding(515, bz - 50, 24, 34, 24 + rng() * 38, 'skyscraper', rng);
          addBuilding(515, bz + 50, 24, 34, 24 + rng() * 38, 'skyscraper', rng);
        }

        chunks.push({
          cx: bx, cz: bz, radius: 170,
          roadMesh: roadMesh.build(gl),
          sidewalkMesh: sidewalkMesh.build(gl),
          skyscraperMesh: skyscraperMesh.build(gl),
          wallMesh: wallMesh.build(gl),
          stoneMesh: stoneMesh.build(gl),
          gentengMesh: gentengMesh.build(gl),
          woodMesh: woodMesh.build(gl),
          foliageMesh: foliageMesh.build(gl),
          bannerMesh: bannerMesh.build(gl)
        });
      }
    }

    // === 3. ELEVATED CONCRETE FLYOVERS ("JALAN LAYANG" BETON REALISTIS + TIANG PORTAL BENT + LAMPU) ===
    // 2 Iconic Crossing Corridors: North-South (x = -220, y = 8.4m) & East-West Overpass (z = 220, y = 11.6m)
    function addFlyoverViaduct(axis, fixedCoord, deckY) {
      const deckLen = 1000;
      const boxW = 10.4;
      const wingW = 12.8;
      if (axis === 'ns') {
        const x = fixedCoord;
        // Precast Cast-Concrete Structural Girder + Deck Soffit + Jersey Side Parapets!
        concreteMesh.addBox(x, deckY - 0.85, 0, boxW, 1.35, deckLen, [0.80, 0.82, 0.84], { ...concMat, aoTop: 0.90, aoBot: 0.35 });
        concreteMesh.addBox(x, deckY - 0.14, 0, wingW, 0.36, deckLen, [0.84, 0.85, 0.87], { ...concMat, aoTop: 0.96, aoBot: 0.42 });
        concreteMesh.addBox(x - wingW * 0.5 + 0.35, deckY + 0.48, 0, 0.58, 0.96, deckLen, [0.82, 0.83, 0.85], concMat);
        concreteMesh.addBox(x + wingW * 0.5 - 0.35, deckY + 0.48, 0, 0.58, 0.96, deckLen, [0.82, 0.83, 0.85], concMat);
        concreteMesh.addBox(x, deckY + 0.24, 0, 0.34, 0.48, deckLen, [0.76, 0.77, 0.79], concMat); // Median concrete barrier!
        // Wet-reactive High-Res Asphalt Roadway on top of Flyover + Lane Markings!
        asphaltMesh.addQuad(
          [x - 5.6, deckY + 0.045, 500], [x + 5.6, deckY + 0.045, 500],
          [x + 5.6, deckY + 0.045, -500], [x - 5.6, deckY + 0.045, -500],
          [0, 1, 0], [[0, 0], [1, 0], [1, 62], [0, 62]], asphaltCol, [0.9, 0.9, 0.9, 0.9], { texId: 1, rough: 0.78 }
        );
        for (let z = -480; z <= 480; z += 16) {
          flyoverRoadMesh.addBox(x - 0.24, deckY + 0.055, z, 0.14, 0.01, 14, [0.92, 0.74, 0.12], { rough: 0.5 });
          flyoverRoadMesh.addBox(x + 0.24, deckY + 0.055, z, 0.14, 0.01, 14, [0.92, 0.74, 0.12], { rough: 0.5 });
          flyoverRoadMesh.addBox(x - 2.9, deckY + 0.055, z, 0.12, 0.01, 4.5, [0.90, 0.92, 0.95], { rough: 0.55 });
          flyoverRoadMesh.addBox(x + 2.9, deckY + 0.055, z, 0.12, 0.01, 4.5, [0.90, 0.92, 0.95], { rough: 0.55 });
        }
        // Straddle Concrete Portal Piers standing on Curb Edge (±9.0m, 100% clear of street traffic lanes!) + Elevated Streetlights!
        for (let pz = -462; pz <= 462; pz += 44) {
          let nearInt = false;
          for (const g of GRID) if (Math.abs(pz - g) < 20) nearInt = true;
          if (!nearInt) {
            const pierH = deckY - 1.5;
            concreteMesh.addBox(x - 9.0, pierH * 0.5, pz, 1.35, pierH, 1.45, [0.76, 0.78, 0.80], concMat);
            concreteMesh.addBox(x + 9.0, pierH * 0.5, pz, 1.35, pierH, 1.45, [0.76, 0.78, 0.80], concMat);
            concreteMesh.addBox(x, deckY - 1.85, pz, 19.6, 1.25, 1.55, [0.80, 0.81, 0.84], concMat); // Overhead portal crossbeam!
            circleObs.push({ x: x - 9.0, z: pz, r: 0.85 });
            circleObs.push({ x: x + 9.0, z: pz, r: 0.85 });
          }
          // Twin-Arm Median LED Highway Lamps along Viaduct!
          flyoverRoadMesh.addCylinder(x, deckY + 3.2, pz, 0.08, 0.11, 5.8, 6, 'y', [0.85, 0.88, 0.92], chromeMat);
          flyoverRoadMesh.addBox(x, deckY + 6.05, pz, 3.6, 0.12, 0.24, [0.90, 0.92, 0.96], chromeMat);
          flyoverRoadMesh.addBox(x - 1.6, deckY + 5.95, pz, 0.52, 0.08, 0.26, [1.0, 0.93, 0.72], { matType: 8, emissive: 3.2 });
          flyoverRoadMesh.addBox(x + 1.6, deckY + 5.95, pz, 0.52, 0.08, 0.26, [1.0, 0.93, 0.72], { matType: 8, emissive: 3.2 });
        }
      } else {
        const z = fixedCoord;
        concreteMesh.addBox(0, deckY - 0.85, z, deckLen, 1.35, boxW, [0.80, 0.82, 0.84], { ...concMat, aoTop: 0.90, aoBot: 0.35 });
        concreteMesh.addBox(0, deckY - 0.14, z, deckLen, 0.36, wingW, [0.84, 0.85, 0.87], { ...concMat, aoTop: 0.96, aoBot: 0.42 });
        concreteMesh.addBox(0, deckY + 0.48, z - wingW * 0.5 + 0.35, deckLen, 0.96, 0.58, [0.82, 0.83, 0.85], concMat);
        concreteMesh.addBox(0, deckY + 0.48, z + wingW * 0.5 - 0.35, deckLen, 0.96, 0.58, [0.82, 0.83, 0.85], concMat);
        concreteMesh.addBox(0, deckY + 0.24, z, deckLen, 0.48, 0.34, [0.76, 0.77, 0.79], concMat);
        asphaltMesh.addQuad(
          [-500, deckY + 0.045, z + 5.6], [500, deckY + 0.045, z + 5.6],
          [500, deckY + 0.045, z - 5.6], [-500, deckY + 0.045, z - 5.6],
          [0, 1, 0], [[1, 0], [1, 62], [0, 62], [0, 0]], asphaltCol, [0.9, 0.9, 0.9, 0.9], { texId: 1, rough: 0.78 }
        );
        for (let x = -480; x <= 480; x += 16) {
          flyoverRoadMesh.addBox(x, deckY + 0.055, z - 0.24, 14, 0.01, 0.14, [0.92, 0.74, 0.12], { rough: 0.5 });
          flyoverRoadMesh.addBox(x, deckY + 0.055, z + 0.24, 14, 0.01, 0.14, [0.92, 0.74, 0.12], { rough: 0.5 });
          flyoverRoadMesh.addBox(x, deckY + 0.055, z - 2.9, 4.5, 0.01, 0.12, [0.90, 0.92, 0.95], { rough: 0.55 });
          flyoverRoadMesh.addBox(x, deckY + 0.055, z + 2.9, 4.5, 0.01, 0.12, [0.90, 0.92, 0.95], { rough: 0.55 });
        }
        for (let px = -462; px <= 462; px += 44) {
          let nearInt = false;
          for (const g of GRID) if (Math.abs(px - g) < 22) nearInt = true;
          if (!nearInt) {
            const pierH = deckY - 1.5;
            concreteMesh.addBox(px, pierH * 0.5, z - 9.0, 1.45, pierH, 1.35, [0.76, 0.78, 0.80], concMat);
            concreteMesh.addBox(px, pierH * 0.5, z + 9.0, 1.45, pierH, 1.35, [0.76, 0.78, 0.80], concMat);
            concreteMesh.addBox(px, deckY - 1.85, z, 1.55, 1.25, 19.6, [0.80, 0.81, 0.84], concMat);
            circleObs.push({ x: px, z: z - 9.0, r: 0.85 });
            circleObs.push({ x: px, z: z + 9.0, r: 0.85 });
          }
          flyoverRoadMesh.addCylinder(px, deckY + 3.2, z, 0.08, 0.11, 5.8, 6, 'y', [0.85, 0.88, 0.92], chromeMat);
          flyoverRoadMesh.addBox(px, deckY + 6.05, z, 0.24, 0.12, 3.6, [0.90, 0.92, 0.96], chromeMat);
          flyoverRoadMesh.addBox(px, deckY + 5.95, z - 1.6, 0.26, 0.08, 0.52, [1.0, 0.93, 0.72], { matType: 8, emissive: 3.2 });
          flyoverRoadMesh.addBox(px, deckY + 5.95, z + 1.6, 0.26, 0.08, 0.52, [1.0, 0.93, 0.72], { matType: 8, emissive: 3.2 });
        }
      }
    }
    const flyovers = [
      { axis: 'ns', fixedCoord: -220, deckY: 8.4 },
      { axis: 'ew', fixedCoord: 220, deckY: 11.6 }
    ];
    flyovers.forEach(f => addFlyoverViaduct(f.axis, f.fixedCoord, f.deckY));

    // Carve ALL buildings, houses, malls, tree stone beds, and bridge piers cleanly out of 3D Grass Mask!
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      stampGrassRect(c.x0 - 1.35, c.z0 - 1.35, c.x1 + 1.35, c.z1 + 1.35, 0);
    }
    for (let i = 0; i < circleObs.length; i++) {
      const o = circleObs[i];
      stampGrassCircle(o.x, o.z, o.r + 1.0, 0);
    }
    // Create R8 GPU Grass Mask Texture
    const grassMaskTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, grassMaskTex);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, GM_RES, GM_RES, 0, gl.RED, gl.UNSIGNED_BYTE, grassMaskBytes);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindTexture(gl.TEXTURE_2D, null);

    // FIXED Halte Mikrotrans Shelter Mesh:
    // +X = Outer sidewalk/park side (BACK glass wall & pillars), -X = ROAD side (OPEN bench, totem & boarding side!)
    // Grounded cleanly on sidewalk (local y=0..0.06 deck) so zero floating gap!
    const halteMb = new MeshBuilder();
    halteMb.addBox(0, 0.03, 0, 2.1, 0.06, 4.8, [0.76, 0.78, 0.82], { aoTop: 0.95, aoBot: 0.22 });
    halteMb.addCylinder(0.85, 1.38, -2.0, 0.05, 0.05, 2.6, 8, 'y', [0.95, 0.97, 1.0], chromeMat);
    halteMb.addCylinder(0.85, 1.38,  2.0, 0.05, 0.05, 2.6, 8, 'y', [0.95, 0.97, 1.0], chromeMat);
    halteMb.addBox(0, 2.72, 0, 1.9, 0.14, 4.6, [0.02, 0.56, 0.88], { aoTop: 1.0, aoBot: 0.45, rough: 0.35 });
    halteMb.addBox(0.85, 1.34, 0, 0.06, 2.38, 4.1, [0.65, 0.84, 0.96], { matType: 4, aoTop: 0.95, aoBot: 0.4 });
    halteMb.addCylinder(-0.65, 1.48, 2.1, 0.04, 0.04, 3.0, 8, 'y', [0.95, 0.97, 1.0], chromeMat);
    halteMb.addBox(-0.65, 2.82, 2.1, 0.14, 0.65, 0.55, [0.04, 0.62, 0.96], { matType: 5, emissive: 1.8 });
    // Bench faces road (-X) with backrest against glass (+X)
    halteMb.addBox(0.45, 0.46, 0, 0.48, 0.09, 2.6, [0.04, 0.52, 0.82], { aoTop: 0.95, aoBot: 0.3 });
    halteMb.addBox(0.66, 0.72, 0, 0.08, 0.42, 2.6, [0.04, 0.44, 0.72], { aoTop: 0.95, aoBot: 0.3 });

    // Clean Painted JakLingko Bus-Stop Bay Marking (Realistic corner brackets instead of opaque cyan block!)
    const zoneMb = new MeshBuilder();
    const zCol = [0.0, 0.85, 1.0];
    const zEm = { matType: 5, emissive: 1.6 };
    // 4 Corner Painted L-Lines + Roadside Curb Bar
    zoneMb.addBox(-1.6, 0.012,  3.5, 0.8, 0.015, 0.18, zCol, zEm);
    zoneMb.addBox( 1.6, 0.012,  3.5, 0.8, 0.015, 0.18, zCol, zEm);
    zoneMb.addBox(-1.6, 0.012, -3.5, 0.8, 0.015, 0.18, zCol, zEm);
    zoneMb.addBox( 1.6, 0.012, -3.5, 0.8, 0.015, 0.18, zCol, zEm);
    zoneMb.addBox(-1.95, 0.012,  2.7, 0.18, 0.015, 1.6, zCol, zEm);
    zoneMb.addBox( 1.95, 0.012,  2.7, 0.18, 0.015, 1.6, zCol, zEm);
    zoneMb.addBox(-1.95, 0.012, -2.7, 0.18, 0.015, 1.6, zCol, zEm);
    zoneMb.addBox( 1.95, 0.012, -2.7, 0.18, 0.015, 1.6, zCol, zEm);
    zoneMb.addBox( 0.00, 0.012,  0.0, 0.35, 0.015, 1.6, [0.98, 0.76, 0.10], zEm); // Center bay chevron bar

    const chevMb = new MeshBuilder();
    chevMb.addBox(0, 0.016, 0, 0.9, 0.016, 1.8, [0.1, 0.92, 0.85], { matType: 5, emissive: 1.4 });

    // Dynamic Emissive Traffic Signal Lamp Cubes (R/Y/G)
    const sigRedMb = new MeshBuilder();
    sigRedMb.addBox(0, 0.28, 0, 0.22, 0.22, 0.36, [1.0, 0.10, 0.08], { matType: 5, emissive: 3.4 });
    const sigAmberMb = new MeshBuilder();
    sigAmberMb.addBox(0, 0.0, 0, 0.22, 0.22, 0.36, [1.0, 0.72, 0.05], { matType: 5, emissive: 3.0 });
    const sigGreenMb = new MeshBuilder();
    sigGreenMb.addBox(0, -0.28, 0, 0.22, 0.22, 0.36, [0.10, 0.96, 0.35], { matType: 5, emissive: 3.0 });

    return {
      roadBaseMesh: roadBaseMesh.build(gl),
      asphaltMesh: asphaltMesh.build(gl),
      flyoverRoadMesh: flyoverRoadMesh.build(gl),
      concreteMesh: concreteMesh.build(gl),
      grassMaskTex,
      fountainCenter: [110, 110],
      flyovers,
      chunks,
      halteMesh: halteMb.build(gl),
      zoneMesh: zoneMb.build(gl),
      chevMesh: chevMb.build(gl),
      sigRedMesh: sigRedMb.build(gl),
      sigAmberMesh: sigAmberMb.build(gl),
      sigGreenMesh: sigGreenMb.build(gl),
      intersections,
      colliders,
      circleObs,
      pklSpots,
      sidewalkLoops,
      GRID
    };
  }

  function buildStopsFromNodes(nodes, stopNames, roundTripOffset = false) {
    const stops = [];
    const stopCount = stopNames.length;
    for (let i = 0; i < stopCount; i++) {
      const fromNode = i < stopCount - 1 ? nodes[i] : nodes[i - 1];
      const toNode   = i < stopCount - 1 ? nodes[i + 1] : nodes[i];
      const fx = GRID[fromNode[0]], fz = GRID[fromNode[1]];
      const tx = GRID[toNode[0]],   tz = GRID[toNode[1]];
      let dx = tx - fx, dz = tz - fz;
      const len = Math.hypot(dx, dz) || 1;
      dx /= len; dz /= len;

      const leftX = dz, leftZ = -dx;
      const along = i === 0 ? (roundTripOffset ? 48 : 42) : (i === stopCount - 1 ? 168 : 68);
      stops.push({
        index: i, name: stopNames[i],
        x: fx + dx * along + leftX * 5.2,
        z: fz + dz * along + leftZ * 5.2,
        halteX: fx + dx * along + leftX * 9.4,
        halteZ: fz + dz * along + leftZ * 9.4,
        yaw: Math.atan2(dx, dz),
        dirX: dx, dirZ: dz, gridNode: fromNode
      });
    }

    const pathPoints = [];
    for (let i = 0; i < stops.length - 1; i++) {
      const sA = stops[i];
      pathPoints.push([sA.x, sA.z]);
      if (i < stops.length - 2) {
        const nMid = nodes[i + 1];
        pathPoints.push([GRID[nMid[0]] + sA.dirZ * 4.2, GRID[nMid[1]] - sA.dirX * 4.2]);
      }
    }
    const lastStop = stops[stops.length - 1];
    pathPoints.push([lastStop.x, lastStop.z]);

    const s0 = stops[0];
    return {
      stops, nodes, pathPoints,
      spawnX: s0.x - s0.dirX * 14.0,
      spawnZ: s0.z - s0.dirZ * 14.0,
      spawnYaw: s0.yaw
    };
  }

  function buildRouteStops(route, routeIndex) {
    const regionAnchors = { 'Pusat': [2, 2], 'Utara': [2, 0], 'Selatan': [2, 4], 'Barat': [0, 2], 'Timur': [4, 2] };
    let [gx, gz] = regionAnchors[route.region] || [2, 2];
    const seed = route.code.split('').reduce((a, c) => a * 31 + c.charCodeAt(0), routeIndex + 7);
    const rng = makeRng(seed);

    const nodes = [[gx, gz]];
    const dirs = [[1, 0], [0, 1], [-1, 0], [0, -1]];
    let prevDir = Math.floor(rng() * 4);
    const stopCount = route.stops.length;

    for (let i = 1; i < stopCount; i++) {
      const candidates = [];
      for (let d = 0; d < 4; d++) {
        if ((d + 2) % 4 === prevDir) continue;
        const nx = gx + dirs[d][0], nz = gz + dirs[d][1];
        if (nx >= 0 && nx < 5 && nz >= 0 && nz < 5) candidates.push({ nx, nz, d });
      }
      const pick = candidates[Math.floor(rng() * candidates.length)] || { nx: gx, nz: gz, d: prevDir };
      gx = pick.nx; gz = pick.nz; prevDir = pick.d;
      nodes.push([gx, gz]);
    }

    const res = buildStopsFromNodes(nodes, route.stops, false);
    res.isReturn = false;
    return res;
  }

  function buildReturnRouteStops(prevRouteData, route, toggleReturn) {
    const baseNodes = [...prevRouteData.nodes].reverse();
    const baseNames = [...route.stops].reverse();
    const res = buildStopsFromNodes(baseNodes, toggleReturn ? baseNames : route.stops, true);
    res.isReturn = Boolean(toggleReturn);
    return res;
  }

  return {
    buildJakartaWorld, buildRouteStops, buildReturnRouteStops,
    getGroundHeight, isRoadCongested, GRID, ROAD_HALF
  };
})();
