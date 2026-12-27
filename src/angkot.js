// Detailed Realistic 3D JakLingko Mikrotrans Angkot + Non-Cartoon Sculpted Cars, Buses & Scooters
window.ANGKOT = (() => {
  const { MeshBuilder, disposeMesh } = window.MESHES;

  function buildAngkotMeshes(gl, wearMode = 'terawat') {
    const heavyRust = wearMode === 'karat';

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

    function sideUV_L(z, y) {
      return [(2.06 - z) / 4.12, 1.0 - (y - 0.28) / 1.64];
    }
    function sideUV_R(z, y) {
      return [(z + 2.06) / 4.12, 1.0 - (y - 0.28) / 1.64];
    }

    // 1. Main Exterior Painted Panels (Mapped cleanly to JakLingko Livery Texture)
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

    // Rear Hatch Back Wall (z = -2.04)
    body.addQuad([0.84,0.34,-2.04],[-0.84,0.34,-2.04],[-0.84,1.18,-2.04],[0.84,1.18,-2.04], [0,0,-1],
      [[0.005,0.95],[0.062,0.95],[0.062,0.42],[0.005,0.42]], white, [0.18,0.18,0.95,0.95], bodyMat);

    // === STRUCTURAL BODY, PILLARS, DARK CREVICES & INTERIOR (in `trim`) ===
    trim.addBox(0, 0.30, 0, 1.56, 0.08, 4.02, chassisBlk, { aoTop: 0.20, aoBot: 0.06, rough: 0.88 });
    trim.addBox(0, 0.36, -0.15, 1.52, 0.04, 3.60, [0.14, 0.16, 0.19], { aoTop: 0.50, aoBot: 0.15, rough: 0.9 });
    // Sculpted Front & Rear Bumper Fascia + Lower Air Intake Grille + Foglamp Bezels
    trim.addBox(0, 0.46, 2.01, 1.68, 0.32, 0.14, [0.11, 0.13, 0.17], { aoTop: 0.65, aoBot: 0.12, rough: 0.6 });
    trim.addBox(0, 0.42, 2.075, 0.94, 0.14, 0.04, [0.03, 0.03, 0.04], { aoTop: 0.10, aoBot: 0.06, rough: 0.92 }); // Dark lower radiator vent
    trim.addBox(0, 0.88, 1.98, 1.18, 0.16, 0.04, [0.04, 0.05, 0.06], { aoTop: 0.14, aoBot: 0.08, rough: 0.85 }); // Upper grille recess
    trim.addBox(0, 0.42, -2.04, 1.68, 0.20, 0.14, [0.11, 0.13, 0.17], { aoTop: 0.65, aoBot: 0.12, rough: 0.6 });

    // Panel gap seams ("semua celah jadi gelap")
    trim.addBox(0, 0.62, -2.048, 1.64, 0.022, 0.02, [0.02, 0.02, 0.03], { aoTop: 0.08, aoBot: 0.06 });
    trim.addBox(0, 0.84, -2.048, 0.025, 0.64, 0.02, [0.02, 0.02, 0.03], { aoTop: 0.08, aoBot: 0.06 });
    trim.addBox(0, 1.88, -2.03, 1.64, 0.03, 0.03, [0.02, 0.02, 0.03], { aoTop: 0.08, aoBot: 0.06 });

    // A/B/C/D Pillars & Roof Header + White Roof Panel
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
    // Sculpted Cambered Steel Roof + Drip-Rail Gutters + Stamped Roof Ribs + Aerodynamic AC Unit + GPS Shark-Fin!
    trim.addBox(0, 1.86, -0.20, 1.48, 0.03, 3.10, [0.82, 0.85, 0.88], { aoTop: 0.6, aoBot: 0.8 }); // Interior headliner
    trim.addExtrudedCarBody([
      { z:  1.72, yBot: 1.86, yBelt: 1.92, yTop: 1.94, wBot: 1.66, wBelt: 1.62, wTop: 1.38 },
      { z:  1.40, yBot: 1.88, yBelt: 1.96, yTop: 1.99, wBot: 1.68, wBelt: 1.64, wTop: 1.40 },
      { z: -1.86, yBot: 1.88, yBelt: 1.96, yTop: 1.99, wBot: 1.68, wBelt: 1.64, wTop: 1.40 },
      { z: -2.04, yBot: 1.85, yBelt: 1.91, yTop: 1.93, wBot: 1.66, wBelt: 1.60, wTop: 1.34 }
    ], white, { aoTop: 1.0, aoBot: 0.52, ...bodyMat });
    // Black Rubber Side Rain Gutters (Talang Air) & Structural Roof Stamping Channels
    [-0.845, 0.845].forEach(gx => {
      trim.addBox(gx, 1.875, -0.18, 0.035, 0.038, 3.72, chassisBlk, rubberMat);
    });
    [-0.48, 0.0, 0.48].forEach(rx => {
      trim.addBox(rx, 1.992, -0.22, 0.045, 0.014, 3.05, [0.84, 0.87, 0.90], { aoTop: 0.8, aoBot: 0.35, ...bodyMat });
    });
    // Front Aerodynamic Roof Sun-Visor & Marker Beacons
    trim.addBox(0, 1.88, 1.72, 1.56, 0.06, 0.14, white, { aoTop: 1.0, aoBot: 0.50, ...bodyMat });
    trim.addBox(-0.68, 1.91, 1.70, 0.11, 0.035, 0.04, [1.0, 0.72, 0.18], { matType: 5, emissive: 2.2 });
    trim.addBox( 0.68, 1.91, 1.70, 0.11, 0.035, 0.04, [1.0, 0.72, 0.18], { matType: 5, emissive: 2.2 });
    // Rear Tailgate Roof Spoiler Lip + Recessed Third Brake Light (HMSL)
    trim.addBox(0, 1.90, -2.06, 1.48, 0.075, 0.11, white, { aoTop: 0.95, aoBot: 0.45, ...bodyMat });
    trim.addBox(0, 1.90, -2.11, 0.44, 0.048, 0.025, chassisBlk, rubberMat);
    trim.addBox(0, 1.90, -2.12, 0.36, 0.030, 0.015, [0.98, 0.08, 0.06], { matType: 5, emissive: 2.4 });

    // JakLingko Mikrotrans Rooftop AC Condenser Pod (Aerodynamic Shell + Dark Vent Grilles + Twin Fan Shrouds!)
    trim.addBox(0, 1.985, -0.45, 1.06, 0.025, 1.62, chassisBlk, rubberMat); // Dark rubber gasket crease against roof
    trim.addExtrudedCarBody([
      { z:  0.54, yBot: 1.98, yBelt: 2.04, yTop: 2.06, wBot: 0.98, wBelt: 0.94, wTop: 0.80 },
      { z:  0.22, yBot: 1.98, yBelt: 2.11, yTop: 2.14, wBot: 1.12, wBelt: 1.08, wTop: 0.92 },
      { z: -1.16, yBot: 1.98, yBelt: 2.11, yTop: 2.14, wBot: 1.12, wBelt: 1.08, wTop: 0.92 },
      { z: -1.34, yBot: 1.98, yBelt: 2.05, yTop: 2.08, wBot: 1.02, wBelt: 0.96, wTop: 0.82 }
    ], [0.95, 0.97, 0.99], { aoTop: 1.0, aoBot: 0.42, ...bodyMat });
    // Signature Blue Side Stripe on AC Pod + Recessed Dark Cooling Intake Vents + Dual Circular Condenser Fans
    [-1, 1].forEach(sx => {
      trim.addBox(sx * 0.545, 2.055, -0.46, 0.02, 0.042, 1.38, [0.02, 0.52, 0.84], { rough: 0.25, metal: 0.2 });
      trim.addBox(sx * 0.542, 2.020, -0.46, 0.024, 0.048, 1.24, [0.05, 0.06, 0.08], { aoTop: 0.2, aoBot: 0.08, rough: 0.85 });
    });
    trim.addBox(0, 2.035, 0.52, 0.72, 0.055, 0.04, [0.04, 0.05, 0.06], { aoTop: 0.2, aoBot: 0.08, rough: 0.85 }); // Front AC intake
    trim.addBox(0, 2.065, 0.54, 0.76, 0.018, 0.02, [0.92, 0.95, 0.98], chromeMat);
    [-0.12, -0.78].forEach(fz => {
      trim.addCylinder(0, 2.138, fz, 0.24, 0.24, 0.022, 16, 'y', [0.04, 0.05, 0.07], { rough: 0.88, aoTop: 0.25, aoBot: 0.1 });
      trim.addCylinder(0, 2.142, fz, 0.25, 0.25, 0.016, 16, 'y', [0.16, 0.18, 0.22], { openEnds: true, rough: 0.5 });
      trim.addCylinder(0, 2.140, fz, 0.07, 0.07, 0.024, 10, 'y', [0.85, 0.88, 0.92], chromeMat);
    });

    // GPS & Fleet Telemetry Shark-Fin Antenna + Low-Profile OEM Roof Rails
    trim.addBox(0, 1.985, 1.12, 0.10, 0.02, 0.22, chassisBlk, rubberMat);
    trim.addExtrudedCarBody([
      { z: 1.21, yBot: 1.99, yBelt: 2.01, yTop: 2.015, wBot: 0.06, wBelt: 0.04, wTop: 0.018 },
      { z: 1.03, yBot: 1.99, yBelt: 2.06, yTop: 2.085, wBot: 0.08, wBelt: 0.04, wTop: 0.014 }
    ], [0.08, 0.09, 0.11], { rough: 0.22, metal: 0.35 });
    trim.addCylinder(-0.34, 1.995, 1.06, 0.065, 0.075, 0.032, 10, 'y', [0.12, 0.14, 0.18], { rough: 0.35 }); // Fleet GPS puck
    // Door step sill on left boarding doorway + non-slip ribbed aluminum step strip
    trim.addBox(0.76, 0.36, 0.15, 0.20, 0.05, 1.96, [0.10, 0.11, 0.13], { aoTop: 0.4, aoBot: 0.10, rough: 0.9 });
    trim.addBox(0.84, 0.39, 0.52, 0.04, 0.02, 0.86, [0.82, 0.84, 0.88], chromeMat);

    // Black Rubber Window Crevice Seals
    trim.addBox(0, 1.18, -2.035, 1.48, 0.035, 0.03, chassisBlk, rubberMat);
    trim.addBox(0, 1.75, -2.035, 1.48, 0.035, 0.03, chassisBlk, rubberMat);
    trim.addBox(0, 1.18, 1.895, 1.54, 0.035, 0.03, chassisBlk, rubberMat);

    // Dark Wheel Arch Wells
    const wheelCoords = [
      [-0.74, 0.31, 1.28], [0.74, 0.31, 1.28],
      [-0.74, 0.31, -1.28], [0.74, 0.31, -1.28]
    ];
    wheelCoords.forEach(([wx, wy, wz]) => {
      const sideSign = wx > 0 ? 1 : -1;
      trim.addBox(wx - sideSign * 0.12, 0.48, wz, 0.38, 0.48, 0.78, [0.02, 0.02, 0.03], { aoTop: 0.06, aoBot: 0.05, rough: 0.96 });
      trim.addBox(wx + sideSign * 0.11, 0.69, wz, 0.06, 0.07, 0.76, [0.10, 0.12, 0.15], { aoTop: 0.65, aoBot: 0.15, rough: 0.78 });
    });

    // Interior Cabin: Dashboard, Driver Seat, Front Passenger Seat, Rear Center Jump Seat & Benches!
    trim.addBox(0, 0.88, 1.68, 1.48, 0.32, 0.36, [0.12, 0.14, 0.17], { aoTop: 0.75, aoBot: 0.20, rough: 0.7 });
    trim.addBox(-0.42, 0.96, 1.52, 0.34, 0.12, 0.08, [0.04, 0.10, 0.16], { matType: 5, emissive: 0.9 });
    trim.addBox(-0.42, 0.62, 1.18, 0.44, 0.12, 0.44, seatBlue, { aoTop: 0.85, aoBot: 0.25 });
    trim.addBox(-0.42, 0.92, 0.96, 0.42, 0.52, 0.10, seatBlue, { aoTop: 0.95, aoBot: 0.30 });
    trim.addBox( 0.44, 0.62, 1.18, 0.44, 0.12, 0.44, seatBlue, { aoTop: 0.85, aoBot: 0.25 });
    trim.addBox( 0.44, 0.92, 0.96, 0.42, 0.52, 0.10, seatBlue, { aoTop: 0.95, aoBot: 0.30 });

    // Facing Angkot Bench Seats + Rear Center Jump Cushion (slot 8)
    trim.addBox(-0.56, 0.60, -0.50, 0.42, 0.14, 2.40, seatBlue, { aoTop: 0.88, aoBot: 0.18 });
    trim.addBox(-0.74, 0.86, -0.50, 0.10, 0.46, 2.40, seatBlue, { aoTop: 0.95, aoBot: 0.30 });
    trim.addBox( 0.56, 0.60, -1.25, 0.42, 0.14, 1.10, seatBlue, { aoTop: 0.88, aoBot: 0.18 });
    trim.addBox( 0.74, 0.86, -1.25, 0.10, 0.46, 1.10, seatBlue, { aoTop: 0.95, aoBot: 0.30 });
    trim.addBox( 0.00, 0.58, -1.62, 0.50, 0.14, 0.38, seatBlue, { aoTop: 0.88, aoBot: 0.18 });
    trim.addBox( 0.00, 0.84, -1.82, 0.48, 0.42, 0.10, seatBlue, { aoTop: 0.95, aoBot: 0.30 });

    // Interior Roof Grab Poles & Hanging Hand Straps
    trim.addCylinder(0.0, 1.78, -0.25, 0.018, 0.018, 2.4, 8, 'z', [0.85, 0.88, 0.92], chromeMat);
    [-1.0, -0.35, 0.30].forEach(hz => {
      trim.addBox(0, 1.66, hz, 0.025, 0.14, 0.06, [0.95, 0.65, 0.08], { rough: 0.45 });
    });

    // JakLingko Tap-On-Bus (TOB) Card Reader Pole & Machine
    trim.addCylinder(0.58, 0.92, 0.95, 0.025, 0.025, 1.15, 8, 'y', [0.95, 0.75, 0.10], { aoTop: 0.95, aoBot: 0.4 });
    trim.addBox(0.56, 1.08, 0.90, 0.14, 0.20, 0.12, [0.95, 0.68, 0.05], { aoTop: 1.0, aoBot: 0.4 });

    // === GLEAMING CHROME + OEM FLUSH ROOF TRIM RAILS ("Krom mengkilap kaca") ===
    trim.addBox(0, 0.84, 2.02, 1.16, 0.045, 0.05, [0.95, 0.97, 1.0], chromeMat);
    trim.addBox(0, 0.92, 2.00, 1.16, 0.045, 0.05, [0.95, 0.97, 1.0], chromeMat);
    trim.addBox(0, 0.56, 2.09, 1.70, 0.075, 0.06, [0.95, 0.97, 1.0], chromeMat);
    trim.addBox(0, 0.48, -2.11, 1.66, 0.08, 0.065, [0.95, 0.97, 1.0], chromeMat);
    trim.addBox(0, 0.98, -2.06, 0.38, 0.055, 0.05, [0.95, 0.97, 1.0], chromeMat);
    trim.addBox(-0.96, 1.24, 1.72, 0.10, 0.18, 0.09, [0.95, 0.97, 1.0], chromeMat);
    trim.addBox( 0.96, 1.24, 1.72, 0.10, 0.18, 0.09, [0.95, 0.97, 1.0], chromeMat);
    trim.addBox(-0.88, 1.20, 1.72, 0.14, 0.04, 0.04, chassisBlk, rubberMat);
    trim.addBox( 0.88, 1.20, 1.72, 0.14, 0.04, 0.04, chassisBlk, rubberMat);
    // Low-profile Satin Chrome OEM Roof Trim Rails sitting flush on dark mounting pads
    [-0.68, 0.68].forEach(rx => {
      trim.addBox(rx, 1.985, -0.30, 0.04, 0.025, 2.85, chassisBlk, rubberMat);
      trim.addBox(rx, 2.008, -0.30, 0.026, 0.022, 2.72, [0.92, 0.95, 0.99], chromeMat);
      [0.95, -0.30, -1.55].forEach(rz => {
        trim.addBox(rx, 1.992, rz, 0.048, 0.028, 0.08, [0.12, 0.14, 0.16], rubberMat);
      });
    });
    trim.addCylinder(-0.56, 0.24, -2.06, 0.062, 0.054, 0.38, 16, 'z', [0.96, 0.98, 1.0], chromeMat);
    trim.addCylinder(-0.56, 0.24, -2.25, 0.044, 0.044, 0.04, 10, 'z', [0.02, 0.02, 0.03], { aoTop: 0.04, aoBot: 0.04, rough: 0.98 });

    // === WEATHERED RUST ("Karat kasar matte — kontras jelas vs krom!") ===
    trim.addCylinder(-0.56, 0.25, -1.72, 0.11, 0.11, 0.36, 10, 'z', [0.46, 0.20, 0.08], rustMat);
    trim.addBox(-0.56, 0.32, -1.96, 0.14, 0.06, 0.09, [0.50, 0.21, 0.08], rustMat);
    trim.addBox(0, 0.32, -2.02, 1.38, 0.07, 0.06, [0.46, 0.19, 0.07], rustMat);
    if (heavyRust) {
      trim.addBox(-0.68, 1.994, 0.95, 0.052, 0.022, 0.09, [0.52, 0.22, 0.09], rustMat);
      trim.addBox( 0.68, 1.994, -1.55, 0.052, 0.022, 0.09, [0.52, 0.22, 0.09], rustMat);
      trim.addBox(-0.844, 0.42, 0.45, 0.03, 0.16, 1.10, [0.50, 0.21, 0.08], rustMat);
      trim.addBox( 0.844, 0.42, -1.45, 0.03, 0.15, 0.65, [0.50, 0.21, 0.08], rustMat);
      trim.addBox(0, 0.38, 2.02, 1.60, 0.12, 0.05, [0.46, 0.19, 0.07], rustMat);
    }

    // Pivoted Windshield Wiper Mesh (origin at pivot joint, blade extends along +Y to lie flush on tilted glass!)
    const wiper = new MeshBuilder();
    wiper.addCylinder(0, 0, 0, 0.022, 0.024, 0.03, 8, 'z', [0.06, 0.07, 0.08], rubberMat);
    wiper.addBox(0, 0.14, 0.01, 0.018, 0.28, 0.014, [0.08, 0.09, 0.11], chromeMat);
    wiper.addBox(0, 0.30, 0.014, 0.022, 0.42, 0.018, chassisBlk, rubberMat);

    // 3. Sliding Passenger Door (Left side +X)
    const door = new MeshBuilder();
    door.addQuad([0.85,0.36,-0.78],[0.85,0.36,0.98],[0.85,1.18,0.98],[0.85,1.18,-0.78], [1,0,0],
      [sideUV_L(-0.78,0.36), sideUV_L(0.98,0.36), sideUV_L(0.98,1.18), sideUV_L(-0.78,1.18)], white, [0.22,0.22,0.95,0.95], bodyMat);
    door.addQuad([0.85,1.18,0.86],[0.85,1.18,0.98],[0.85,1.76,0.98],[0.85,1.76,0.86],[1,0,0],[[0.02,0.1],[0.06,0.1],[0.06,0.02],[0.02,0.02]],white,[0.6,0.6,0.95,0.95],bodyMat);
    door.addQuad([0.85,1.18,-0.78],[0.85,1.18,-0.66],[0.85,1.76,-0.66],[0.85,1.76,-0.78],[1,0,0],[[0.02,0.1],[0.06,0.1],[0.06,0.02],[0.02,0.02]],white,[0.6,0.6,0.95,0.95],bodyMat);
    door.addQuad([0.85,1.70,-0.78],[0.85,1.70,0.98],[0.85,1.78,0.98],[0.85,1.78,-0.78],[1,0,0],[[0.02,0.1],[0.12,0.1],[0.12,0.02],[0.02,0.02]],white,[0.8,0.8,1.0,1.0],bodyMat);
    door.addBox(0.88, 0.98, 0.78, 0.04, 0.05, 0.18, [0.95, 0.97, 1.0], chromeMat);

    // 4. Reflective Transparent Glass Mesh
    const glass = new MeshBuilder();
    const gCol = [0.62, 0.80, 0.92];
    const gMat = { matType: 4, rough: 0.04, metal: 0.15, aoTop: 1.0, aoBot: 0.85 };
    glass.addQuad([-0.76,1.18,1.89],[0.76,1.18,1.89],[0.74,1.78,1.60],[-0.74,1.78,1.60], [0, 0.43, 0.90],
      [[0,0],[1,0],[1,1],[0,1]], gCol, [0.85,0.85,1.0,1.0], gMat);
    glass.addQuad([-0.83,1.18,-1.88],[-0.83,1.18,1.15],[-0.83,1.76,1.15],[-0.83,1.76,-1.88], [-1,0,0],
      [[0,0],[1,0],[1,1],[0,1]], gCol, [0.85,0.85,1.0,1.0], gMat);
    glass.addQuad([0.83,1.18,1.26],[0.83,1.18,1.84],[0.83,1.76,1.58],[0.83,1.76,1.26], [1,0,0],
      [[0,0],[1,0],[1,1],[0,1]], gCol, [0.85,0.85,1.0,1.0], gMat);
    glass.addQuad([0.83,1.18,-1.88],[0.83,1.18,-0.98],[0.83,1.76,-0.98],[0.83,1.76,-1.88], [1,0,0],
      [[0,0],[1,0],[1,1],[0,1]], gCol, [0.85,0.85,1.0,1.0], gMat);
    glass.addQuad([0.72,1.18,-2.03],[-0.72,1.18,-2.03],[-0.72,1.74,-2.03],[0.72,1.74,-2.03], [0,0,-1],
      [[0,0],[1,0],[1,1],[0,1]], gCol, [0.85,0.85,1.0,1.0], gMat);

    // 5. LED Route Signboards (Fixed on Front Header + Fixed Front-Left Window so it never floats on open door!)
    const led = new MeshBuilder();
    const emMat = { matType: 5, emissive: 2.1, aoTop: 1.0, aoBot: 1.0 };
    led.addQuad([-0.46, 1.56, 1.72], [0.46, 1.56, 1.72], [0.46, 1.74, 1.64], [-0.46, 1.74, 1.64], [0, 0.4, 0.91],
      [[0,1],[1,1],[1,0],[0,0]], [1,1,1], [1,1,1,1], emMat);
    led.addQuad([0.845, 1.54, 1.64], [0.845, 1.54, 1.24], [0.845, 1.70, 1.24], [0.845, 1.70, 1.64], [1, 0, 0],
      [[0,1],[1,1],[1,0],[0,0]], [1,1,1], [1,1,1,1], emMat);

    // 6. Yellow License Plates
    const plates = new MeshBuilder();
    plates.addQuad([-0.22,0.40,2.09],[0.22,0.40,2.09],[0.22,0.52,2.09],[-0.22,0.52,2.09], [0,0,1],
      [[0,1],[1,1],[1,0],[0,0]], [1,1,1], [0.9,0.9,1,1], { rough: 0.35 });
    plates.addQuad([0.22,0.40,-2.12],[-0.22,0.40,-2.12],[-0.22,0.52,-2.12],[0.22,0.52,-2.12], [0,0,-1],
      [[0,1],[1,1],[1,0],[0,0]], [1,1,1], [0.9,0.9,1,1], { rough: 0.35 });

    // 7. Steering Wheel
    const steer = new MeshBuilder();
    steer.addCylinder(0, 0, 0, 0.17, 0.17, 0.04, 14, 'z', [0.10, 0.11, 0.13], { rough: 0.7 });
    steer.addBox(0, 0, 0.01, 0.30, 0.04, 0.03, [0.85, 0.88, 0.92], chromeMat);

    // 8. Individual Headlights, Tail/Brake Lights, Left & Right Sein
    const headMesh = new MeshBuilder();
    headMesh.addBox(-0.60, 0.76, 2.02, 0.28, 0.16, 0.06, [1.0, 0.97, 0.88], { matType: 5, emissive: 4.5 });
    headMesh.addBox( 0.60, 0.76, 2.02, 0.28, 0.16, 0.06, [1.0, 0.97, 0.88], { matType: 5, emissive: 4.5 });
    headMesh.addBox(-0.62, 0.44, 2.075, 0.14, 0.08, 0.03, [1.0, 0.94, 0.78], { matType: 5, emissive: 3.0 });
    headMesh.addBox( 0.62, 0.44, 2.075, 0.14, 0.08, 0.03, [1.0, 0.94, 0.78], { matType: 5, emissive: 3.0 });

    const tailMesh = new MeshBuilder();
    tailMesh.addBox(-0.68, 0.68, -2.06, 0.20, 0.26, 0.06, [1.0, 0.08, 0.06], { matType: 5, emissive: 2.5 });
    tailMesh.addBox( 0.68, 0.68, -2.06, 0.20, 0.26, 0.06, [1.0, 0.08, 0.06], { matType: 5, emissive: 2.5 });

    const seinL = new MeshBuilder();
    seinL.addBox(0.76, 0.76, 2.01, 0.10, 0.14, 0.07, [1.0, 0.62, 0.0], { matType: 5, emissive: 3.5 });
    seinL.addBox(0.76, 0.86, -2.06, 0.10, 0.12, 0.07, [1.0, 0.62, 0.0], { matType: 5, emissive: 3.5 });

    const seinR = new MeshBuilder();
    seinR.addBox(-0.76, 0.76, 2.01, 0.10, 0.14, 0.07, [1.0, 0.62, 0.0], { matType: 5, emissive: 3.5 });
    seinR.addBox(-0.76, 0.86, -2.06, 0.10, 0.12, 0.07, [1.0, 0.62, 0.0], { matType: 5, emissive: 3.5 });

    // 9. Grounded Wheel Mesh (Radius = 0.31m, Rubber Tire + Chrome Spoke Alloy Rim!)
    const wheel = new MeshBuilder();
    wheel.addCylinder(0, 0, 0, 0.31, 0.31, 0.19, 20, 'x', [0.09, 0.10, 0.11], { aoTop: 0.9, aoBot: 0.55, rough: 0.88 });
    wheel.addCylinder(0, 0, 0, 0.19, 0.19, 0.196, 16, 'x', [0.16, 0.18, 0.22], { rough: 0.55, metal: 0.5 });
    wheel.addCylinder(0, 0, 0, 0.19, 0.19, 0.198, 16, 'x', [0.94, 0.96, 0.99], { ...chromeMat, openEnds: true });
    for (let s = 0; s < 5; s++) {
      const a = (s / 5) * Math.PI * 2;
      wheel.addBox(0, Math.sin(a) * 0.09, Math.cos(a) * 0.09, 0.204, 0.036, 0.036, [0.96, 0.98, 1.0], chromeMat);
    }
    wheel.addCylinder(0, 0, 0, 0.065, 0.065, 0.215, 10, 'x', [0.96, 0.98, 1.0], chromeMat);

    const contactQuad = new MeshBuilder();
    contactQuad.addQuad([-1.12, 0.012, -2.32], [1.12, 0.012, -2.32], [1.12, 0.012, 2.32], [-1.12, 0.012, 2.32],
      [0, 1, 0], [[0,0],[1,0],[1,1],[0,1]], [0,0,0], [1,1,1,1], { matType: 6 });

    return {
      body: body.build(gl),
      trim: trim.build(gl),
      wiper: wiper.build(gl),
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

  function disposeAngkotMeshes(gl, m) {
    if (!m) return;
    Object.values(m).forEach(mesh => disposeMesh(gl, mesh));
  }

  // === REALISTIC SCULPTED AI TRAFFIC VEHICLES (Mobil Avanza/MPV, Sedan, SUV, Pickup, TransJakarta, Motor Matic/Ojol) ===
  function buildTrafficMeshes(gl) {
    const chrome = { matType: 1, rough: 0.04, metal: 0.98 };
    const glass = { matType: 4, rough: 0.03, metal: 0.18 };
    const tireMat = { rough: 0.88, aoBot: 0.28, aoTop: 0.85 };
    const darkTrim = { rough: 0.72, aoTop: 0.55, aoBot: 0.18 };

    // Helper: realistic HD wheel with low-profile tire, brake disc rotor, caliper & 5-spoke machined alloy rim!
    function addDetailedWheel(mb, wx, wy, wz, rad, width = 0.18) {
      mb.addCylinder(wx, wy, wz, rad, rad, width, 16, 'x', [0.08, 0.09, 0.10], tireMat);
      mb.addCylinder(wx, wy, wz, rad * 0.65, rad * 0.65, width + 0.008, 12, 'x', [0.12, 0.13, 0.16], { rough: 0.55 });
      const sign = wx >= 0 ? 1 : -1;
      const rimX = wx + sign * (width * 0.505);
      // Machined brake rotor + red/titanium caliper inside barrel
      mb.addCylinder(wx + sign * width * 0.12, wy, wz, rad * 0.48, rad * 0.48, width * 0.42, 10, 'x', [0.58, 0.61, 0.66], { metal: 0.85, rough: 0.35 });
      mb.addBox(wx + sign * width * 0.14, wy + rad * 0.20, wz + rad * 0.24, width * 0.36, rad * 0.22, rad * 0.20, [0.76, 0.12, 0.10], { rough: 0.35, metal: 0.4 });
      // Outer alloy lip & 5-spoke radial star
      mb.addCylinder(wx, wy, wz, rad * 0.56, rad * 0.56, width + 0.012, 12, 'x', [0.84, 0.88, 0.94], chrome);
      for (let s = 0; s < 5; s++) {
        const ang = (s / 5) * Math.PI * 2;
        const sy = wy + Math.sin(ang) * rad * 0.28;
        const sz = wz + Math.cos(ang) * rad * 0.28;
        mb.addBox(rimX, sy, sz, 0.016, 0.032 + Math.abs(Math.cos(ang)) * rad * 0.18, 0.032 + Math.abs(Math.sin(ang)) * rad * 0.18, [0.92, 0.95, 0.99], chrome);
      }
      mb.addCylinder(wx, wy, wz, rad * 0.20, rad * 0.20, width + 0.024, 8, 'x', [0.16, 0.18, 0.22], darkTrim);
    }

    // Helper: 3D Sculpted Sedan / MPV / SUV with real curved hood, chrome window trim, door handles, splitter, grilles & multi-cell lights
    function makeSculptedCar(spec) {
      const mb = new MeshBuilder();
      const {
        sections, tintPaint = true, staticCol = [0.95, 0.95, 0.96],
        wheelRad = 0.28, wheelX = 0.76, fAxle = 1.32, rAxle = -1.32,
        windZ0 = 1.08, windZ1 = 0.50, rearGZ0 = -1.15, rearGZ1 = -1.78,
        yBelt = 0.88, yRoof = 1.54, cabW = 1.48, cabTopW = 1.24, roofRack = false, suvClear = 0, sportSedan = false
      } = spec;

      const paintOpts = { rough: 0.15, metal: 0.45, tintSlot: tintPaint ? 1.0 : 0.0 };
      mb.addExtrudedCarBody(sections, staticCol, paintOpts);

      // Recessed Dark Underbody + Aero Side Skirts + Wheel Arch Wells
      const fZ = sections[0].z, rZ = sections[sections.length - 1].z;
      const midZ = (fZ + rZ) * 0.5, totalL = fZ - rZ;
      mb.addBox(0, wheelRad * 0.7 + suvClear, midZ, cabW * 0.92, 0.12, totalL * 0.92, [0.05, 0.06, 0.07], darkTrim);
      [-1, 1].forEach(sx => {
        mb.addBox(sx * (cabW * 0.49), wheelRad * 0.78 + suvClear * 0.5, (fAxle + rAxle) * 0.5, 0.08, 0.11, (fAxle - rAxle) - wheelRad * 2.4, [0.08, 0.09, 0.11], darkTrim);
        [fAxle, rAxle].forEach(az => {
          mb.addBox(sx * (wheelX - 0.10), wheelRad + 0.06 + suvClear * 0.5, az, 0.26, wheelRad * 1.45, wheelRad * 2.35, [0.02, 0.02, 0.03], { aoTop: 0.08, aoBot: 0.05, rough: 0.96 });
        });
      });

      // Sculpted Dual Hood Character Creases (eliminates plain flat hood!)
      [-cabW * 0.24, cabW * 0.24].forEach(hx => {
        mb.addBox(hx, yBelt * 0.96, (fZ + windZ0) * 0.5, 0.06, 0.032, (fZ - windZ0) * 0.82, staticCol, paintOpts);
      });

      // Realistic Raked Front Windshield + Sloped Rear Glass + Dark B/C Pillars + Side Windows!
      const wTopW = cabTopW * 0.92, wBotW = cabW * 0.94;
      mb.addQuad(
        [-wBotW * 0.5, yBelt + 0.02, windZ0], [wBotW * 0.5, yBelt + 0.02, windZ0],
        [wTopW * 0.5, yRoof - 0.04, windZ1], [-wTopW * 0.5, yRoof - 0.04, windZ1],
        [0, 0.58, 0.81], [[0,0],[1,0],[1,1],[0,1]], [0.18, 0.28, 0.36], glass
      );
      mb.addQuad(
        [wBotW * 0.5, yBelt + 0.03, rearGZ1], [-wBotW * 0.5, yBelt + 0.03, rearGZ1],
        [-wTopW * 0.5, yRoof - 0.04, rearGZ0], [wTopW * 0.5, yRoof - 0.04, rearGZ0],
        [0, 0.52, -0.85], [[0,0],[1,0],[1,1],[0,1]], [0.16, 0.24, 0.32], glass
      );
      // Side greenhouse windows + Chrome Window Beltline + Door Crease Seams + Chrome Handles + Fender Turn Vent!
      [-1, 1].forEach(side => {
        const xb = side * (cabW * 0.5 + 0.01);
        const xt = side * (cabTopW * 0.5 + 0.01);
        const nSide = [side * 0.96, 0.26, 0];
        if (side > 0) {
          mb.addQuad([xb, yBelt, rearGZ0 - 0.25], [xb, yBelt, windZ0 - 0.12], [xt, yRoof - 0.05, windZ1], [xt, yRoof - 0.05, rearGZ0], nSide, [[0,0],[1,0],[1,1],[0,1]], [0.15,0.24,0.32], glass);
        } else {
          mb.addQuad([xb, yBelt, windZ0 - 0.12], [xb, yBelt, rearGZ0 - 0.25], [xt, yRoof - 0.05, rearGZ0], [xt, yRoof - 0.05, windZ1], nSide, [[0,0],[1,0],[1,1],[0,1]], [0.15,0.24,0.32], glass);
        }
        // Chrome Lower Beltline Window Molding + Upper Window Arch Trim
        mb.addBox(xb, yBelt + 0.01, (windZ0 + rearGZ0) * 0.5 - 0.10, 0.025, 0.032, (windZ0 - rearGZ0) + 0.15, [0.92, 0.95, 0.99], chrome);
        mb.addBox(xt, yRoof - 0.04, (windZ1 + rearGZ0) * 0.5, 0.025, 0.026, (windZ1 - rearGZ0) + 0.08, [0.92, 0.95, 0.99], chrome);
        // Gloss Two-Tone Side Mirrors w/ Indicator + Vertical B-Pillar & C-Pillar Dividers
        mb.addBox(side * (cabW * 0.54 + 0.06), yBelt + 0.07, windZ0 - 0.22, 0.16, 0.10, 0.09, [0.10, 0.11, 0.14], { rough: 0.22 });
        mb.addBox(side * (cabW * 0.54 + 0.12), yBelt + 0.07, windZ0 - 0.20, 0.03, 0.025, 0.07, [1.0, 0.65, 0.12], { matType: 5, emissive: 1.4 });
        mb.addBox(side * ((cabW + cabTopW) * 0.25 + 0.015), (yBelt + yRoof) * 0.5 - 0.01, (windZ1 + rearGZ0) * 0.52, 0.04, yRoof - yBelt - 0.08, 0.12, [0.05, 0.06, 0.07], darkTrim);
        // Front & Rear Chrome/Metallic Door Handles + Side Door Gap Seams & Lower Sill Chrome Strip!
        mb.addBox(side * (cabW * 0.515), yBelt - 0.10, 0.10, 0.04, 0.038, 0.17, [0.92, 0.95, 0.99], chrome);
        mb.addBox(side * (cabW * 0.515), yBelt - 0.10, -0.78, 0.04, 0.038, 0.17, [0.92, 0.95, 0.99], chrome);
        mb.addBox(side * (cabW * 0.508), yBelt * 0.62, -0.18, 0.02, yBelt * 0.52, 0.018, [0.04, 0.04, 0.05], darkTrim);
        mb.addBox(side * (cabW * 0.508), yBelt * 0.62, -1.04, 0.02, yBelt * 0.52, 0.018, [0.04, 0.04, 0.05], darkTrim);
        mb.addBox(side * (cabW * 0.508), yBelt * 0.44, (fAxle + rAxle) * 0.5, 0.03, 0.045, (fAxle - rAxle) - wheelRad * 2.2, [0.12, 0.14, 0.16], { metal: 0.65, rough: 0.28 });
        // Fender side vent garnish behind front wheel
        mb.addBox(side * (cabW * 0.51), yBelt * 0.72, fAxle - wheelRad * 1.15, 0.025, 0.09, 0.14, [0.12, 0.13, 0.15], darkTrim);
        mb.addBox(side * (cabW * 0.516), yBelt * 0.72, fAxle - wheelRad * 1.15, 0.025, 0.025, 0.11, [0.92, 0.95, 0.99], chrome);
      });

      // Chrome Radiator Grille Mesh + Center Brand Emblem + Lower Aero Intake + Fog Lamps!
      mb.addBox(0, yBelt * 0.56 + suvClear * 0.3, fZ + 0.01, cabW * 0.54, 0.24, 0.04, [0.04, 0.05, 0.06], darkTrim);
      mb.addBox(0, yBelt * 0.64 + suvClear * 0.3, fZ + 0.026, cabW * 0.56, 0.038, 0.03, [0.95, 0.97, 1.0], chrome);
      mb.addBox(0, yBelt * 0.55 + suvClear * 0.3, fZ + 0.026, cabW * 0.48, 0.026, 0.03, [0.95, 0.97, 1.0], chrome);
      mb.addBox(0, yBelt * 0.46 + suvClear * 0.3, fZ + 0.026, cabW * 0.44, 0.024, 0.03, [0.95, 0.97, 1.0], chrome);
      mb.addCylinder(0, yBelt * 0.59 + suvClear * 0.3, fZ + 0.038, 0.055, 0.055, 0.02, 10, 'z', [0.98, 0.99, 1.0], chrome); // OEM Emblem badge

      // Sculpted Lower Bumpers + Black Splitter Lip + Corner Fog Lamp Housings
      mb.addBox(0, yBelt * 0.34 + suvClear * 0.2, fZ + 0.03, cabW * 0.94, 0.15, 0.08, [0.08, 0.09, 0.11], darkTrim);
      mb.addBox(0, yBelt * 0.25 + suvClear * 0.2, fZ + 0.045, cabW * 0.95, 0.04, 0.11, [0.05, 0.06, 0.07], darkTrim);
      mb.addBox(-cabW * 0.36, yBelt * 0.38 + suvClear * 0.2, fZ + 0.045, 0.16, 0.08, 0.03, [0.98, 0.94, 0.78], { matType: 5, emissive: 2.0 });
      mb.addBox( cabW * 0.36, yBelt * 0.38 + suvClear * 0.2, fZ + 0.045, 0.16, 0.08, 0.03, [0.98, 0.94, 0.78], { matType: 5, emissive: 2.0 });

      mb.addBox(0, yBelt * 0.34 + suvClear * 0.2, rZ - 0.03, cabW * 0.94, 0.18, 0.08, [0.08, 0.09, 0.11], darkTrim);
      mb.addBox(0, yBelt * 0.36 + suvClear * 0.2, fZ + 0.065, 0.44, 0.12, 0.02, [0.10, 0.11, 0.13], { rough: 0.35 }); // Plate backing front
      mb.addBox(0, yBelt * 0.38 + suvClear * 0.2, rZ - 0.065, 0.44, 0.12, 0.02, [0.10, 0.11, 0.13], { rough: 0.35 }); // Plate backing rear

      // Rear Diffuser Fins + Twin Chrome Exhausts + Chrome Trunk Trim Bar + Sport Trunk Lip Spoiler!
      mb.addBox(0, 0.25 + suvClear * 0.2, rZ - 0.05, cabW * 0.56, 0.10, 0.05, [0.06, 0.07, 0.09], darkTrim);
      mb.addCylinder(-cabW * 0.34, 0.25 + suvClear * 0.25, rZ - 0.065, 0.044, 0.044, 0.15, 8, 'z', [0.96, 0.98, 1.0], chrome);
      mb.addCylinder( cabW * 0.34, 0.25 + suvClear * 0.25, rZ - 0.065, 0.044, 0.044, 0.15, 8, 'z', [0.96, 0.98, 1.0], chrome);
      mb.addBox(0, yBelt * 0.80 + suvClear * 0.2, rZ - 0.015, cabW * 0.56, 0.032, 0.03, [0.94, 0.96, 1.0], chrome);
      if (sportSedan) {
        mb.addBox(0, yBelt + 0.06, rZ + 0.08, cabW * 0.78, 0.035, 0.14, [0.08, 0.09, 0.11], darkTrim);
        mb.addBox(-cabW * 0.28, yBelt + 0.03, rZ + 0.08, 0.05, 0.05, 0.10, [0.08, 0.09, 0.11], darkTrim);
        mb.addBox( cabW * 0.28, yBelt + 0.03, rZ + 0.08, 0.05, 0.05, 0.10, [0.08, 0.09, 0.11], darkTrim);
        // Roofline shark-fin antenna + sunroof tinted panel
        mb.addBox(0, yRoof + 0.008, (windZ1 + rearGZ0) * 0.35, cabTopW * 0.55, 0.018, 0.68, [0.05, 0.08, 0.11], glass);
        mb.addBox(0, yRoof + 0.04, rearGZ0 + 0.18, 0.035, 0.07, 0.14, [0.10, 0.11, 0.14], darkTrim);
      }

      if (roofRack) {
        mb.addBox(-cabTopW * 0.40, yRoof + 0.04, (windZ1 + rearGZ0) * 0.5, 0.05, 0.06, Math.abs(windZ1 - rearGZ0) * 0.85, [0.85, 0.87, 0.90], chrome);
        mb.addBox( cabTopW * 0.40, yRoof + 0.04, (windZ1 + rearGZ0) * 0.5, 0.05, 0.06, Math.abs(windZ1 - rearGZ0) * 0.85, [0.85, 0.87, 0.90], chrome);
      }

      // 4 Detailed Grounded Wheels
      [[-wheelX, fAxle], [wheelX, fAxle], [-wheelX, rAxle], [wheelX, rAxle]].forEach(([wx, wz]) => {
        addDetailedWheel(mb, wx, wheelRad, wz, wheelRad, 0.19);
      });

      // Headlights + LED DRLs + Multi-Cell Red & Amber Taillights
      const hlY = yBelt * 0.68 + suvClear * 0.25;
      mb.addBox(-cabW * 0.36, hlY, fZ + 0.01, 0.28, 0.11, 0.04, [1.0, 0.97, 0.88], { matType: 5, emissive: 2.9 });
      mb.addBox( cabW * 0.36, hlY, fZ + 0.01, 0.28, 0.11, 0.04, [1.0, 0.97, 0.88], { matType: 5, emissive: 2.9 });
      mb.addBox(-cabW * 0.36, hlY - 0.065, fZ + 0.02, 0.26, 0.024, 0.03, [0.92, 0.98, 1.0], { matType: 5, emissive: 2.2 });
      mb.addBox( cabW * 0.36, hlY - 0.065, fZ + 0.02, 0.26, 0.024, 0.03, [0.92, 0.98, 1.0], { matType: 5, emissive: 2.2 });
      mb.addBox(-cabW * 0.36, yBelt * 0.78 + suvClear * 0.2, rZ - 0.01, 0.30, 0.11, 0.04, [0.95, 0.08, 0.06], { matType: 5, emissive: 1.6 });
      mb.addBox( cabW * 0.36, yBelt * 0.78 + suvClear * 0.2, rZ - 0.01, 0.30, 0.11, 0.04, [0.95, 0.08, 0.06], { matType: 5, emissive: 1.6 });
      mb.addBox(-cabW * 0.35, yBelt * 0.72 + suvClear * 0.2, rZ - 0.015, 0.12, 0.03, 0.03, [1.0, 0.62, 0.08], { matType: 5, emissive: 1.3 });
      mb.addBox( cabW * 0.35, yBelt * 0.72 + suvClear * 0.2, rZ - 0.015, 0.12, 0.03, 0.03, [1.0, 0.62, 0.08], { matType: 5, emissive: 1.3 });

      return mb.build(gl);
    }

    // 1. MPV Keluarga Jakarta (Avanza / Innova style)
    const mpv = makeSculptedCar({
      sections: [
        { z:  2.14, yBot: 0.24, yBelt: 0.72, yTop: 0.78, wBot: 1.54, wBelt: 1.62, wTop: 1.48 },
        { z:  1.88, yBot: 0.22, yBelt: 0.86, yTop: 0.94, wBot: 1.64, wBelt: 1.68, wTop: 1.56 },
        { z:  1.15, yBot: 0.22, yBelt: 0.94, yTop: 1.00, wBot: 1.68, wBelt: 1.72, wTop: 1.60 },
        { z:  0.52, yBot: 0.22, yBelt: 0.96, yTop: 1.62, wBot: 1.68, wBelt: 1.72, wTop: 1.38 },
        { z: -1.56, yBot: 0.24, yBelt: 0.98, yTop: 1.60, wBot: 1.68, wBelt: 1.72, wTop: 1.36 },
        { z: -2.06, yBot: 0.26, yBelt: 0.98, yTop: 1.44, wBot: 1.56, wBelt: 1.64, wTop: 1.30 }
      ],
      wheelRad: 0.28, wheelX: 0.78, fAxle: 1.36, rAxle: -1.36,
      windZ0: 1.15, windZ1: 0.52, rearGZ0: -1.56, rearGZ1: -2.04,
      yBelt: 0.96, yRoof: 1.61, cabW: 1.68, cabTopW: 1.36, roofRack: true
    });

    // 2. Sporty Detailed Sedan / Executive Taxi (Civic / Vios style — two-tone trims, chrome beltline, trunk lip & sunroof!)
    const sedan = makeSculptedCar({
      sections: [
        { z:  2.20, yBot: 0.19, yBelt: 0.62, yTop: 0.68, wBot: 1.58, wBelt: 1.66, wTop: 1.48 },
        { z:  1.86, yBot: 0.18, yBelt: 0.78, yTop: 0.84, wBot: 1.68, wBelt: 1.74, wTop: 1.58 },
        { z:  1.02, yBot: 0.18, yBelt: 0.86, yTop: 0.90, wBot: 1.72, wBelt: 1.76, wTop: 1.60 },
        { z:  0.32, yBot: 0.18, yBelt: 0.88, yTop: 1.41, wBot: 1.72, wBelt: 1.76, wTop: 1.34 },
        { z: -0.96, yBot: 0.20, yBelt: 0.90, yTop: 1.39, wBot: 1.72, wBelt: 1.76, wTop: 1.32 },
        { z: -1.56, yBot: 0.22, yBelt: 0.92, yTop: 0.98, wBot: 1.68, wBelt: 1.72, wTop: 1.48 },
        { z: -2.14, yBot: 0.24, yBelt: 0.88, yTop: 0.94, wBot: 1.56, wBelt: 1.64, wTop: 1.44 }
      ],
      wheelRad: 0.27, wheelX: 0.79, fAxle: 1.34, rAxle: -1.32,
      windZ0: 1.02, windZ1: 0.32, rearGZ0: -0.96, rearGZ1: -1.56,
      yBelt: 0.88, yRoof: 1.40, cabW: 1.72, cabTopW: 1.32, sportSedan: true
    });

    // 3. SUV Gagah (Fortuner / Pajero style)
    const suv = makeSculptedCar({
      sections: [
        { z:  2.26, yBot: 0.32, yBelt: 0.84, yTop: 0.92, wBot: 1.66, wBelt: 1.78, wTop: 1.60 },
        { z:  1.96, yBot: 0.30, yBelt: 1.02, yTop: 1.10, wBot: 1.78, wBelt: 1.84, wTop: 1.70 },
        { z:  1.12, yBot: 0.30, yBelt: 1.08, yTop: 1.14, wBot: 1.82, wBelt: 1.86, wTop: 1.72 },
        { z:  0.46, yBot: 0.30, yBelt: 1.10, yTop: 1.78, wBot: 1.82, wBelt: 1.86, wTop: 1.48 },
        { z: -1.68, yBot: 0.32, yBelt: 1.12, yTop: 1.76, wBot: 1.82, wBelt: 1.86, wTop: 1.46 },
        { z: -2.22, yBot: 0.34, yBelt: 1.08, yTop: 1.62, wBot: 1.68, wBelt: 1.76, wTop: 1.40 }
      ],
      wheelRad: 0.33, wheelX: 0.83, fAxle: 1.42, rAxle: -1.42,
      windZ0: 1.12, windZ1: 0.46, rearGZ0: -1.68, rearGZ1: -2.20,
      yBelt: 1.10, yRoof: 1.77, cabW: 1.82, cabTopW: 1.46, roofRack: true, suvClear: 0.12
    });

    // 4. Pickup Niaga Jakarta (L300 Cab + Steel Bed + Sunlit Tarpaulin Load)
    function makePickup() {
      const mb = new MeshBuilder();
      mb.addExtrudedCarBody([
        { z:  2.05, yBot: 0.28, yBelt: 0.92, yTop: 1.02, wBot: 1.56, wBelt: 1.64, wTop: 1.56 },
        { z:  1.72, yBot: 0.28, yBelt: 1.08, yTop: 1.76, wBot: 1.64, wBelt: 1.68, wTop: 1.50 },
        { z:  0.46, yBot: 0.28, yBelt: 1.08, yTop: 1.76, wBot: 1.64, wBelt: 1.68, wTop: 1.50 }
      ], [0.94, 0.95, 0.96], { rough: 0.32, metal: 0.25, tintSlot: 1.0 });
      // Cab Windshield & Side Windows
      mb.addQuad([-0.70, 1.08, 1.92], [0.70, 1.08, 1.92], [0.66, 1.68, 1.70], [-0.66, 1.68, 1.70], [0, 0.38, 0.92], [[0,0],[1,0],[1,1],[0,1]], [0.18,0.28,0.36], glass);
      mb.addBox(0, 0.60, -0.80, 1.64, 0.50, 2.52, [0.16, 0.18, 0.22], { rough: 0.55, tintSlot: 1.0 }); // Cargo bed sides
      mb.addBox(0, 0.92, -0.80, 1.56, 0.38, 2.38, [0.38, 0.28, 0.18], { rough: 0.78 }); // Wooden crates
      mb.addTarpSheet(0, 1.46, -0.82, 1.62, 2.40, 0.12, 4, 5, [0.06, 0.52, 0.32], 0.9); // Sun-backlit green cargo tarp!
      mb.addBox(0, 0.36, 2.08, 1.66, 0.14, 0.08, [0.10, 0.11, 0.13], darkTrim);
      mb.addBox(-0.56, 0.72, 2.05, 0.26, 0.14, 0.04, [1, 0.96, 0.86], { matType: 5, emissive: 2.8 });
      mb.addBox( 0.56, 0.72, 2.05, 0.26, 0.14, 0.04, [1, 0.96, 0.86], { matType: 5, emissive: 2.8 });
      mb.addBox(-0.56, 0.58, -2.06, 0.24, 0.12, 0.04, [0.95, 0.08, 0.06], { matType: 5, emissive: 1.6 });
      mb.addBox( 0.56, 0.58, -2.06, 0.24, 0.12, 0.04, [0.95, 0.08, 0.06], { matType: 5, emissive: 1.6 });
      [[-0.75, 1.32], [0.75, 1.32], [-0.75, -1.32], [0.75, -1.32]].forEach(([wx, wz]) => addDetailedWheel(mb, wx, 0.28, wz, 0.28, 0.18));
      return mb.build(gl);
    }

    // 5. AI JakLingko Mikrotrans (Sculpted silhouette + blue stripe + realistic rooftop AC & GPS pod, ZERO tarp!)
    function makeJaklingkoAI() {
      const mb = new MeshBuilder();
      mb.addExtrudedCarBody([
        { z:  2.04, yBot: 0.30, yBelt: 1.12, yTop: 1.18, wBot: 1.62, wBelt: 1.68, wTop: 1.60 },
        { z:  1.72, yBot: 0.30, yBelt: 1.18, yTop: 1.88, wBot: 1.68, wBelt: 1.70, wTop: 1.56 },
        { z: -2.02, yBot: 0.30, yBelt: 1.18, yTop: 1.88, wBot: 1.68, wBelt: 1.70, wTop: 1.56 }
      ], [0.94, 0.96, 0.99], { rough: 0.24, metal: 0.22 });
      // Signature JakLingko Blue Lower Side Accent & Orange Wave
      mb.addBox(0, 0.62, -0.02, 1.70, 0.44, 4.02, [0.02, 0.52, 0.84], { rough: 0.28, metal: 0.2 });
      mb.addBox(0, 0.85, -0.02, 1.71, 0.06, 4.02, [0.96, 0.48, 0.06], { rough: 0.32 });
      mb.addQuad([-0.74, 1.18, 1.92], [0.74, 1.18, 1.92], [0.72, 1.76, 1.68], [-0.72, 1.76, 1.68], [0, 0.38, 0.92], [[0,0],[1,0],[1,1],[0,1]], [0.18,0.28,0.36], glass);
      mb.addBox(0, 1.48, -0.15, 1.68, 0.54, 3.35, [0.16, 0.24, 0.32], glass);
      mb.addBox(0, 1.64, 1.71, 0.84, 0.14, 0.04, [0.04, 0.72, 0.96], { matType: 5, emissive: 1.8 }); // Front LED Route Sign
      mb.addBox(0, 0.44, 2.07, 1.66, 0.14, 0.08, [0.94, 0.96, 0.99], chrome);
      mb.addBox(0, 0.44, -2.06, 1.66, 0.14, 0.08, [0.94, 0.96, 0.99], chrome);
      // Realistic Aerodynamic Steel Roof, AC Condenser Pod, GPS Shark-Fin & OEM Rails
      mb.addExtrudedCarBody([
        { z:  1.70, yBot: 1.87, yBelt: 1.91, yTop: 1.93, wBot: 1.56, wBelt: 1.50, wTop: 1.32 },
        { z:  1.35, yBot: 1.88, yBelt: 1.94, yTop: 1.97, wBot: 1.56, wBelt: 1.52, wTop: 1.34 },
        { z: -2.00, yBot: 1.87, yBelt: 1.93, yTop: 1.96, wBot: 1.56, wBelt: 1.50, wTop: 1.32 }
      ], [0.95, 0.97, 0.99], { rough: 0.24, metal: 0.22 });
      [-0.64, 0.64].forEach(rx => {
        mb.addBox(rx, 1.975, -0.35, 0.032, 0.024, 2.65, [0.90, 0.93, 0.98], chrome);
      });
      mb.addBox(0, 1.968, -0.45, 0.98, 0.02, 1.52, [0.06, 0.07, 0.09], darkTrim);
      mb.addExtrudedCarBody([
        { z:  0.46, yBot: 1.97, yBelt: 2.02, yTop: 2.04, wBot: 0.92, wBelt: 0.88, wTop: 0.76 },
        { z:  0.16, yBot: 1.97, yBelt: 2.09, yTop: 2.12, wBot: 1.06, wBelt: 1.02, wTop: 0.88 },
        { z: -1.12, yBot: 1.97, yBelt: 2.09, yTop: 2.12, wBot: 1.06, wBelt: 1.02, wTop: 0.88 },
        { z: -1.28, yBot: 1.97, yBelt: 2.03, yTop: 2.06, wBot: 0.96, wBelt: 0.90, wTop: 0.78 }
      ], [0.95, 0.97, 0.99], { rough: 0.24, metal: 0.22 });
      mb.addBox(0, 2.045, -0.46, 1.09, 0.036, 1.30, [0.02, 0.52, 0.84], { rough: 0.28, metal: 0.2 });
      mb.addBox(0, 2.020, 0.45, 0.66, 0.048, 0.04, [0.05, 0.06, 0.08], darkTrim);
      mb.addBox(0, 2.01, 1.05, 0.045, 0.08, 0.16, [0.08, 0.09, 0.11], darkTrim); // Shark-fin GPS antenna
      mb.addBox(0, 1.88, -2.04, 0.34, 0.032, 0.03, [0.98, 0.08, 0.06], { matType: 5, emissive: 2.2 }); // High-mount stop lamp
      mb.addBox(-0.58, 0.78, 2.05, 0.26, 0.15, 0.04, [1, 0.97, 0.86], { matType: 5, emissive: 2.8 });
      mb.addBox( 0.58, 0.78, 2.05, 0.26, 0.15, 0.04, [1, 0.97, 0.86], { matType: 5, emissive: 2.8 });
      mb.addBox(-0.66, 0.68, -2.05, 0.20, 0.24, 0.04, [0.95, 0.08, 0.06], { matType: 5, emissive: 1.6 });
      mb.addBox( 0.66, 0.68, -2.05, 0.20, 0.24, 0.04, [0.95, 0.08, 0.06], { matType: 5, emissive: 1.6 });
      [[-0.75, 1.28], [0.75, 1.28], [-0.75, -1.28], [0.75, -1.28]].forEach(([wx, wz]) => addDetailedWheel(mb, wx, 0.30, wz, 0.30, 0.18));
      return mb.build(gl);
    }

    // 6. Bus TransJakarta Aerodinamis (Koridor 1-14)
    function makeBusTJ() {
      const mb = new MeshBuilder();
      mb.addExtrudedCarBody([
        { z:  4.12, yBot: 0.36, yBelt: 1.24, yTop: 1.38, wBot: 2.26, wBelt: 2.34, wTop: 2.24 },
        { z:  3.88, yBot: 0.34, yBelt: 1.28, yTop: 2.66, wBot: 2.32, wBelt: 2.36, wTop: 2.22 },
        { z: -3.96, yBot: 0.34, yBelt: 1.28, yTop: 2.66, wBot: 2.32, wBelt: 2.36, wTop: 2.22 },
        { z: -4.16, yBot: 0.38, yBelt: 1.28, yTop: 2.52, wBot: 2.24, wBelt: 2.30, wTop: 2.18 }
      ], [0.95, 0.97, 0.99], { rough: 0.28, metal: 0.18 });
      // Signature TransJakarta Blue Skirt + Teal Wave + Rooftop AC Pods
      mb.addBox(0, 0.78, 0, 2.36, 0.76, 8.02, [0.02, 0.42, 0.76], { rough: 0.32, metal: 0.15 });
      mb.addBox(0, 1.92, -0.05, 2.35, 1.05, 7.60, [0.12, 0.20, 0.28], glass);
      mb.addQuad([-1.06, 1.28, 4.10], [1.06, 1.28, 4.10], [1.02, 2.48, 3.92], [-1.02, 2.48, 3.92], [0, 0.2, 0.98], [[0,0],[1,0],[1,1],[0,1]], [0.12,0.22,0.32], glass);
      mb.addBox(0, 2.52, 3.96, 1.56, 0.22, 0.08, [0.98, 0.68, 0.08], { matType: 5, emissive: 2.2 }); // Front LED Route Bar!
      mb.addBox(0, 2.78, 1.2, 1.45, 0.28, 2.1, [0.85, 0.87, 0.90], { rough: 0.4 }); // Roof AC unit 1
      mb.addBox(0, 2.78, -1.5, 1.45, 0.28, 2.1, [0.85, 0.87, 0.90], { rough: 0.4 }); // Roof AC unit 2
      mb.addBox(0, 0.42, 4.14, 2.26, 0.14, 0.08, [0.94, 0.96, 0.98], chrome);
      [[-1.06, 2.55], [1.06, 2.55], [-1.06, -2.15], [1.06, -2.15], [-1.06, -2.95], [1.06, -2.95]].forEach(([wx, wz]) => {
        addDetailedWheel(mb, wx, 0.42, wz, 0.42, 0.26);
      });
      mb.addBox(-0.84, 0.72, 4.14, 0.34, 0.14, 0.04, [1, 0.96, 0.84], { matType: 5, emissive: 3.0 });
      mb.addBox( 0.84, 0.72, 4.14, 0.34, 0.14, 0.04, [1, 0.96, 0.84], { matType: 5, emissive: 3.0 });
      mb.addBox(-0.88, 0.82, -4.16, 0.28, 0.22, 0.04, [0.95, 0.08, 0.06], { matType: 5, emissive: 1.8 });
      mb.addBox( 0.88, 0.82, -4.16, 0.28, 0.22, 0.04, [0.95, 0.08, 0.06], { matType: 5, emissive: 1.8 });
      return mb.build(gl);
    }

    // 7. Realistic Indonesian Matic Scooter + Sculpted Rider (Sporty Two-Tone Fairings, Visor, CVT, Coil Shock, Plates!)
    function makeRealisticScooter(isOjol = true, hasPassenger = false) {
      const mb = new MeshBuilder();
      const bodyTint = isOjol ? 0.0 : 1.0; // Warga motor uses uTint body paint!
      const fairingCol = isOjol ? [0.14, 0.16, 0.20] : [0.92, 0.94, 0.96];
      const accentCol = isOjol ? [0.05, 0.68, 0.28] : [0.85, 0.16, 0.14];
      const jacketCol = isOjol ? [0.06, 0.62, 0.26] : [0.22, 0.26, 0.32];
      const helmetCol = isOjol ? [0.08, 0.72, 0.30] : [0.14, 0.16, 0.20];

      // Detailed Alloy Front & Rear Scooter Wheels w/ Brake Rotor (radius = 0.24m)
      addDetailedWheel(mb, 0, 0.24,  0.62, 0.24, 0.095);
      addDetailedWheel(mb, 0, 0.24, -0.58, 0.24, 0.115);

      // Front Suspension Chrome Forks + Matte Lower Fork Sliders + Curved Spakbor + Two-Tone Mudguard Striping!
      mb.addCylinder(-0.08, 0.44, 0.56, 0.023, 0.023, 0.46, 8, 'y', [0.95, 0.97, 1.0], chrome);
      mb.addCylinder( 0.08, 0.44, 0.56, 0.023, 0.023, 0.46, 8, 'y', [0.95, 0.97, 1.0], chrome);
      mb.addCylinder(-0.08, 0.32, 0.59, 0.030, 0.030, 0.22, 8, 'y', [0.12, 0.13, 0.15], darkTrim);
      mb.addCylinder( 0.08, 0.32, 0.59, 0.030, 0.030, 0.22, 8, 'y', [0.12, 0.13, 0.15], darkTrim);
      mb.addExtrudedCarBody([
        { z: 0.78, yBot: 0.38, yBelt: 0.43, yTop: 0.46, wBot: 0.16, wBelt: 0.16, wTop: 0.12 },
        { z: 0.46, yBot: 0.44, yBelt: 0.49, yTop: 0.52, wBot: 0.16, wBelt: 0.16, wTop: 0.12 }
      ], fairingCol, { rough: 0.20, metal: 0.38, tintSlot: bodyTint });

      // Sculpted V-Nose Leg Shield + Step-Through Floorboard + Layered Rear Side Panels!
      mb.addExtrudedCarBody([
        { z:  0.66, yBot: 0.48, yBelt: 0.72, yTop: 0.88, wBot: 0.22, wBelt: 0.38, wTop: 0.26 },
        { z:  0.34, yBot: 0.24, yBelt: 0.54, yTop: 0.94, wBot: 0.28, wBelt: 0.38, wTop: 0.28 },
        { z:  0.04, yBot: 0.20, yBelt: 0.32, yTop: 0.38, wBot: 0.36, wBelt: 0.38, wTop: 0.34 },
        { z: -0.22, yBot: 0.24, yBelt: 0.56, yTop: 0.72, wBot: 0.26, wBelt: 0.36, wTop: 0.30 },
        { z: -0.78, yBot: 0.44, yBelt: 0.66, yTop: 0.76, wBot: 0.20, wBelt: 0.32, wTop: 0.22 }
      ], fairingCol, { rough: 0.20, metal: 0.40, tintSlot: bodyTint });

      // Matte Dark Inner Leg-Shield Apron, Rubber Step-Board Grip Strips & Sporty Side Graphic Decals!
      mb.addBox(0, 0.58, 0.33, 0.28, 0.52, 0.08, [0.09, 0.10, 0.12], darkTrim);
      [-0.10, 0.10].forEach(rx => {
        mb.addBox(rx, 0.385, 0.04, 0.06, 0.015, 0.38, [0.06, 0.06, 0.08], darkTrim);
        mb.addBox(rx * 1.9, 0.74, 0.52, 0.04, 0.18, 0.12, accentCol, { rough: 0.25 }); // Nose graphic stripe
      });
      [-1, 1].forEach(s => {
        mb.addBox(s * 0.165, 0.62, -0.45, 0.025, 0.06, 0.48, accentCol, { rough: 0.24 }); // Rear body pinstripe
        mb.addBox(s * 0.17, 0.59, -0.58, 0.022, 0.04, 0.16, [0.92, 0.95, 1.0], chrome); // 3D Emblem script
      });

      // Silver Cast Aluminum CVT Cover + Airbox (Left) & Anodized Gold Rear Coil Shock + Muffler w/ Carbon Heatshield (Right)!
      mb.addBox(-0.155, 0.32, -0.34, 0.09, 0.15, 0.46, [0.76, 0.79, 0.84], chrome);
      mb.addBox(-0.165, 0.42, -0.36, 0.08, 0.11, 0.28, [0.08, 0.09, 0.11], darkTrim);
      mb.addCylinder(-0.13, 0.44, -0.55, 0.030, 0.030, 0.26, 8, 'y', [0.95, 0.72, 0.12], { metal: 0.85, rough: 0.22 }); // Gold shock
      mb.addCylinder(0.16, 0.30, -0.46, 0.044, 0.040, 0.56, 10, 'z', [0.85, 0.88, 0.92], chrome); // Exhaust muffler
      mb.addBox(0.195, 0.31, -0.48, 0.02, 0.075, 0.36, [0.09, 0.10, 0.12], darkTrim); // Carbon heatshield

      // Sculpted Contoured Two-Texture Seat (Jok Motor Matte Kulit + Contrast Stitching Rim) + Rear Chrome Grab Rail
      mb.addExtrudedCarBody([
        { z: -0.02, yBot: 0.68, yBelt: 0.75, yTop: 0.78, wBot: 0.28, wBelt: 0.28, wTop: 0.22 },
        { z: -0.34, yBot: 0.70, yBelt: 0.77, yTop: 0.80, wBot: 0.30, wBelt: 0.30, wTop: 0.24 },
        { z: -0.70, yBot: 0.74, yBelt: 0.81, yTop: 0.84, wBot: 0.26, wBelt: 0.26, wTop: 0.20 }
      ], [0.11, 0.11, 0.13], { rough: 0.72 });
      mb.addBox(0, 0.82, -0.78, 0.26, 0.04, 0.12, [0.92, 0.94, 0.98], chrome);

      // Handlebar Cowl + Smoked Windscreen Visor + Digital Meter Display + Brake Levers + Dual Mirror Stalks!
      mb.addBox(0, 0.98, 0.42, 0.58, 0.05, 0.08, [0.12, 0.13, 0.16], darkTrim);
      mb.addBox(-0.24, 0.98, 0.42, 0.14, 0.042, 0.042, [0.06, 0.06, 0.08], darkTrim); // Left grip
      mb.addBox( 0.24, 0.98, 0.42, 0.14, 0.042, 0.042, [0.06, 0.06, 0.08], darkTrim); // Right grip
      mb.addBox(-0.23, 0.97, 0.46, 0.11, 0.014, 0.02, [0.92, 0.95, 0.99], chrome); // Brake lever L
      mb.addBox( 0.23, 0.97, 0.46, 0.11, 0.014, 0.02, [0.92, 0.95, 0.99], chrome); // Brake lever R
      mb.addBox(0, 1.01, 0.44, 0.23, 0.10, 0.14, fairingCol, { rough: 0.22, tintSlot: bodyTint });
      mb.addBox(0, 1.045, 0.37, 0.12, 0.025, 0.07, [0.12, 0.72, 0.95], { matType: 5, emissive: 1.5 }); // Digital LCD speedo!
      mb.addQuad([-0.10, 1.05, 0.48], [0.10, 1.05, 0.48], [0.08, 1.22, 0.36], [-0.08, 1.22, 0.36], [0, 0.5, 0.85], [[0,0],[1,0],[1,1],[0,1]], [0.05, 0.08, 0.11], glass); // Smoked visor!
      mb.addCylinder(-0.20, 1.06, 0.41, 0.01, 0.01, 0.13, 6, 'y', [0.15, 0.16, 0.18], darkTrim);
      mb.addCylinder( 0.20, 1.06, 0.41, 0.01, 0.01, 0.13, 6, 'y', [0.15, 0.16, 0.18], darkTrim);
      mb.addBox(-0.24, 1.13, 0.40, 0.12, 0.075, 0.03, [0.10, 0.11, 0.13], darkTrim); // Left mirror
      mb.addBox( 0.24, 1.13, 0.40, 0.12, 0.075, 0.03, [0.10, 0.11, 0.13], darkTrim); // Right mirror
      // Bright Dual-Eye LED Headlight + Amber Blinkers + Clear LED Taillight + Rear Mudguard & Plate Bracket!
      mb.addBox(-0.06, 0.77, 0.65, 0.09, 0.085, 0.04, [1.0, 0.97, 0.88], { matType: 5, emissive: 3.2 });
      mb.addBox( 0.06, 0.77, 0.65, 0.09, 0.085, 0.04, [1.0, 0.97, 0.88], { matType: 5, emissive: 3.2 });
      mb.addBox(-0.14, 0.74, 0.62, 0.05, 0.04, 0.03, [1.0, 0.62, 0.08], { matType: 5, emissive: 1.5 });
      mb.addBox( 0.14, 0.74, 0.62, 0.05, 0.04, 0.03, [1.0, 0.62, 0.08], { matType: 5, emissive: 1.5 });
      mb.addBox(0, 0.72, -0.79, 0.17, 0.075, 0.03, [0.98, 0.08, 0.06], { matType: 5, emissive: 1.8 }); // Taillight
      mb.addBox(0, 0.48, -0.76, 0.18, 0.17, 0.04, [0.10, 0.11, 0.13], darkTrim); // Rear fender & plate bracket

      // Helper to add realistic sculpted rider/pillion on scooter!
      function addRider(rz, rJacket, rHelmet, addDeliveryBag = false) {
        // Legs bent cleanly onto scooter floorboards
        [-0.15, 0.15].forEach(lx => {
          mb.addBox(lx, 0.64, rz + 0.15, 0.10, 0.11, 0.34, [0.14, 0.16, 0.22], { rough: 0.78 }); // Thigh
          mb.addBox(lx, 0.47, rz + 0.29, 0.09, 0.32, 0.10, [0.14, 0.16, 0.22], { rough: 0.78 }); // Shin
          mb.addBox(lx, 0.34, rz + 0.34, 0.09, 0.06, 0.18, [0.12, 0.12, 0.14], { rough: 0.70 }); // Shoe
        });
        // Sculpted Torso with shoulders & collar/jacket paneling!
        mb.addSculptedLoft(0, rz, [
          { y: 0.76, rx: 0.15, rz: 0.11, cz: -0.02, ao: 0.5 },
          { y: 0.96, rx: 0.17, rz: 0.12, cz:  0.02, ao: 0.8 },
          { y: 1.16, rx: 0.19, rz: 0.11, cz:  0.04, ao: 0.98 },
          { y: 1.24, rx: 0.08, rz: 0.07, cz:  0.04, ao: 0.92 }
        ], 10, rJacket, { rough: 0.70 });
        if (isOjol && rz > -0.25) {
          mb.addBox(0, 1.02, rz - 0.08, 0.28, 0.06, 0.04, [0.85, 0.94, 0.82], { rough: 0.35 }); // High-vis Ojol back strip
          mb.addBox(0, 0.98, rz + 0.12, 0.08, 0.34, 0.03, [0.04, 0.05, 0.06], darkTrim); // Front zipper panel
        }
        // Optional Ojol Thermal Delivery Backpack behind solo courier
        if (addDeliveryBag) {
          mb.addBox(0, 1.02, -0.48, 0.34, 0.34, 0.32, [0.06, 0.58, 0.25], { rough: 0.55 });
          mb.addBox(0, 1.19, -0.48, 0.35, 0.04, 0.33, [0.12, 0.14, 0.16], darkTrim);
          mb.addBox(0, 1.02, -0.645, 0.28, 0.045, 0.015, [0.88, 0.94, 0.98], { rough: 0.3 });
        }
        // Arms reaching to handlebars (or rider waist if pillion)
        if (rz > -0.25) {
          [-1, 1].forEach(side => {
            mb.addBox(side * 0.20, 1.04, rz + 0.16, 0.08, 0.09, 0.28, rJacket, { rough: 0.72 });
            mb.addBox(side * 0.22, 0.99, rz + 0.36, 0.07, 0.07, 0.24, rJacket, { rough: 0.72 });
          });
        } else {
          [-1, 1].forEach(side => {
            mb.addBox(side * 0.19, 0.96, rz + 0.12, 0.08, 0.26, 0.09, rJacket, { rough: 0.72 });
          });
        }
        // Sculpted Sport Helmet + Visor + Racing Stripe + Rear Spoiler!
        mb.addCylinder(0, 1.25, rz + 0.04, 0.05, 0.05, 0.08, 8, 'y', [0.76, 0.58, 0.44], { rough: 0.65 });
        mb.addSculptedLoft(0, rz + 0.05, [
          { y: 1.25, rx: 0.12, rz: 0.13, ao: 0.55 },
          { y: 1.35, rx: 0.135, rz: 0.145, ao: 0.85 },
          { y: 1.44, rx: 0.115, rz: 0.125, ao: 0.98 },
          { y: 1.49, rx: 0.045, rz: 0.050, ao: 1.0 }
        ], 12, rHelmet, { rough: 0.16, metal: 0.24 });
        mb.addBox(0, 1.35, rz + 0.165, 0.16, 0.075, 0.05, [0.06, 0.08, 0.12], glass); // Visor shield!
        mb.addBox(0, 1.47, rz - 0.04, 0.06, 0.02, 0.11, [0.92, 0.94, 0.98], chrome); // Helmet top stripe/vent
        mb.addBox(0, 1.40, rz - 0.09, 0.12, 0.04, 0.05, [0.10, 0.12, 0.14], darkTrim); // Helmet rear spoiler
      }

      addRider(-0.10, jacketCol, helmetCol, isOjol && !hasPassenger);
      if (hasPassenger) {
        addRider(-0.46, [0.22, 0.36, 0.58], [0.16, 0.18, 0.22], false);
      }

      return mb.build(gl);
    }

    // Separate UV-Mapped Front & Rear Indonesian License Plate Overlay Meshes ("semua kendaraan memakai plat no"!)
    function makePlatePairMesh(fz, fy, rz, ry, row, w = 0.40, h = 0.115) {
      const mb = new MeshBuilder();
      const hw = w * 0.5, hh = h * 0.5;
      const v0 = (row * 128 + 10) / 512, v1 = (row * 128 + 118) / 512;
      const opts = { rough: 0.24, metal: 0.15, texId: 8 };
      // Front Plate (+Z)
      mb.addQuad([-hw, fy - hh, fz], [hw, fy - hh, fz], [hw, fy + hh, fz], [-hw, fy + hh, fz],
        [0, 0, 1], [[0.02, v1], [0.98, v1], [0.98, v0], [0.02, v0]], [1, 1, 1], [0.92, 0.92, 1, 1], opts);
      // Rear Plate (-Z)
      mb.addQuad([hw, ry - hh, rz], [-hw, ry - hh, rz], [-hw, ry + hh, rz], [hw, ry + hh, rz],
        [0, 0, -1], [[0.02, v1], [0.98, v1], [0.98, v0], [0.02, v0]], [1, 1, 1], [0.92, 0.92, 1, 1], opts);
      return mb.build(gl);
    }

    // Separate Emissive Red Brake-Light Bar overlays when cars/motors brake in MACET!
    function makeBrakeGlow(w, y, z) {
      const mb = new MeshBuilder();
      mb.addBox(-w * 0.36, y, z, Math.max(0.14, w * 0.18), 0.11, 0.05, [1.0, 0.06, 0.04], { matType: 5, emissive: 4.2 });
      mb.addBox( w * 0.36, y, z, Math.max(0.14, w * 0.18), 0.11, 0.05, [1.0, 0.06, 0.04], { matType: 5, emissive: 4.2 });
      return mb.build(gl);
    }
    const motorBrake = (() => {
      const mb = new MeshBuilder();
      mb.addBox(0, 0.72, -0.80, 0.18, 0.08, 0.04, [1.0, 0.06, 0.04], { matType: 5, emissive: 4.2 });
      return mb.build(gl);
    })();

    return {
      mpv,
      sedan,
      suv,
      pickup: makePickup(),
      jaklingkoAI: makeJaklingkoAI(),
      busTJ: makeBusTJ(),
      motorOjol: makeRealisticScooter(true, false),
      motorOjolBonceng: makeRealisticScooter(true, true),
      motorMatik: makeRealisticScooter(false, false),
      plateCar: makePlatePairMesh(2.222, 0.35, -2.142, 0.36, 0, 0.44, 0.12),
      plateSedan: makePlatePairMesh(2.282, 0.32, -2.222, 0.34, 0, 0.44, 0.12),
      plateSUV: makePlatePairMesh(2.342, 0.42, -2.302, 0.44, 1, 0.44, 0.12),
      platePickup: makePlatePairMesh(2.132, 0.36, -2.075, 0.44, 3, 0.44, 0.12),
      plateJakAI: makePlatePairMesh(2.122, 0.44, -2.108, 0.44, 2, 0.44, 0.12),
      plateBus: makePlatePairMesh(4.192, 0.42, -4.172, 0.54, 3, 0.54, 0.14),
      plateMotor: makePlatePairMesh(0.668, 0.62, -0.785, 0.48, 1, 0.21, 0.105),
      brakeCar: makeBrakeGlow(1.62, 0.75, -2.08),
      brakeSUV: makeBrakeGlow(1.74, 0.86, -2.23),
      brakeBus: makeBrakeGlow(2.26, 0.82, -4.18),
      brakeMotor: motorBrake
    };
  }

  return { buildAngkotMeshes, disposeAngkotMeshes, buildTrafficMeshes };
})();
