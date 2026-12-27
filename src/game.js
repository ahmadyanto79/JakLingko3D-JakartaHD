// Main Simulation Loop: Physics, Grounded Wheels, Non-Teleporting Boarding, Warga Crowd, Macet vs Lancar AI Traffic, & HUD
window.GAME = (() => {
  const { clamp, lerp, mat4FromTRS } = window.M3D;
  const { buildJakartaWorld, buildRouteStops, buildReturnRouteStops, getGroundHeight, isRoadCongested, GRID } = window.CITY;
  const { buildAngkotMeshes, disposeAngkotMeshes, buildTrafficMeshes } = window.ANGKOT;
  const { buildCharacterLibrary, SKIN_TONES, OUTFIT_PRESETS, UMBRELLA_COLORS } = window.CHARACTERS;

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

    // Build World, Realistic Characters & Vehicles
    const city = buildJakartaWorld(gl);
    let angkotMeshes = buildAngkotMeshes(gl, wearMode);
    const trafficMeshes = buildTrafficMeshes(gl);
    const charLib = buildCharacterLibrary(gl);

    // Exhaust Smoke & Wet Tire Mist Mesh
    const puffMb = new window.MESHES.MeshBuilder();
    puffMb.addBox(0, 0, 0, 0.34, 0.34, 0.34, [0.82, 0.84, 0.86], { matType: 7, bumpScale: 0.44 });
    const puffMesh = puffMb.build(gl);

    const SEAT_SLOTS = [
      { x: -0.48, y: 0.65, z:  0.42, rot:  Math.PI * 0.5 },
      { x: -0.48, y: 0.65, z: -0.10, rot:  Math.PI * 0.5 },
      { x: -0.48, y: 0.65, z: -0.62, rot:  Math.PI * 0.5 },
      { x: -0.48, y: 0.65, z: -1.14, rot:  Math.PI * 0.5 },
      { x: -0.48, y: 0.65, z: -1.56, rot:  Math.PI * 0.5 },
      { x:  0.48, y: 0.65, z: -0.92, rot: -Math.PI * 0.5 },
      { x:  0.48, y: 0.65, z: -1.42, rot: -Math.PI * 0.5 },
      { x:  0.44, y: 0.66, z:  1.16, rot:  0.0 },
      { x:  0.00, y: 0.63, z: -1.60, rot:  0.0 }
    ];

    const PAX_NAMES = [
      'Ibu Sari', 'Mas Budi', 'Mbak Dewi', 'Pak Joko', 'Teh Rina', 'Bang Andre',
      'Kak Nia', 'Pak Hendra', 'Dek Fajar', 'Ibu Ani', 'Mas Rizky', 'Bu Maya',
      'Mas Dimas', 'Mbak Putri', 'Pak RT Wahyu', 'Teh Lilis'
    ];

    function makeAppearance(seed) {
      const idx = Math.abs(seed);
      const preset = OUTFIT_PRESETS[idx % OUTFIT_PRESETS.length];
      const skinCol = SKIN_TONES[Math.abs(seed * 5 + 1) % SKIN_TONES.length];
      return {
        outfitType: preset.outfitType,
        headType: preset.headType,
        shirtCol: preset.shirt,
        pantsCol: preset.pants,
        hairCol: preset.hair,
        skinCol,
        hasBag: (idx % 3) === 0,
        scale: 0.94 + ((idx * 17) % 12) * 0.01,
        umbColor: UMBRELLA_COLORS[idx % UMBRELLA_COLORS.length],
        umbDelay: 0.4 + ((idx * 19) % 36) * 0.1,
        umbEquip: 0,
        umbRaise: 0,
        umbOpen: 0,
        umbReact: 0
      };
    }

    // Core Game State
    let gameStarted = false;
    let activeRouteIdx = 0;
    let activeRoute = window.JAKLINGKO_ROUTES[0];
    let routeData = null;
    let targetStopIdx = 0;

    const car = {
      x: 0, y: 0, z: 0, yaw: 0,
      speed: 0, steer: 0, wheelSpin: 0,
      rpm: 820, gear: 1,
      pitch: 0, roll: 0,
      doorOpen: false, doorSlide: 0,
      headlights: true, cabinLight: true,
      seinL: false, seinR: false,
      braking: false, horn: false
    };

    const stats = {
      money: 0,
      tripsCompleted: 0,
      passengersCarried: 0,
      onboard: []
    };

    let stopWaiters = [];
    let transfers = [];
    let leavingWarga = [];
    let transferCD = 0;
    let stopFinishDelay = 0;

    // Camera state
    let camMode = 0;
    let camPos = [0, 4, -10];
    let camTarget = [0, 1.2, 0];
    let orbitYaw = 0.65;
    let orbitPitch = 0.24;
    let orbitDist = 7.4;

    // Automatic Time-of-Day (Pagi -> Siang -> Sore -> Malam) & Rain/Wetness Cycle
    let clockHour = 7.35;       // Begins at crisp 07:21 Pagi Jakarta
    let autoTime = true;
    let weatherMode = 'auto';   // 'auto' | 'dry' | 'rain'
    let isRaining = false;
    let rainPhaseTimer = 26.0;  // 26s sunny morning first, then tropical rain kicks in automatically!
    let rainLevel = 0.0;
    let wetness = 0.0;
    let wiperPhase = 0.0;
    let wiperAngle = 1.42;      // Horizontal parked rest along bottom windshield frame
    let lastAutoLights = false;
    let qualitySSAO = true;
    let exhaustParticles = [];
    let exhaustSpawnT = 0;
    let spraySpawnT = 0;
    let blinkTimer = 0;
    let blinkOn = false;
    let toastTimer = 0;
    let trafficHornCD = 0;

    function updateUmbrella(p, dt, wantOpen, speedMult = 1.0) {
      if (wantOpen) {
        p.umbReact = Math.min(p.umbDelay + 1.0, (p.umbReact || 0) + dt * speedMult);
        if (p.umbReact < p.umbDelay) return;
        if (p.umbEquip < 1.0) p.umbEquip = Math.min(1.0, p.umbEquip + dt * 2.1 * speedMult);
        else if (p.umbRaise < 1.0) p.umbRaise = Math.min(1.0, p.umbRaise + dt * 1.55 * speedMult);
        else if (p.umbOpen < 1.0) p.umbOpen = Math.min(1.0, p.umbOpen + dt * 1.75 * speedMult);
      } else {
        p.umbReact = Math.max(0.0, (p.umbReact || 0) - dt * speedMult);
        if (p.umbReact > p.umbDelay * 0.55 && speedMult < 1.5) return;
        if (p.umbOpen > 0.0) p.umbOpen = Math.max(0.0, p.umbOpen - dt * 1.75 * speedMult);
        else if (p.umbRaise > 0.0) p.umbRaise = Math.max(0.0, p.umbRaise - dt * 1.55 * speedMult);
        else if (p.umbEquip > 0.0) p.umbEquip = Math.max(0.0, p.umbEquip - dt * 2.1 * speedMult);
      }
    }

    // === POPULATE REALISTIC JAKARTA PEDESTRIANS ("PADATI WARGA") ===
    const crowdWarga = [];
    function initWargaCrowd() {
      crowdWarga.length = 0;
      const loops = city.sidewalkLoops;
      for (let i = 0; i < 48; i++) {
        const lp = loops[i % loops.length];
        const edgeSide = i % 4;
        const t = ((i * 37) % 100) / 100;
        let wx = lp.x0, wz = lp.z0;
        if (edgeSide === 0) { wx = lerp(lp.x0, lp.x1, t); wz = lp.z0; }
        else if (edgeSide === 1) { wx = lp.x1; wz = lerp(lp.z0, lp.z1, t); }
        else if (edgeSide === 2) { wx = lerp(lp.x1, lp.x0, t); wz = lp.z1; }
        else { wx = lp.x0; wz = lerp(lp.z1, lp.z0, t); }
        crowdWarga.push({
          kind: 'walk',
          loop: lp,
          edgeSide,
          dirSign: (i % 2 === 0) ? 1 : -1,
          x: wx, y: 0.16, z: wz,
          yaw: 0,
          speed: 1.15 + (i % 5) * 0.12,
          phase: (i * 1.7) % 6.28,
          ...makeAppearance(i * 7 + 3)
        });
      }
      const pkl = city.pklSpots;
      for (let i = 0; i < Math.min(24, pkl.length); i++) {
        const sp = pkl[(i * 7) % pkl.length];
        const ox = sp.dirX !== 0 ? sp.dirX * (i % 2 === 0 ? 1.45 : -1.1) : ((i % 3) - 1) * 0.9;
        const oz = sp.dirZ !== 0 ? sp.dirZ * (i % 2 === 0 ? 1.45 : -1.1) : ((i % 3) - 1) * 0.9;
        crowdWarga.push({
          kind: 'idle',
          x: sp.x + ox, y: 0.16, z: sp.z + oz,
          yaw: Math.atan2(-ox, -oz),
          speed: 0,
          phase: i * 1.3,
          ...makeAppearance(i * 11 + 5)
        });
      }
    }
    initWargaCrowd();

    // === POPULATE DENSE JAKARTA TRAFFIC ("PADATI KENDARAAN: MACET vs LANCAR") ===
    const CAR_PAINTS = [
      [0.78, 0.80, 0.84], // Silver Metallic (Avanza/Innova)
      [0.92, 0.93, 0.95], // Pearl White
      [0.14, 0.15, 0.18], // Onyx Black
      [0.24, 0.27, 0.31], // Gunmetal Grey
      [0.64, 0.12, 0.14], // Burgundy Maroon
      [0.08, 0.38, 0.78], // Bluebird Taxi Blue
      [0.16, 0.28, 0.42], // Midnight Blue
      [0.72, 0.64, 0.50]  // Champagne Gold
    ];
    const MOTOR_PAINTS = [
      [0.16, 0.17, 0.20], // Matte Black
      [0.74, 0.14, 0.16], // Beat Red
      [0.88, 0.90, 0.93], // White Pearl
      [0.12, 0.32, 0.64], // Vario Blue
      [0.22, 0.46, 0.34]  // Green
    ];
    const TRAFFIC_POOL = [
      'mpv', 'mpv', 'sedan', 'motorOjol', 'suv', 'motorMatik', 'mpv', 'sedan',
      'motorOjolBonceng', 'jaklingkoAI', 'pickup', 'motorOjol', 'suv', 'busTJ'
    ];

    const traffic = [];
    function vehicleSpec(type) {
      if (type === 'busTJ') return { halfL: 4.3, radius: 1.5, isMotor: false };
      if (type.startsWith('motor')) return { halfL: 0.95, radius: 0.45, isMotor: true };
      return { halfL: 2.25, radius: 1.05, isMotor: false };
    }

    function initTraffic() {
      traffic.length = 0;
      const laneSeeds = [];
      for (let gIdx = 0; gIdx < GRID.length; gIdx++) {
        for (let dir of [1, -1]) {
          laneSeeds.push({ horiz: true, gridIdx: gIdx, dir });
          laneSeeds.push({ horiz: false, gridIdx: gIdx, dir });
        }
      }
      // 84 vehicles total: jam-packed in MACET lanes (5-6 per lane!) & spaced nicely in LANCAR lanes!
      let vid = 0;
      for (let l = 0; l < laneSeeds.length; l++) {
        const { horiz, gridIdx, dir } = laneSeeds[l];
        const congestedLane = isRoadCongested(horiz, gridIdx, 0);
        const countInLane = congestedLane ? 6 : 3;
        for (let c = 0; c < countInLane; c++) {
          const type = TRAFFIC_POOL[(vid * 5 + c * 3) % TRAFFIC_POOL.length];
          const spec = vehicleSpec(type);
          // Place macet vehicles tightly queued near central intersections; lancar vehicles well-spread!
          let posAlong;
          if (congestedLane) {
            posAlong = -195 + c * (spec.isMotor ? 24 : 32) + ((l % 3) - 1) * 35;
          } else {
            posAlong = -390 + c * 260 + ((l * 47) % 120);
          }
          const gLine = GRID[gridIdx];
          // Motors filter closer to gutter or center seam (selap-selip!)
          const laneOffset = spec.isMotor ? (c % 2 === 0 ? 2.3 : 6.1) : 4.2;
          const x = horiz ? posAlong : (gLine + dir * laneOffset);
          const z = horiz ? (gLine - dir * laneOffset) : posAlong;
          const yaw = horiz ? (dir > 0 ? Math.PI * 0.5 : -Math.PI * 0.5) : (dir > 0 ? 0 : Math.PI);
          const baseSpeed = spec.isMotor ? 13.5 + (vid % 4) * 1.1 : (type === 'busTJ' ? 10.5 : 12.2 + (vid % 5) * 1.1);
          const paint = spec.isMotor
            ? MOTOR_PAINTS[vid % MOTOR_PAINTS.length]
            : CAR_PAINTS[vid % CAR_PAINTS.length];
          traffic.push({
            id: vid++, type, x, z, yaw, horiz, gridIdx, dir, posAlong,
            laneOffset, halfL: spec.halfL, radius: spec.radius, isMotor: spec.isMotor,
            speed: baseSpeed * (congestedLane ? 0.35 : 0.9),
            baseSpeed,
            braking: false,
            paint
          });
        }
      }
    }
    initTraffic();

    function showToast(msg, sub = '') {
      const el = document.getElementById('toast');
      el.innerHTML = `<div class="toast-title">${msg}</div>${sub ? `<div class="toast-sub">${sub}</div>` : ''}`;
      el.classList.add('show');
      toastTimer = 3.2;
    }

    function populateWaitersForStops(stops, routeSeed = 0) {
      return stops.map((st, sIdx) => {
        if (sIdx === stops.length - 1) return [];
        const count = 2 + Math.floor(Math.random() * 3);
        const list = [];
        for (let k = 0; k < count; k++) {
          const destIdx = Math.min(stops.length - 1, sIdx + 1 + Math.floor(Math.random() * (stops.length - 1 - sIdx)));
          const seed = sIdx * 13 + k * 7 + routeSeed;
          list.push({
            name: PAX_NAMES[Math.abs(seed) % PAX_NAMES.length],
            destIdx,
            waitSlot: k,
            ...makeAppearance(seed)
          });
        }
        return list;
      });
    }

    function getWaiterWorldPos(st, slotIdx) {
      const offAlong = 1.1 - slotIdx * 0.85;
      // Stand right in front of the open Halte bench (-X local side = toward road!)
      const leftX = st.dirZ, leftZ = -st.dirX;
      return {
        x: st.halteX - st.dirX * offAlong - leftX * 0.95,
        y: 0.22,
        z: st.halteZ - st.dirZ * offAlong - leftZ * 0.95,
        yaw: st.yaw - Math.PI * 0.5
      };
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
      transfers = [];
      leavingWarga = [];
      targetStopIdx = 0;
      stopWaiters = populateWaitersForStops(routeData.stops, idx);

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

    function formatClock(h) {
      const h24 = ((h % 24) + 24) % 24;
      const hh = Math.floor(h24);
      const mm = Math.floor((h24 - hh) * 60);
      return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
    }

    function cycleTime() {
      const h24 = ((clockHour % 24) + 24) % 24;
      let target = 7.25;
      if (h24 >= 5.0 && h24 < 10.0) target = 12.25;
      else if (h24 >= 10.0 && h24 < 15.0) target = 16.5;
      else if (h24 >= 15.0 && h24 < 18.5) target = 20.5;
      else target = 7.25;
      clockHour = target;
      const name = renderer.getPeriodName(clockHour);
      showToast(`Waktu Jakarta: ${name} (${formatClock(clockHour)})`);
    }

    function toggleWeatherMode() {
      if (weatherMode === 'auto') weatherMode = 'rain';
      else if (weatherMode === 'rain') weatherMode = 'dry';
      else weatherMode = 'auto';
      const selW = document.getElementById('selWeather');
      if (selW) selW.value = weatherMode;
      if (weatherMode === 'rain') { isRaining = true; showToast('Cuaca: Hujan Deras'); }
      else if (weatherMode === 'dry') { isRaining = false; showToast('Cuaca: Cerah Kering'); }
      else { showToast('Cuaca: Otomatis (Hujan & Cerah)'); }
    }

    function updateCamLabel() {
      const names = ['Chase', 'Showcase', 'Kokpit', 'Orbit'];
      document.getElementById('btnCam').textContent = `📷 ${names[camMode]}`;
    }

    function toggleModal(id) {
      const m = document.getElementById(id);
      const isOpen = m.classList.contains('open');
      document.querySelectorAll('.modal-panel').forEach(el => el.classList.remove('open'));
      if (!isOpen) m.classList.add('open');
    }

    const isTouchDevice = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0) || window.matchMedia('(pointer: coarse)').matches;

    function getViewportSize() {
      const vv = window.visualViewport;
      return {
        w: Math.max(320, Math.round(vv ? vv.width : window.innerWidth)),
        h: Math.max(240, Math.round(vv ? vv.height : window.innerHeight))
      };
    }

    function checkOrientationGuard() {
      const rp = document.getElementById('rotatePrompt');
      if (!rp) return;
      const vp = getViewportSize();
      const isPortraitMobile = isTouchDevice && vp.h > vp.w;
      rp.classList.toggle('show', isPortraitMobile);
    }

    async function lockLandscapeMode() {
      try {
        if (isTouchDevice && document.documentElement.requestFullscreen && !document.fullscreenElement) {
          await document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
        }
        if (screen.orientation && screen.orientation.lock) {
          await screen.orientation.lock('landscape').catch(() => {});
        }
      } catch (_) {}
      setTimeout(onResize, 80);
    }

    function onResize() {
      const vp = getViewportSize();
      const dpr = Math.min(window.devicePixelRatio || 1, 1.35);
      canvas.width = Math.floor(vp.w * dpr);
      canvas.height = Math.floor(vp.h * dpr);
      renderer.resize(canvas.width, canvas.height);
      checkOrientationGuard();
    }
    window.addEventListener('resize', onResize);
    if (window.visualViewport) window.visualViewport.addEventListener('resize', onResize);
    document.addEventListener('fullscreenchange', () => setTimeout(onResize, 80));
    window.addEventListener('orientationchange', () => setTimeout(onResize, 150));
    onResize();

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
    const btnWeatherEl = document.getElementById('btnWeather');
    if (btnWeatherEl) btnWeatherEl.onclick = toggleWeatherMode;
    document.getElementById('btnDoor').onclick = () => { window.AUDIO.init(); toggleDoor(); };
    document.getElementById('btnLights').onclick = () => { car.headlights = !car.headlights; };
    document.querySelectorAll('.close-modal').forEach(b => b.onclick = () => {
      document.querySelectorAll('.modal-panel').forEach(el => el.classList.remove('open'));
    });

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
      const oldTex = liveryTex;
      liveryTex = window.TEX.createAngkotLivery(gl, liveryStyle);
      if (oldTex) gl.deleteTexture(oldTex);
    };
    document.getElementById('selWear').onchange = e => {
      wearMode = e.target.value;
      const oldMeshes = angkotMeshes;
      angkotMeshes = buildAngkotMeshes(gl, wearMode);
      disposeAngkotMeshes(gl, oldMeshes);
    };
    const selWeather = document.getElementById('selWeather');
    if (selWeather) {
      selWeather.onchange = e => {
        weatherMode = e.target.value;
        if (weatherMode === 'rain') isRaining = true;
        else if (weatherMode === 'dry') isRaining = false;
      };
    }
    const chkAutoTime = document.getElementById('chkAutoTime');
    if (chkAutoTime) chkAutoTime.onchange = e => { autoTime = e.target.checked; };
    document.getElementById('chkSSAO').onchange = e => {
      qualitySSAO = e.target.checked;
    };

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
      document.getElementById('hudRouteCode').textContent = activeRoute.code + (routeData?.isReturn ? ' (PP)' : '');
      document.getElementById('hudRouteName').textContent = activeRoute.name;
      const st = routeData.stops[targetStopIdx];
      document.getElementById('hudNextStop').textContent = st ? st.name : 'Terminal Tujuan';
    }

    // Intersection Traffic Light State (18s Cycle)
    function getIntersectionSignal(inter, isHoriz) {
      const cyc = (totalTime + inter.phaseOffset) % 18.0;
      if (isHoriz) {
        if (cyc < 9.0) return 'red';
        if (cyc < 16.5) return 'green';
        return 'amber';
      } else {
        if (cyc < 7.5) return 'green';
        if (cyc < 9.0) return 'amber';
        return 'red';
      }
    }

    function getNearestRoadStatus(x, z) {
      let bestDist = 999, bestHoriz = false, bestIdx = 2, bestPos = x;
      for (let i = 0; i < GRID.length; i++) {
        const dz = Math.abs(z - GRID[i]);
        if (dz < bestDist) { bestDist = dz; bestHoriz = true; bestIdx = i; bestPos = x; }
        const dx = Math.abs(x - GRID[i]);
        if (dx < bestDist) { bestDist = dx; bestHoriz = false; bestIdx = i; bestPos = z; }
      }
      return isRoadCongested(bestHoriz, bestIdx, bestPos);
    }

    // Local Vehicle Space -> World Conversion
    function carLocalToWorld(lx, ly, lz) {
      const fx = Math.sin(car.yaw), fz = Math.cos(car.yaw);
      const rx = Math.cos(car.yaw), rz = -Math.sin(car.yaw);
      return {
        x: car.x + rx * lx + fx * lz,
        y: car.y + ly,
        z: car.z + rz * lx + fz * lz
      };
    }

    // Compute smooth pose for an animated boarding/alighting passenger (NO TELEPORT!)
    function evalTransferPose(tr) {
      const t = clamp(tr.t, 0, 1);
      const slot = SEAT_SLOTS[tr.seatIdx] || SEAT_SLOTS[0];
      const st = tr.stop;
      const fx = Math.sin(car.yaw), fz = Math.cos(car.yaw);

      const pSeat = carLocalToWorld(slot.x, slot.y - 0.04, slot.z);
      const pAisleSeat = carLocalToWorld(0.05, 0.36, slot.z);
      const pDoorIn = carLocalToWorld(0.48, 0.36, 0.52);
      const pDoorOut = carLocalToWorld(1.22, 0.05, 0.52);
      const pWait = getWaiterWorldPos(st, tr.waitSlot || 0);

      let x, y, z, yaw, sitFactor = 0, walkAmp = 0;
      const phase = tr.t * 14.0;

      if (tr.type === 'board') {
        if (t < 0.38) {
          const k = t / 0.38;
          x = lerp(pWait.x, pDoorOut.x, k);
          y = lerp(pWait.y, pDoorOut.y, k);
          z = lerp(pWait.z, pDoorOut.z, k);
          yaw = Math.atan2(pDoorOut.x - pWait.x, pDoorOut.z - pWait.z);
          walkAmp = 1.0;
        } else if (t < 0.58) {
          const k = (t - 0.38) / 0.20;
          x = lerp(pDoorOut.x, pDoorIn.x, k);
          y = lerp(pDoorOut.y, pDoorIn.y, k);
          z = lerp(pDoorOut.z, pDoorIn.z, k);
          yaw = Math.atan2(pDoorIn.x - pDoorOut.x, pDoorIn.z - pDoorOut.z);
          walkAmp = 0.75;
        } else if (t < 0.82) {
          const k = (t - 0.58) / 0.24;
          x = lerp(pDoorIn.x, pAisleSeat.x, k);
          y = lerp(pDoorIn.y, pAisleSeat.y, k);
          z = lerp(pDoorIn.z, pAisleSeat.z, k);
          yaw = Math.atan2(pAisleSeat.x - pDoorIn.x, pAisleSeat.z - pDoorIn.z);
          walkAmp = 0.85;
        } else {
          const k = (t - 0.82) / 0.18;
          x = lerp(pAisleSeat.x, pSeat.x, k);
          y = lerp(0.36, pSeat.y, k);
          z = lerp(pAisleSeat.z, pSeat.z, k);
          yaw = car.yaw + slot.rot;
          sitFactor = k;
          walkAmp = (1 - k) * 0.3;
        }
      } else {
        // Alighting smoothly!
        if (t < 0.20) {
          const k = t / 0.20;
          x = lerp(pSeat.x, pAisleSeat.x, k);
          y = lerp(pSeat.y, 0.36, k);
          z = lerp(pSeat.z, pAisleSeat.z, k);
          yaw = Math.atan2(pDoorIn.x - pAisleSeat.x, pDoorIn.z - pAisleSeat.z);
          sitFactor = 1.0 - k;
          walkAmp = k * 0.35;
        } else if (t < 0.50) {
          const k = (t - 0.20) / 0.30;
          x = lerp(pAisleSeat.x, pDoorIn.x, k);
          y = lerp(pAisleSeat.y, pDoorIn.y, k);
          z = lerp(pAisleSeat.z, pDoorIn.z, k);
          yaw = Math.atan2(pDoorIn.x - pAisleSeat.x, pDoorIn.z - pAisleSeat.z);
          walkAmp = 0.85;
        } else if (t < 0.72) {
          const k = (t - 0.50) / 0.22;
          x = lerp(pDoorIn.x, pDoorOut.x, k);
          y = lerp(pDoorIn.y, pDoorOut.y, k);
          z = lerp(pDoorIn.z, pDoorOut.z, k);
          yaw = Math.atan2(pDoorOut.x - pDoorIn.x, pDoorOut.z - pDoorIn.z);
          walkAmp = 0.75;
        } else {
          const k = (t - 0.72) / 0.28;
          x = lerp(pDoorOut.x, pWait.x, k);
          y = lerp(pDoorOut.y, pWait.y, k);
          z = lerp(pDoorOut.z, pWait.z, k);
          yaw = Math.atan2(pWait.x - pDoorOut.x, pWait.z - pDoorOut.z);
          walkAmp = 1.0;
        }
      }
      if (!Number.isFinite(yaw)) yaw = car.yaw;
      return { x, y, z, yaw, sitFactor, walkAmp, walkPhase: phase };
    }

    // === SIMULATION UPDATE ===
    let lastTime = performance.now();
    let totalTime = 0;

    function updateSimulation(dt) {
      totalTime += dt;
      trafficHornCD = Math.max(0, trafficHornCD - dt);
      if (toastTimer > 0) {
        toastTimer -= dt;
        if (toastTimer <= 0) document.getElementById('toast').classList.remove('show');
      }

      // 1. Automatic Time-of-Day Progression (Pagi -> Siang -> Sore -> Malam)
      if (autoTime) {
        const isDeepNight = clockHour >= 21.0 || clockHour < 4.5;
        const speedHrPerSec = isDeepNight ? 0.14 : 0.085; // ~3.8 min full 24h cycle; brisker deep midnight
        clockHour = (clockHour + dt * speedHrPerSec) % 24.0;
      }

      // 2. Automatic Weather Cycle (Cerah <-> Hujan Deras + Realistic Ground Wetness Drying)
      if (weatherMode === 'auto') {
        rainPhaseTimer -= dt;
        if (rainPhaseTimer <= 0) {
          isRaining = !isRaining;
          rainPhaseTimer = isRaining ? (36.0 + Math.random() * 18.0) : (40.0 + Math.random() * 20.0);
          if (gameStarted) {
            showToast(isRaining ? '🌧 Hujan Turun di Jakarta!' : '🌤 Hujan Mulai Reda',
              isRaining ? 'Waspada jalan basah & aktifkan wiper' : 'Aspal berangsur kering kembali');
          }
        }
      } else {
        isRaining = (weatherMode === 'rain');
      }

      const targetRain = isRaining ? 1.0 : 0.0;
      rainLevel = lerp(rainLevel, targetRain, Math.min(1, dt * (isRaining ? 0.24 : 0.30)));
      if (isRaining && rainLevel > 0.12) {
        wetness = Math.min(1.0, wetness + dt * 0.16 * Math.max(0.35, rainLevel));
      } else if (rainLevel < 0.12) {
        wetness = Math.max(0.0, wetness - dt * 0.042); // Roads stay glistening wet longer after rain stops!
      }

      // Automatic Headlight Assist when Dusk/Malam or Hujan
      const curNight = renderer.evalAtmosphere(clockHour, rainLevel).nightFactor;
      const shouldLights = (curNight > 0.36 || rainLevel > 0.38);
      if (shouldLights && !lastAutoLights) car.headlights = true;
      lastAutoLights = shouldLights;

      // Windshield Wiper Sweep Animation
      if (rainLevel > 0.08) {
        wiperPhase += dt * (2.6 + rainLevel * 1.4);
        const sweep = 0.5 - 0.5 * Math.cos(wiperPhase);
        wiperAngle = lerp(1.42, 0.22, sweep);
      } else {
        wiperAngle = lerp(wiperAngle, 1.42, Math.min(1, dt * 4.5));
      }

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
        if (keys['a'] || keys['arrowleft'] || touchState.left) steerIn += 1;
        if (keys['d'] || keys['arrowright'] || touchState.right) steerIn -= 1;
        const hornKey = Boolean(keys[' '] || keys['k'] || car.horn);
        window.AUDIO.setHorn(hornKey);
      } else {
        window.AUDIO.setHorn(false);
      }

      // Hold gently if passenger is actively stepping through the door!
      const doorwayBusy = transfers.some(tr => tr.t > 0.34 && tr.t < 0.78);
      if (doorwayBusy && throttle > 0) {
        throttle = 0;
        brake = 1;
        if (toastTimer <= 0.1) showToast('Tunggu Sebentar', 'Penumpang sedang melangkah naik/turun...');
      }

      const maxSpeedFwd = 22.5;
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
        accel = -car.speed * 0.65;
        if (Math.abs(car.speed) < 0.08 && throttle === 0 && brake === 0) car.speed = 0;
      }

      const prevSpeed = car.speed;
      car.speed = clamp(car.speed + accel * dt, maxSpeedRev, maxSpeedFwd);
      const speedKmh = Math.abs(car.speed) * 3.6;

      if (car.speed < -0.2) car.gear = 'R';
      else if (speedKmh < 1.2 && throttle === 0) car.gear = 'N';
      else {
        const gearThresholds = [0, 16, 32, 49, 66, 95];
        let g = 1;
        for (let i = 1; i <= 5; i++) if (speedKmh >= gearThresholds[i - 1]) g = i;
        car.gear = g;
      }
      const gearMin = [0, 0, 14, 28, 44, 60];
      const gearSpan = [18, 18, 22, 24, 26, 30];
      const gIdx = typeof car.gear === 'number' ? car.gear : 1;
      const gearFrac = clamp((speedKmh - gearMin[gIdx - 1]) / gearSpan[gIdx - 1], 0, 1.05);
      const targetRpm = 800 + gearFrac * 4400 + throttle * 1150;
      car.rpm = lerp(car.rpm, clamp(targetRpm, 780, 6400), Math.min(1, dt * 10));

      const targetSteer = steerIn * 0.44;
      car.steer = lerp(car.steer, targetSteer, Math.min(1, dt * 9));
      const speedFactor = clamp(Math.abs(car.speed) / 4.2, 0, 1);
      const turnDir = car.speed >= 0 ? 1 : -1;
      car.yaw += car.steer * speedFactor * 2.35 * turnDir * dt;

      const fwdX = Math.sin(car.yaw), fwdZ = Math.cos(car.yaw);
      let nextX = clamp(car.x + fwdX * car.speed * dt, -480, 480);
      let nextZ = clamp(car.z + fwdZ * car.speed * dt, -480, 480);

      // 1. Building & Fence Colliders (AABB smooth slide)
      const rCar = 1.25;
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
          car.speed *= 0.82;
        }
      }
      // 2. Smooth Tree / Pole / Gerobak Circle Obstacles
      for (let i = 0; i < city.circleObs.length; i++) {
        const o = city.circleObs[i];
        const dx = nextX - o.x, dz = nextZ - o.z;
        const minR = rCar + o.r;
        const d2 = dx * dx + dz * dz;
        if (d2 < minR * minR) {
          const d = Math.sqrt(d2) || 0.001;
          const push = minR - d;
          nextX += (dx / d) * push;
          nextZ += (dz / d) * push;
          car.speed *= 0.80;
        }
      }
      // 3. Solid Player-to-AI-Traffic Collision Physics!
      for (let i = 0; i < traffic.length; i++) {
        const tv = traffic[i];
        const dx = nextX - tv.x, dz = nextZ - tv.z;
        const minD = rCar + tv.radius;
        const d2 = dx * dx + dz * dz;
        if (d2 < minD * minD) {
          const d = Math.sqrt(d2) || 0.001;
          const push = (minD - d) * 0.85;
          nextX += (dx / d) * push;
          nextZ += (dz / d) * push;
          if (Math.abs(car.speed) > 2.5 && trafficHornCD <= 0) {
            window.AUDIO.playDistantHorn();
            trafficHornCD = 1.6;
          }
          car.speed *= 0.55;
          tv.speed = Math.max(0, tv.speed * 0.35);
          tv.braking = true;
        }
      }

      car.x = nextX;
      car.z = nextZ;

      // Grounded 4-Wheel Surface Sampling
      const rightX = Math.cos(car.yaw), rightZ = -Math.sin(car.yaw);
      const hFL = getGroundHeight(car.x + rightX * 0.74 + fwdX * 1.28, car.z + rightZ * 0.74 + fwdZ * 1.28);
      const hFR = getGroundHeight(car.x - rightX * 0.74 + fwdX * 1.28, car.z - rightZ * 0.74 + fwdZ * 1.28);
      const hRL = getGroundHeight(car.x + rightX * 0.74 - fwdX * 1.28, car.z + rightZ * 0.74 - fwdZ * 1.28);
      const hRR = getGroundHeight(car.x - rightX * 0.74 - fwdX * 1.28, car.z - rightZ * 0.74 - fwdZ * 1.28);
      const avgGround = (hFL + hFR + hRL + hRR) * 0.25;
      car.y = lerp(car.y, avgGround, Math.min(1, dt * 22));

      const longAccel = (car.speed - prevSpeed) / Math.max(dt, 0.001);
      const targetPitch = clamp(-longAccel * 0.0024 + ((hRL + hRR) - (hFL + hFR)) * 0.14, -0.06, 0.06);
      const targetRoll = clamp(car.steer * car.speed * 0.0065 + ((hFR + hRR) - (hFL + hRL)) * 0.14, -0.07, 0.07);
      car.pitch = lerp(car.pitch, targetPitch, Math.min(1, dt * 9));
      car.roll = lerp(car.roll, targetRoll, Math.min(1, dt * 9));
      car.wheelSpin += (car.speed / 0.31) * dt;
      car.doorSlide = lerp(car.doorSlide, car.doorOpen ? 1.0 : 0.0, Math.min(1, dt * 6));

      // Exhaust Smoke & Wet-Road Tire Spray Particles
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
      spraySpawnT -= dt;
      if (wetness > 0.22 && Math.abs(car.speed) > 4.5 && spraySpawnT <= 0) {
        spraySpawnT = 0.06;
        const dirS = car.speed >= 0 ? -1 : 1;
        [-0.74, 0.74].forEach(wxOff => {
          const sx = car.x + rightX * wxOff - fwdX * 1.38;
          const sz = car.z + rightZ * wxOff - fwdZ * 1.38;
          exhaustParticles.push({
            x: sx, y: car.y + 0.14, z: sz,
            vx: fwdX * car.speed * dirS * 0.22 + (Math.random() - 0.5) * 0.7,
            vy: 0.38 + Math.random() * 0.45,
            vz: fwdZ * car.speed * dirS * 0.22 + (Math.random() - 0.5) * 0.7,
            life: 0, maxLife: 0.45
          });
        });
      }
      for (let i = exhaustParticles.length - 1; i >= 0; i--) {
        const p = exhaustParticles[i];
        p.life += dt;
        if (p.life >= p.maxLife) { exhaustParticles.splice(i, 1); continue; }
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        p.vx *= 0.96; p.vz *= 0.96;
      }

      // === AI TRAFFIC UPDATE (MACET vs LANCAR + SIGNALS + CAR-FOLLOWING SPACING!) ===
      // Group by lane key for exact bumper-to-bumper following!
      const laneBuckets = new Map();
      for (let i = 0; i < traffic.length; i++) {
        const tv = traffic[i];
        const key = `${tv.horiz ? 1 : 0}_${tv.gridIdx}_${tv.dir}`;
        let arr = laneBuckets.get(key);
        if (!arr) { arr = []; laneBuckets.set(key, arr); }
        arr.push(tv);
      }

      laneBuckets.forEach(arr => {
        const dir = arr[0].dir;
        const horiz = arr[0].horiz;
        const gridIdx = arr[0].gridIdx;
        // Sort front-most first along movement direction
        arr.sort((a, b) => (b.posAlong - a.posAlong) * dir);

        for (let i = 0; i < arr.length; i++) {
          const tv = arr[i];
          let targetSpd = tv.baseSpeed;
          const congested = isRoadCongested(horiz, gridIdx, tv.posAlong);

          if (congested) {
            // Jakarta MACET: slow crawling stop-and-go wave! (Ojol weaves slightly faster)
            const wave = 0.35 + 0.65 * Math.max(0, Math.sin(totalTime * 0.65 + gridIdx * 1.9 + tv.posAlong * 0.025));
            targetSpd = tv.isMotor ? (3.5 + wave * 5.2) : (1.2 + wave * 4.4);
          }

          // Check Red/Amber Traffic Light ahead!
          for (let k = 0; k < city.intersections.length; k++) {
            const inter = city.intersections[k];
            if ((horiz && inter.gz !== GRID[gridIdx]) || (!horiz && inter.gx !== GRID[gridIdx])) continue;
            const interCoord = horiz ? inter.gx : inter.gz;
            const distToCenter = (interCoord - tv.posAlong) * dir;
            if (distToCenter > 10.5 && distToCenter < 24.0) {
              const sig = getIntersectionSignal(inter, horiz);
              if (sig !== 'green') targetSpd = Math.min(targetSpd, 0.0);
            }
          }

          // Check leader AI vehicle in same lane (`no overlapping!`)
          for (let j = 0; j < arr.length; j++) {
            if (i === j) continue;
            const aheadCar = arr[j];
            // Motors only block motors on same side; cars queue cleanly behind any car ahead!
            if (tv.isMotor && !aheadCar.isMotor && Math.abs(tv.laneOffset - aheadCar.laneOffset) > 1.7) continue;
            const gapAlong = (aheadCar.posAlong - tv.posAlong) * dir;
            if (gapAlong > 0 && gapAlong < 30) {
              const minClear = tv.halfL + aheadCar.halfL + (tv.isMotor ? 2.2 : 3.2);
              if (gapAlong < minClear) {
                targetSpd = 0.0;
              } else if (gapAlong < minClear + 9.0) {
                targetSpd = Math.min(targetSpd, aheadCar.speed * clamp((gapAlong - minClear) / 9.0, 0, 1));
              }
            }
          }

          // Yield to Player Angkot ahead
          const dxP = car.x - tv.x, dzP = car.z - tv.z;
          const distP = Math.hypot(dxP, dzP);
          const fvx = Math.sin(tv.yaw), fvz = Math.cos(tv.yaw);
          const aheadP = dxP * fvx + dzP * fvz;
          if (distP < 14 && aheadP > 1.5 && Math.abs(dxP * (-fvz) + dzP * fvx) < (tv.isMotor ? 1.8 : 2.8)) {
            targetSpd = 0.0;
          }

          const wasBraking = targetSpd < tv.speed - 0.8 || targetSpd < 0.8;
          tv.braking = wasBraking;
          tv.speed = lerp(tv.speed, targetSpd, Math.min(1, dt * (targetSpd < tv.speed ? 6.0 : 2.5)));
          tv.posAlong += dir * tv.speed * dt;
          if (tv.posAlong > 475) tv.posAlong = -475;
          if (tv.posAlong < -475) tv.posAlong = 475;

          const gLine = GRID[gridIdx];
          if (horiz) { tv.x = tv.posAlong; tv.z = gLine - dir * tv.laneOffset; }
          else       { tv.x = gLine + dir * tv.laneOffset; tv.z = tv.posAlong; }
        }
      });

      // === UPDATE WARGA CROWD WALKING & ANIMATED UMBRELLAS ===
      const wantRainUmb = rainLevel > 0.24;
      for (let i = 0; i < crowdWarga.length; i++) {
        const w = crowdWarga[i];
        w.phase += dt * (w.kind === 'walk' ? w.speed * 4.2 : 1.4);
        if (w.kind === 'walk') {
          updateUmbrella(w, dt, wantRainUmb);
        }
        if (w.kind !== 'walk') continue;
        const lp = w.loop;
        const step = w.speed * dt * w.dirSign;
        if (w.edgeSide === 0) {
          w.x += step;
          w.yaw = w.dirSign > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
          if (w.x > lp.x1) { w.x = lp.x1; w.edgeSide = 1; }
          else if (w.x < lp.x0) { w.x = lp.x0; w.edgeSide = 3; }
        } else if (w.edgeSide === 1) {
          w.z += step;
          w.yaw = w.dirSign > 0 ? 0 : Math.PI;
          if (w.z > lp.z1) { w.z = lp.z1; w.edgeSide = 2; }
          else if (w.z < lp.z0) { w.z = lp.z0; w.edgeSide = 0; }
        } else if (w.edgeSide === 2) {
          w.x -= step;
          w.yaw = w.dirSign > 0 ? -Math.PI * 0.5 : Math.PI * 0.5;
          if (w.x < lp.x0) { w.x = lp.x0; w.edgeSide = 3; }
          else if (w.x > lp.x1) { w.x = lp.x1; w.edgeSide = 1; }
        } else {
          w.z -= step;
          w.yaw = w.dirSign > 0 ? Math.PI : 0;
          if (w.z < lp.z0) { w.z = lp.z0; w.edgeSide = 0; }
          else if (w.z > lp.z1) { w.z = lp.z1; w.edgeSide = 2; }
        }
      }

      // Halte Waiting Passengers also smoothly open/fold umbrellas with rain!
      for (let s = 0; s < stopWaiters.length; s++) {
        const list = stopWaiters[s];
        if (!list) continue;
        for (let k = 0; k < list.length; k++) {
          updateUmbrella(list[k], dt, wantRainUmb);
        }
      }

      for (let i = leavingWarga.length - 1; i >= 0; i--) {
        const lw = leavingWarga[i];
        lw.life -= dt;
        if (lw.life <= 0) { leavingWarga.splice(i, 1); continue; }
        lw.phase += dt * 5.2;
        lw.x += Math.sin(lw.yaw) * 1.25 * dt;
        lw.z += Math.cos(lw.yaw) * 1.25 * dt;
        updateUmbrella(lw, dt, wantRainUmb);
      }

      // === ANIMATED PASSENGER PICKUP & DROPOFF (ZERO TELEPORT!) ===
      transferCD = Math.max(0, transferCD - dt);
      for (let i = transfers.length - 1; i >= 0; i--) {
        const tr = transfers[i];
        tr.t += dt / tr.duration;
        if (tr.type === 'board') {
          // Smoothly fold & stow umbrella before ducking into Angkot cabin!
          updateUmbrella(tr.pax, dt, false, 2.4);
        } else if (tr.type === 'alight' && tr.t >= 0.72) {
          // Begin taking out umbrella once stepped clear of doorway onto rainy sidewalk
          updateUmbrella(tr.pax, dt, wantRainUmb, 1.3);
        }
        if (tr.type === 'alight' && !tr.tapped && tr.t >= 0.45) {
          tr.tapped = true;
          const earn = 4500;
          stats.money += earn;
          stats.passengersCarried++;
          window.AUDIO.playTapBeep(true);
          showToast(`Tap-Out Sukses: ${tr.pax.name}`, `Turun di ${tr.stop.name} • +Rp ${earn.toLocaleString('id-ID')}`);
        } else if (tr.type === 'board' && !tr.tapped && tr.t >= 0.52) {
          tr.tapped = true;
          window.AUDIO.playTapBeep(false);
          const destName = routeData.stops[tr.pax.destIdx]?.name || 'Terminal';
          showToast(`Tap-In Rp0: ${tr.pax.name} Naik!`, `Tujuan: ${destName}`);
        }

        if (tr.t >= 1.0) {
          transfers.splice(i, 1);
          if (tr.type === 'board') {
            stats.onboard.push({ ...tr.pax, umbEquip: 0, umbRaise: 0, umbOpen: 0, seatIdx: tr.seatIdx });
          } else {
            const pWait = getWaiterWorldPos(tr.stop, tr.waitSlot || 0);
            leavingWarga.push({
              x: pWait.x, y: 0.16, z: pWait.z,
              yaw: tr.stop.yaw + (Math.random() > 0.5 ? 0 : Math.PI),
              phase: 0, life: 12.0,
              ...tr.pax
            });
          }
        }
      }

      if (gameStarted && routeData) {
        const currStop = routeData.stops[targetStopIdx];
        const distStop = Math.hypot(car.x - currStop.x, car.z - currStop.z);

        if (distStop < 9.0 && speedKmh < 4.0) {
          if (!car.doorOpen) {
            car.doorOpen = true;
            window.AUDIO.playDoorSlide(true);
          }

          if (car.doorSlide > 0.65 && transferCD <= 0) {
            const isFinal = targetStopIdx === routeData.stops.length - 1;
            const dropIdx = stats.onboard.findIndex(p => isFinal || p.destIdx <= targetStopIdx);
            const blockingAlight = transfers.some(t => t.type === 'alight' && t.t < 0.72);
            const pendingBoards = transfers.filter(t => t.type === 'board').length;

            if (dropIdx >= 0) {
              const pax = stats.onboard.splice(dropIdx, 1)[0];
              transfers.push({
                type: 'alight', pax, seatIdx: pax.seatIdx,
                stop: currStop, waitSlot: dropIdx % 3,
                t: 0, duration: 1.85, tapped: false
              });
              transferCD = 0.55;
              stopFinishDelay = 0.45;
            } else if (!blockingAlight && stopWaiters[targetStopIdx]?.length > 0 && (stats.onboard.length + pendingBoards) < SEAT_SLOTS.length) {
              const usedSeats = new Set([
                ...stats.onboard.map(o => o.seatIdx),
                ...transfers.filter(t => t.type === 'board').map(t => t.seatIdx)
              ]);
              let freeSeat = 0;
              while (usedSeats.has(freeSeat) && freeSeat < SEAT_SLOTS.length) freeSeat++;
              if (freeSeat < SEAT_SLOTS.length) {
                const w = stopWaiters[targetStopIdx].shift();
                transfers.push({
                  type: 'board', pax: w, seatIdx: freeSeat,
                  stop: currStop, waitSlot: w.waitSlot,
                  t: 0, duration: 1.85, tapped: false
                });
                transferCD = 0.60;
                stopFinishDelay = 0.45;
              }
            } else if (transfers.length === 0) {
              stopFinishDelay -= dt;
              if (stopFinishDelay <= 0) {
                if (isFinal) {
                  stats.tripsCompleted++;
                  const bonus = 25000;
                  stats.money += bonus;
                  car.doorOpen = false;
                  window.AUDIO.playDoorSlide(false);
                  routeData = buildReturnRouteStops(routeData, activeRoute, !routeData.isReturn);
                  targetStopIdx = 0;
                  stopWaiters = populateWaitersForStops(routeData.stops, activeRouteIdx + stats.tripsCompleted * 5);
                  showToast(`🎉 Trayek ${activeRoute.code} Tuntas (+Rp 25.000)!`, `Rit Pulang dibuka → Menuju ${routeData.stops[0].name}`);
                } else {
                  targetStopIdx++;
                  car.doorOpen = false;
                  window.AUDIO.playDoorSlide(false);
                  showToast(`Lanjut ke Halte Berikutnya`, `${routeData.stops[targetStopIdx].name}`);
                }
                updateHUDStatic();
              }
            }
          }
        } else {
          if (car.doorOpen && speedKmh > 6.5 && !doorwayBusy) {
            car.doorOpen = false;
            window.AUDIO.playDoorSlide(false);
          }
        }
      }

      window.AUDIO.update(dt, car.rpm, throttle, speedKmh, car.doorOpen, car.braking, rainLevel, wetness);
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
        const dist = 6.4 + Math.min(1.6, Math.abs(car.speed) * 0.06);
        const desX = car.x - fx * dist + rx * 0.35;
        const desZ = car.z - fz * dist + rz * 0.35;
        const desY = car.y + 2.55;
        camPos[0] = lerp(camPos[0], desX, Math.min(1, dt * 8));
        camPos[1] = lerp(camPos[1], desY, Math.min(1, dt * 8));
        camPos[2] = lerp(camPos[2], desZ, Math.min(1, dt * 8));
        camTarget = [car.x + fx * 3.8, car.y + 1.15, car.z + fz * 3.8];
      } else if (camMode === 1) {
        const desX = car.x - fx * 4.8 + rx * 2.2;
        const desZ = car.z - fz * 4.8 + rz * 2.2;
        camPos[0] = lerp(camPos[0], desX, Math.min(1, dt * 9));
        camPos[1] = lerp(camPos[1], car.y + 1.55, Math.min(1, dt * 9));
        camPos[2] = lerp(camPos[2], desZ, Math.min(1, dt * 9));
        camTarget = [car.x + fx * 1.0, car.y + 0.92, car.z + fz * 1.0];
      } else if (camMode === 2) {
        // Cockpit inside right-side driver seat (ahead of headrest, clear windshield view!)
        camPos = [car.x - rx * 0.42 + fx * 1.12, car.y + 1.44, car.z - rz * 0.42 + fz * 1.12];
        camTarget = [car.x - rx * 0.42 + fx * 14.0, car.y + 1.24, car.z - rz * 0.42 + fz * 14.0];
      } else {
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

      const trafficEl = document.getElementById('hudTraffic');
      if (trafficEl) {
        const isMacet = getNearestRoadStatus(car.x, car.z);
        trafficEl.textContent = isMacet ? 'Macet' : 'Lancar';
        trafficEl.style.background = isMacet ? 'rgba(239,68,68,0.22)' : 'rgba(34,197,94,0.18)';
        trafficEl.style.color = isMacet ? '#fca5a5' : '#4ade80';
      }

      const st = routeData.stops[targetStopIdx];
      if (st) {
        const d = Math.round(Math.hypot(car.x - st.x, car.z - st.z));
        document.getElementById('hudDist').textContent = d < 9 ? 'HALTE!' : `${d}m`;
      }

      const dotsEl = document.getElementById('hudSeats');
      let dotsHtml = '';
      for (let i = 0; i < SEAT_SLOTS.length; i++) {
        const occ = stats.onboard.find(p => p.seatIdx === i);
        dotsHtml += `<span class="seat-dot ${occ ? 'occupied' : ''}" title="${occ ? occ.name : 'Kosong'}"></span>`;
      }
      dotsEl.innerHTML = dotsHtml;

      const manifestEl = document.getElementById('hudManifest');
      if (transfers.length > 0) {
        const act = transfers[0];
        manifestEl.innerHTML = `<div class="man-row"><span>🚶 ${act.pax.name}</span><span>${act.type === 'board' ? 'Naik...' : 'Turun...'}</span></div>`;
      } else if (stats.onboard.length === 0) {
        manifestEl.innerHTML = '<div class="man-empty">Kabin kosong</div>';
      } else {
        manifestEl.innerHTML = stats.onboard.slice(0, 2).map(p =>
          `<div class="man-row"><span>${p.name}</span><span>→ ${routeData.stops[p.destIdx]?.name.split('/')[0] || 'Tujuan'}</span></div>`
        ).join('') + (stats.onboard.length > 2 ? `<div class="man-more">+${stats.onboard.length - 2} lainnya</div>` : '');
      }

      const btnDoor = document.getElementById('btnDoor');
      btnDoor.textContent = car.doorOpen ? '🚪 Buka' : '🚪 Tutup';
      btnDoor.classList.toggle('active-pill', car.doorOpen);

      const period = renderer.getPeriodName(clockHour);
      const tIcon = period === 'Malam' ? '🌙' : (period === 'Sore' ? '🌇' : (period === 'Pagi' ? '🌅' : '☀'));
      const btnTimeEl = document.getElementById('btnTime');
      if (btnTimeEl) btnTimeEl.textContent = `${tIcon} ${formatClock(clockHour)} ${period}`;

      const btnWeatherEl = document.getElementById('btnWeather');
      if (btnWeatherEl) {
        if (rainLevel > 0.45) btnWeatherEl.textContent = '⛈ Hujan';
        else if (rainLevel > 0.12) btnWeatherEl.textContent = '🌦 Gerimis';
        else btnWeatherEl.textContent = weatherMode === 'auto' ? '🌤 Cerah' : '☀ Kering';
        btnWeatherEl.classList.toggle('active-pill', isRaining);
      }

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

      // Draw roads colored subtly by Jakarta Traffic regime (Red-Orange = Macet, Slate = Lancar)
      mmCtx.lineWidth = 4;
      GRID.forEach((g, gi) => {
        mmCtx.strokeStyle = isRoadCongested(false, gi, 0) ? '#7f1d1d' : '#2a3b4f';
        mmCtx.beginPath(); mmCtx.moveTo(toX(g), 0); mmCtx.lineTo(toX(g), h); mmCtx.stroke();
        mmCtx.strokeStyle = isRoadCongested(true, gi, 0) ? '#7f1d1d' : '#2a3b4f';
        mmCtx.beginPath(); mmCtx.moveTo(0, toY(g)); mmCtx.lineTo(w, toY(g)); mmCtx.stroke();
      });

      if (routeData && routeData.pathPoints) {
        mmCtx.strokeStyle = '#00d2ff';
        mmCtx.lineWidth = 2.5;
        mmCtx.beginPath();
        routeData.pathPoints.forEach(([px, pz], idx) => {
          if (idx === 0) mmCtx.moveTo(toX(px), toY(pz));
          else mmCtx.lineTo(toX(px), toY(pz));
        });
        mmCtx.stroke();

        routeData.stops.forEach((st, idx) => {
          mmCtx.fillStyle = idx === targetStopIdx ? '#fbbf24' : '#38bdf8';
          mmCtx.beginPath();
          mmCtx.arc(toX(st.x), toY(st.z), idx === targetStopIdx ? 5 : 3, 0, Math.PI * 2);
          mmCtx.fill();
        });
      }

      // AI Traffic dots
      traffic.forEach(tv => {
        mmCtx.fillStyle = tv.braking ? '#f87171' : 'rgba(200, 220, 240, 0.55)';
        mmCtx.fillRect(toX(tv.x) - 1.2, toY(tv.z) - 1.2, 2.4, 2.4);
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

    // Scratch matrices for lights & wheels
    const mPool = Array.from({ length: 16 }, () => new Float32Array(16));

    // === RENDER FRAME ===
    function renderFrame(now) {
      const rawDt = Number.isFinite(now) ? (now - lastTime) * 0.001 : 0.016;
      const dt = clamp(Number.isFinite(rawDt) && rawDt >= 0 ? rawDt : 0.016, 0.001, 0.05);
      lastTime = Number.isFinite(now) ? now : lastTime;

      updateSimulation(dt);
      charLib.beginFrame();

      const opaque = [];
      const trans = [];
      const shadowCasters = [];

      // 1. Base Roads + Spatially Culled City Block Chunks (Blazing Fast FPS!)
      opaque.push({ mesh: city.roadBaseMesh, model: null, tex: null });
      for (let i = 0; i < city.chunks.length; i++) {
        const ch = city.chunks[i];
        const distCam = Math.hypot(ch.cx - camPos[0], ch.cz - camPos[2]);
        if (distCam > 390) continue;
        opaque.push({ mesh: ch.roadMesh, model: null, tex: null });
        opaque.push({ mesh: ch.sidewalkMesh, model: null, tex: cityTex.sidewalk });
        opaque.push({ mesh: ch.skyscraperMesh, model: null, tex: cityTex.sky });
        opaque.push({ mesh: ch.wallMesh, model: null, tex: cityTex.wall });
        opaque.push({ mesh: ch.stoneMesh, model: null, tex: cityTex.stone });
        opaque.push({ mesh: ch.gentengMesh, model: null, tex: cityTex.genteng, doubleSided: true });
        opaque.push({ mesh: ch.woodMesh, model: null, tex: cityTex.wood });
        opaque.push({ mesh: ch.foliageMesh, model: null, tex: cityTex.foliage });
        opaque.push({ mesh: ch.bannerMesh, model: null, tex: warungTex, doubleSided: true });

        if (Math.hypot(ch.cx - car.x, ch.cz - car.z) < 200) {
          shadowCasters.push({ mesh: ch.skyscraperMesh, model: null });
          shadowCasters.push({ mesh: ch.wallMesh, model: null });
          shadowCasters.push({ mesh: ch.stoneMesh, model: null });
          shadowCasters.push({ mesh: ch.gentengMesh, model: null });
          shadowCasters.push({ mesh: ch.woodMesh, model: null });
          shadowCasters.push({ mesh: ch.foliageMesh, model: null });
        }
      }

      // Dynamic Intersection Signal Bulbs
      for (let i = 0; i < city.intersections.length; i++) {
        const inter = city.intersections[i];
        if (Math.hypot(inter.gx - car.x, inter.gz - car.z) > 210) continue;
        const sigNS = getIntersectionSignal(inter, false);
        const sigEW = getIntersectionSignal(inter, true);
        const meshNS = sigNS === 'green' ? city.sigGreenMesh : (sigNS === 'amber' ? city.sigAmberMesh : city.sigRedMesh);
        const meshEW = sigEW === 'green' ? city.sigGreenMesh : (sigEW === 'amber' ? city.sigAmberMesh : city.sigRedMesh);
        opaque.push({ mesh: meshNS, model: mat4FromTRS(new Float32Array(16), inter.lampNS[0], inter.lampNS[1], inter.lampNS[2], 0, 0, 0) });
        opaque.push({ mesh: meshEW, model: mat4FromTRS(new Float32Array(16), inter.lampEW[0], inter.lampEW[1], inter.lampEW[2], 0, Math.PI * 0.5, 0) });
      }

      // 2. Player JakLingko Angkot + Realistic Pramudi Driver + Animated Passengers
      const mBody = mat4FromTRS(mPool[0], car.x, car.y, car.z, car.pitch, car.yaw, car.roll);
      opaque.push({ mesh: angkotMeshes.body, model: mBody, tex: liveryTex, isVehicle: true, doubleSided: true });
      opaque.push({ mesh: angkotMeshes.trim, model: mBody, tex: null, isVehicle: true, doubleSided: true });
      opaque.push({ mesh: angkotMeshes.led, model: mBody, tex: ledBoard.tex, isVehicle: true });
      opaque.push({ mesh: angkotMeshes.plates, model: mBody, tex: plateTex, isVehicle: true });
      shadowCasters.push({ mesh: angkotMeshes.body, model: mBody });
      shadowCasters.push({ mesh: angkotMeshes.trim, model: mBody });

      const fx = Math.sin(car.yaw), fz = Math.cos(car.yaw);
      const rx = Math.cos(car.yaw), rz = -Math.sin(car.yaw);
      const slideOff = -car.doorSlide * 0.92;
      const mDoor = mat4FromTRS(mPool[1], car.x + fx * slideOff, car.y, car.z + fz * slideOff, car.pitch, car.yaw, car.roll);
      opaque.push({ mesh: angkotMeshes.door, model: mDoor, tex: liveryTex, isVehicle: true, doubleSided: true });
      shadowCasters.push({ mesh: angkotMeshes.door, model: mDoor });

      const swX = car.x - rx * 0.42 + fx * 1.48;
      const swZ = car.z - rz * 0.42 + fz * 1.48;
      const mSteer = mat4FromTRS(mPool[2], swX, car.y + 1.04, swZ, 0.42, car.yaw, car.steer * 3.8);
      opaque.push({ mesh: angkotMeshes.steer, model: mSteer, isVehicle: true });

      const wpL = carLocalToWorld(-0.52, 1.20, 1.885);
      const wpR = carLocalToWorld( 0.06, 1.20, 1.885);
      const mWipL = mat4FromTRS(mPool[8], wpL.x, wpL.y, wpL.z, car.pitch - 0.45, car.yaw, car.roll - wiperAngle);
      const mWipR = mat4FromTRS(mPool[9], wpR.x, wpR.y, wpR.z, car.pitch - 0.45, car.yaw, car.roll - wiperAngle);
      opaque.push({ mesh: angkotMeshes.wiper, model: mWipL, isVehicle: true });
      opaque.push({ mesh: angkotMeshes.wiper, model: mWipR, isVehicle: true });

      if (car.headlights) opaque.push({ mesh: angkotMeshes.headMesh, model: mBody, isVehicle: true });
      if (car.braking || car.headlights) opaque.push({ mesh: angkotMeshes.tailMesh, model: mBody, isVehicle: true });
      if (car.seinL && blinkOn) opaque.push({ mesh: angkotMeshes.seinL, model: mBody, isVehicle: true });
      if (car.seinR && blinkOn) opaque.push({ mesh: angkotMeshes.seinR, model: mBody, isVehicle: true });

      const wheelSpec = [
        [ 0.74, 1.28, car.steer], [-0.74, 1.28, car.steer],
        [ 0.74, -1.28, 0],        [-0.74, -1.28, 0]
      ];
      wheelSpec.forEach(([lx, lz, wst], wi) => {
        const wx = car.x + rx * lx + fx * lz;
        const wz = car.z + rz * lx + fz * lz;
        const wy = getGroundHeight(wx, wz) + 0.31;
        const mWheel = mat4FromTRS(mPool[3 + wi], wx, wy, wz, car.wheelSpin, car.yaw + wst, 0);
        opaque.push({ mesh: angkotMeshes.wheel, model: mWheel, isVehicle: true });
        shadowCasters.push({ mesh: angkotMeshes.wheel, model: mWheel });
      });

      // Realistic Driver Seated in Cockpit!
      const drvPos = carLocalToWorld(-0.42, 0.65, 1.16);
      charLib.renderHuman(opaque, shadowCasters, {
        x: drvPos.x, y: drvPos.y, z: drvPos.z,
        yaw: car.yaw, pitch: car.pitch, roll: car.roll,
        sitFactor: 1.0, driveSteer: car.steer,
        outfitType: 1, headType: 3,
        shirtCol: [0.36, 0.72, 0.94], pantsCol: [0.12, 0.16, 0.24],
        skinCol: SKIN_TONES[2], hairCol: [0.10, 0.08, 0.07],
        hideHead: (camMode === 2 && gameStarted),
        castShadow: false
      });

      // Realistic Seated Passengers in Cabin
      stats.onboard.forEach(p => {
        const slot = SEAT_SLOTS[p.seatIdx];
        if (!slot) return;
        const pos = carLocalToWorld(slot.x, slot.y - 0.04, slot.z);
        charLib.renderHuman(opaque, shadowCasters, {
          ...p,
          x: pos.x, y: pos.y, z: pos.z,
          yaw: car.yaw + slot.rot,
          pitch: car.pitch, roll: car.roll,
          sitFactor: 1.0,
          walkPhase: totalTime * 1.4 + p.seatIdx,
          castShadow: false
        });
      });

      // Active Animated Boarding & Alighting Passengers (Walking cleanly onto/off Angkot!)
      transfers.forEach(tr => {
        const pose = evalTransferPose(tr);
        charLib.renderHuman(opaque, shadowCasters, {
          ...tr.pax,
          x: pose.x, y: pose.y, z: pose.z,
          yaw: pose.yaw,
          sitFactor: pose.sitFactor,
          walkAmp: pose.walkAmp,
          walkPhase: pose.walkPhase,
          castShadow: true
        });
      });

      const mShadow = mat4FromTRS(mPool[7], car.x, car.y + 0.004, car.z, 0, car.yaw, 0);
      trans.push({ mesh: angkotMeshes.contactQuad, model: mShadow, tex: shadowTex, doubleSided: true });
      trans.push({ mesh: angkotMeshes.glass, model: mBody, doubleSided: true });

      // 3. Route Halte Shelters (Flush on Sidewalk, Facing Road!), Waiting Citizens, & Bay Markings
      if (routeData) {
        const currStop = routeData.stops[targetStopIdx];
        routeData.stops.forEach((st, idx) => {
          const dHalte = Math.hypot(st.halteX - camPos[0], st.halteZ - camPos[2]);
          if (dHalte > 360) return;
          const mHalte = mat4FromTRS(new Float32Array(16), st.halteX, 0.16, st.halteZ, 0, st.yaw, 0);
          opaque.push({ mesh: city.halteMesh, model: mHalte });
          if (dHalte < 150) shadowCasters.push({ mesh: city.halteMesh, model: mHalte });

          // Waiting Realistic Passengers at Halte (waving slightly when Angkot is near!)
          if (dHalte < 120) {
            const waiters = stopWaiters[idx] || [];
            const nearStop = idx === targetStopIdx && Math.hypot(car.x - st.x, car.z - st.z) < 42;
            waiters.forEach((w, wi) => {
              const wp = getWaiterWorldPos(st, w.waitSlot ?? wi);
              charLib.renderHuman(opaque, shadowCasters, {
                ...w,
                x: wp.x, y: wp.y, z: wp.z, yaw: wp.yaw,
                walkPhase: totalTime * 2.8 + wi * 1.6,
                walkAmp: 0.0,
                waveAmp: nearStop ? 0.9 : 0.0,
                castShadow: dHalte < 55
              });
            });
          }

          if (idx === targetStopIdx) {
            const pulse = 0.96 + 0.05 * Math.sin(totalTime * 4.0);
            const mZone = mat4FromTRS(new Float32Array(16), st.x, 0.006, st.z, 0, st.yaw, 0, pulse, 1, pulse);
            opaque.push({ mesh: city.zoneMesh, model: mZone });
          }
        });

        // Glowing GPS Route Chevrons along active corridor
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
            opaque.push({ mesh: city.chevMesh, model: mat4FromTRS(new Float32Array(16), cx, 0.008, cz, 0, segYaw, 0) });
          }
        }
      }

      // 4. Live Jakarta Pedestrian Crowd ("PADATI WARGA" + Alighting Strollers)
      for (let i = 0; i < crowdWarga.length; i++) {
        const w = crowdWarga[i];
        const d = Math.hypot(w.x - camPos[0], w.z - camPos[2]);
        if (d > 105) continue;
        charLib.renderHuman(opaque, shadowCasters, {
          ...w,
          walkAmp: w.kind === 'walk' ? 0.95 : 0.0,
          walkPhase: w.phase,
          castShadow: d < 36,
          simpleLOD: d > 48
        });
      }
      for (let i = 0; i < leavingWarga.length; i++) {
        const lw = leavingWarga[i];
        const d = Math.hypot(lw.x - camPos[0], lw.z - camPos[2]);
        if (d > 105) continue;
        charLib.renderHuman(opaque, shadowCasters, {
          ...lw,
          walkAmp: 0.95,
          walkPhase: lw.phase,
          castShadow: d < 36,
          simpleLOD: d > 48
        });
      }

      // 5. Realistic AI Traffic Vehicles + Red Brake Glows in Macet!
      for (let i = 0; i < traffic.length; i++) {
        const tv = traffic[i];
        const dCam = Math.hypot(tv.x - camPos[0], tv.z - camPos[2]);
        if (dCam > 290) continue;
        const mT = mat4FromTRS(new Float32Array(16), tv.x, 0.0, tv.z, 0, tv.yaw, 0);
        const mesh = trafficMeshes[tv.type];
        opaque.push({ mesh, model: mT, isVehicle: true, tint: tv.paint });
        if (dCam < 130) shadowCasters.push({ mesh, model: mT });

        if (tv.braking) {
          const bMesh = tv.isMotor ? trafficMeshes.brakeMotor
            : (tv.type === 'busTJ' ? trafficMeshes.brakeBus
              : (tv.type === 'suv' ? trafficMeshes.brakeSUV : trafficMeshes.brakeCar));
          opaque.push({ mesh: bMesh, model: mT, isVehicle: true });
        }

        if (dCam < 160) {
          const sScale = tv.type === 'busTJ' ? 1.65 : (tv.isMotor ? 0.42 : 0.95);
          const mTS = mat4FromTRS(new Float32Array(16), tv.x, 0.004, tv.z, 0, tv.yaw, 0, sScale, 1, sScale * 1.12);
          trans.push({ mesh: angkotMeshes.contactQuad, model: mTS, tex: shadowTex, doubleSided: true });
        }
      }

      // 6. Exhaust Smoke Particles
      for (let i = 0; i < exhaustParticles.length; i++) {
        const p = exhaustParticles[i];
        const frac = p.life / p.maxLife;
        const sc = 0.35 + frac * 1.45;
        const mP = mat4FromTRS(new Float32Array(16), p.x, p.y, p.z, frac * 2, frac * 3, 0, sc, sc, sc);
        trans.push({ mesh: puffMesh, model: mP });
      }

      const atm = renderer.evalAtmosphere(clockHour, rainLevel);
      const darkBoost = Math.max(atm.nightFactor, rainLevel * 0.65);
      const headPower = car.headlights ? (0.14 + darkBoost * 3.35) : 0.0;
      const headPosL = [car.x + rx * 0.60 + fx * 2.06, car.y + 0.76, car.z + rz * 0.60 + fz * 2.06];
      const headPosR = [car.x - rx * 0.60 + fx * 2.06, car.y + 0.76, car.z - rz * 0.60 + fz * 2.06];
      const headDir  = [fx, -0.14, fz];
      const cabinPos = [car.x - fx * 0.15, car.y + 1.62, car.z - fz * 0.15];
      const cabinPower = car.cabinLight ? (0.85 + darkBoost * 1.15) : 0.0;

      renderer.render({
        time: totalTime,
        camPos,
        camTarget,
        fov: camMode === 2 ? 1.12 : 0.92,
        clockHour,
        rainLevel,
        wetness,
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
