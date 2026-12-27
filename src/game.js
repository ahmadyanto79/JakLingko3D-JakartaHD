// Main Simulation Loop: Driving Physics, Grounded Suspension, Passengers, AI Traffic, Smoke, Camera & HUD
window.GAME = (() => {
  const { clamp, lerp, mat4FromTRS, mat4Identity } = window.M3D;
  const { buildJakartaWorld, buildRouteStops, getGroundHeight, GRID } = window.CITY;
  const { buildAngkotMeshes, buildPassengerMesh, buildTrafficMeshes } = window.ANGKOT;

  function startApp() {
    const canvas = document.getElementById('glcanvas');
    const minimapCanvas = document.getElementById('minimap');
    const mmCtx = minimapCanvas.getContext('2d');

    const renderer = window.RENDERER.createRenderer(canvas);
    const gl = renderer.gl;

    // Build Textures
    let liveryStyle = 'jaklingko';
    let wearMode = 'terawat';
    let liveryTex = window.TEX.createAngkotLivery(gl, liveryStyle);
    const warungTex = window.TEX.createWarungBannerTex(gl);
    const plateTex = window.TEX.createPlateTex(gl);
    const shadowTex = window.TEX.createContactShadowTex(gl);
    const ledBoard = window.TEX.createLedBoard(gl);
    const cityTex = {
      sky: window.TEX.createSkyscraperTex(gl),
      wall: window.TEX.createWallPlasterTex(gl),
      stone: window.TEX.createStoneTex(gl),
      genteng: window.TEX.createGentengTex(gl),
      sidewalk: window.TEX.createSidewalkTex(gl),
      wood: window.TEX.createWoodTex(gl),
      foliage: window.TEX.createFoliageTex(gl)
    };

    // Build World & Models
    const city = buildJakartaWorld(gl);
    let angkotMeshes = buildAngkotMeshes(gl, wearMode);
    const trafficMeshes = buildTrafficMeshes(gl);

    // Passenger mesh variants (Standing & Seated)
    const paxPalettes = [
      [[0.12, 0.45, 0.85], [0.16, 0.18, 0.24]],
      [[0.88, 0.28, 0.35], [0.20, 0.22, 0.26]],
      [[0.14, 0.65, 0.45], [0.15, 0.17, 0.20]],
      [[0.92, 0.68, 0.14], [0.24, 0.22, 0.28]],
      [[0.55, 0.32, 0.72], [0.14, 0.16, 0.22]]
    ];
    const paxStandingMeshes = paxPalettes.map(([s, p]) => buildPassengerMesh(gl, s, p, false));
    const paxSeatedMeshes   = paxPalettes.map(([s, p]) => buildPassengerMesh(gl, s, p, true));

    // Exhaust Smoke & PKL Warung Steam Particle Mesh
    const puffMb = new window.MESHES.MeshBuilder();
    puffMb.addBox(0, 0, 0, 0.34, 0.34, 0.34, [0.82, 0.84, 0.86], { matType: 7, bumpScale: 0.46 });
    const puffMesh = puffMb.build(gl);

    // Passenger Seat Anchors inside Angkot Cabin (facing benches!)
    const SEAT_SLOTS = [
      { x: -0.46, y: 0.64, z:  0.42, rot:  Math.PI * 0.5 },
      { x: -0.46, y: 0.64, z: -0.10, rot:  Math.PI * 0.5 },
      { x: -0.46, y: 0.64, z: -0.62, rot:  Math.PI * 0.5 },
      { x: -0.46, y: 0.64, z: -1.14, rot:  Math.PI * 0.5 },
      { x: -0.46, y: 0.64, z: -1.56, rot:  Math.PI * 0.5 },
      { x:  0.46, y: 0.64, z: -0.88, rot: -Math.PI * 0.5 },
      { x:  0.46, y: 0.64, z: -1.38, rot: -Math.PI * 0.5 },
      { x:  0.44, y: 0.68, z:  1.18, rot:  0.0 }, // Front passenger next to driver!
      { x:  0.00, y: 0.64, z: -1.58, rot:  0.0 }
    ];

    const PAX_NAMES = ['Ibu Sari', 'Mas Budi', 'Mbak Dewi', 'Pak Joko', 'Teh Rina', 'Bang Andre', 'Kak Nia', 'Pak Hendra', 'Dek Fajar', 'Ibu Ani', 'Mas Rizky', 'Bu Maya'];

    // State
    let gameStarted = false;
    let activeRouteIdx = 0;
    let activeRoute = window.JAKLINGKO_ROUTES[0];
    let routeData = null;
    let targetStopIdx = 0;

    const car = {
      x: 0, y: 0, z: 0, yaw: 0,
      speed: 0, steer: 0, wheelSpin: 0,
      rpm: 820, gear: 1,
      pitch: 0, roll: 0, bounceY: 0,
      doorOpen: false, doorSlide: 0,
      headlights: true, cabinLight: true,
      seinL: false, seinR: false,
      braking: false, horn: false
    };

    const stats = {
      money: 0,
      tripsCompleted: 0,
      passengersCarried: 0,
      rating: 4.9,
      onboard: [] // { name, destIdx, paletteIdx, seatIdx }
    };

    let stopWaiters = []; // Per stop index: array of { name, destIdx, paletteIdx, walkT }
    let boardingTimer = 0;

    // Cam state
    let camMode = 0; // 0=Chase, 1=Showcase, 2=Cockpit, 3=Orbit
    let camPos = [0, 4, -10];
    let camTarget = [0, 1.2, 0];
    let orbitYaw = 0.65;
    let orbitPitch = 0.24;
    let orbitDist = 7.4;

    // Environment & Options
    let timeIdx = 0; // 0=Sore Cerah (default), 1=Pagi, 2=Siang, 3=Malam
    let qualitySSAO = true;
    let exhaustParticles = [];
    let exhaustSpawnT = 0;
    let blinkTimer = 0;
    let blinkOn = false;
    let toastTimer = 0;

    // AI Traffic Vehicles
    const traffic = [];
    function initTraffic() {
      traffic.length = 0;
      const types = ['jaklingkoAI', 'sedanSilver', 'sedanRed', 'busTJ', 'ojol', 'ojol', 'sedanSilver', 'jaklingkoAI'];
      for (let i = 0; i < 20; i++) {
        const horiz = i % 2 === 0;
        const gLine = GRID[i % GRID.length];
        const dir = (i % 4 < 2) ? 1 : -1;
        const laneOffset = 4.2;
        const posAlong = -420 + (i * 47) % 840;
        // Left-hand traffic: if dir=+1 along +Z, left lane is +X (+4.2); if dir=-1 along -Z, left lane is -X (-4.2)
        // If horiz along +X (dir=+1), left lane is -Z (-4.2); if dir=-1 along -X, left lane is +Z (+4.2)
        const x = horiz ? posAlong : (gLine + dir * laneOffset);
        const z = horiz ? (gLine - dir * laneOffset) : posAlong;
        const yaw = horiz ? (dir > 0 ? Math.PI * 0.5 : -Math.PI * 0.5) : (dir > 0 ? 0 : Math.PI);
        traffic.push({
          type: types[i % types.length],
          x, z, yaw, horiz, dir,
          speed: 8.5 + (i % 5) * 1.6,
          baseSpeed: 8.5 + (i % 5) * 1.6
        });
      }
    }
    initTraffic();

    function showToast(msg, sub = '') {
      const el = document.getElementById('toast');
      el.innerHTML = `<div class="toast-title">${msg}</div>${sub ? `<div class="toast-sub">${sub}</div>` : ''}`;
      el.classList.add('show');
      toastTimer = 3.2;
    }

    function loadRoute(idx) {
      activeRouteIdx = idx;
      activeRoute = window.JAKLINGKO_ROUTES[idx];
      routeData = buildRouteStops(activeRoute, idx);
      window.TEX.updateLedBoard(gl, ledBoard, activeRoute);

      car.x = routeData.spawnX;
      car.z = routeData.spawnZ;
      car.yaw = routeData.spawnYaw;
      car.y = getGroundHeight(car.x, car.z);
      car.speed = 0;
      car.steer = 0;
      car.doorOpen = false;
      car.doorSlide = 0;
      car.seinL = false;
      car.seinR = false;

      stats.onboard = [];
      targetStopIdx = 0;

      // Spawn waiting Jakarta passengers at every stop except the last terminal
      stopWaiters = routeData.stops.map((st, sIdx) => {
        if (sIdx === routeData.stops.length - 1) return [];
        const count = 2 + Math.floor(Math.random() * 3);
        const list = [];
        for (let k = 0; k < count; k++) {
          const destIdx = Math.min(routeData.stops.length - 1, sIdx + 1 + Math.floor(Math.random() * (routeData.stops.length - 1 - sIdx)));
          list.push({
            name: PAX_NAMES[(sIdx * 3 + k + idx) % PAX_NAMES.length],
            destIdx,
            paletteIdx: (sIdx + k + idx) % paxStandingMeshes.length
          });
        }
        return list;
      });

      updateHUDStatic();
      if (gameStarted) {
        showToast(`Trayek Aktif: ${activeRoute.code}`, `${activeRoute.name} • Menuju ${routeData.stops[0].name}`);
      }
    }

    loadRoute(0);

    // Input Handling
    const keys = {};
    const touchState = { left: false, right: false, gas: false, brake: false };

    window.addEventListener('keydown', e => {
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
      if (!keys[k]) {
        window.AUDIO.init();
        if (k === 'v') { camMode = (camMode + 1) % 4; updateCamLabel(); }
        if (k === 'h') { car.headlights = !car.headlights; showToast(car.headlights ? 'Lampu Utama: NYALA' : 'Lampu Utama: MATI'); }
        if (k === 'p' || k === 'e') { toggleDoor(); }
        if (k === 'z') { car.seinL = !car.seinL; car.seinR = false; }
        if (k === 'c') { car.seinR = !car.seinR; car.seinL = false; }
        if (k === 't') { cycleTime(); }
        if (k === 'r') { toggleModal('routeModal'); }
        if (k === 'm') { toggleModal('audioModal'); }
      }
      keys[k] = true;
    });

    window.addEventListener('keyup', e => {
      keys[e.key.toLowerCase()] = false;
    });

    // Mouse/Touch Drag for Orbit Camera
    let dragging = false, lastMX = 0, lastMY = 0;
    canvas.addEventListener('pointerdown', e => {
      window.AUDIO.init();
      dragging = true; lastMX = e.clientX; lastMY = e.clientY;
    });
    window.addEventListener('pointerup', () => { dragging = false; });
    window.addEventListener('pointermove', e => {
      if (!dragging) return;
      const dx = e.clientX - lastMX, dy = e.clientY - lastMY;
      lastMX = e.clientX; lastMY = e.clientY;
      if (camMode === 3 || !gameStarted) {
        orbitYaw -= dx * 0.007;
        orbitPitch = clamp(orbitPitch + dy * 0.005, 0.06, 0.85);
      }
    });
    canvas.addEventListener('wheel', e => {
      if (camMode === 3 || !gameStarted) {
        orbitDist = clamp(orbitDist + e.deltaY * 0.004, 4.2, 16.0);
      }
    }, { passive: true });

    function toggleDoor() {
      car.doorOpen = !car.doorOpen;
      window.AUDIO.playDoorSlide(car.doorOpen);
    }

    function cycleTime() {
      timeIdx = (timeIdx + 1) % renderer.TIME_PRESETS.length;
      const name = renderer.TIME_PRESETS[timeIdx].name;
      if (timeIdx === 3) car.headlights = true;
      document.getElementById('btnTime').textContent = `☀ ${name}`;
      showToast(`Waktu Jakarta: ${name}`);
    }

    function updateCamLabel() {
      const names = ['Chase Dekat', 'Showcase HD', 'Kokpit Sopir', 'Orbit Bebas'];
      document.getElementById('btnCam').textContent = `📷 ${names[camMode]}`;
    }

    function toggleModal(id) {
      const m = document.getElementById(id);
      const isOpen = m.classList.contains('open');
      document.querySelectorAll('.modal-panel').forEach(el => el.classList.remove('open'));
      if (!isOpen) m.classList.add('open');
    }

    const isTouchDevice = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0) || window.matchMedia('(pointer: coarse)').matches;

    function checkOrientationGuard() {
      const rp = document.getElementById('rotatePrompt');
      if (!rp) return;
      const isPortraitMobile = isTouchDevice && window.innerHeight > window.innerWidth;
      rp.classList.toggle('show', isPortraitMobile);
    }

    async function lockLandscapeMode() {
      try {
        if (isTouchDevice && document.documentElement.requestFullscreen && !document.fullscreenElement) {
          await document.documentElement.requestFullscreen().catch(() => {});
        }
        if (screen.orientation && screen.orientation.lock) {
          await screen.orientation.lock('landscape').catch(() => {});
        }
      } catch (_) {}
      checkOrientationGuard();
    }

    // Resize Handling (HD crisp & responsive)
    function onResize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.35);
      canvas.width = Math.floor(window.innerWidth * dpr);
      canvas.height = Math.floor(window.innerHeight * dpr);
      renderer.resize(canvas.width, canvas.height);
      checkOrientationGuard();
    }
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', () => setTimeout(onResize, 120));
    onResize();

    // === BUILD UI CONTROLS & ROUTE LIST ===
    function populateRouteList(filterRegion = 'Semua', query = '') {
      const list = document.getElementById('routeList');
      const q = query.trim().toLowerCase();
      list.innerHTML = '';
      window.JAKLINGKO_ROUTES.forEach((r, idx) => {
        if (filterRegion === 'AMARI') {
          if (!r.amari) return;
        } else if (filterRegion !== 'Semua' && r.region !== filterRegion) {
          return;
        }
        if (q && !r.code.toLowerCase().includes(q) && !r.name.toLowerCase().includes(q) && !r.stops.join(' ').toLowerCase().includes(q)) {
          return;
        }
        const card = document.createElement('button');
        card.className = 'route-card' + (idx === activeRouteIdx ? ' active' : '');
        card.innerHTML = `
          <div class="rc-top">
            <span class="rc-code">${r.code}</span>
            <span class="rc-region">${r.region}${r.amari ? ' • 24J AMARI' : ''}</span>
          </div>
          <div class="rc-name">${r.name}</div>
          <div class="rc-stops">${r.stops.slice(0, 3).join(' → ')}${r.stops.length > 3 ? ' → ...' : ''}</div>
        `;
        card.onclick = () => {
          window.AUDIO.init();
          loadRoute(idx);
          document.querySelectorAll('.modal-panel').forEach(el => el.classList.remove('open'));
          if (!gameStarted) startDriving();
          else populateRouteList(filterRegion, query);
        };
        list.appendChild(card);
      });
    }

    let currentRegionFilter = 'Semua';
    document.querySelectorAll('.region-tab').forEach(btn => {
      btn.onclick = () => {
        document.querySelectorAll('.region-tab').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        currentRegionFilter = btn.dataset.region;
        populateRouteList(currentRegionFilter, document.getElementById('routeSearch').value);
      };
    });
    document.getElementById('routeSearch').addEventListener('input', e => {
      populateRouteList(currentRegionFilter, e.target.value);
    });
    populateRouteList();

    function startDriving() {
      window.AUDIO.init();
      lockLandscapeMode();
      gameStarted = true;
      document.getElementById('titleOverlay').classList.add('hidden');
      document.getElementById('hud').classList.add('visible');
      camMode = 0;
      updateCamLabel();
      showToast(`Bismillah Tarik! ${activeRoute.code}`, `Jemput penumpang di ${routeData.stops[0].name}`);
    }

    document.getElementById('btnStartGame').onclick = startDriving;
    const btnForceLand = document.getElementById('btnForceLandscape');
    if (btnForceLand) btnForceLand.onclick = () => { window.AUDIO.init(); lockLandscapeMode(); };
    document.getElementById('btnBrowseRoutes').onclick = () => toggleModal('routeModal');
    document.getElementById('btnRoutes').onclick = () => toggleModal('routeModal');
    document.getElementById('btnAudio').onclick = () => toggleModal('audioModal');
    document.getElementById('btnCam').onclick = () => { camMode = (camMode + 1) % 4; updateCamLabel(); };
    document.getElementById('btnTime').onclick = cycleTime;
    document.getElementById('btnDoor').onclick = () => { window.AUDIO.init(); toggleDoor(); };
    document.getElementById('btnLights').onclick = () => { car.headlights = !car.headlights; };
    document.querySelectorAll('.close-modal').forEach(b => b.onclick = () => {
      document.querySelectorAll('.modal-panel').forEach(el => el.classList.remove('open'));
    });

    // Audio & Visual Customization Handlers
    document.getElementById('volMaster').oninput = e => window.AUDIO.setVolumes({ master: +e.target.value });
    document.getElementById('volEngine').oninput = e => window.AUDIO.setVolumes({ engine: +e.target.value });
    document.getElementById('volAmbient').oninput = e => window.AUDIO.setVolumes({ ambient: +e.target.value });
    document.getElementById('volMusic').oninput = e => window.AUDIO.setVolumes({ music: +e.target.value });
    document.getElementById('selTrack').onchange = e => { window.AUDIO.init(); window.AUDIO.setMusicTrack(+e.target.value); };
    document.getElementById('btnToggleMusic').onclick = () => {
      window.AUDIO.init();
      const on = window.AUDIO.toggleMusic();
      document.getElementById('btnToggleMusic').textContent = on ? '🔊 Musik: NYALA' : '🔇 Musik: MATI';
    };
    document.getElementById('selLivery').onchange = e => {
      liveryStyle = e.target.value;
      liveryTex = window.TEX.createAngkotLivery(gl, liveryStyle);
    };
    document.getElementById('selWear').onchange = e => {
      wearMode = e.target.value;
      angkotMeshes = buildAngkotMeshes(gl, wearMode);
    };
    document.getElementById('chkSSAO').onchange = e => {
      qualitySSAO = e.target.checked;
    };

    // Touch controls binding
    function bindTouch(id, key) {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener('pointerdown', e => { e.preventDefault(); window.AUDIO.init(); touchState[key] = true; });
      el.addEventListener('pointerup', () => { touchState[key] = false; });
      el.addEventListener('pointerleave', () => { touchState[key] = false; });
      el.addEventListener('pointercancel', () => { touchState[key] = false; });
    }
    bindTouch('tcLeft', 'left');
    bindTouch('tcRight', 'right');
    bindTouch('tcGas', 'gas');
    bindTouch('tcBrake', 'brake');
    const tcHorn = document.getElementById('tcHorn');
    if (tcHorn) {
      tcHorn.addEventListener('pointerdown', e => { e.preventDefault(); window.AUDIO.init(); car.horn = true; });
      tcHorn.addEventListener('pointerup', () => { car.horn = false; });
      tcHorn.addEventListener('pointerleave', () => { car.horn = false; });
    }
    const btnTouchToggle = document.getElementById('btnTouchToggle');
    if (btnTouchToggle) {
      btnTouchToggle.onclick = () => {
        const show = document.getElementById('touchControls').classList.toggle('show');
        document.body.classList.toggle('touch-active', show);
      };
    }
    if (isTouchDevice) {
      document.getElementById('touchControls').classList.add('show');
      document.body.classList.add('touch-active');
    }

    function updateHUDStatic() {
      document.getElementById('hudRouteCode').textContent = activeRoute.code;
      document.getElementById('hudRouteName').textContent = activeRoute.name;
      const st = routeData.stops[targetStopIdx];
      document.getElementById('hudNextStop').textContent = st ? st.name : 'Terminal Tujuan';
    }

    // === SIMULATION UPDATE ===
    let lastTime = performance.now();
    let totalTime = 0;

    function updateSimulation(dt) {
      totalTime += dt;
      if (toastTimer > 0) {
        toastTimer -= dt;
        if (toastTimer <= 0) document.getElementById('toast').classList.remove('show');
      }

      // Blinker relay timer
      blinkTimer += dt;
      if (blinkTimer >= 0.42) {
        blinkTimer = 0;
        blinkOn = !blinkOn;
        if ((car.seinL || car.seinR) && blinkOn) window.AUDIO.playBlinkerTick();
      }

      // Driving inputs
      let throttle = 0, brake = 0, steerIn = 0;
      if (gameStarted) {
        if (keys['w'] || keys['arrowup'] || touchState.gas) throttle = 1;
        if (keys['s'] || keys['arrowdown'] || touchState.brake) brake = 1;
        if (keys['a'] || keys['arrowleft'] || touchState.left) steerIn += 1;  // +Yaw turns LEFT (+X relative to +Z)
        if (keys['d'] || keys['arrowright'] || touchState.right) steerIn -= 1; // -Yaw turns RIGHT
        const hornKey = Boolean(keys[' '] || keys['k'] || car.horn);
        window.AUDIO.setHorn(hornKey);
      } else {
        window.AUDIO.setHorn(false);
      }

      // Longitudinal Physics + 5-Speed Gearbox + Exhaust Roar RPM
      const maxSpeedFwd = 22.5; // ~81 km/h realistic Jakarta city Mikrotrans top speed
      const maxSpeedRev = -6.5;
      let accel = 0;
      car.braking = false;

      if (throttle > 0) {
        if (car.speed < -0.5) {
          accel = 16.0;
          car.braking = true;
        } else {
          accel = 9.4 * (1.0 - Math.max(0, car.speed) / (maxSpeedFwd * 1.18));
        }
      } else if (brake > 0) {
        if (car.speed > 0.6) {
          accel = -18.5;
          car.braking = true;
        } else {
          accel = -6.5;
        }
      } else {
        // Rolling drag & engine braking
        accel = -car.speed * 0.65;
        if (Math.abs(car.speed) < 0.08 && throttle === 0 && brake === 0) car.speed = 0;
      }

      const prevSpeed = car.speed;
      car.speed = clamp(car.speed + accel * dt, maxSpeedRev, maxSpeedFwd);
      const speedKmh = Math.abs(car.speed) * 3.6;

      // 5-Speed Gearbox & Roaring Exhaust RPM calculation
      if (car.speed < -0.2) {
        car.gear = 'R';
      } else if (speedKmh < 1.2 && throttle === 0) {
        car.gear = 'N';
      } else {
        const gearThresholds = [0, 16, 32, 49, 66, 95];
        let g = 1;
        for (let i = 1; i <= 5; i++) {
          if (speedKmh >= gearThresholds[i - 1]) g = i;
        }
        car.gear = g;
      }
      const gearMin = [0, 0, 14, 28, 44, 60];
      const gearSpan = [18, 18, 22, 24, 26, 30];
      const gIdx = typeof car.gear === 'number' ? car.gear : 1;
      const gearFrac = clamp((speedKmh - gearMin[gIdx - 1]) / gearSpan[gIdx - 1], 0, 1.05);
      const targetRpm = 800 + gearFrac * 4400 + throttle * 1150;
      car.rpm = lerp(car.rpm, clamp(targetRpm, 780, 6400), Math.min(1, dt * 10));

      // Steering & Lateral Kinematics
      const targetSteer = steerIn * 0.44;
      car.steer = lerp(car.steer, targetSteer, Math.min(1, dt * 9));
      const speedFactor = clamp(Math.abs(car.speed) / 4.2, 0, 1);
      const turnDir = car.speed >= 0 ? 1 : -1;
      car.yaw += car.steer * speedFactor * 2.35 * turnDir * dt;

      const fwdX = Math.sin(car.yaw), fwdZ = Math.cos(car.yaw);
      let nextX = car.x + fwdX * car.speed * dt;
      let nextZ = car.z + fwdZ * car.speed * dt;

      // Building Colliders & World Bounds (smooth sliding!)
      const rCar = 1.25;
      nextX = clamp(nextX, -480, 480);
      nextZ = clamp(nextZ, -480, 480);
      for (let i = 0; i < city.colliders.length; i++) {
        const c = city.colliders[i];
        const cx = clamp(nextX, c.x0, c.x1);
        const cz = clamp(nextZ, c.z0, c.z1);
        const dx = nextX - cx, dz = nextZ - cz;
        const d2 = dx * dx + dz * dz;
        if (d2 < rCar * rCar) {
          const d = Math.sqrt(d2) || 0.001;
          const push = rCar - d;
          nextX += (dx / d) * push;
          nextZ += (dz / d) * push;
          car.speed *= 0.85;
        }
      }
      car.x = nextX;
      car.z = nextZ;

      // Grounded 4-Wheel Surface Sampling ("kendaraan Napak di jalan")
      const rightX = Math.cos(car.yaw), rightZ = -Math.sin(car.yaw); // local +X is left, -X is right
      const hFL = getGroundHeight(car.x + rightX * 0.74 + fwdX * 1.28, car.z + rightZ * 0.74 + fwdZ * 1.28);
      const hFR = getGroundHeight(car.x - rightX * 0.74 + fwdX * 1.28, car.z - rightZ * 0.74 + fwdZ * 1.28);
      const hRL = getGroundHeight(car.x + rightX * 0.74 - fwdX * 1.28, car.z + rightZ * 0.74 - fwdZ * 1.28);
      const hRR = getGroundHeight(car.x - rightX * 0.74 - fwdX * 1.28, car.z - rightZ * 0.74 - fwdZ * 1.28);
      const avgGround = (hFL + hFR + hRL + hRR) * 0.25;
      car.y = lerp(car.y, avgGround, Math.min(1, dt * 22));

      // Suspension Pitch (acceleration squat / brake nose-dive) & Body Roll (cornering)
      const longAccel = (car.speed - prevSpeed) / Math.max(dt, 0.001);
      const targetPitch = clamp(-longAccel * 0.0024 + ((hRL + hRR) - (hFL + hFR)) * 0.14, -0.06, 0.06);
      const targetRoll = clamp(car.steer * car.speed * 0.0065 + ((hFR + hRR) - (hFL + hRL)) * 0.14, -0.07, 0.07);
      car.pitch = lerp(car.pitch, targetPitch, Math.min(1, dt * 9));
      car.roll = lerp(car.roll, targetRoll, Math.min(1, dt * 9));
      car.wheelSpin += (car.speed / 0.31) * dt;

      // Sliding Door Animation
      car.doorSlide = lerp(car.doorSlide, car.doorOpen ? 1.0 : 0.0, Math.min(1, dt * 6));

      // Exhaust Smoke Puffs from Chrome Knalpot when revving!
      exhaustSpawnT -= dt;
      if ((throttle > 0.2 || car.rpm > 2400) && exhaustSpawnT <= 0) {
        exhaustSpawnT = throttle > 0.5 ? 0.07 : 0.14;
        const exX = car.x - rightX * 0.56 - fwdX * 2.24;
        const exZ = car.z - rightZ * 0.56 - fwdZ * 2.24;
        exhaustParticles.push({
          x: exX, y: car.y + 0.24, z: exZ,
          vx: -fwdX * (1.8 + throttle * 2.2) + (Math.random() - 0.5) * 0.5,
          vy: 0.45 + Math.random() * 0.35,
          vz: -fwdZ * (1.8 + throttle * 2.2) + (Math.random() - 0.5) * 0.5,
          life: 0, maxLife: 0.65
        });
      }
      for (let i = exhaustParticles.length - 1; i >= 0; i--) {
        const p = exhaustParticles[i];
        p.life += dt;
        if (p.life >= p.maxLife) { exhaustParticles.splice(i, 1); continue; }
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        p.vx *= 0.96; p.vz *= 0.96;
      }

      // AI Traffic Update (Left-hand Jakarta Lanes!)
      for (let i = 0; i < traffic.length; i++) {
        const tv = traffic[i];
        // Slow down if close behind player
        const dxP = car.x - tv.x, dzP = car.z - tv.z;
        const distP = Math.hypot(dxP, dzP);
        const fvx = Math.sin(tv.yaw), fvz = Math.cos(tv.yaw);
        const ahead = dxP * fvx + dzP * fvz;
        const slow = (distP < 14 && ahead > 2) ? 0.0 : tv.baseSpeed;
        tv.speed = lerp(tv.speed, slow, Math.min(1, dt * 4));
        if (tv.horiz) {
          tv.x += tv.dir * tv.speed * dt;
          if (tv.x > 475) tv.x = -475;
          if (tv.x < -475) tv.x = 475;
        } else {
          tv.z += tv.dir * tv.speed * dt;
          if (tv.z > 475) tv.z = -475;
          if (tv.z < -475) tv.z = 475;
        }
      }

      // === PASSENGER PICKUP & DROPOFF LOGIC ===
      if (gameStarted && routeData) {
        const currStop = routeData.stops[targetStopIdx];
        const distStop = Math.hypot(car.x - currStop.x, car.z - currStop.z);

        // Auto-open door when stopped neatly inside halte zone!
        if (distStop < 8.5 && speedKmh < 3.5) {
          if (!car.doorOpen) {
            car.doorOpen = true;
            window.AUDIO.playDoorSlide(true);
          }
          boardingTimer += dt;
          if (boardingTimer >= 0.65) {
            boardingTimer = 0;
            // 1. Drop off any onboard passenger whose destination <= targetStopIdx (or at final terminal!)
            const isFinal = targetStopIdx === routeData.stops.length - 1;
            const dropIdx = stats.onboard.findIndex(p => isFinal || p.destIdx <= targetStopIdx);
            if (dropIdx >= 0) {
              const pax = stats.onboard.splice(dropIdx, 1)[0];
              const earn = 4500;
              stats.money += earn;
              stats.passengersCarried++;
              window.AUDIO.playTapBeep(true);
              showToast(`Tap-Out Sukses: ${pax.name}`, `Turun di ${currStop.name} • Subsidi +Rp ${earn.toLocaleString('id-ID')}`);
            } else if (stopWaiters[targetStopIdx] && stopWaiters[targetStopIdx].length > 0 && stats.onboard.length < SEAT_SLOTS.length) {
              // 2. Board waiting passenger at this stop!
              const w = stopWaiters[targetStopIdx].shift();
              // Find first unoccupied seat slot
              const usedSeats = new Set(stats.onboard.map(o => o.seatIdx));
              let freeSeat = 0;
              while (usedSeats.has(freeSeat) && freeSeat < SEAT_SLOTS.length) freeSeat++;
              stats.onboard.push({ ...w, seatIdx: freeSeat });
              window.AUDIO.playTapBeep(false);
              const destName = routeData.stops[w.destIdx]?.name || 'Terminal';
              showToast(`Tap-In Rp0: ${w.name} Naik!`, `Tujuan: ${destName}`);
            } else {
              // Stop completed! Advance to next stop or complete route!
              if (isFinal) {
                stats.tripsCompleted++;
                const bonus = 25000;
                stats.money += bonus;
                car.doorOpen = false;
                window.AUDIO.playDoorSlide(false);
                showToast(`🎉 Trayek ${activeRoute.code} Selesai!`, `Semua penumpang selamat sampai tujuan • Bonus +Rp 25.000!`);
                // Reload next loop of the same route (or refill stops)
                targetStopIdx = 0;
                stopWaiters = routeData.stops.map((st, sIdx) => {
                  if (sIdx === routeData.stops.length - 1) return [];
                  return [
                    { name: PAX_NAMES[(sIdx + stats.tripsCompleted) % PAX_NAMES.length], destIdx: routeData.stops.length - 1, paletteIdx: (sIdx + 1) % paxStandingMeshes.length },
                    { name: PAX_NAMES[(sIdx + 4 + stats.tripsCompleted) % PAX_NAMES.length], destIdx: Math.min(routeData.stops.length - 1, sIdx + 1), paletteIdx: (sIdx + 3) % paxStandingMeshes.length }
                  ];
                });
              } else {
                targetStopIdx++;
                car.doorOpen = false;
                window.AUDIO.playDoorSlide(false);
                showToast(`Lanjut ke Halte Berikutnya`, `${routeData.stops[targetStopIdx].name}`);
              }
              updateHUDStatic();
            }
          }
        } else {
          boardingTimer = 0;
          if (car.doorOpen && speedKmh > 12) {
            car.doorOpen = false;
            window.AUDIO.playDoorSlide(false);
          }
        }
      }

      // Update Audio Engine
      window.AUDIO.update(dt, car.rpm, throttle, speedKmh, car.doorOpen, car.braking);

      // Update Camera
      updateCamera(dt);
      updateHUDLive(speedKmh);
    }

    function updateCamera(dt) {
      const fx = Math.sin(car.yaw), fz = Math.cos(car.yaw);
      const rx = Math.cos(car.yaw), rz = -Math.sin(car.yaw);

      if (!gameStarted) {
        orbitYaw += dt * 0.22;
        const cx = car.x + Math.sin(orbitYaw) * orbitDist;
        const cz = car.z + Math.cos(orbitYaw) * orbitDist;
        const cy = car.y + 1.1 + Math.sin(orbitPitch) * orbitDist * 0.55;
        camPos = [cx, cy, cz];
        camTarget = [car.x, car.y + 1.05, car.z];
        return;
      }

      if (camMode === 0) {
        // Chase Dekat: Balanced behind-right-slightly view showing side livery, roof tarp, & road ahead
        const dist = 6.4 + Math.min(1.6, Math.abs(car.speed) * 0.06);
        const desX = car.x - fx * dist + rx * 0.35;
        const desZ = car.z - fz * dist + rz * 0.35;
        const desY = car.y + 2.55;
        camPos[0] = lerp(camPos[0], desX, Math.min(1, dt * 8));
        camPos[1] = lerp(camPos[1], desY, Math.min(1, dt * 8));
        camPos[2] = lerp(camPos[2], desZ, Math.min(1, dt * 8));
        camTarget = [car.x + fx * 3.8, car.y + 1.15, car.z + fz * 3.8];
      } else if (camMode === 1) {
        // Showcase Low Hero Angle (Chrome/Rust/Crevices/Grounded Wheels)
        const desX = car.x - fx * 4.8 + rx * 2.2;
        const desZ = car.z - fz * 4.8 + rz * 2.2;
        camPos[0] = lerp(camPos[0], desX, Math.min(1, dt * 9));
        camPos[1] = lerp(camPos[1], car.y + 1.55, Math.min(1, dt * 9));
        camPos[2] = lerp(camPos[2], desZ, Math.min(1, dt * 9));
        camTarget = [car.x + fx * 1.0, car.y + 0.92, car.z + fz * 1.0];
      } else if (camMode === 2) {
        // Kokpit Pramudi (Driver Right-Side Seat View!)
        camPos = [car.x - rx * 0.42 + fx * 0.85, car.y + 1.38, car.z - rz * 0.42 + fz * 0.85];
        camTarget = [car.x - rx * 0.42 + fx * 14.0, car.y + 1.24, car.z - rz * 0.42 + fz * 14.0];
      } else {
        // Free Orbit
        camPos = [
          car.x + Math.sin(orbitYaw) * Math.cos(orbitPitch) * orbitDist,
          car.y + 1.1 + Math.sin(orbitPitch) * orbitDist,
          car.z + Math.cos(orbitYaw) * Math.cos(orbitPitch) * orbitDist
        ];
        camTarget = [car.x, car.y + 1.0, car.z];
      }
    }

    function updateHUDLive(speedKmh) {
      document.getElementById('hudSpeed').textContent = Math.round(speedKmh);
      document.getElementById('hudGear').textContent = car.gear;
      document.getElementById('hudRpmBar').style.width = `${clamp((car.rpm - 700) / 5700, 0, 1) * 100}%`;
      document.getElementById('hudMoney').textContent = `Rp ${stats.money.toLocaleString('id-ID')}`;
      document.getElementById('hudPaxCount').textContent = `${stats.onboard.length}/${SEAT_SLOTS.length}`;
      document.getElementById('hudTrips').textContent = `${stats.tripsCompleted} Trip`;

      const st = routeData.stops[targetStopIdx];
      if (st) {
        const d = Math.round(Math.hypot(car.x - st.x, car.z - st.z));
        document.getElementById('hudDist').textContent = d < 9 ? 'DI HALTE!' : `${d} m`;
      }

      // Seat dots & manifest
      const dotsEl = document.getElementById('hudSeats');
      let dotsHtml = '';
      for (let i = 0; i < SEAT_SLOTS.length; i++) {
        const occ = stats.onboard.find(p => p.seatIdx === i);
        dotsHtml += `<span class="seat-dot ${occ ? 'occupied' : ''}" title="${occ ? occ.name : 'Kosong'}"></span>`;
      }
      dotsEl.innerHTML = dotsHtml;

      const manifestEl = document.getElementById('hudManifest');
      if (stats.onboard.length === 0) {
        manifestEl.innerHTML = '<div class="man-empty">Belum ada penumpang di kabin.</div>';
      } else {
        manifestEl.innerHTML = stats.onboard.slice(0, 4).map(p =>
          `<div class="man-row"><span>${p.name}</span><span>→ ${routeData.stops[p.destIdx]?.name.split('/')[0] || 'Tujuan'}</span></div>`
        ).join('') + (stats.onboard.length > 4 ? `<div class="man-more">+${stats.onboard.length - 4} penumpang lainnya</div>` : '');
      }

      // Door indicator
      const btnDoor = document.getElementById('btnDoor');
      btnDoor.textContent = car.doorOpen ? '🚪 Pintu: BUKA (P)' : '🚪 Pintu: TUTUP (P)';
      btnDoor.classList.toggle('active-pill', car.doorOpen);

      drawMinimap();
    }

    function drawMinimap() {
      const w = minimapCanvas.width, h = minimapCanvas.height;
      mmCtx.clearRect(0, 0, w, h);
      mmCtx.fillStyle = '#0c1622';
      mmCtx.fillRect(0, 0, w, h);

      const scale = w / 1080;
      const toX = wx => w * 0.5 + wx * scale;
      const toY = wz => h * 0.5 + wz * scale;

      // Roads
      mmCtx.strokeStyle = '#2a3b4f';
      mmCtx.lineWidth = 4;
      GRID.forEach(g => {
        mmCtx.beginPath(); mmCtx.moveTo(toX(g), 0); mmCtx.lineTo(toX(g), h); mmCtx.stroke();
        mmCtx.beginPath(); mmCtx.moveTo(0, toY(g)); mmCtx.lineTo(w, toY(g)); mmCtx.stroke();
      });

      // Route path
      if (routeData && routeData.pathPoints) {
        mmCtx.strokeStyle = '#00d2ff';
        mmCtx.lineWidth = 2.5;
        mmCtx.beginPath();
        routeData.pathPoints.forEach(([px, pz], idx) => {
          if (idx === 0) mmCtx.moveTo(toX(px), toY(pz));
          else mmCtx.lineTo(toX(px), toY(pz));
        });
        mmCtx.stroke();

        // Halte dots
        routeData.stops.forEach((st, idx) => {
          mmCtx.fillStyle = idx === targetStopIdx ? '#fbbf24' : '#38bdf8';
          mmCtx.beginPath();
          mmCtx.arc(toX(st.x), toY(st.z), idx === targetStopIdx ? 5 : 3, 0, Math.PI * 2);
          mmCtx.fill();
        });
      }

      // AI Traffic dots
      mmCtx.fillStyle = 'rgba(200, 220, 240, 0.55)';
      traffic.forEach(tv => {
        mmCtx.fillRect(toX(tv.x) - 1.5, toY(tv.z) - 1.5, 3, 3);
      });

      // Player Angkot arrow
      mmCtx.save();
      mmCtx.translate(toX(car.x), toY(car.z));
      mmCtx.rotate(-car.yaw + Math.PI);
      mmCtx.fillStyle = '#22c55e';
      mmCtx.beginPath();
      mmCtx.moveTo(0, -6); mmCtx.lineTo(4.5, 5); mmCtx.lineTo(-4.5, 5);
      mmCtx.closePath(); mmCtx.fill();
      mmCtx.restore();
    }

    // === RENDER FRAME ===
    function renderFrame(now) {
      const dt = Math.min(0.05, (now - lastTime) * 0.001);
      lastTime = now;

      updateSimulation(dt);

      const opaque = [];
      const trans = [];
      const shadowCasters = [];

      // 1. Static Realistic Jakarta City Batches & Warung Banners
      opaque.push({ mesh: city.roadMesh, model: null, tex: null, doubleSided: true });
      opaque.push({ mesh: city.sidewalkMesh, model: null, tex: cityTex.sidewalk, doubleSided: false });
      opaque.push({ mesh: city.skyscraperMesh, model: null, tex: cityTex.sky, doubleSided: false });
      opaque.push({ mesh: city.wallMesh, model: null, tex: cityTex.wall, doubleSided: false });
      opaque.push({ mesh: city.stoneMesh, model: null, tex: cityTex.stone, doubleSided: false });
      opaque.push({ mesh: city.gentengMesh, model: null, tex: cityTex.genteng, doubleSided: true });
      opaque.push({ mesh: city.woodMesh, model: null, tex: cityTex.wood, doubleSided: false });
      opaque.push({ mesh: city.foliageMesh, model: null, tex: cityTex.foliage, doubleSided: false });
      opaque.push({ mesh: city.bannerMesh, model: null, tex: warungTex, doubleSided: true });

      shadowCasters.push({ mesh: city.roadMesh, model: null });
      shadowCasters.push({ mesh: city.skyscraperMesh, model: null });
      shadowCasters.push({ mesh: city.wallMesh, model: null });
      shadowCasters.push({ mesh: city.stoneMesh, model: null });
      shadowCasters.push({ mesh: city.gentengMesh, model: null });
      shadowCasters.push({ mesh: city.woodMesh, model: null });
      shadowCasters.push({ mesh: city.foliageMesh, model: null });

      // 2. Player JakLingko Angkot (Chassis with pitch/roll + Grounded 4 Wheels!)
      const mBody = mat4FromTRS(new Float32Array(16), car.x, car.y, car.z, car.pitch, car.yaw, car.roll);
      opaque.push({ mesh: angkotMeshes.body, model: mBody, tex: liveryTex, isVehicle: true, doubleSided: true });
      opaque.push({ mesh: angkotMeshes.trim, model: mBody, tex: null, isVehicle: true, doubleSided: true });
      opaque.push({ mesh: angkotMeshes.led, model: mBody, tex: ledBoard.tex, isVehicle: true });
      opaque.push({ mesh: angkotMeshes.plates, model: mBody, tex: plateTex, isVehicle: true });
      shadowCasters.push({ mesh: angkotMeshes.body, model: mBody });
      shadowCasters.push({ mesh: angkotMeshes.trim, model: mBody });

      // Sliding Door (translates along -Z on body frame!)
      const fx = Math.sin(car.yaw), fz = Math.cos(car.yaw);
      const rx = Math.cos(car.yaw), rz = -Math.sin(car.yaw);
      const slideOff = -car.doorSlide * 0.92;
      const mDoor = mat4FromTRS(new Float32Array(16), car.x + fx * slideOff, car.y, car.z + fz * slideOff, car.pitch, car.yaw, car.roll);
      opaque.push({ mesh: angkotMeshes.door, model: mDoor, tex: liveryTex, isVehicle: true, doubleSided: true });
      shadowCasters.push({ mesh: angkotMeshes.door, model: mDoor });

      // Steering wheel inside cockpit
      const swX = car.x - rx * 0.42 + fx * 1.48;
      const swZ = car.z - rz * 0.42 + fz * 1.48;
      const mSteer = mat4FromTRS(new Float32Array(16), swX, car.y + 1.04, swZ, 0.42, car.yaw, car.steer * 3.8);
      opaque.push({ mesh: angkotMeshes.steer, model: mSteer, isVehicle: true });

      // Emissive Headlights / Brake Lights / Sein
      if (car.headlights) opaque.push({ mesh: angkotMeshes.headMesh, model: mBody, isVehicle: true });
      if (car.braking || car.headlights) opaque.push({ mesh: angkotMeshes.tailMesh, model: mBody, isVehicle: true });
      if (car.seinL && blinkOn) opaque.push({ mesh: angkotMeshes.seinL, model: mBody, isVehicle: true });
      if (car.seinR && blinkOn) opaque.push({ mesh: angkotMeshes.seinR, model: mBody, isVehicle: true });

      // 4 Independent Grounded Wheels ("Napak di jalan" — bottom at exact groundY!)
      const wheelSpec = [
        [ 0.74, 1.28, car.steer], [-0.74, 1.28, car.steer],
        [ 0.74, -1.28, 0],        [-0.74, -1.28, 0]
      ];
      wheelSpec.forEach(([lx, lz, wst]) => {
        const wx = car.x + rx * lx + fx * lz;
        const wz = car.z + rz * lx + fz * lz;
        const wy = getGroundHeight(wx, wz) + 0.31; // Exact wheelRadius=0.31 above road!
        const mWheel = mat4FromTRS(new Float32Array(16), wx, wy, wz, car.wheelSpin, car.yaw + wst, 0);
        opaque.push({ mesh: angkotMeshes.wheel, model: mWheel, isVehicle: true });
        shadowCasters.push({ mesh: angkotMeshes.wheel, model: mWheel });
      });

      // Seated Passengers inside Angkot Cabin!
      stats.onboard.forEach(p => {
        const slot = SEAT_SLOTS[p.seatIdx];
        if (!slot) return;
        const px = car.x + rx * slot.x + fx * slot.z;
        const pz = car.z + rz * slot.x + fz * slot.z;
        const mPax = mat4FromTRS(new Float32Array(16), px, car.y + slot.y - 0.04, pz, car.pitch, car.yaw + slot.rot, car.roll);
        opaque.push({ mesh: paxSeatedMeshes[p.paletteIdx], model: mPax, isVehicle: true });
      });

      // Transparent Angkot Ground Contact Shadow & Reflective Cabin Glass
      const mShadow = mat4FromTRS(new Float32Array(16), car.x, car.y + 0.004, car.z, 0, car.yaw, 0);
      trans.push({ mesh: angkotMeshes.contactQuad, model: mShadow, tex: shadowTex, doubleSided: true });
      trans.push({ mesh: angkotMeshes.glass, model: mBody, doubleSided: true });

      // 3. Route Halte Shelters, Waiting Passengers, Target Beacon, & GPS Chevrons
      if (routeData) {
        routeData.stops.forEach((st, idx) => {
          const mHalte = mat4FromTRS(new Float32Array(16), st.halteX, 0.16, st.halteZ, 0, st.yaw, 0);
          opaque.push({ mesh: city.halteMesh, model: mHalte });
          shadowCasters.push({ mesh: city.halteMesh, model: mHalte });

          // Waiting Passengers grounded cleanly on sidewalk at halte!
          const waiters = stopWaiters[idx] || [];
          waiters.forEach((w, wi) => {
            const wx = st.halteX - st.dirX * (1.2 - wi * 0.9) - st.dirZ * 0.7;
            const wz = st.halteZ - st.dirZ * (1.2 - wi * 0.9) + st.dirX * 0.7;
            const waveBob = Math.sin(totalTime * 4.0 + wi * 1.5) * 0.03;
            const mW = mat4FromTRS(new Float32Array(16), wx, 0.16 + waveBob, wz, 0, st.yaw - Math.PI * 0.5, 0);
            opaque.push({ mesh: paxStandingMeshes[w.paletteIdx], model: mW });
          });

          // Glowing Ground Boarding Beacon at Target Stop
          if (idx === targetStopIdx) {
            const pulse = 0.88 + 0.15 * Math.sin(totalTime * 5.0);
            const mZone = mat4FromTRS(new Float32Array(16), st.x, 0.006, st.z, 0, st.yaw, 0, pulse, 1, pulse);
            opaque.push({ mesh: city.zoneMesh, model: mZone });
          }
        });

        // 3D Glowing GPS Navigation Chevrons along active route path!
        const pts = routeData.pathPoints;
        for (let i = 0; i < pts.length - 1; i++) {
          const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
          const segLen = Math.hypot(bx - ax, bz - az);
          const segYaw = Math.atan2(bx - ax, bz - az);
          const steps = Math.max(1, Math.floor(segLen / 34));
          for (let s = 1; s < steps; s++) {
            const t = s / steps;
            const cx = lerp(ax, bx, t), cz = lerp(az, bz, t);
            if (Math.hypot(cx - car.x, cz - car.z) > 220) continue;
            const mChev = mat4FromTRS(new Float32Array(16), cx, 0.008, cz, 0, segYaw, 0);
            opaque.push({ mesh: city.chevMesh, model: mChev });
          }
        }
      }

      // 4. AI Jakarta Traffic Vehicles (Grounded at y=0.000 + Contact Shadows!)
      for (let i = 0; i < traffic.length; i++) {
        const tv = traffic[i];
        if (Math.hypot(tv.x - car.x, tv.z - car.z) > 360) continue;
        const mT = mat4FromTRS(new Float32Array(16), tv.x, 0.0, tv.z, 0, tv.yaw, 0);
        const mesh = trafficMeshes[tv.type];
        opaque.push({ mesh, model: mT, isVehicle: true });
        shadowCasters.push({ mesh, model: mT });
        const sScale = tv.type === 'busTJ' ? 1.55 : (tv.type === 'ojol' ? 0.45 : 0.95);
        const mTS = mat4FromTRS(new Float32Array(16), tv.x, 0.004, tv.z, 0, tv.yaw, 0, sScale, 1, sScale * 1.1);
        trans.push({ mesh: angkotMeshes.contactQuad, model: mTS, tex: shadowTex, doubleSided: true });
      }

      // 5. Exhaust Smoke Particles
      for (let i = 0; i < exhaustParticles.length; i++) {
        const p = exhaustParticles[i];
        const frac = p.life / p.maxLife;
        const sc = 0.35 + frac * 1.45;
        const mP = mat4FromTRS(new Float32Array(16), p.x, p.y, p.z, frac * 2, frac * 3, 0, sc, sc, sc);
        trans.push({ mesh: puffMesh, model: mP });
      }

      // Headlights & Cabin Dome Light World Positions
      const headPower = car.headlights ? (timeIdx === 3 ? 3.4 : 0.12) : 0.0;
      const headPosL = [car.x + rx * 0.60 + fx * 2.06, car.y + 0.76, car.z + rz * 0.60 + fz * 2.06];
      const headPosR = [car.x - rx * 0.60 + fx * 2.06, car.y + 0.76, car.z - rz * 0.60 + fz * 2.06];
      const headDir  = [fx, -0.14, fz];
      const cabinPos = [car.x - fx * 0.15, car.y + 1.62, car.z - fz * 0.15];
      const cabinPower = car.cabinLight ? (timeIdx === 3 ? 1.85 : 0.85) : 0.0;

      renderer.render({
        time: totalTime,
        camPos,
        camTarget,
        fov: camMode === 2 ? 1.12 : 0.92,
        timeIdx,
        qualitySSAO,
        drawCallsOpaque: opaque,
        drawCallsTransparent: trans,
        shadowCasters,
        headPosL, headPosR, headDir, headPower, cabinPos, cabinPower,
        focusTarget: [car.x, car.y, car.z]
      });

      requestAnimationFrame(renderFrame);
    }

    requestAnimationFrame(renderFrame);
  }

  return { startApp };
})();
