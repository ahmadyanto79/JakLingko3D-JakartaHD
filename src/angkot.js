// Detailed 3D JakLingko Mikrotrans Angkot + AI Traffic Vehicles + Seated/Waiting Passengers
window.ANGKOT = (() => {
  const { MeshBuilder } = window.MESHES;

  function buildAngkotMeshes(gl, wearMode = 'terawat') {
    const heavyRust = wearMode === 'karat';

    // 1. Main Exterior Painted Panels (Mapped cleanly to JakLingko Livery Texture)
    const body = new MeshBuilder();
    const trim = new MeshBuilder();
    const white = [0.94, 0.96, 0.99];
    const darkInt = [0.13, 0.15, 0.18];
    const seatBlue = [0.09, 0.36, 0.62];
    const chassisBlk = [0.05, 0.06, 0.08];
    const rustMat = { matType: 2, rough: 0.92, metal: 0.18 };
    const chromeMat = { matType: 1, rough: 0.04, metal: 0.99 };
    const bodyMat = { matType: 0, rough: 0.24, metal: 0.22 };
    const rubberMat = { matType: 0, rough: 0.88, metal: 0.0, aoTop: 0.22, aoBot: 0.06 };

    // Correct non-mirrored UVs for WebGL2 (v=0 top of Canvas, v=1 bottom):
    // Left side (+X): looking from outside (+X), +Z is screen-LEFT (u=0), -Z is screen-RIGHT (u=1)
    function sideUV_L(z, y) {
      return [(2.06 - z) / 4.12, 1.0 - (y - 0.28) / 1.64];
    }
    // Right side (-X): looking from outside (-X), -Z is screen-LEFT (u=0), +Z is screen-RIGHT (u=1)
    function sideUV_R(z, y) {
      return [(z + 2.06) / 4.12, 1.0 - (y - 0.28) / 1.64];
    }

    // Front cab face below windshield (clean white/blue/orange wave slice without clipped side text)
    body.addQuad([-0.84,0.62,2.04],[0.84,0.62,2.04],[0.82,1.18,1.90],[-0.82,1.18,1.90], [0, 0.22, 0.97],
      [[0.005,0.92],[0.062,0.92],[0.062,0.46],[0.005,0.46]], white, [0.45,0.45,0.95,0.95], bodyMat);
    // Cab Front Sides (z: 1.25..2.04)
    body.addQuad([-0.84,0.34,1.25],[-0.84,0.34,2.04],[-0.84,1.18,1.90],[-0.84,1.18,1.25], [-1,0,0],
      [sideUV_R(1.25,0.34), sideUV_R(2.04,0.34), sideUV_R(1.90,1.18), sideUV_R(1.25,1.18)], white, [0.18,0.28,0.92,0.92], bodyMat);
    body.addQuad([0.84,0.34,2.04],[0.84,0.34,1.25],[0.84,1.18,1.25],[0.84,1.18,1.90], [1,0,0],
      [sideUV_L(2.04,0.34), sideUV_L(1.25,0.34), sideUV_L(1.25,1.18), sideUV_L(1.90,1.18)], white, [0.28,0.18,0.92,0.92], bodyMat);

    // Right Side Lower Body (-X, full flank z=-2.04..1.25)
    body.addQuad([-0.84,0.34,-2.04],[-0.84,0.34,1.25],[-0.84,1.18,1.25],[-0.84,1.18,-2.04], [-1,0,0],
      [sideUV_R(-2.04,0.34), sideUV_R(1.25,0.34), sideUV_R(1.25,1.18), sideUV_R(-2.04,1.18)], white, [0.18,0.18,0.95,0.95], bodyMat);

    // Left Side (+X, Passenger Boarding Side) rear quarter panel behind sliding door
    body.addQuad([0.84,0.34,-0.85],[0.84,0.34,-2.04],[0.84,1.18,-2.04],[0.84,1.18,-0.85], [1,0,0],
      [sideUV_L(-0.85,0.34), sideUV_L(-2.04,0.34), sideUV_L(-2.04,1.18), sideUV_L(-0.85,1.18)], white, [0.20,0.18,0.95,0.95], bodyMat);

    // Rear Hatch Back Wall (z = -2.04) — clean JakLingko wave stripe without clipped side text
    body.addQuad([0.84,0.34,-2.04],[-0.84,0.34,-2.04],[-0.84,1.18,-2.04],[0.84,1.18,-2.04], [0,0,-1],
      [[0.005,0.95],[0.062,0.95],[0.062,0.42],[0.005,0.42]], white, [0.18,0.18,0.95,0.95], bodyMat);

    // === UNTEXTURED STRUCTURAL BODY, PILLARS, DARK CREVICES & INTERIOR (in `trim`) ===
    // Underbody dark frame & floorpan ("semua celah jadi gelap")
    trim.addBox(0, 0.30, 0, 1.56, 0.08, 4.02, chassisBlk, { aoTop: 0.20, aoBot: 0.06, rough: 0.88 });
    trim.addBox(0, 0.36, -0.15, 1.52, 0.04, 3.60, [0.14, 0.16, 0.19], { aoTop: 0.50, aoBot: 0.15, rough: 0.9 });
    // Front & Rear Dark Bumper Fascia + Dark Crevice Seam Strips
    trim.addBox(0, 0.46, 2.01, 1.68, 0.32, 0.14, [0.11, 0.13, 0.17], { aoTop: 0.65, aoBot: 0.12, rough: 0.6 });
    trim.addBox(0, 0.42, -2.04, 1.68, 0.20, 0.14, [0.11, 0.13, 0.17], { aoTop: 0.65, aoBot: 0.12, rough: 0.6 });
    // Recessed dark panel gap seams along doors, hatch & roof gutter ("semua celah jadi gelap")
    trim.addBox(0, 0.62, -2.048, 1.64, 0.022, 0.02, [0.02, 0.02, 0.03], { aoTop: 0.08, aoBot: 0.06 });
    trim.addBox(0, 0.84, -2.048, 0.025, 0.64, 0.02, [0.02, 0.02, 0.03], { aoTop: 0.08, aoBot: 0.06 });
    trim.addBox(0, 1.88, -2.03, 1.64, 0.03, 0.03, [0.02, 0.02, 0.03], { aoTop: 0.08, aoBot: 0.06 });

    // A/B/C/D Pillars & Roof Header + White Roof Panel (No livery text on roof/pillars!)
    trim.addBox(-0.80, 1.52, 1.66, 0.08, 0.72, 0.14, white, { aoTop: 1.0, aoBot: 0.55, ...bodyMat });
    trim.addBox( 0.80, 1.52, 1.66, 0.08, 0.72, 0.14, white, { aoTop: 1.0, aoBot: 0.55, ...bodyMat });
    trim.addBox(0, 1.84, 1.56, 1.64, 0.16, 0.34, white, { aoTop: 1.0, aoBot: 0.50, ...bodyMat });
    trim.addBox(-0.82, 1.48, 1.18, 0.09, 0.76, 0.14, darkInt, { aoTop: 0.85, aoBot: 0.4 });
    trim.addBox( 0.82, 1.48, 1.18, 0.09, 0.76, 0.14, darkInt, { aoTop: 0.85, aoBot: 0.4 });
    trim.addBox(-0.82, 1.48, 0.05, 0.09, 0.76, 0.15, white, { aoTop: 0.95, aoBot: 0.6, ...bodyMat });
    trim.addBox(-0.82, 1.48, -1.96, 0.09, 0.76, 0.22, white, { aoTop: 0.95, aoBot: 0.6, ...bodyMat });
    trim.addBox(-0.82, 1.84, -0.35, 0.09, 0.16, 3.55, white, { aoTop: 1.0, aoBot: 0.65, ...bodyMat });
    trim.addBox( 0.82, 1.48, -1.96, 0.09, 0.76, 0.22, white, { aoTop: 0.95, aoBot: 0.6, ...bodyMat });
    trim.addBox( 0.82, 1.48, -0.92, 0.09, 0.76, 0.14, darkInt, { aoTop: 0.85, aoBot: 0.4 });
    trim.addBox( 0.82, 1.84, -0.35, 0.09, 0.16, 3.55, white, { aoTop: 1.0, aoBot: 0.65, ...bodyMat });
    trim.addBox(0, 1.82, -2.02, 1.66, 0.18, 0.12, white, { aoTop: 1.0, aoBot: 0.50, ...bodyMat });
    trim.addBox(0, 1.92, -0.25, 1.64, 0.08, 3.45, white, { aoTop: 1.0, aoBot: 0.50, ...bodyMat });
    trim.addBox(0, 1.86, -0.20, 1.48, 0.03, 3.10, [0.82, 0.85, 0.88], { aoTop: 0.6, aoBot: 0.8 });
    // Door step sill on left boarding doorway (dark recessed tread)
    trim.addBox(0.76, 0.36, 0.15, 0.20, 0.05, 1.96, [0.10, 0.11, 0.13], { aoTop: 0.4, aoBot: 0.10, rough: 0.9 });

    // Black Rubber Window Crevice Seals ("karet celah kaca")
    trim.addBox(0, 1.18, -2.035, 1.48, 0.035, 0.03, chassisBlk, rubberMat);
    trim.addBox(0, 1.75, -2.035, 1.48, 0.035, 0.03, chassisBlk, rubberMat);
    trim.addBox(0, 1.18, 1.895, 1.54, 0.035, 0.03, chassisBlk, rubberMat);

    // Dark Wheel Arch Wells ("semua celah jadi gelap" — deep recesses around each wheel!)
    const wheelCoords = [
      [-0.74, 0.31, 1.28], [0.74, 0.31, 1.28],
      [-0.74, 0.31, -1.28], [0.74, 0.31, -1.28]
    ];
    wheelCoords.forEach(([wx, wy, wz]) => {
      const sideSign = wx > 0 ? 1 : -1;
      trim.addBox(wx - sideSign * 0.12, 0.48, wz, 0.38, 0.48, 0.78, [0.02, 0.02, 0.03], { aoTop: 0.06, aoBot: 0.05, rough: 0.96 });
      trim.addBox(wx + sideSign * 0.11, 0.69, wz, 0.06, 0.07, 0.76, [0.10, 0.12, 0.15], { aoTop: 0.65, aoBot: 0.15, rough: 0.78 });
    });

    // Interior Cabin: Dashboard, Passenger Benches, Driver Seat, Tap-On-Bus Machine
    trim.addBox(0, 0.88, 1.68, 1.48, 0.32, 0.36, [0.12, 0.14, 0.17], { aoTop: 0.75, aoBot: 0.20, rough: 0.7 });
    trim.addBox(-0.42, 0.64, 1.20, 0.44, 0.16, 0.44, seatBlue, { aoTop: 0.85, aoBot: 0.25 });
    trim.addBox(-0.42, 0.94, 1.00, 0.42, 0.50, 0.12, seatBlue, { aoTop: 0.95, aoBot: 0.30 });
    trim.addBox(-0.42, 0.98, 1.18, 0.34, 0.42, 0.22, [0.04, 0.44, 0.74], { aoTop: 0.95, aoBot: 0.50 });
    trim.addCylinder(-0.42, 1.32, 1.20, 0.11, 0.11, 0.20, 10, 'y', [0.85, 0.66, 0.52], { aoTop: 1.0, aoBot: 0.6 });
    trim.addCylinder(-0.42, 1.40, 1.20, 0.12, 0.12, 0.08, 10, 'y', [0.05, 0.18, 0.42], { aoTop: 1.0, aoBot: 0.7 });

    // Facing Angkot Bench Seats
    trim.addBox(-0.56, 0.60, -0.50, 0.42, 0.14, 2.40, seatBlue, { aoTop: 0.88, aoBot: 0.18 });
    trim.addBox(-0.74, 0.86, -0.50, 0.10, 0.46, 2.40, seatBlue, { aoTop: 0.95, aoBot: 0.30 });
    trim.addBox( 0.56, 0.60, -1.25, 0.42, 0.14, 1.10, seatBlue, { aoTop: 0.88, aoBot: 0.18 });
    trim.addBox( 0.74, 0.86, -1.25, 0.10, 0.46, 1.10, seatBlue, { aoTop: 0.95, aoBot: 0.30 });

    // JakLingko Tap-On-Bus (TOB) Card Reader Pole
    trim.addCylinder(0.58, 0.92, 0.95, 0.025, 0.025, 1.15, 8, 'y', [0.95, 0.75, 0.10], { aoTop: 0.95, aoBot: 0.4 });
    trim.addBox(0.56, 1.08, 0.90, 0.14, 0.20, 0.12, [0.95, 0.68, 0.05], { aoTop: 1.0, aoBot: 0.4 });

    // === GLEAMING CHROME ("Krom mengkilap kaca") ===
    trim.addBox(0, 0.84, 2.02, 1.16, 0.045, 0.05, [0.95, 0.97, 1.0], chromeMat);
    trim.addBox(0, 0.92, 2.00, 1.16, 0.045, 0.05, [0.95, 0.97, 1.0], chromeMat);
    trim.addBox(0, 0.56, 2.09, 1.70, 0.075, 0.06, [0.95, 0.97, 1.0], chromeMat);
    trim.addBox(0, 0.48, -2.11, 1.66, 0.08, 0.065, [0.95, 0.97, 1.0], chromeMat);
    trim.addBox(0, 0.98, -2.06, 0.38, 0.055, 0.05, [0.95, 0.97, 1.0], chromeMat);
    trim.addBox(-0.96, 1.24, 1.72, 0.10, 0.18, 0.09, [0.95, 0.97, 1.0], chromeMat);
    trim.addBox( 0.96, 1.24, 1.72, 0.10, 0.18, 0.09, [0.95, 0.97, 1.0], chromeMat);
    trim.addBox(-0.88, 1.20, 1.72, 0.14, 0.04, 0.04, chassisBlk, rubberMat);
    trim.addBox( 0.88, 1.20, 1.72, 0.14, 0.04, 0.04, chassisBlk, rubberMat);
    trim.addCylinder(-0.70, 2.02, -0.35, 0.028, 0.028, 2.80, 10, 'z', [0.96, 0.98, 1.0], chromeMat);
    trim.addCylinder( 0.70, 2.02, -0.35, 0.028, 0.028, 2.80, 10, 'z', [0.96, 0.98, 1.0], chromeMat);
    // Gleaming Chrome Exhaust Pipe (Knalpot) sticking out rear-right!
    trim.addCylinder(-0.56, 0.24, -2.06, 0.062, 0.054, 0.38, 16, 'z', [0.96, 0.98, 1.0], chromeMat);
    trim.addCylinder(-0.56, 0.24, -2.25, 0.044, 0.044, 0.04, 10, 'z', [0.02, 0.02, 0.03], { aoTop: 0.04, aoBot: 0.04, rough: 0.98 });

    // === WEATHERED RUST ("Karat kasar matte — kontras jelas vs krom!") ===
    // Rusty muffler drum, hanger clamp & rear under-skirt plates tucked right beside gleaming chrome!
    trim.addCylinder(-0.56, 0.25, -1.72, 0.11, 0.11, 0.36, 10, 'z', [0.46, 0.20, 0.08], rustMat);
    trim.addBox(-0.56, 0.32, -1.96, 0.14, 0.06, 0.09, [0.50, 0.21, 0.08], rustMat);
    trim.addBox(-0.70, 1.97, 0.90, 0.08, 0.08, 0.12, [0.52, 0.22, 0.09], rustMat);
    trim.addBox( 0.70, 1.97, 0.90, 0.08, 0.08, 0.12, [0.52, 0.22, 0.09], rustMat);
    trim.addBox(-0.70, 1.97, -1.55, 0.08, 0.08, 0.12, [0.52, 0.22, 0.09], rustMat);
    trim.addBox( 0.70, 1.97, -1.55, 0.08, 0.08, 0.12, [0.52, 0.22, 0.09], rustMat);
    // Clean under-bumper weathered steel brackets (no poking corner boxes!)
    trim.addBox(0, 0.32, -2.02, 1.38, 0.07, 0.06, [0.46, 0.19, 0.07], rustMat);
    if (heavyRust) {
      trim.addBox(-0.844, 0.42, 0.45, 0.03, 0.16, 1.10, [0.50, 0.21, 0.08], rustMat);
      trim.addBox( 0.844, 0.42, -1.45, 0.03, 0.15, 0.65, [0.50, 0.21, 0.08], rustMat);
      trim.addBox(0, 0.38, 2.02, 1.60, 0.12, 0.05, [0.46, 0.19, 0.07], rustMat);
    }

    // === SUN-PENETRATED TRANSLUCENT TARP ON ROOF RACK ("Terpal nyala ditembus matahari") ===
    trim.addTarpSheet(0, 2.07, -0.42, 1.38, 2.25, 0.07, 6, 8, [0.04, 0.54, 0.96], 1.15, 0, 0);
    trim.addTarpSheet(0.95, 1.94, -0.45, 0.42, 1.95, 0.04, 3, 6, [0.96, 0.44, 0.06], 1.55, -0.42, 0);

    // Windshield Wipers
    trim.addBox(-0.32, 1.24, 1.89, 0.42, 0.025, 0.03, chassisBlk, rubberMat);
    trim.addBox( 0.32, 1.24, 1.89, 0.42, 0.025, 0.03, chassisBlk, rubberMat);

    // 3. Sliding Passenger Door (Left side +X, slides along -Z when opened!)
    const door = new MeshBuilder();
    door.addQuad([0.85,0.36,-0.78],[0.85,0.36,0.98],[0.85,1.18,0.98],[0.85,1.18,-0.78], [1,0,0],
      [sideUV_L(-0.78,0.36), sideUV_L(0.98,0.36), sideUV_L(0.98,1.18), sideUV_L(-0.78,1.18)], white, [0.22,0.22,0.95,0.95], bodyMat);
    // Door upper window pillars (clean white slice UV `[0.02, 0.1]`)
    door.addQuad([0.85,1.18,0.86],[0.85,1.18,0.98],[0.85,1.76,0.98],[0.85,1.76,0.86],[1,0,0],[[0.02,0.1],[0.06,0.1],[0.06,0.02],[0.02,0.02]],white,[0.6,0.6,0.95,0.95],bodyMat);
    door.addQuad([0.85,1.18,-0.78],[0.85,1.18,-0.66],[0.85,1.76,-0.66],[0.85,1.76,-0.78],[1,0,0],[[0.02,0.1],[0.06,0.1],[0.06,0.02],[0.02,0.02]],white,[0.6,0.6,0.95,0.95],bodyMat);
    door.addQuad([0.85,1.70,-0.78],[0.85,1.70,0.98],[0.85,1.78,0.98],[0.85,1.78,-0.78],[1,0,0],[[0.02,0.1],[0.12,0.1],[0.12,0.02],[0.02,0.02]],white,[0.8,0.8,1.0,1.0],bodyMat);
    // Chrome handle on sliding door
    door.addBox(0.88, 0.98, 0.78, 0.04, 0.05, 0.18, [0.95, 0.97, 1.0], chromeMat);

    // 4. Reflective Transparent Glass Mesh (Front Windshield + Side Windows)
    const glass = new MeshBuilder();
    const gCol = [0.62, 0.80, 0.92];
    const gMat = { matType: 4, rough: 0.04, metal: 0.15, aoTop: 1.0, aoBot: 0.85 };
    // Angled Windshield
    glass.addQuad([-0.76,1.18,1.89],[0.76,1.18,1.89],[0.74,1.78,1.60],[-0.74,1.78,1.60], [0, 0.43, 0.90],
      [[0,0],[1,0],[1,1],[0,1]], gCol, [0.85,0.85,1.0,1.0], gMat);
    // Right windows
    glass.addQuad([-0.83,1.18,-1.88],[-0.83,1.18,1.15],[-0.83,1.76,1.15],[-0.83,1.76,-1.88], [-1,0,0],
      [[0,0],[1,0],[1,1],[0,1]], gCol, [0.85,0.85,1.0,1.0], gMat);
    // Left rear window & front door glass
    glass.addQuad([0.83,1.18,1.26],[0.83,1.18,1.84],[0.83,1.76,1.58],[0.83,1.76,1.26], [1,0,0],
      [[0,0],[1,0],[1,1],[0,1]], gCol, [0.85,0.85,1.0,1.0], gMat);
    glass.addQuad([0.83,1.18,-1.88],[0.83,1.18,-0.98],[0.83,1.76,-0.98],[0.83,1.76,-1.88], [1,0,0],
      [[0,0],[1,0],[1,1],[0,1]], gCol, [0.85,0.85,1.0,1.0], gMat);
    // Rear hatch glass
    glass.addQuad([0.72,1.18,-2.03],[-0.72,1.18,-2.03],[-0.72,1.74,-2.03],[0.72,1.74,-2.03], [0,0,-1],
      [[0,0],[1,0],[1,1],[0,1]], gCol, [0.85,0.85,1.0,1.0], gMat);

    // 5. LED Route Signboards (Front Windshield Header + Left Side Window Sign)
    const led = new MeshBuilder();
    const emMat = { matType: 5, emissive: 2.1, aoTop: 1.0, aoBot: 1.0 };
    // Front LED (facing +Z)
    led.addQuad([-0.46, 1.56, 1.72], [0.46, 1.56, 1.72], [0.46, 1.74, 1.64], [-0.46, 1.74, 1.64], [0, 0.4, 0.91],
      [[0,1],[1,1],[1,0],[0,0]], [1,1,1], [1,1,1,1], emMat);
    // Side LED (facing +X on boarding side)
    led.addQuad([0.855, 1.58, 0.95], [0.855, 1.58, 0.15], [0.855, 1.74, 0.15], [0.855, 1.74, 0.95], [1, 0, 0],
      [[0,1],[1,1],[1,0],[0,0]], [1,1,1], [1,1,1,1], emMat);

    // 6. Yellow License Plates (Front & Rear)
    const plates = new MeshBuilder();
    plates.addQuad([-0.22,0.40,2.09],[0.22,0.40,2.09],[0.22,0.52,2.09],[-0.22,0.52,2.09], [0,0,1],
      [[0,1],[1,1],[1,0],[0,0]], [1,1,1], [0.9,0.9,1,1], { rough: 0.35 });
    plates.addQuad([0.22,0.40,-2.12],[-0.22,0.40,-2.12],[-0.22,0.52,-2.12],[0.22,0.52,-2.12], [0,0,-1],
      [[0,1],[1,1],[1,0],[0,0]], [1,1,1], [0.9,0.9,1,1], { rough: 0.35 });

    // 7. Steering Wheel (Right side driver cockpit)
    const steer = new MeshBuilder();
    steer.addCylinder(0, 0, 0, 0.17, 0.17, 0.04, 14, 'z', [0.10, 0.11, 0.13], { rough: 0.7 });
    steer.addBox(0, 0, 0.01, 0.30, 0.04, 0.03, [0.85, 0.88, 0.92], chromeMat);

    // 8. Individual Headlights, Tail/Brake Lights, Left & Right Sein
    const headMesh = new MeshBuilder();
    headMesh.addBox(-0.60, 0.76, 2.02, 0.28, 0.16, 0.06, [1.0, 0.97, 0.88], { matType: 5, emissive: 4.5 });
    headMesh.addBox( 0.60, 0.76, 2.02, 0.28, 0.16, 0.06, [1.0, 0.97, 0.88], { matType: 5, emissive: 4.5 });

    const tailMesh = new MeshBuilder();
    tailMesh.addBox(-0.68, 0.68, -2.06, 0.20, 0.26, 0.06, [1.0, 0.08, 0.06], { matType: 5, emissive: 2.5 });
    tailMesh.addBox( 0.68, 0.68, -2.06, 0.20, 0.26, 0.06, [1.0, 0.08, 0.06], { matType: 5, emissive: 2.5 });

    const seinL = new MeshBuilder();
    seinL.addBox(0.76, 0.76, 2.01, 0.10, 0.14, 0.07, [1.0, 0.62, 0.0], { matType: 5, emissive: 3.5 });
    seinL.addBox(0.76, 0.86, -2.06, 0.10, 0.12, 0.07, [1.0, 0.62, 0.0], { matType: 5, emissive: 3.5 });

    const seinR = new MeshBuilder();
    seinR.addBox(-0.76, 0.76, 2.01, 0.10, 0.14, 0.07, [1.0, 0.62, 0.0], { matType: 5, emissive: 3.5 });
    seinR.addBox(-0.76, 0.86, -2.06, 0.10, 0.12, 0.07, [1.0, 0.62, 0.0], { matType: 5, emissive: 3.5 });

    // 9. Single Grounded Wheel Mesh (Radius = 0.31m, Rubber Tire + Chrome Deep-Dish Rim!)
    const wheel = new MeshBuilder();
    wheel.addCylinder(0, 0, 0, 0.31, 0.31, 0.19, 20, 'x', [0.09, 0.10, 0.11], { aoTop: 0.9, aoBot: 0.55, rough: 0.88 });
    // Gleaming Chrome Rim + Lug Hub
    wheel.addCylinder(0, 0, 0, 0.18, 0.18, 0.20, 16, 'x', [0.96, 0.98, 1.0], chromeMat);
    wheel.addCylinder(0, 0, 0, 0.07, 0.07, 0.22, 10, 'x', [0.96, 0.98, 1.0], chromeMat);

    // 10. Ground Contact Shadow Quad (Under chassis + tires, ensures 100% "Napak di jalan")
    const contactQuad = new MeshBuilder();
    contactQuad.addQuad([-1.12, 0.012, -2.32], [1.12, 0.012, -2.32], [1.12, 0.012, 2.32], [-1.12, 0.012, 2.32],
      [0, 1, 0], [[0,0],[1,0],[1,1],[0,1]], [0,0,0], [1,1,1,1], { matType: 6 });

    return {
      body: body.build(gl),
      trim: trim.build(gl),
      door: door.build(gl),
      glass: glass.build(gl),
      led: led.build(gl),
      plates: plates.build(gl),
      steer: steer.build(gl),
      headMesh: headMesh.build(gl),
      tailMesh: tailMesh.build(gl),
      seinL: seinL.build(gl),
      seinR: seinR.build(gl),
      wheel: wheel.build(gl),
      contactQuad: contactQuad.build(gl)
    };
  }

  // Stylized Jakarta Passenger Mesh (Standing or Seated)
  function buildPassengerMesh(gl, shirtCol, pantsCol, seated = false) {
    const mb = new MeshBuilder();
    const skin = [0.82, 0.62, 0.48];
    const hair = [0.10, 0.09, 0.10];
    if (seated) {
      mb.addBox(0, 0.20, 0.10, 0.32, 0.12, 0.34, pantsCol, { aoTop: 0.75, aoBot: 0.35 });
      mb.addBox(0, 0.48, 0.02, 0.34, 0.44, 0.22, shirtCol, { aoTop: 1.0, aoBot: 0.45 });
      mb.addCylinder(0, 0.82, 0.04, 0.11, 0.11, 0.20, 10, 'y', skin, { aoTop: 1.0, aoBot: 0.65 });
      mb.addCylinder(0, 0.90, 0.04, 0.12, 0.12, 0.09, 10, 'y', hair, { aoTop: 1.0, aoBot: 0.7 });
    } else {
      // Standing passenger grounded cleanly at y=0.00!
      mb.addBox(-0.08, 0.40, 0, 0.13, 0.80, 0.14, pantsCol, { aoTop: 0.7, aoBot: 0.18 });
      mb.addBox( 0.08, 0.40, 0, 0.13, 0.80, 0.14, pantsCol, { aoTop: 0.7, aoBot: 0.18 });
      mb.addBox(0, 1.04, 0, 0.38, 0.50, 0.22, shirtCol, { aoTop: 1.0, aoBot: 0.45 });
      mb.addBox(-0.24, 1.02, 0, 0.10, 0.42, 0.11, shirtCol, { aoTop: 0.95, aoBot: 0.5 });
      mb.addBox( 0.24, 1.16, 0.08, 0.10, 0.42, 0.11, shirtCol, { aoTop: 0.95, aoBot: 0.5 }); // Waving arm!
      mb.addCylinder(0, 1.42, 0, 0.11, 0.11, 0.22, 10, 'y', skin, { aoTop: 1.0, aoBot: 0.65 });
      mb.addCylinder(0, 1.50, 0, 0.12, 0.12, 0.10, 10, 'y', hair, { aoTop: 1.0, aoBot: 0.7 });
    }
    return mb.build(gl);
  }

  // AI Traffic Vehicles (Grounded at y=0 with chrome trim & dark wheel wells)
  function buildTrafficMeshes(gl) {
    const chrome = { matType: 1, rough: 0.05, metal: 0.98 };
    const glass = { matType: 4, rough: 0.04, metal: 0.15 };

    function makeCar(bodyCol, w, h, l) {
      const mb = new MeshBuilder();
      // Lower chassis + wheel arches
      mb.addBox(0, 0.46, 0, w, 0.50, l, bodyCol, { aoTop: 0.92, aoBot: 0.22, rough: 0.32, metal: 0.2 });
      // Cabin upper
      mb.addBox(0, 0.46 + 0.25 + h * 0.45, -0.1, w * 0.88, h * 0.9, l * 0.56, bodyCol, { aoTop: 1.0, aoBot: 0.5, rough: 0.30, metal: 0.2 });
      // Glass wrap
      mb.addBox(0, 0.46 + 0.25 + h * 0.45, -0.1, w * 0.90, h * 0.66, l * 0.52, [0.55, 0.76, 0.90], glass);
      // Chrome bumpers & grille
      mb.addBox(0, 0.34, l * 0.5 + 0.03, w * 0.92, 0.09, 0.06, [0.95, 0.97, 1.0], chrome);
      mb.addBox(0, 0.34, -l * 0.5 - 0.03, w * 0.92, 0.09, 0.06, [0.95, 0.97, 1.0], chrome);
      // Grounded 4 wheels (radius = 0.28, bottom at y = 0!)
      [[-w*0.44, l*0.32], [w*0.44, l*0.32], [-w*0.44, -l*0.32], [w*0.44, -l*0.32]].forEach(([wx, wz]) => {
        mb.addCylinder(wx, 0.28, wz, 0.28, 0.28, 0.18, 14, 'x', [0.09,0.10,0.11], { rough: 0.88, aoBot: 0.35 });
        mb.addCylinder(wx, 0.28, wz, 0.16, 0.16, 0.19, 10, 'x', [0.95,0.97,1.0], chrome);
      });
      // Headlights & Taillights
      mb.addBox(-w*0.34, 0.52, l*0.5+0.02, 0.24, 0.12, 0.04, [1.0, 0.96, 0.84], { matType: 5, emissive: 2.5 });
      mb.addBox( w*0.34, 0.52, l*0.5+0.02, 0.24, 0.12, 0.04, [1.0, 0.96, 0.84], { matType: 5, emissive: 2.5 });
      mb.addBox(-w*0.34, 0.52, -l*0.5-0.02, 0.22, 0.12, 0.04, [1.0, 0.10, 0.08], { matType: 5, emissive: 1.8 });
      mb.addBox( w*0.34, 0.52, -l*0.5-0.02, 0.22, 0.12, 0.04, [1.0, 0.10, 0.08], { matType: 5, emissive: 1.8 });
      return mb.build(gl);
    }

    // TransJakarta / City Bus
    function makeBus() {
      const mb = new MeshBuilder();
      mb.addBox(0, 1.38, 0, 2.24, 2.20, 7.60, [0.95, 0.97, 1.0], { aoTop: 1.0, aoBot: 0.22, rough: 0.34 });
      mb.addBox(0, 0.85, 0, 2.26, 0.72, 7.62, [0.02, 0.42, 0.76], { aoTop: 0.8, aoBot: 0.20, rough: 0.35 });
      mb.addBox(0, 1.82, 0, 2.26, 0.86, 7.20, [0.15, 0.22, 0.30], glass);
      mb.addBox(0, 0.36, 3.82, 2.18, 0.12, 0.08, [0.95, 0.97, 1.0], chrome);
      [[-1.02, 2.45],[1.02, 2.45],[-1.02, -2.35],[1.02, -2.35]].forEach(([wx, wz]) => {
        mb.addCylinder(wx, 0.42, wz, 0.42, 0.42, 0.26, 16, 'x', [0.09,0.10,0.11], { rough: 0.88, aoBot: 0.3 });
        mb.addCylinder(wx, 0.42, wz, 0.24, 0.24, 0.27, 12, 'x', [0.95,0.97,1.0], chrome);
      });
      mb.addBox(-0.8, 0.72, 3.82, 0.32, 0.14, 0.04, [1, 0.95, 0.8], { matType: 5, emissive: 2.8 });
      mb.addBox( 0.8, 0.72, 3.82, 0.32, 0.14, 0.04, [1, 0.95, 0.8], { matType: 5, emissive: 2.8 });
      mb.addBox(-0.8, 0.78, -3.82, 0.32, 0.18, 0.04, [1, 0.08, 0.06], { matType: 5, emissive: 1.8 });
      mb.addBox( 0.8, 0.78, -3.82, 0.32, 0.18, 0.04, [1, 0.08, 0.06], { matType: 5, emissive: 1.8 });
      return mb.build(gl);
    }

    // Motorbike / Ojol Driver!
    function makeOjol() {
      const mb = new MeshBuilder();
      mb.addCylinder(0, 0.24, 0.56, 0.24, 0.24, 0.10, 12, 'x', [0.09,0.09,0.10], { rough: 0.88 });
      mb.addCylinder(0, 0.24, -0.52, 0.24, 0.24, 0.11, 12, 'x', [0.09,0.09,0.10], { rough: 0.88 });
      mb.addBox(0, 0.52, 0.02, 0.34, 0.34, 1.12, [0.12, 0.14, 0.18], { aoTop: 0.85, aoBot: 0.35 });
      mb.addCylinder(0.18, 0.32, -0.45, 0.035, 0.035, 0.45, 8, 'z', [0.95, 0.97, 1.0], chrome);
      // Ojol Green Jacket Rider + Green Helmet!
      mb.addBox(0, 0.94, -0.08, 0.38, 0.48, 0.26, [0.08, 0.68, 0.28], { aoTop: 1.0, aoBot: 0.5 });
      mb.addCylinder(0, 1.32, -0.04, 0.14, 0.14, 0.24, 10, 'y', [0.06, 0.72, 0.28], { aoTop: 1.0, aoBot: 0.7 });
      mb.addBox(0, 0.78, 0.58, 0.14, 0.12, 0.04, [1, 0.96, 0.85], { matType: 5, emissive: 3.0 });
      return mb.build(gl);
    }

    return {
      sedanSilver: makeCar([0.78, 0.81, 0.85], 1.70, 0.58, 4.10),
      sedanRed:    makeCar([0.78, 0.14, 0.16], 1.68, 0.56, 3.95),
      jaklingkoAI: makeCar([0.92, 0.96, 0.99], 1.70, 0.82, 4.08),
      busTJ:       makeBus(),
      ojol:        makeOjol()
    };
  }

  return { buildAngkotMeshes, buildPassengerMesh, buildTrafficMeshes };
})();
