// Realistic 3D Jakarta City Generator: Multi-Tiered Skyscrapers, Ruko, Indonesian Perumahan, Detailed PKL Street Vendors & Organic Trees
window.CITY = (() => {
  const { MeshBuilder } = window.MESHES;
  const GRID = [-440, -220, 0, 220, 440];
  const ROAD_HALF = 8.0;     // 16m asphalt road
  const SIDEWALK_OUT = 11.8; // 3.8m sidewalks each side
  const CURB_Y = 0.16;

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

  function isInRoadCorridor(x, z) {
    for (let i = 0; i < GRID.length; i++) {
      if (Math.abs(x - GRID[i]) <= SIDEWALK_OUT || Math.abs(z - GRID[i]) <= SIDEWALK_OUT) return true;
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
    if (isOnMainRoad(x, z)) return 0.0;
    return CURB_Y;
  }

  function buildJakartaWorld(gl) {
    const rng = makeRng(202612);

    // Distinct Textured PBR Batches (Zero cartoonish flat blocks!)
    const roadMesh       = new MeshBuilder(); // Asphalt, markings, Monas, lights, tarps, metal, glass, rust
    const sidewalkMesh   = new MeshBuilder(); // Conblock sidewalk & yard paving (texSidewalk, texId=7)
    const skyscraperMesh = new MeshBuilder(); // Glass curtain-wall towers (texSkyscraper, texId=6)
    const wallMesh       = new MeshBuilder(); // Stucco plaster & concrete walls (texWall, texId=7)
    const stoneMesh      = new MeshBuilder(); // Batu Alam stone bases & pillars (texStone, texId=7)
    const gentengMesh    = new MeshBuilder(); // Terracotta clay roof tiles (texGenteng, texId=7)
    const woodMesh       = new MeshBuilder(); // Wood PKL gerobak, tables, doors (texWood, texId=7)
    const foliageMesh    = new MeshBuilder(); // Organic botanical tree crowns (texFoliage, texId=7)
    const bannerMesh     = new MeshBuilder(); // Upright Warung Lamongan spanduk banners

    const colliders = [];

    const asphaltCol = [0.16, 0.17, 0.19];
    const chromeMat  = { matType: 1, rough: 0.04, metal: 0.99 };
    const rustMat    = { matType: 2, rough: 0.92, metal: 0.18 };
    const skyMat     = { texId: 6, rough: 0.20, metal: 0.40, tileUV: 0.08 };
    const wallMat    = { texId: 7, rough: 0.84, metal: 0.02, tileUV: 0.18 };
    const stoneMat   = { texId: 7, rough: 0.88, metal: 0.04, tileUV: 0.35 };
    const gentengMat = { texId: 7, rough: 0.72, metal: 0.04 };
    const woodMat    = { texId: 7, rough: 0.68, metal: 0.02, tileUV: 0.45 };
    const paveMat    = { texId: 7, rough: 0.86, metal: 0.02, tileUV: 0.32 };
    const leafMat    = { texId: 7, rough: 0.88, metal: 0.0 };

    // 1. Base City Ground Plane & Road Network
    roadMesh.addBox(0, -0.06, 0, 1280, 0.10, 1280, [0.14, 0.17, 0.12], { aoTop: 0.85, aoBot: 0.5, rough: 0.95 });

    const blockCenters = [-330, -110, 110, 330];
    const blockSize = 220 - SIDEWALK_OUT * 2; // 196.4m

    for (let bx of blockCenters) {
      for (let bz of blockCenters) {
        // Textured Conblock Sidewalk Slab (dark crevice base!)
        sidewalkMesh.addBox(bx, 0.08, bz, blockSize + 7.6, 0.16, blockSize + 7.6, [0.85, 0.84, 0.82], { ...paveMat, aoTop: 0.96, aoBot: 0.22 });
        // Grass/Soil inner courtyard base
        roadMesh.addBox(bx, 0.164, bz, blockSize, 0.02, blockSize, [0.18, 0.26, 0.14], { aoTop: 0.85, aoBot: 0.45, rough: 0.95 });
        // Yellow-Black Jakarta Kanstin Curbs + Drainage Grates ("Got Trotoar" dark slots!)
        const edge = (blockSize + 7.6) * 0.5;
        for (let k = -edge + 6; k <= edge - 6; k += 8) {
          const isYel = Math.abs(Math.round(k / 8)) % 2 === 0;
          const cCol = isYel ? [0.82, 0.62, 0.06] : [0.10, 0.11, 0.13];
          roadMesh.addBox(bx + k, 0.09, bz + edge, 3.6, 0.18, 0.22, cCol, { aoTop: 0.9, aoBot: 0.14 });
          roadMesh.addBox(bx + k, 0.09, bz - edge, 3.6, 0.18, 0.22, cCol, { aoTop: 0.9, aoBot: 0.14 });
          roadMesh.addBox(bx + edge, 0.09, bz + k, 0.22, 0.18, 3.6, cCol, { aoTop: 0.9, aoBot: 0.14 });
          roadMesh.addBox(bx - edge, 0.09, bz + k, 0.22, 0.18, 3.6, cCol, { aoTop: 0.9, aoBot: 0.14 });
          // Roadside drainage slots every 32m
          if (Math.abs(k) % 32 < 4) {
            roadMesh.addBox(bx + k, 0.012, bz + edge - 0.35, 1.2, 0.02, 0.36, [0.02, 0.02, 0.03], { aoTop: 0.08, aoBot: 0.05 });
            roadMesh.addBox(bx + k, 0.012, bz - edge + 0.35, 1.2, 0.02, 0.36, [0.02, 0.02, 0.03], { aoTop: 0.08, aoBot: 0.05 });
          }
        }
      }
    }

    // Outer perimeter sidewalks
    [[0, 520, 1180, 136], [0, -520, 1180, 136], [520, 0, 136, 900], [-520, 0, 136, 900]].forEach(([ox, oz, ow, od]) => {
      sidewalkMesh.addBox(ox, 0.08, oz, ow, 0.16, od, [0.85, 0.84, 0.82], { ...paveMat, aoTop: 0.95, aoBot: 0.25 });
    });

    // Asphalt Roadways & Markings
    for (let g of GRID) {
      roadMesh.addQuad([g - ROAD_HALF, 0.002, -520], [g + ROAD_HALF, 0.002, -520], [g + ROAD_HALF, 0.002, 520], [g - ROAD_HALF, 0.002, 520],
        [0, 1, 0], [[0, 0], [1, 0], [1, 40], [0, 40]], asphaltCol, [0.82, 0.82, 0.82, 0.82], { texId: 1, rough: 0.78 });
      roadMesh.addQuad([-520, 0.001, g + ROAD_HALF], [520, 0.001, g + ROAD_HALF], [520, 0.001, g - ROAD_HALF], [-520, 0.001, g - ROAD_HALF],
        [0, 1, 0], [[0, 0], [40, 0], [40, 1], [0, 1]], asphaltCol, [0.82, 0.82, 0.82, 0.82], { texId: 1, rough: 0.78 });

      for (let seg = -490; seg <= 490; seg += 14) {
        let insideInter = false;
        for (let g2 of GRID) if (Math.abs(seg - g2) < 12) insideInter = true;
        if (insideInter) continue;
        roadMesh.addBox(g, 0.006, seg, 0.22, 0.008, 12.0, [0.88, 0.68, 0.10], { aoTop: 1.0, aoBot: 0.9, rough: 0.6 });
        roadMesh.addBox(g - 4.0, 0.006, seg, 0.14, 0.008, 4.5, [0.88, 0.90, 0.92], { aoTop: 1.0, aoBot: 0.9, rough: 0.6 });
        roadMesh.addBox(g + 4.0, 0.006, seg, 0.14, 0.008, 4.5, [0.88, 0.90, 0.92], { aoTop: 1.0, aoBot: 0.9, rough: 0.6 });

        roadMesh.addBox(seg, 0.005, g, 12.0, 0.008, 0.22, [0.88, 0.68, 0.10], { aoTop: 1.0, aoBot: 0.9, rough: 0.6 });
        roadMesh.addBox(seg, 0.005, g - 4.0, 4.5, 0.008, 0.14, [0.88, 0.90, 0.92], { aoTop: 1.0, aoBot: 0.9, rough: 0.6 });
        roadMesh.addBox(seg, 0.005, g + 4.0, 4.5, 0.008, 0.14, [0.88, 0.90, 0.92], { aoTop: 1.0, aoBot: 0.9, rough: 0.6 });
      }
    }

    // Zebra crossings & Realistic Traffic Light Cantilevers
    for (let gx of GRID) {
      for (let gz of GRID) {
        for (let s = -6; s <= 6; s += 1.6) {
          roadMesh.addBox(gx + s, 0.007, gz - 10.2, 0.75, 0.008, 2.8, [0.88, 0.90, 0.92], { aoTop: 1.0, aoBot: 0.9 });
          roadMesh.addBox(gx + s, 0.007, gz + 10.2, 0.75, 0.008, 2.8, [0.88, 0.90, 0.92], { aoTop: 1.0, aoBot: 0.9 });
          roadMesh.addBox(gx - 10.2, 0.007, gz + s, 2.8, 0.008, 0.75, [0.88, 0.90, 0.92], { aoTop: 1.0, aoBot: 0.9 });
          roadMesh.addBox(gx + 10.2, 0.007, gz + s, 2.8, 0.008, 0.75, [0.88, 0.90, 0.92], { aoTop: 1.0, aoBot: 0.9 });
        }
        [[gx - 9.8, gz - 9.8, 1], [gx + 9.8, gz + 9.8, -1]].forEach(([px, pz, dir]) => {
          roadMesh.addCylinder(px, 0.35, pz, 0.20, 0.25, 0.48, 8, 'y', [0.46, 0.20, 0.09], rustMat);
          roadMesh.addCylinder(px, 3.1, pz, 0.09, 0.12, 5.4, 8, 'y', [0.22, 0.24, 0.27], { aoTop: 0.95, aoBot: 0.3, rough: 0.45, metal: 0.7 });
          roadMesh.addBox(px + dir * 1.4, 5.65, pz, 2.9, 0.12, 0.12, [0.25, 0.27, 0.30], { metal: 0.7, rough: 0.4 });
          roadMesh.addBox(px + dir * 2.4, 5.30, pz, 0.40, 0.96, 0.32, [0.08, 0.09, 0.10], { aoTop: 0.9, aoBot: 0.35 });
          roadMesh.addBox(px + dir * 2.4, 5.62, pz + 0.17, 0.18, 0.18, 0.04, [0.1, 0.95, 0.35], { matType: 5, emissive: 2.2 });
          roadMesh.addBox(px + dir * 2.4, 5.30, pz + 0.17, 0.18, 0.18, 0.04, [1.0, 0.70, 0.05], { matType: 5, emissive: 0.8 });
        });
      }
    }

    // === REALISTIC ORGANIC TROPICAL TREES (NO MORE CUBE TREES!) ===
    function addTree(tx, tz, scale = 1.0, isPalm = false) {
      const baseY = CURB_Y;
      // Tree soil planter curb ring (realistic sidewalk tree pit!)
      stoneMesh.addBox(tx, baseY + 0.08, tz, 1.35 * scale, 0.16, 1.35 * scale, [0.62, 0.60, 0.56], { ...stoneMat, aoTop: 0.85, aoBot: 0.2 });

      if (isPalm) {
        // Tapered curved segmented Royal/Coconut Palm trunk
        for (let seg = 0; seg < 4; seg++) {
          const sy = baseY + (seg + 0.5) * 1.55 * scale;
          const ox = seg * 0.08 * scale;
          roadMesh.addCylinder(tx + ox, sy, tz, (0.20 - seg * 0.025) * scale, (0.23 - seg * 0.025) * scale, 1.62 * scale, 8, 'y', [0.38, 0.32, 0.26], { aoTop: 0.85, aoBot: 0.35, rough: 0.94 });
        }
        // 8 Graceful Curved Palm Fronds
        const topX = tx + 0.28 * scale, topY = baseY + 6.1 * scale;
        for (let a = 0; a < 8; a++) {
          const ang = (a / 8) * Math.PI * 2 + 0.2;
          const dx = Math.cos(ang), dz = Math.sin(ang);
          foliageMesh.addOrganicCrown(topX + dx * 1.35 * scale, topY + 0.2 * scale, tz + dz * 1.35 * scale, 1.15 * scale, 0.28 * scale, 0.55 * scale, [0.48, 0.72, 0.38], leafMat);
          foliageMesh.addOrganicCrown(topX + dx * 2.35 * scale, topY - 0.35 * scale, tz + dz * 2.35 * scale, 0.85 * scale, 0.22 * scale, 0.42 * scale, [0.42, 0.66, 0.32], leafMat);
        }
      } else {
        // Realistic Jakarta Angsana / Trembesi Shade Tree (Forked Trunk + Multi-Lobed Organic Leaf Canopy!)
        woodMesh.addCylinder(tx, baseY + 1.45 * scale, tz, 0.21 * scale, 0.34 * scale, 2.9 * scale, 8, 'y', [0.42, 0.32, 0.24], { ...woodMat, aoTop: 0.85, aoBot: 0.2 });
        woodMesh.addCylinder(tx - 0.42 * scale, baseY + 2.9 * scale, tz + 0.2 * scale, 0.12 * scale, 0.18 * scale, 1.5 * scale, 7, 'y', [0.42, 0.32, 0.24], woodMat);
        woodMesh.addCylinder(tx + 0.42 * scale, baseY + 3.0 * scale, tz - 0.2 * scale, 0.12 * scale, 0.18 * scale, 1.6 * scale, 7, 'y', [0.42, 0.32, 0.24], woodMat);

        // Multi-lobed organic rounded leaf clusters (zero boxes!)
        const cCol1 = [0.58, 0.78, 0.46];
        const cCol2 = [0.48, 0.70, 0.38];
        const cCol3 = [0.64, 0.84, 0.50];
        foliageMesh.addOrganicCrown(tx, baseY + 4.35 * scale, tz, 2.15 * scale, 1.55 * scale, 2.05 * scale, cCol1, leafMat);
        foliageMesh.addOrganicCrown(tx - 1.15 * scale, baseY + 3.75 * scale, tz + 0.65 * scale, 1.45 * scale, 1.15 * scale, 1.40 * scale, cCol2, leafMat);
        foliageMesh.addOrganicCrown(tx + 1.10 * scale, baseY + 3.95 * scale, tz - 0.55 * scale, 1.40 * scale, 1.20 * scale, 1.45 * scale, cCol3, leafMat);
        foliageMesh.addOrganicCrown(tx + 0.25 * scale, baseY + 5.15 * scale, tz + 0.35 * scale, 1.30 * scale, 1.05 * scale, 1.25 * scale, cCol3, leafMat);
      }
    }

    // === REALISTIC PEDAGANG KAKI LIMA (PKL): WARUNG TENDA & GEROBAK BAKSO ===
    function addPKLStall(px, pz, rotAxis, kind, rngFn) {
      const y = CURB_Y;
      const tarpColors = [
        [0.05, 0.44, 0.88], // Biru Terpal Warung
        [0.92, 0.40, 0.06], // Oranye Terang
        [0.08, 0.58, 0.32], // Hijau Segar
        [0.88, 0.66, 0.08]  // Kuning Cerah
      ];
      const tCol = tarpColors[Math.floor(rngFn() * tarpColors.length)];

      if (kind === 'warung') {
        const w = rotAxis === 'z' ? 2.6 : 4.6;
        const d = rotAxis === 'z' ? 4.6 : 2.6;
        const hx = w * 0.46, hz = d * 0.46;

        // 4 Steel Scaffolding Poles with rusty lower sleeves & diagonal bamboo/pipe corner braces!
        [[-hx, -hz], [hx, -hz], [-hx, hz], [hx, hz]].forEach(([ox, oz]) => {
          roadMesh.addCylinder(px + ox, y + 0.28, pz + oz, 0.04, 0.055, 0.56, 6, 'y', [0.46, 0.20, 0.08], rustMat);
          roadMesh.addCylinder(px + ox, y + 1.48, pz + oz, 0.032, 0.034, 1.92, 6, 'y', [0.78, 0.80, 0.84], { aoTop: 0.9, aoBot: 0.3, rough: 0.42, metal: 0.65 });
        });
        // Ridge beam & side eaves framing
        roadMesh.addBox(px, y + 2.46, pz, rotAxis === 'z' ? 0.06 : w, 0.06, rotAxis === 'z' ? d : 0.06, [0.48, 0.22, 0.10], rustMat);

        // SUN-PENETRATED TRANSLUCENT TARP ROOF ("terpal nya nyala ditembus matahari")
        roadMesh.addTarpSheet(px, y + 2.52, pz, w + 0.45, d + 0.45, 0.20, 5, 6, tCol, 1.35);

        // Upright Double-Sided Weathered Warung Lamongan Banner
        const by0 = y + 0.90, by1 = y + 1.88;
        if (rotAxis === 'z') {
          const bx = px + (px > 0 ? 1.22 : -1.22);
          const z0 = pz - d * 0.45, z1 = pz + d * 0.45;
          bannerMesh.addQuad([bx,by0,z1],[bx,by0,z0],[bx,by1,z0],[bx,by1,z1],[1,0,0],[[0,1],[1,1],[1,0],[0,0]],[1,1,1],[0.45,0.45,0.95,0.95]);
          bannerMesh.addQuad([bx-0.02,by0,z0],[bx-0.02,by0,z1],[bx-0.02,by1,z1],[bx-0.02,by1,z0],[-1,0,0],[[0,1],[1,1],[1,0],[0,0]],[1,1,1],[0.45,0.45,0.95,0.95]);
        } else {
          const bz = pz + (pz > 0 ? 1.22 : -1.22);
          const x0 = px - w * 0.45, x1 = px + w * 0.45;
          bannerMesh.addQuad([x0,by0,bz],[x1,by0,bz],[x1,by1,bz],[x0,by1,bz],[0,0,1],[[0,1],[1,1],[1,0],[0,0]],[1,1,1],[0.45,0.45,0.95,0.95]);
          bannerMesh.addQuad([x1,by0,bz-0.02],[x0,by0,bz-0.02],[x0,by1,bz-0.02],[x1,by1,bz-0.02],[0,0,-1],[[0,1],[1,1],[1,0],[0,0]],[1,1,1],[0.45,0.45,0.95,0.95]);
        }

        // Realistic Wooden Dining Table with Taplak Plastik, Condiment Jars & 4 Individual Table Legs!
        const tw = rotAxis === 'z' ? 0.78 : 2.15;
        const td = rotAxis === 'z' ? 2.15 : 0.78;
        woodMesh.addBox(px, y + 0.74, pz, tw, 0.05, td, [0.85, 0.74, 0.58], woodMat);
        // Tablecloth runner strip
        roadMesh.addBox(px, y + 0.77, pz, tw * 0.72, 0.015, td * 0.82, [0.82, 0.16, 0.14], { rough: 0.45 });
        // 4 slim wooden table legs grounded cleanly on sidewalk
        [[-tw*0.42, -td*0.42], [tw*0.42, -td*0.42], [-tw*0.42, td*0.42], [tw*0.42, td*0.42]].forEach(([lx, lz]) => {
          woodMesh.addBox(px + lx, y + 0.36, pz + lz, 0.06, 0.72, 0.06, [0.55, 0.42, 0.28], woodMat);
        });
        // Condiment tray: Kecap bottle, Sambal jar, Tissue box!
        roadMesh.addCylinder(px + 0.1, y + 0.86, pz - 0.15, 0.04, 0.045, 0.18, 8, 'y', [0.18, 0.08, 0.04], { rough: 0.2 });
        roadMesh.addCylinder(px - 0.08, y + 0.84, pz + 0.1, 0.045, 0.045, 0.12, 8, 'y', [0.82, 0.14, 0.08], { rough: 0.25 });
        roadMesh.addBox(px, y + 0.82, pz + 0.28, 0.18, 0.09, 0.12, [0.12, 0.48, 0.82], { rough: 0.5 });

        // Long Wooden Bench (Bangku Panjang) + Round Cylindrical Plastic Stools (Kursi Bakso)!
        const bxOff = rotAxis === 'z' ? -0.78 : 0;
        const bzOff = rotAxis === 'z' ? 0 : -0.78;
        woodMesh.addBox(px + bxOff, y + 0.44, pz + bzOff, rotAxis === 'z' ? 0.32 : 1.95, 0.05, rotAxis === 'z' ? 1.95 : 0.32, [0.78, 0.62, 0.44], woodMat);
        woodMesh.addBox(px + bxOff, y + 0.21, pz + bzOff - (rotAxis === 'z' ? 0.78 : 0), 0.28, 0.42, 0.06, [0.58, 0.44, 0.30], woodMat);
        woodMesh.addBox(px + bxOff, y + 0.21, pz + bzOff + (rotAxis === 'z' ? 0.78 : 0), 0.28, 0.42, 0.06, [0.58, 0.44, 0.30], woodMat);

        const stoolCols = [[0.86, 0.16, 0.14], [0.12, 0.44, 0.84]];
        for (let s = 0; s < 3; s++) {
          const off = (s - 1) * 0.85;
          const sx = rotAxis === 'z' ? px + 0.74 : px + off;
          const sz = rotAxis === 'z' ? pz + off : pz + 0.74;
          roadMesh.addCylinder(sx, y + 0.23, sz, 0.14, 0.17, 0.46, 10, 'y', stoolCols[s % 2], { aoTop: 0.92, aoBot: 0.22, rough: 0.38 });
        }

        // Prep Stove Station + Chrome Wok + Iconic Green 3kg Melon LPG Gas Tank ("Tabung Gas 3kg")!
        const stX = rotAxis === 'z' ? px : px + w * 0.34;
        const stZ = rotAxis === 'z' ? pz + d * 0.34 : pz;
        woodMesh.addBox(stX, y + 0.45, stZ, 0.68, 0.86, 0.62, [0.72, 0.56, 0.38], woodMat);
        roadMesh.addCylinder(stX, y + 0.94, stZ, 0.24, 0.18, 0.14, 12, 'y', [0.95, 0.97, 1.0], chromeMat); // Chrome Wok
        roadMesh.addCylinder(stX + 0.45, y + 0.24, stZ + 0.15, 0.16, 0.16, 0.44, 10, 'y', [0.16, 0.68, 0.26], { aoTop: 0.9, aoBot: 0.25, rough: 0.45 }); // Tabung Gas 3kg Hijau!

        // Hanging Warm Lamp Shade & Glowing Tungsten Bulb
        roadMesh.addCylinder(px, y + 2.26, pz, 0.015, 0.015, 0.48, 6, 'y', [0.1, 0.1, 0.1]);
        roadMesh.addCylinder(px, y + 2.04, pz, 0.06, 0.22, 0.12, 10, 'y', [0.85, 0.20, 0.12], { aoTop: 0.9, aoBot: 0.4 });
        roadMesh.addCylinder(px, y + 1.96, pz, 0.06, 0.05, 0.12, 8, 'y', [1.0, 0.86, 0.48], { matType: 5, emissive: 3.6 });
      } else {
        // === REALISTIC GEROBAK BAKSO / MIE AYAM PKL ===
        const gw = rotAxis === 'z' ? 0.96 : 1.85;
        const gd = rotAxis === 'z' ? 1.85 : 0.96;

        // Detailed Spoked Cart Wheels (Chrome hub + dark rubber tread) + Front Swivel Caster!
        [-gw * 0.50, gw * 0.50].forEach(wx => {
          roadMesh.addCylinder(px + wx, y + 0.26, pz, 0.26, 0.26, 0.06, 16, 'x', [0.08, 0.09, 0.10], { rough: 0.88, aoBot: 0.25 });
          roadMesh.addCylinder(px + wx, y + 0.26, pz, 0.18, 0.18, 0.07, 12, 'x', [0.92, 0.94, 0.98], chromeMat);
        });
        roadMesh.addCylinder(px, y + 0.11, pz + (rotAxis === 'z' ? 0.72 : 0), 0.11, 0.11, 0.05, 10, 'x', [0.1, 0.1, 0.1]);

        // Weathered Rusty Steel Undercarriage & Support Leg
        roadMesh.addBox(px, y + 0.36, pz, gw * 0.84, 0.09, gd * 0.88, [0.46, 0.19, 0.08], rustMat);
        // Varnished Teak Wood Lower Cabinet + Painted Accent Trim
        woodMesh.addBox(px, y + 0.86, pz, gw, 0.88, gd, [0.82, 0.66, 0.46], woodMat);
        roadMesh.addBox(px, y + 0.48, pz, gw + 0.02, 0.14, gd + 0.02, [0.06, 0.44, 0.78], { aoTop: 0.85, aoBot: 0.25, rough: 0.5 });
        // Push Handles (Gagang Dorong)
        const hPos = rotAxis === 'z' ? -gd * 0.58 : -gw * 0.58;
        woodMesh.addCylinder(rotAxis === 'z' ? px - 0.32 : px + hPos, y + 1.04, rotAxis === 'z' ? pz + hPos : pz - 0.32, 0.025, 0.025, 0.38, 6, rotAxis === 'z' ? 'z' : 'x', [0.75, 0.56, 0.34], woodMat);
        woodMesh.addCylinder(rotAxis === 'z' ? px + 0.32 : px + hPos, y + 1.04, rotAxis === 'z' ? pz + hPos : pz + 0.32, 0.025, 0.025, 0.38, 6, rotAxis === 'z' ? 'z' : 'x', [0.75, 0.56, 0.34], woodMat);

        // Glass Etalase Cabinet with Aluminum Frame & Hanging Noodle/Bakso Bowls Inside!
        const etZ = rotAxis === 'z' ? pz + 0.34 : pz;
        const etX = rotAxis === 'z' ? px : px + 0.34;
        roadMesh.addBox(etX, y + 1.62, etZ, gw * 0.88, 0.62, gd * 0.46, [0.72, 0.86, 0.94], { matType: 4, rough: 0.06, aoTop: 1.0, aoBot: 0.5 });
        // Aluminum frame corners on etalase
        roadMesh.addBox(etX, y + 1.94, etZ, gw * 0.92, 0.05, gd * 0.50, [0.90, 0.92, 0.95], chromeMat);
        // Hanging Yellow Mie Bundles + Bowl Stack inside Etalase!
        roadMesh.addBox(etX - 0.14, y + 1.64, etZ, 0.16, 0.24, 0.16, [0.94, 0.78, 0.18], { rough: 0.7 });
        roadMesh.addCylinder(etX + 0.18, y + 1.42, etZ, 0.11, 0.08, 0.18, 10, 'y', [0.95, 0.96, 0.98], { rough: 0.25 });

        // GLEAMING CHROME BAKSO SOUP POT (Dandang) + Iconic Blue Kaleng Kerupuk!
        const potX = rotAxis === 'z' ? px : px - 0.42;
        const potZ = rotAxis === 'z' ? pz - 0.42 : pz;
        roadMesh.addCylinder(potX, y + 1.50, potZ, 0.26, 0.25, 0.44, 14, 'y', [0.96, 0.98, 1.0], chromeMat);
        roadMesh.addCylinder(potX, y + 1.74, potZ, 0.05, 0.05, 0.06, 8, 'y', [0.96, 0.98, 1.0], chromeMat);
        // Kaleng Kerupuk Biru/Krom on cart roof!
        roadMesh.addBox(etX, y + 2.12, etZ, 0.28, 0.34, 0.28, [0.08, 0.48, 0.88], { rough: 0.32, metal: 0.55 });
        roadMesh.addCylinder(etX, y + 2.30, etZ, 0.08, 0.08, 0.04, 10, 'y', [0.95, 0.97, 1.0], chromeMat);

        // Realistic 8-Panel Octagonal Sun-Lit Payung PKL!
        roadMesh.addCylinder(px, y + 2.0, pz, 0.025, 0.028, 1.5, 8, 'y', [0.90, 0.92, 0.95], chromeMat);
        roadMesh.addOctagonalUmbrella(px, y + 2.58, pz, 1.45, 0.52, tCol, 1.15);
      }
    }

    // === REALISTIC INDONESIAN PERUMAHAN HOUSE (Batu Alam, Stucco, Genteng Overhang, Pagar Besi, AC & Motor!) ===
    function addHouse(hx, hz, w, d, wallH, wallCol, facingZ) {
      const y = CURB_Y;
      const dir = facingZ ? 1 : -1;

      // 1. Batu Alam Natural Stone Plinth Foundation (dark base ground seam!)
      stoneMesh.addBox(hx, y + 0.32, hz, w + 0.24, 0.64, d + 0.24, [0.88, 0.86, 0.84], { ...stoneMat, aoTop: 0.85, aoBot: 0.14 });
      // 2. Textured Plaster Walls above plinth
      wallMesh.addBox(hx, y + 0.64 + (wallH - 0.64) * 0.5, hz, w, wallH - 0.64, d, wallCol, { ...wallMat, aoTop: 0.96, aoBot: 0.35 });

      // 3. Front Porch Terrace (Teras Rumah) + Batu Alam Porch Columns + Concrete Canopy!
      const fz = hz + dir * (d * 0.5);
      sidewalkMesh.addBox(hx, y + 0.14, fz + dir * 1.1, w * 0.68, 0.28, 2.2, [0.88, 0.84, 0.78], { ...paveMat, aoTop: 0.9, aoBot: 0.18 });
      stoneMesh.addBox(hx - w * 0.28, y + 1.45, fz + dir * 1.95, 0.36, 2.6, 0.36, [0.86, 0.84, 0.82], { ...stoneMat, aoTop: 0.9, aoBot: 0.16 });
      stoneMesh.addBox(hx + w * 0.28, y + 1.45, fz + dir * 1.95, 0.36, 2.6, 0.36, [0.86, 0.84, 0.82], { ...stoneMat, aoTop: 0.9, aoBot: 0.16 });
      wallMesh.addBox(hx, y + 2.84, fz + dir * 1.15, w * 0.74, 0.18, 2.4, [0.92, 0.91, 0.89], { ...wallMat, aoTop: 0.95, aoBot: 0.22 });

      // 4. Recessed Wooden Panel Door + Dark Door Frame + Transom Vent (Boven)
      roadMesh.addBox(hx - w * 0.18, y + 1.32, fz + dir * 0.03, 1.08, 2.22, 0.08, [0.12, 0.10, 0.09], { aoTop: 0.5, aoBot: 0.12 });
      woodMesh.addBox(hx - w * 0.18, y + 1.24, fz + dir * 0.05, 0.92, 2.02, 0.06, [0.78, 0.64, 0.52], woodMat);
      roadMesh.addBox(hx - w * 0.26, y + 1.22, fz + dir * 0.09, 0.05, 0.14, 0.05, [0.95, 0.96, 0.98], chromeMat); // Door handle

      // 5. Recessed Double Casement Windows + Topi Jendela Overhang + Exterior AC Unit!
      const wx = hx + w * 0.20;
      roadMesh.addBox(wx, y + 1.62, fz + dir * 0.03, 1.66, 1.26, 0.08, [0.18, 0.19, 0.22], { aoTop: 0.65, aoBot: 0.20 });
      roadMesh.addBox(wx, y + 1.62, fz + dir * 0.06, 1.48, 1.10, 0.05, [0.18, 0.28, 0.36], { matType: 4, rough: 0.06 });
      roadMesh.addBox(wx, y + 1.62, fz + dir * 0.08, 0.06, 1.14, 0.06, [0.85, 0.84, 0.82]); // Window center mullion
      wallMesh.addBox(wx, y + 2.34, fz + dir * 0.26, 1.84, 0.12, 0.52, [0.90, 0.89, 0.86], { ...wallMat, aoTop: 0.95, aoBot: 0.2 }); // Topi Jendela
      // Exterior AC Outdoor Unit mounted under eave!
      roadMesh.addBox(hx + w * 0.38, y + 2.48, fz + dir * 0.22, 0.68, 0.48, 0.28, [0.86, 0.87, 0.88], { aoTop: 0.9, aoBot: 0.35, rough: 0.45 });
      roadMesh.addCylinder(hx + w * 0.38 - 0.1, y + 2.48, fz + dir * 0.36, 0.17, 0.17, 0.04, 12, 'z', [0.12, 0.13, 0.15]);

      // 6. Terracotta Clay Genteng Pitched Roof with Overhanging Eaves, Lisplang Fascia, Nok Ridge Cap & Toren Air!
      const roofPeak = 2.1 + w * 0.08;
      gentengMesh.addPitchedRoof(hx, y + wallH, hz, w + 1.5, d + 1.5, roofPeak, [0.88, 0.72, 0.62], {
        ...gentengMat, gableColor: wallCol
      });
      // Ridge Cap (Nok Genteng) along roof peak
      gentengMesh.addBox(hx, y + wallH + roofPeak + 0.04, hz, 0.32, 0.22, d + 1.55, [0.78, 0.34, 0.18], gentengMat);
      // Iconic Indonesian Orange Water Tank (Toren Air) at rear roof corner!
      roadMesh.addCylinder(hx - w * 0.34, y + wallH + 0.85, hz - dir * d * 0.32, 0.48, 0.50, 1.15, 12, 'y', [0.92, 0.46, 0.06], { aoTop: 0.95, aoBot: 0.35, rough: 0.38 });

      // 7. Corrugated Rusty Zinc Carport + Steel Posts + Parked Scooter!
      const cpX = hx - w * 0.14;
      const cpZ = fz + dir * 2.6;
      roadMesh.addBox(cpX, y + 2.55, cpZ, w * 0.52, 0.07, 3.0, [0.56, 0.32, 0.22], { matType: 2, texId: 5, uvScale: 8.0, aoTop: 0.85, aoBot: 0.30 });
      roadMesh.addCylinder(cpX - w * 0.23, y + 1.28, cpZ + dir * 1.35, 0.045, 0.045, 2.54, 6, 'y', [0.46, 0.20, 0.09], rustMat);
      roadMesh.addCylinder(cpX + w * 0.23, y + 1.28, cpZ + dir * 1.35, 0.045, 0.045, 2.54, 6, 'y', [0.46, 0.20, 0.09], rustMat);
      // Parked Scooter under carport
      roadMesh.addBox(cpX, y + 0.46, cpZ, 0.32, 0.38, 1.15, [0.14, 0.16, 0.20], { rough: 0.45 });
      roadMesh.addCylinder(cpX, y + 0.22, cpZ + 0.45, 0.22, 0.22, 0.09, 10, 'x', [0.09, 0.09, 0.10]);
      roadMesh.addCylinder(cpX, y + 0.22, cpZ - 0.45, 0.22, 0.22, 0.09, 10, 'x', [0.09, 0.09, 0.10]);

      // 8. Detailed Front Yard Fence (Pagar Batu Alam + Vertical Wrought Iron Bars + Gate Pillars + Warm Porch Lamps!)
      const pagZ = fz + dir * 4.2;
      stoneMesh.addBox(hx, y + 0.28, pagZ, w + 0.8, 0.56, 0.22, [0.82, 0.80, 0.78], { ...stoneMat, aoTop: 0.85, aoBot: 0.14 });
      // Stone Gate Pillars
      [-w * 0.5, -w * 0.08, w * 0.5].forEach(pxOff => {
        stoneMesh.addBox(hx + pxOff, y + 0.82, pagZ, 0.44, 1.64, 0.44, [0.85, 0.83, 0.80], { ...stoneMat, aoTop: 0.95, aoBot: 0.14 });
        roadMesh.addBox(hx + pxOff, y + 1.72, pagZ, 0.24, 0.20, 0.24, [1.0, 0.86, 0.55], { matType: 5, emissive: 1.6 }); // Gate Pillar Lamp!
      });
      // Individual Vertical Iron Fence Bars (Jeruji Pagar Besi)
      for (let bxOff = -w * 0.45; bxOff <= w * 0.45; bxOff += 0.42) {
        if (Math.abs(bxOff + w * 0.08) < 0.35) continue;
        roadMesh.addBox(hx + bxOff, y + 0.98, pagZ, 0.04, 0.88, 0.04, [0.10, 0.11, 0.13], { metal: 0.75, rough: 0.38 });
      }
      roadMesh.addBox(hx, y + 1.38, pagZ, w + 0.4, 0.05, 0.07, [0.10, 0.11, 0.13], { metal: 0.75, rough: 0.38 });

      colliders.push({ x0: hx - w * 0.54, z0: hz - d * 0.54, x1: hx + w * 0.54, z1: hz + d * 0.54 });
    }

    // === REALISTIC JAKARTA SKYSCRAPERS & RUKO SHOPHOUSES ===
    function addBuilding(bx, bz, w, d, h, style, rngFn) {
      const y = CURB_Y;
      if (style === 'skyscraper') {
        const glassTints = [[0.65, 0.78, 0.88], [0.58, 0.72, 0.82], [0.76, 0.78, 0.80], [0.68, 0.76, 0.74]];
        const col = glassTints[Math.floor(rngFn() * glassTints.length)];
        const finCol = [0.72, 0.73, 0.75];

        // 1. Podium Lobby Base with Stone Columns, Dark Glass Arcade & Entrance Canopy!
        stoneMesh.addBox(bx, y + 2.6, bz, w + 2.2, 5.2, d + 2.2, [0.76, 0.75, 0.73], { ...stoneMat, aoTop: 0.85, aoBot: 0.14 });
        // Recessed dark ground lobby glass band
        roadMesh.addBox(bx, y + 2.1, bz, w + 2.35, 3.4, d + 2.35, [0.10, 0.16, 0.22], { matType: 4, rough: 0.06, aoTop: 0.4, aoBot: 0.12 });
        // Protruding Stone Podium Piers around perimeter
        [-w * 0.48, 0, w * 0.48].forEach(px => {
          stoneMesh.addBox(bx + px, y + 2.6, bz + d * 0.5 + 1.25, 1.35, 5.2, 0.65, [0.85, 0.84, 0.82], stoneMat);
          stoneMesh.addBox(bx + px, y + 2.6, bz - d * 0.5 - 1.25, 1.35, 5.2, 0.65, [0.85, 0.84, 0.82], stoneMat);
        });
        // Chrome & Glass Entrance Marquee Canopy
        roadMesh.addBox(bx, y + 4.3, bz + d * 0.5 + 2.4, w * 0.45, 0.18, 2.4, [0.88, 0.91, 0.95], chromeMat);

        // 2. Stepped Lower Tower + Setback Upper Tower (Photorealistic Glass Curtain Wall!)
        const h1 = h * 0.62, h2 = h * 0.38;
        skyscraperMesh.addBox(bx, y + 5.2 + h1 * 0.5, bz, w, h1, d, col, { ...skyMat, aoTop: 1.0, aoBot: 0.22 });
        skyscraperMesh.addBox(bx, y + 5.2 + h1 + h2 * 0.5, bz, w * 0.84, h2, d * 0.84, col, { ...skyMat, aoTop: 1.0, aoBot: 0.30 });

        // 3. Protruding Vertical Concrete Architectural Pilasters / Fins on Corners & Faces
        [[-w * 0.5, -d * 0.5], [w * 0.5, -d * 0.5], [-w * 0.5, d * 0.5], [w * 0.5, d * 0.5]].forEach(([fx, fz]) => {
          wallMesh.addBox(bx + fx, y + 5.2 + h1 * 0.5, bz + fz, 1.45, h1 + 0.6, 1.45, finCol, wallMat);
        });
        // Mid-tower setback ledge
        wallMesh.addBox(bx, y + 5.2 + h1, bz, w + 0.9, 0.85, d + 0.9, finCol, wallMat);

        // 4. Rooftop Parapet, Mechanical Penthouse (HVAC Chiller Units) & Chrome Comm Spire!
        const topY = y + 5.2 + h;
        wallMesh.addBox(bx, topY + 0.6, bz, w * 0.86, 1.2, d * 0.86, [0.58, 0.60, 0.64], wallMat);
        wallMesh.addBox(bx - w * 0.14, topY + 2.2, bz + d * 0.12, w * 0.32, 2.2, d * 0.28, [0.46, 0.48, 0.52], wallMat); // Chiller room
        roadMesh.addCylinder(bx + w * 0.16, topY + 1.8, bz - d * 0.12, 0.95, 0.95, 1.2, 10, 'y', [0.76, 0.78, 0.80], chromeMat); // Cooling fan unit
        roadMesh.addCylinder(bx, topY + 4.8, bz, 0.10, 0.22, 6.2, 8, 'y', [0.95, 0.97, 1.0], chromeMat);
        roadMesh.addBox(bx, topY + 8.0, bz, 0.35, 0.35, 0.35, [1.0, 0.12, 0.08], { matType: 5, emissive: 3.4 });
      } else {
        // === REALISTIC INDONESIAN RUKO (3-Unit Shophouse Block with Rolling Doors, Dak Kanopi, AC & Toren!) ===
        const rukoCols = [[0.88, 0.84, 0.76], [0.80, 0.86, 0.88], [0.88, 0.80, 0.72], [0.82, 0.86, 0.80]];
        const col = rukoCols[Math.floor(rngFn() * rukoCols.length)];
        wallMesh.addBox(bx, y + h * 0.5, bz, w, h, d, col, { ...wallMat, aoTop: 0.96, aoBot: 0.16 });
        // Vertical Ruko unit divider pilasters
        for (let ux = -w * 0.5; ux <= w * 0.5 + 0.1; ux += w / 3) {
          wallMesh.addBox(bx + ux, y + h * 0.5, bz + d * 0.5 + 0.1, 0.45, h, 0.35, [0.76, 0.75, 0.72], wallMat);
        }
        // Ground-floor Corrugated Rolling Doors (Pintu Harmonika / Rolling Door) + Concrete Kanopi!
        for (let u = -1; u <= 1; u++) {
          const rx = bx + u * (w * 0.32);
          roadMesh.addBox(rx, y + 1.55, bz + d * 0.5 + 0.06, w * 0.26, 2.95, 0.08, [0.48, 0.51, 0.55], { texId: 5, uvScale: 10.0, rough: 0.48, metal: 0.65, aoBot: 0.14 });
          // Upper floor recessed glass windows + AC unit
          roadMesh.addBox(rx, y + 5.2, bz + d * 0.5 + 0.06, w * 0.22, 1.55, 0.08, [0.16, 0.26, 0.34], { matType: 4, rough: 0.06 });
          roadMesh.addBox(rx, y + 7.6, bz + d * 0.5 + 0.06, w * 0.22, 1.55, 0.08, [0.16, 0.26, 0.34], { matType: 4, rough: 0.06 });
          roadMesh.addBox(rx + w * 0.11, y + 4.1, bz + d * 0.5 + 0.24, 0.62, 0.44, 0.26, [0.86, 0.87, 0.88], { rough: 0.45 });
        }
        // Protruding Concrete Kanopi + Sunlit Translucent Shop Awning Tarp
        wallMesh.addBox(bx, y + 3.25, bz + d * 0.5 + 0.9, w * 0.98, 0.22, 1.8, [0.74, 0.73, 0.70], wallMat);
        const awCols = [[0.05, 0.44, 0.84], [0.86, 0.20, 0.16], [0.08, 0.56, 0.30]];
        roadMesh.addTarpSheet(bx, y + 3.05, bz + d * 0.5 + 1.15, w * 0.94, 1.75, 0.05, 3, 2, awCols[Math.floor(rngFn() * awCols.length)], 0.35, 0, -0.24);
        // Rooftop parapet & Orange/Blue Water Tanks (Toren Air)
        wallMesh.addBox(bx, y + h + 0.35, bz, w + 0.3, 0.7, d + 0.3, [0.56, 0.57, 0.60], wallMat);
        roadMesh.addCylinder(bx - w * 0.28, y + h + 1.2, bz, 0.52, 0.54, 1.25, 12, 'y', [0.04, 0.48, 0.85], { rough: 0.35 });
        roadMesh.addCylinder(bx + w * 0.28, y + h + 1.2, bz, 0.52, 0.54, 1.25, 12, 'y', [0.92, 0.44, 0.06], { rough: 0.35 });
      }
      colliders.push({ x0: bx - w * 0.53, z0: bz - d * 0.53, x1: bx + w * 0.53, z1: bz + d * 0.53 });
    }

    // 2. Populate All 16 Jakarta City Blocks!
    for (let ix = 0; ix < blockCenters.length; ix++) {
      for (let iz = 0; iz < blockCenters.length; iz++) {
        const bx = blockCenters[ix];
        const bz = blockCenters[iz];

        // Landmark: TUGU MONAS JAKARTA at (110, -110)
        if (bx === 110 && bz === -110) {
          roadMesh.addBox(bx, 0.18, bz, 188, 0.08, 188, [0.16, 0.38, 0.15], { aoTop: 0.92, aoBot: 0.6, rough: 0.94 });
          stoneMesh.addBox(bx, 0.8, bz, 44, 1.4, 44, [0.88, 0.86, 0.82], { ...stoneMat, aoTop: 1.0, aoBot: 0.2 });
          wallMesh.addBox(bx, 4.5, bz, 28, 6.2, 28, [0.92, 0.90, 0.86], { ...wallMat, aoTop: 1.0, aoBot: 0.25 });
          wallMesh.addCylinder(bx, 34.0, bz, 3.4, 6.2, 54.0, 4, 'y', [0.94, 0.93, 0.90], { ...wallMat, aoTop: 1.0, aoBot: 0.35 });
          wallMesh.addBox(bx, 61.5, bz, 8.8, 1.8, 8.8, [0.92, 0.91, 0.88], wallMat);
          roadMesh.addCylinder(bx, 65.5, bz, 0.4, 2.2, 6.8, 12, 'y', [1.0, 0.78, 0.15], chromeMat);
          roadMesh.addBox(bx, 67.8, bz, 1.6, 2.2, 1.6, [1.0, 0.82, 0.22], { matType: 5, emissive: 2.2 });
          colliders.push({ x0: bx - 24, z0: bz - 24, x1: bx + 24, z1: bz + 24 });
          for (let a = 0; a < 16; a++) {
            const ang = (a / 16) * Math.PI * 2;
            addTree(bx + Math.cos(ang) * 68, bz + Math.sin(ang) * 68, 1.30, a % 2 === 0);
          }
          continue;
        }

        const isCBD = Math.abs(bx) <= 120 && Math.abs(bz) <= 120;
        const isPerumahan = (ix + iz) % 2 === 1 && !isCBD;

        if (isCBD) {
          [[-54, -54], [54, -54], [-54, 54], [54, 54]].forEach(([ox, oz]) => {
            addBuilding(bx + ox, bz + oz, 26 + rng() * 12, 26 + rng() * 12, 36 + rng() * 42, 'skyscraper', rng);
          });
          addBuilding(bx, bz - 74, 30, 16, 10.2, 'ruko', rng);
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
          // Pos Ronda / Gardu Warga with stone plinth & backlit blue tarp roof
          stoneMesh.addBox(bx, 1.1, bz, 4.0, 2.0, 3.6, [0.82, 0.84, 0.80], stoneMat);
          roadMesh.addTarpSheet(bx, 2.5, bz, 5.0, 4.4, 0.14, 4, 4, [0.05, 0.48, 0.92], 1.1);
        } else {
          addBuilding(bx - 52, bz - 52, 26, 26, 26 + rng() * 20, 'skyscraper', rng);
          addBuilding(bx + 52, bz + 52, 24, 24, 22 + rng() * 18, 'skyscraper', rng);
          addBuilding(bx + 48, bz - 56, 28, 16, 10.0, 'ruko', rng);
          addBuilding(bx - 48, bz + 56, 28, 16, 10.0, 'ruko', rng);
          addHouse(bx, bz - 56, 15, 12, 4.5, [0.91, 0.87, 0.78], false);
          addHouse(bx, bz + 56, 15, 12, 4.5, [0.84, 0.89, 0.85], true);
          addHouse(bx - 56, bz, 14, 14, 4.4, [0.92, 0.84, 0.77], true);
          addHouse(bx + 56, bz, 14, 14, 4.4, [0.88, 0.89, 0.92], false);
          addTree(bx, bz, 1.2, false);
        }

        // === PEDAGANG KAKI LIMA (PKL) ALONG ALL 4 SIDEWALKS ===
        const eN = bz - blockSize * 0.5 - 1.95;
        const eS = bz + blockSize * 0.5 + 1.95;
        const eW = bx - blockSize * 0.5 - 1.95;
        const eE = bx + blockSize * 0.5 + 1.95;

        for (let off = -78; off <= 78; off += 26) {
          if (rng() > 0.16) addPKLStall(bx + off, eN, 'x', rng() > 0.45 ? 'warung' : 'gerobak', rng);
          if (rng() > 0.16) addPKLStall(bx + off, eS, 'x', rng() > 0.45 ? 'warung' : 'gerobak', rng);
          if (rng() > 0.16) addPKLStall(eW, bz + off, 'z', rng() > 0.45 ? 'warung' : 'gerobak', rng);
          if (rng() > 0.16) addPKLStall(eE, bz + off, 'z', rng() > 0.45 ? 'warung' : 'gerobak', rng);
        }

        // Roadside Organic Trees, Streetlights & Utility Poles
        for (let off = -80; off <= 80; off += 40) {
          addTree(bx + off + 12, eN - 0.5, 0.92, off % 80 === 0);
          addTree(bx + off - 12, eS + 0.5, 0.92, off % 80 !== 0);
          roadMesh.addCylinder(bx + off, 3.3, eN + 0.6, 0.08, 0.12, 6.4, 6, 'y', [0.32, 0.35, 0.38], { aoTop: 0.9, aoBot: 0.25, metal: 0.65, rough: 0.4 });
          roadMesh.addBox(bx + off, 6.5, eN - 0.6, 0.35, 0.14, 1.5, [0.9, 0.92, 0.95], chromeMat);
          roadMesh.addBox(bx + off, 6.40, eN - 1.1, 0.32, 0.06, 0.5, [1.0, 0.92, 0.72], { matType: 5, emissive: 2.6 });
        }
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
          roadMesh.addBox(b.x + k, 0.04, b.z, 1.55, 0.08, 1.1, col, { aoTop: 0.95, aoBot: 0.22, rough: 0.7 });
        }
      } else {
        for (let k = -6.4; k <= 6.4; k += 1.6) {
          const col = (Math.round(k / 1.6) % 2 === 0) ? [0.92, 0.72, 0.05] : [0.10, 0.11, 0.13];
          roadMesh.addBox(b.x, 0.04, b.z + k, 1.1, 0.08, 1.55, col, { aoTop: 0.95, aoBot: 0.22, rough: 0.7 });
        }
      }
    });

    // Perimeter Skyline Towers
    for (let s = -460; s <= 460; s += 55) {
      addBuilding(s, -515, 34, 24, 24 + rng() * 38, 'skyscraper', rng);
      addBuilding(s, 515, 34, 24, 24 + rng() * 38, 'skyscraper', rng);
      addBuilding(-515, s, 24, 34, 24 + rng() * 38, 'skyscraper', rng);
      addBuilding(515, s, 24, 34, 24 + rng() * 38, 'skyscraper', rng);
    }

    // Halte Mikrotrans Shelter Mesh
    const halteMb = new MeshBuilder();
    halteMb.addBox(0, 0.08, 0, 2.2, 0.16, 4.8, [0.76, 0.78, 0.82], { aoTop: 0.95, aoBot: 0.22 });
    halteMb.addCylinder(-0.85, 1.4, -2.0, 0.05, 0.05, 2.6, 8, 'y', [0.95, 0.97, 1.0], chromeMat);
    halteMb.addCylinder(-0.85, 1.4,  2.0, 0.05, 0.05, 2.6, 8, 'y', [0.95, 0.97, 1.0], chromeMat);
    halteMb.addBox(0, 2.75, 0, 1.9, 0.14, 4.6, [0.02, 0.56, 0.88], { aoTop: 1.0, aoBot: 0.45, rough: 0.35 });
    halteMb.addBox(-0.85, 1.35, 0, 0.06, 2.4, 4.1, [0.65, 0.84, 0.96], { matType: 4, aoTop: 0.95, aoBot: 0.4 });
    halteMb.addCylinder(0.65, 1.5, 2.1, 0.04, 0.04, 3.0, 8, 'y', [0.95, 0.97, 1.0], chromeMat);
    halteMb.addBox(0.65, 2.85, 2.1, 0.14, 0.65, 0.55, [0.04, 0.62, 0.96], { matType: 5, emissive: 1.8 });
    halteMb.addBox(-0.45, 0.54, 0, 0.52, 0.10, 2.6, [0.04, 0.52, 0.82], { aoTop: 0.95, aoBot: 0.3 });

    const zoneMb = new MeshBuilder();
    zoneMb.addBox(0, 0.015, 0, 3.8, 0.02, 7.2, [0.0, 0.88, 1.0], { matType: 5, emissive: 1.6 });
    const chevMb = new MeshBuilder();
    chevMb.addBox(0, 0.018, 0, 1.4, 0.02, 2.2, [0.1, 0.95, 0.85], { matType: 5, emissive: 1.5 });

    return {
      roadMesh: roadMesh.build(gl),
      sidewalkMesh: sidewalkMesh.build(gl),
      skyscraperMesh: skyscraperMesh.build(gl),
      wallMesh: wallMesh.build(gl),
      stoneMesh: stoneMesh.build(gl),
      gentengMesh: gentengMesh.build(gl),
      woodMesh: woodMesh.build(gl),
      foliageMesh: foliageMesh.build(gl),
      bannerMesh: bannerMesh.build(gl),
      halteMesh: halteMb.build(gl),
      zoneMesh: zoneMb.build(gl),
      chevMesh: chevMb.build(gl),
      colliders,
      GRID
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

    const stops = [];
    for (let i = 0; i < stopCount; i++) {
      const fromNode = i < stopCount - 1 ? nodes[i] : nodes[i - 1];
      const toNode   = i < stopCount - 1 ? nodes[i + 1] : nodes[i];
      const fx = GRID[fromNode[0]], fz = GRID[fromNode[1]];
      const tx = GRID[toNode[0]],   tz = GRID[toNode[1]];
      let dx = tx - fx, dz = tz - fz;
      const len = Math.hypot(dx, dz) || 1;
      dx /= len; dz /= len;

      const leftX = dz, leftZ = -dx;
      const along = i === 0 ? 48 : (i === stopCount - 1 ? 168 : 68);
      stops.push({
        index: i, name: route.stops[i],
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
      spawnX: s0.x - s0.dirX * 16.0,
      spawnZ: s0.z - s0.dirZ * 16.0,
      spawnYaw: s0.yaw
    };
  }

  return { buildJakartaWorld, buildRouteStops, getGroundHeight, GRID, ROAD_HALF };
})();
