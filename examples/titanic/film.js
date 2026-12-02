// film.js: "The Ice Cube Tray" (Titanic). Beats are tied to the words in words.js, so a new voice-over moves the film.
// The ship is cut along its centreline (the starboard half is not drawn), floating in a cut block of sea; the water
// fills its compartments one after another, the bow goes down, and she breaks in two.
(function () {
  M.DUR = Math.round((M.VO_END + 2.9) * 60) / 60;
  const { prog, ramp, lerp, clamp } = M;
  const B = {
    float: M.at('float'), four: M.at('four'), iceberg: M.at('iceberg'), five: M.at('five'), walls: M.at('walls'), short: M.at('short'), top: M.at('top'),
    water: M.at('water'), spilled: M.at('spilled'), one: M.at('one'), next: M.at('next'), ice: M.at('ice'), tray: M.at('tray'),
    hours: M.at('Two'), later: M.at('later'), broke: M.at('broke'), two: M.at('two'), sank: M.at('sank'),
  };
  M.B = B;
  const S = M.SHIP, BK = M.BULK, BR = S.BREAK;
  // compartments (from the bow): [x0, x1]
  const COMP = []; { const xs = [S.bow, ...BK, S.stern]; for (let i = 0; i < xs.length - 1; i++) COMP.push([xs[i + 1], xs[i]]); }

  // ---------- the world
  let ship, bowP, sternP, waters = [], ice, sea, spill;
  M.build = () => {
    const mat = () => { const m = M.voxMaterial({ soil: false }); m.userData.cut.value = 0.26; m.userData.cutY.value = S.deck + 0.6; m.userData.cutCol.value = M.color([78, 82, 92]); return m; };
    ship = new THREE.Group(); M.scene.add(ship);
    bowP = new THREE.Group(); sternP = new THREE.Group(); ship.add(bowP, sternP);
    const piece = (x0, x1, parent) => { const m = new THREE.Mesh(M.buildShipPiece(x0, x1).mesh(), mat()); m.position.x = -BR; m.castShadow = m.receiveShadow = true; parent.add(m); };
    piece(BR, 70, bowP); piece(-70, BR, sternP);
    // water in each compartment: a box from the bottom up to its level (only the visible, port half)
    const wm = new THREE.MeshStandardMaterial({ color: M.color([84, 170, 226]), roughness: 0.3, transparent: true, opacity: 0.9 });
    COMP.forEach(([x0, x1], i) => {
      const xm = (x0 + x1) / 2, b = M.beam(xm, -2) - 1.0;
      const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1).translate(0.5, 0.5, 0.5), wm);
      m.position.set(x0 + 0.3 - BR, S.keel + 0.5, -b); m.scale.set(x1 - x0 - 0.6, 0.01, b + 0.2);
      (xm > BR ? bowP : sternP).add(m); m.userData.x0 = x0; waters.push(m);
    });
    // water spilling over the bulkhead tops: loose blue cubes
    spill = M.voxBits(Array.from({ length: 500 }, (_, i) => [0, 0, 0, M.h1(i) > 0.5 ? 0x4a9ad6 : 0x3c86c4]), new THREE.MeshStandardMaterial({ roughness: 0.3 }));
    ship.add(spill);
    ice = new THREE.Mesh(M.buildIceberg().mesh(), M.voxMaterial({ soil: false })); ice.castShadow = ice.receiveShadow = true; M.scene.add(ice);
    // the sea: voxel water behind the cut, with a wavy surface to the horizon
    sea = new THREE.Mesh(M.buildSea().mesh(), M.voxMaterial({ soil: false })); sea.receiveShadow = true; M.scene.add(sea);
    M.scene.add(M.buildFloor());
  };

  // ---------- the story as numbers
  const fill = (t, a, b, from = S.keel + 0.5, to = 1.5) => lerp(from, to, ramp(t, a, b, M.smooth));
  const ICE_X = 24, V = 22, X0 = ICE_X - S.bow - V * (B.iceberg + 0.02), T1 = (ICE_X - BK[4] + 2 - X0) / V - 0.0;
  const shipX = t => { if (t < T1) return X0 + V * t; const a = V * V / (2 * 58), tau = Math.min(t - T1, V / a); return X0 + V * T1 + V * tau - 0.5 * a * tau * tau; };
  const state = t => {
    const s = {};
    s.x = shipX(t);
    // levels (ship coordinates): five open compartments fill first, then the water spills over, one by one
    s.lv = COMP.map((c, i) => {
      if (i < 5) return t < B.spilled - 0.2 ? fill(t, B.walls - 0.2 + i * 0.15, B.water + 0.2 + i * 0.1) : fill(t, B.spilled - 0.2, M.at('over') + 0.4, 1.5, 5.4);
      const st = [B.spilled, B.one + 0.1, B.next, B.ice, B.tray + 0.3, B.later, B.later + 0.4][i - 5];
      if (st === undefined) return S.keel + 0.5 + 3 * ramp(t, B.later, B.broke);
      return fill(t, st, st + 1.1, S.keel + 0.5, 5.4);
    });
    s.spillAt = COMP.map((c, i) => i >= 5 && i <= 11 ? [B.spilled, B.one + 0.1, B.next, B.ice, B.tray + 0.3, B.later, B.later + 0.4][i - 5] : null);
    // trim (bow down) and sinking
    s.trim = 0.6 * ramp(t, B.walls, B.water) + 5.4 * ramp(t, B.water, B.tray + 0.4) + 9 * ramp(t, B.hours, B.broke);
    s.sink = 0.8 * ramp(t, B.walls, B.tray) + 2.5 * ramp(t, B.hours, B.broke);
    s.brk = ramp(t, B.broke - 0.05, B.sank + 0.4, M.smooth);              // the break: 0 → 1
    s.down = ramp(t, B.two, M.DUR, k => k * k);                          // and both halves go down
    s.ice = ramp(t, B.float + 1.0, B.five + 0.9, M.smooth);
    s.clock = 23 * 60 + 40 + 160 * ramp(t, B.hours, B.later + 0.3);
    return s;
  };

  // ---------- camera
  const KEYS = [
    [0.0, [104, 20, 54], [42, 3, 0], 40],                     // from ahead of the bow, cut open: compartments in a row
    [B.iceberg, [100, 17, 56], [40, 2, 0], 40],
    [B.walls + 0.3, [88, 15, 50], [36, 2, 0], 40],            // closer: the walls between them
    [B.spilled + 0.3, [76, 17, 58], [26, 2, 0], 40],
    [B.tray, [30, 16, 80], [8, -2, 0], 40],                    // the water runs aft, compartment to compartment
    [B.broke, [12, 22, 124], [-4, 0, 0], 40],                  // wide: the stern lifts
    [B.sank + 0.6, [6, 4, 134], [-4, -12, 0], 40],             // she goes down
    [M.DUR, [6, -4, 140], [-4, -22, 0], 40],
  ];
  const cam = M.cameraPath(KEYS, 0.1);

  // ---------- the 2D layer
  const W = M.W, H = M.H, INK = M.PAL.ink, ACC = M.PAL.accent, LT = M.PAL.paper;
  const proj = v => { const p = v.clone().project(M.camera); return { x: (p.x * 0.5 + 0.5) * W, y: (1 - (p.y * 0.5 + 0.5)) * H }; };
  const shipP = (x, y, z = 0.3) => proj((x > BR ? bowP : sternP).localToWorld(new THREE.Vector3(x - BR, y, z)));
  const CAPS = [                                        // two words each, the stressed one in the accent
    [B.float - 0.3, B.iceberg - 0.3, [['Floats with', 0], ['four', 1]]],
    [B.iceberg - 0.15, B.walls - 0.3, [['It opened', 0], ['five', 1]]],
    [B.walls - 0.15, B.water - 0.3, [['Walls', 0], ['too short', 1]]],
    [B.water - 0.15, B.ice - 0.4, [['Water', 0], ['spills over', 1]]],
    [B.ice - 0.3, B.hours - 0.3, [['Ice cube', 0], ['tray', 1]]],
    [B.hours - 0.15, B.broke - 0.3, [['2 h 40 min', 0], ['later', 1]]],
    [B.broke - 0.15, B.sank - 0.25, [['Broke', 0], ['in two', 1]]],
    [B.sank - 0.15, M.DUR + 1, [['And', 0], ['sank', 1]]],
  ];
  const caption = M.caption;

  // is a screen point behind the iceberg? (inside its projected outline, roughly: the box of its silhouette)
  const iceBox = new THREE.Box3();
  const behindIce = p => {
    if (!ice) return false;
    iceBox.setFromObject(ice); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const cx of [iceBox.min.x, iceBox.max.x]) for (const cy of [iceBox.min.y, iceBox.max.y]) for (const cz of [iceBox.min.z, iceBox.max.z]) { const q = proj(new THREE.Vector3(cx, cy, cz)); x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); }
    return p.x > x0 + 40 && p.x < x1 - 40 && p.y > y0 + 60 && p.y < y1;
  };
  const overlays = (g, t, s) => {
    // compartment numbers: 1-4 on "four", 5 on "five" (then all five turn to the accent colour)
    const an = ramp(t, B.four - 0.2, B.four + 0.2) * (1 - ramp(t, B.spilled, B.spilled + 0.4));
    if (an > 0.01) for (let i = 0; i < 5; i++) {
      const a = i < 4 ? an * ramp(t, B.four - 0.2 + i * 0.1, B.four + i * 0.1) : an * ramp(t, B.five - 0.15, B.five + 0.1);
      if (a < 0.01) continue;
      const [x0, x1] = COMP[i], p = shipP((x0 + x1) / 2, -2.5), hot = t > B.five - 0.1;
      if (behindIce(p)) continue;
      M.label(g, String(i + 1), p.x, p.y + 36, 110, hot ? ACC : LT, { align: 'center', a });
    }
    // the gash the iceberg cut, along the bow below the waterline
    const ag = ramp(t, B.iceberg, B.five + 0.6), fg = 1 - ramp(t, B.spilled, B.spilled + 0.5);
    if (ag > 0.01 && fg > 0.01) {
      const xa = S.bow - 3, xb = lerp(xa, COMP[4][0] + 0.5, ag), pa = shipP(xa, -3.2, 0.3), pb = shipP(xb, -3.2, 0.3);
      g.save(); g.globalAlpha = fg; g.lineCap = 'round';
      g.lineWidth = 20; g.strokeStyle = M.css(INK); g.beginPath(); g.moveTo(pa.x, pa.y); g.lineTo(pb.x, pb.y); g.stroke();
      g.lineWidth = 10; g.strokeStyle = M.css(ACC); g.beginPath(); g.moveTo(pa.x, pa.y); g.lineTo(pb.x, pb.y); g.stroke(); g.restore();
    }
    // the bulkheads stop short of the top: a bar on each top, and the gap above it marked
    const ab = ramp(t, B.walls, B.short + 0.2) * (1 - ramp(t, B.ice, B.ice + 0.5));
    if (ab > 0.01) for (let i = 0; i < 9; i++) {
      const a = ab * ramp(t, B.walls + i * 0.08, B.walls + 0.3 + i * 0.08); if (a < 0.01) continue;
      const p = shipP(BK[i], S.btop), q = shipP(BK[i], S.deck - 0.6);
      g.save(); g.globalAlpha = a; g.fillStyle = M.css(INK); g.fillRect(p.x - 22, p.y - 9, 44, 18); g.fillStyle = M.css(ACC); g.fillRect(p.x - 18, p.y - 5, 36, 10);
      g.setLineDash([8, 8]); g.strokeStyle = M.css(ACC); g.lineWidth = 4; g.beginPath(); g.moveTo(p.x, p.y - 10); g.lineTo(q.x, q.y + 6); g.stroke(); g.restore();
    }
  };
  const clock = (g, m) => { const h = Math.floor(m / 60) % 24, mm = Math.floor(m % 60), am = h < 12; const hh = h % 12 === 0 ? 12 : h % 12; return `${hh}:${String(mm).padStart(2, '0')} ${am ? 'AM' : 'PM'}`; };

  // ---------- one frame
  const tv = new THREE.Vector3();
  window.renderOut = t => {
    t = clamp(t, 0, M.DUR);
    const s = state(t);
    // the ship: trim about the break point, sink, then the two halves part and go down
    ship.position.set(BR + s.x, -s.sink - 26 * s.down, 0); ship.rotation.z = -s.trim * Math.PI / 180;
    bowP.rotation.z = -32 * s.brk * Math.PI / 180; bowP.position.set(1.5 * s.brk, -14 * s.brk, 0);
    sternP.rotation.z = -34 * s.brk * Math.PI / 180 * (1 - 0.4 * s.down); sternP.position.set(-1.5 * s.brk, -4 * s.brk, 0);
    waters.forEach((m, i) => { m.scale.y = Math.max(0.01, Math.floor((s.lv[i] - S.keel - 0.5) * 2) / 2); });
    // spill: cubes pouring over the bulkhead tops into the next compartment, while it fills
    const L2 = spill.userData.list;
    for (let i = 0; i < L2.length; i++) {
      const c = 5 + (i % 7), st = s.spillAt[c]; let sc = 0, X = 0, Y = 0, Z = 0;
      if (st != null) {
        const life = ramp(t, st - 0.2, st) * (1 - ramp(t, st + 0.9, st + 1.2)), u = ((t - st) * 1.6 + M.h1(i * 3.7)) % 1;
        const xb = BK[c - 1];                                         // the bulkhead between c-1 and c
        X = xb - BR - u * 2.5; Y = lerp(S.btop + 0.6, s.lv[c] + 0.2, u * u); Z = -0.5 - M.h1(i * 1.9) * (M.beam(xb, 0) - 1.5);
        sc = life > M.h1(i * 5.1) ? 1 : 0;
      }
      spill.userData.place(i, X, Y, Z, u2(i, t), 0, sc);
    }
    spill.instanceMatrix.needsUpdate = true;
    // the iceberg drifts past on the starboard side
    ice.position.set(ICE_X + 2, -2, 16);                               // the iceberg does not move; the ship does
    M.setSun(-30, 40, [0, 0, 0]);
    const c = cam(t);
    c.pos[0] += s.x; c.tgt[0] += s.x;                                   // the camera travels with the ship
    M.camera.position.set(...c.pos); M.camera.fov = c.fov; M.camera.updateProjectionMatrix(); M.camera.lookAt(tv.set(...c.tgt)); M.camera.updateMatrixWorld();
    ship.updateMatrixWorld(true);
    const g = M.g; g.clearRect(0, 0, W, H);
    overlays(g, t, s);
    M.captions(g, t, CAPS);
    const focus = Math.hypot(c.pos[0] - c.tgt[0], c.pos[1] - c.tgt[1], c.pos[2] - c.tgt[2]);
    M.post({ t, focus, aperture: 220, aoRadius: clamp(focus / 45, 0.8, 2.2), overDirty: true, exposure: 1 });
  };
  const u2 = (i, t) => t * (M.h1(i) - 0.5) * 4;
  (async () => {
    const T0 = performance.now();
    M.init(); M.build(); M.post = M.makePost();
    try { await document.fonts.load('800 100px "Inter Tight"'); } catch (e) { }
    window.renderOut(0); window.renderOut(0); window.READY = true;
    M.stats = Object.assign(M.stats || {}, { loadMs: Math.round(performance.now() - T0) });
  })();
})();
