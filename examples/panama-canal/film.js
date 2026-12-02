// film.js: "The Ship That Climbs" (Panama Canal). Beats are tied to the words in words.js (M.at('lake')), so a new
// voice-over moves the film with it. renderOut(t) sets the world for second t and draws it.
// Two voxel worlds share one space: the locks (detailed) and the map (the whole isthmus). They swap with a ring wipe
// centred on the Gatun locks while one camera keeps moving (no cut).
(function () {
  M.DUR = Math.round((M.VO_END + 2.9) * 60) / 60;
  const { prog, ramp, ease, out, smooth, lerp, clamp } = M;
  const B = {
    climb: M.at('climb'), m26: M.at('26'), canal: M.at('Canal'), crosses: M.at('crosses'), lake: M.at('lake'), high: M.at('high'), sea: M.at('sea'),
    three: M.at('Three'), step: M.at('step'), pumps: M.at('pumps'), falls: M.at('falls'), lake2: M.at('lake', 2), l200: M.at('200'), every: M.at('every', 2),
    then: M.at('then'), down: M.at('down'), ocean: M.at('ocean'),
  };
  M.B = B;
  const L = M.LOCK, G = M.MAP.G;
  const MAPOFF = [-G[0], 0, -G[1]];                         // the map is placed so its Gatun locks sit at the origin

  // ---------- the world
  let lockMat, lockMesh, mapMat, mapMesh, lakeMesh, lakeMat, water = [], gates = [], ship, bits, mapGroup, marker;
  M.build = () => {
    lockMat = M.voxMaterial(); lockMesh = new THREE.Mesh(M.buildLocks().mesh(), lockMat); lockMesh.castShadow = lockMesh.receiveShadow = true; M.scene.add(lockMesh);
    mapGroup = new THREE.Group(); mapGroup.position.set(...MAPOFF); M.scene.add(mapGroup);
    mapMat = M.voxMaterial(); mapMat.userData.ring.value.set(G[0], G[1], 0, 0);
    mapMesh = new THREE.Mesh(M.buildMap().mesh(), mapMat); mapMesh.castShadow = mapMesh.receiveShadow = true; mapGroup.add(mapMesh);
    lakeMat = M.voxMaterial(); lakeMat.userData.ring.value.set(G[0], G[1], 0, 0);
    lakeMesh = new THREE.Mesh(M.buildLake().mesh(), lakeMat); lakeMesh.receiveShadow = true; mapGroup.add(lakeMesh);
    // water: one box per stretch (the Atlantic channel, three chambers, the lake), its top stepped to the voxel grid
    const wm = new THREE.MeshStandardMaterial({ color: M.color(M.C.sea), roughness: 0.25, metalness: 0, transparent: true, opacity: 0.84 });
    const box = (x0, x1, z0, z1) => { const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1).translate(0.5, 0.5, 0.5), wm); m.position.set(x0, L.floor, z0); m.scale.set(x1 - x0, 1, z1 - z0); m.receiveShadow = true; M.scene.add(m); water.push(m); return m; };
    box(-24, 24, -98, L.z[0] - 8); box(-L.w, L.w, L.z[0] - 8, L.z[0]);
    for (let k = 0; k < 3; k++) box(-L.w, L.w, L.z[k], L.z[k + 1]);
    box(-L.w, L.w, L.z[3], L.z[3] + 2.5); box(-36, 36, L.z[3] + 2, 98);
    // gates: a pair of leaves at each of the four gate lines
    for (let k = 0; k < 4; k++) {
      const h = L.lv[Math.min(k + 1, 3)] + 3 - L.floor, geo = M.buildGateLeaf(h).mesh(), mat = M.voxMaterial();
      const pair = [-1, 1].map(s => { const m = new THREE.Mesh(geo, mat); m.position.set(s * L.w, L.floor, L.z[k]); m.castShadow = m.receiveShadow = true; M.scene.add(m); return m; });
      gates.push(pair);
    }
    ship = new THREE.Group(); const sm = new THREE.Mesh(M.buildShip().mesh(), M.voxMaterial()); sm.castShadow = sm.receiveShadow = true; ship.add(sm); M.scene.add(ship);
    // water from the lake: loose blue cubes that run down the culvert in the wall and up into the chamber
    const list = Array.from({ length: 700 }, (_, i) => [0, 0, 0, (M.h1(i * 3.3) > 0.5 ? 0x4aa0dc : 0x3a88c8)]);
    bits = M.voxBits(list, new THREE.MeshStandardMaterial({ roughness: 0.3 })); M.scene.add(bits);
    // the ship on the map: one orange block
    marker = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.6, 4), new THREE.MeshStandardMaterial({ color: M.color(M.PAL.accent), roughness: 0.6 })); marker.castShadow = true; mapGroup.add(marker);
    M.scene.add(M.buildFloor());
  };

  // ---------- the story as numbers
  const W1 = [B.canal - 0.25, B.canal + 0.75], W2 = [B.three - 0.55, B.three + 0.35], W3 = [B.then - 0.1, B.then + 0.8];   // ring wipes
  const S1 = [B.lift = M.at('lift') - 0.1, B.step + 0.4], S2 = [B.pumps + 0.2, B.lake2 + 0.2], S3 = [B.l200, B.every + 0.3];  // three steps up
  const shipZ = M.keyedSmooth = (t, ks) => { let i = 0; while (i < ks.length - 2 && t > ks[i + 1][0]) i++; const [t0, v0] = ks[i], [t1, v1] = ks[i + 1]; return lerp(v0, v1, M.ease(clamp((t - t0) / (t1 - t0)))); };
  const SHIP = [[0, -88], [W1[0], -82], [W2[1] - 0.1, -50], [S1[0] + 0.2, -44], [S1[1] + 0.3, -44], [S2[0] - 0.05, 0], [S2[1], 0], [S3[0] - 0.05, 44], [S3[1] + 0.2, 44], [M.DUR, 84]];
  const state = t => {
    const s = {};
    // which world: 0 = locks, 1 = map, with the ring radius during a wipe
    const w = (a, b) => ramp(t, a, b, M.smooth);
    s.map = w(...W1) - w(...W2) + w(...W3);
    s.wipeR = t < W2[0] ? 130 * w(...W1) : t < W3[0] ? 130 * w(...W2) : 130 * w(...W3);
    s.toMap = t < W2[0] || t >= W3[0];                     // the direction of the wipe in progress (or the last one)
    // levels
    s.lv = [0, lerp(0, L.lv[1], ramp(t, ...S1, M.smooth)), lerp(L.lv[1], L.lv[2], ramp(t, ...S2, M.smooth)), lerp(L.lv[2], L.lv[3], ramp(t, ...S3, M.smooth)), L.lv[3]];
    // gates: 0 open = 1
    s.gate = [1 - ramp(t, S1[0] - 0.45, S1[0] - 0.1), ramp(t, S1[1], S1[1] + 0.35) * (1 - ramp(t, S2[0] - 0.4, S2[0] - 0.1)), ramp(t, S2[1], S2[1] + 0.35) * (1 - ramp(t, S3[0] - 0.4, S3[0] - 0.1)), ramp(t, S3[1], S3[1] + 0.4)];
    s.shipZ = shipZ(t, SHIP);
    s.lakeRise = ramp(t, B.lake - 0.1, B.sea + 0.3, M.out);
    s.route = ramp(t, B.crosses, B.lake + 0.2);
    s.flow = ramp(t, B.pumps - 0.2, B.pumps + 0.4) * (1 - ramp(t, B.every + 0.1, B.every + 0.6));
    s.marker = ramp(t, W3[1] - 0.2, M.DUR - 0.6, M.smooth);
    return s;
  };
  const levelAt = (s, z) => z < L.z[0] ? 0 : z < L.z[1] ? s.lv[1] : z < L.z[2] ? s.lv[2] : z < L.z[3] ? s.lv[3] : L.lv[3];

  // ---------- camera: [t, position, target, vertical fov]
  const MC = [-G[0], 0, -G[1] + 2];                          // the map's middle in the world
  const KEYS = [
    [0.0, [12, 60, -152], [0, 4, -58], 40],                  // high behind the ship: the ship below, the staircase of locks above it
    [W1[0], [10, 68, -158], [0, 8, -46], 40],
    [W1[1] + 0.5, [MC[0], 250, MC[2] + 92], [MC[0], 0, MC[2]], 36],      // up: the whole isthmus
    [W2[0] - 0.2, [MC[0] + 2, 238, MC[2] + 80], [MC[0], 0, MC[2] - 2], 36],
    [S1[0] + 0.3, [12, 46, -112], [0, 4, -40], 40],          // down behind the first chamber
    [S1[1] + 0.2, [14, 54, -78], [0, 10, -10], 40],
    [B.falls + 0.2, [58, 66, -14], [0, 10, 24], 44],          // beside, higher: the water comes down from the lake
    [S3[0] + 0.6, [54, 70, 6], [0, 16, 40], 44],
    [W3[0], [16, 66, -10], [0, 22, 52], 40],
    [W3[1] + 0.6, [MC[0], 250, MC[2] + 92], [MC[0], 0, MC[2]], 36],      // up again: on to the other ocean
    [M.DUR, [MC[0], 268, MC[2] + 104], [MC[0], 0, MC[2]], 36],
  ];
  const cam = M.cameraPath(KEYS, 0.12);

  // ---------- the 2D layer: stroked Inter Tight 800 (captions and labels)
  const W = M.W, H = M.H, INK = M.PAL.ink, ACC = M.PAL.accent, LT = M.PAL.paper;
  const proj = v => { const p = v.clone().project(M.camera); return { x: (p.x * 0.5 + 0.5) * W, y: (1 - (p.y * 0.5 + 0.5)) * H, ok: p.z < 1 }; };
  const CAPS = [                                        // two words each, the stressed one in the accent
    [B.climb - 0.2, W1[0], [['Climb', 0], ['26 metres', 1]]],
    [B.lake - 0.2, B.three - 0.4, [['A lake', 0], ['above the sea', 1]]],
    [B.three - 0.15, B.pumps - 0.35, [['Three', 0], ['steps', 1]]],
    [B.pumps - 0.25, B.falls - 0.25, [['No', 0], ['pumps', 1]]],
    [B.falls - 0.2, B.l200 - 0.3, [['Water', 0], ['falls in', 1]]],
    [B.l200 - 0.15, B.then - 0.3, [['Every', 0], ['ship', 1]]],
    [B.then - 0.1, M.DUR + 1, [['Another', 0], ['ocean', 1]]],
  ];
  const caption = M.caption;

  // map labels, a route line, the climb bracket and the litres counter
  const mapP = (x, y, z) => proj(new THREE.Vector3(x + MAPOFF[0], y, z + MAPOFF[2]));
  const overlays = (g, t, s) => {
    const am = clamp((s.map - 0.75) * 4);
    if (am > 0.01) {
      // the canal's line, drawn on as the voice says "crosses"
      const pts = M.ROUTE.map(([x, z]) => mapP(x, M.MAP.lake + 0.6, z)), segs = pts.length - 1, upto = s.route * segs;
      g.save(); g.globalAlpha = am; g.lineCap = g.lineJoin = 'round';
      for (const [wdt, col] of [[22, INK], [11, ACC]]) {
        g.lineWidth = wdt; g.strokeStyle = M.css(col); g.beginPath();
        for (let i = 0; i <= Math.min(segs, Math.ceil(upto)); i++) { const k = Math.min(1, upto - (i - 1)); const p = i === 0 ? pts[0] : { x: lerp(pts[i - 1].x, pts[i].x, clamp(k)), y: lerp(pts[i - 1].y, pts[i].y, clamp(k)) }; i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y); }
        if (upto > 0.01) g.stroke();
      }
      g.restore();
      const at = mapP(-8, 0, -56), pa = mapP(-26, 0, 29), lk = mapP(-3, M.MAP.lake + 2, -6);
      M.label(g, 'Atlantic', at.x, at.y, 60, LT, { align: 'center', a: am });
      M.label(g, 'Pacific', pa.x, pa.y, 60, LT, { align: 'center', a: am });
      const al = am * ramp(t, B.lake, B.lake + 0.3) * (1 - ramp(t, W2[0], W2[0] + 0.3));
      if (al > 0.01) { M.label(g, 'Gatun Lake', lk.x, lk.y - 50, 54, LT, { align: 'center', a: al }); M.label(g, '+26 m', lk.x, lk.y + 52, 104, ACC, { align: 'center', a: al * ramp(t, B.high, B.high + 0.3) }); }
    }
    // (the climb itself is told by the caption "Climb 26 metres" and the staircase in the picture: no second "26")
    // 200 million litres: a counter that runs up
    const ac = ramp(t, B.l200 - 0.2, B.l200 + 0.1) * (1 - ramp(t, B.then - 0.4, B.then));
    if (ac > 0.01) {
      const n = Math.round(200 * ramp(t, B.l200 - 0.1, B.l200 + 1.0, M.out));
      M.label(g, n + ' million litres', 540, 600, 112, ACC, { align: 'center', a: ac });
    }
  };

  // ---------- one frame
  const tv = new THREE.Vector3();
  window.renderOut = t => {
    t = clamp(t, 0, M.DUR);
    const s = state(t);
    // the wipe: locks and map swap inside a growing ring centred on the Gatun locks
    const r = s.wipeR, lockOn = s.map < 0.999, mapOn = s.map > 0.001;
    lockMat.userData.ring.value.set(0, 0, r, s.toMap ? 1 : -1);
    if (!s.toMap && s.map < 0.001) lockMat.userData.ring.value.w = 0;
    if (s.toMap && s.map > 0.999) lockMesh.visible = false; else lockMesh.visible = true;
    for (const m of [mapMat, lakeMat]) m.userData.ring.value.set(G[0], G[1], r, s.toMap ? -1 : 1);
    mapGroup.visible = mapOn;
    const lockVis = d => (s.toMap ? d > r : d < r) || (!s.toMap && s.map < 0.001);
    // water, gates, ship (shown where the ring shows the locks)
    const lev = [s.lv[0], s.lv[0], s.lv[1], s.lv[2], s.lv[3], L.lv[3], L.lv[3]];
    water.forEach((m, i) => { m.scale.y = Math.max(0.01, Math.floor(lev[i] * 2) / 2 - L.floor - 0.3); const d = Math.hypot(m.position.x + m.scale.x / 2, m.position.z + m.scale.z / 2); m.visible = lockMesh.visible && lockVis(Math.min(d, 40)); });
    gates.forEach((pair, k) => { const o = s.gate[k]; pair[0].rotation.y = lerp(-0.32, Math.PI / 2, o); pair[1].rotation.y = lerp(Math.PI + 0.32, Math.PI / 2, o); for (const m of pair) m.visible = lockMesh.visible && lockVis(Math.abs(L.z[k])); });
    ship.position.set(0, Math.floor(levelAt(s, s.shipZ) * 2) / 2 - 0.5, s.shipZ); ship.visible = lockMesh.visible && lockVis(Math.abs(s.shipZ));
    // the inflow: water wells up from ports in the chamber floor (the culverts end there), all over the chamber
    const tgt = t < S2[1] + 0.2 ? 0 : 44, L2 = bits.userData.list;
    for (let i = 0; i < L2.length; i++) {
      const h = M.h1(i * 7.7), u = ((t - B.pumps) * 0.8 + h) % 1, X = (M.h1(i * 3.1) - 0.5) * 14, Z = tgt + (M.h1(i * 2.9) - 0.5) * 38;
      const Y = lerp(L.floor + 0.3, levelAt(s, Z) - 0.2, u), sc = (s.flow > M.h1(i * 1.3) ? 1 : 0) * Math.sin(Math.PI * u) * 1.2;
      bits.userData.place(i, X, Y, Z, u * 3, u * 2, sc);
    }
    bits.instanceMatrix.needsUpdate = true; bits.visible = s.flow > 0.001;
    // the map: the lake rises into place; the ship's marker travels to the Pacific
    lakeMesh.position.y = lerp(-3, 0, s.lakeRise) + (t > B.three ? 0 : 0);
    const rp = M.ROUTE, seg = s.marker * (rp.length - 2) + 1, si = Math.min(rp.length - 2, Math.floor(seg)), sk = seg - si;
    marker.position.set(lerp(rp[si][0], rp[si + 1][0], sk), M.MAP.lake + 0.8, lerp(rp[si][1], rp[si + 1][1], sk)); marker.visible = s.marker > 0.001 && s.marker < 0.999;
    marker.rotation.y = Math.atan2(rp[si + 1][0] - rp[si][0], rp[si + 1][1] - rp[si][1]);
    M.setSun(-36, 46, [0, 0, 0]);
    // camera
    const c = cam(t);
    M.camera.position.set(...c.pos); M.camera.fov = c.fov; M.camera.updateProjectionMatrix(); M.camera.lookAt(tv.set(...c.tgt)); M.camera.updateMatrixWorld();
    // 2D layer
    const g = M.g; g.clearRect(0, 0, W, H);
    overlays(g, t, s);
    M.captions(g, t, CAPS);
    const focus = Math.hypot(c.pos[0] - c.tgt[0], c.pos[1] - c.tgt[1], c.pos[2] - c.tgt[2]);
    M.post({ t, focus, aperture: 240, aoRadius: clamp(focus / 45, 0.8, 2.4), overDirty: true, exposure: 1 });
  };
  (async () => {
    const T0 = performance.now();
    M.init(); M.build(); M.post = M.makePost();
    try { await document.fonts.load('800 100px "Inter Tight"'); } catch (e) { }
    window.renderOut(0); window.renderOut(0); window.READY = true;
    M.stats = Object.assign(M.stats || {}, { loadMs: Math.round(performance.now() - T0) });
  })();
})();
