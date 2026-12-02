// film.js: the story. Beats are tied to the words in words.js (M.at('fell') = when "fell" is spoken), so a new
// voice-over moves the whole film with it. renderOut(t) sets the world for second t and draws it.
//
// "The Dome That Fell" (facts checked):
//  - Hagia Sophia was built 532-537 (under six years) for Justinian, by Anthemius of Tralles and Isidore of Miletus;
//  - earthquakes in 553 and 557 cracked it; the main dome collapsed on 7 May 558 (21 years after 537);
//  - Isidore the Younger rebuilt it about 6 m (20 Byzantine feet) higher, finished 562, with 40 ribs and 40 windows
//    round its base, which make the dome seem to float on light; parts were repaired after 989 and 1346.
(function () {
  M.DUR = Math.round((M.VO_END + 2.9) * 60) / 60;      // the voice plus a held last picture
  const { prog, ramp, ease, out, smooth, lerp, clamp } = M;
  const B = {
    built: M.at('built'), six: M.at('6'), years: M.at('years'), later: M.at('21'), two: M.at('two'), quake: M.at('earthquakes'),
    dome: M.at('dome'), fell: M.at('fell'), again: M.at('built', 2), taller: M.at('6', 2), ribs: M.at('40'), between: M.at('between'),
    windows: M.at('40', 2), inside: M.at('from'), float: M.at('float'), cent: M.at('15'), still: M.at('still'), standing: M.at('standing'),
  };
  M.B = B;

  // ---------- the world
  let body, bodyMat, dome0, dome1, lamp, world, beams;
  const RIB = 1, WIN = 2;
  M.build = () => {
    world = new THREE.Group(); M.scene.add(world);
    bodyMat = M.voxMaterial();
    body = new THREE.Mesh(M.buildSophia().mesh(), bodyMat); body.castShadow = body.receiveShadow = true; world.add(body);
    // the two domes are loose cubes (they fall, and are built again)
    const kind = c => c === ((M.C.lead2[0] << 16) | (M.C.lead2[1] << 8) | M.C.lead2[2]) ? RIB : c === ((M.C.win[0] << 16) | (M.C.win[1] << 8) | M.C.win[2]) ? WIN : 0;
    const bits = rise => {
      const im = M.voxBits(M.buildDome(rise).list(), M.surfaceBits());
      im.userData.list.forEach(v => { v.push(kind(v[3]), (Math.atan2(v[2], v[0]) / (Math.PI * 2) + 1) % 1, Math.hypot(v[0], v[2]), M.h1(v[0] * 13.1 + v[1] * 7.3 + v[2] * 3.9)); });
      world.add(im); return im;
    };
    dome0 = bits(M.DOME.rise0); dome1 = bits(M.DOME.rise1);
    lamp = new THREE.PointLight(0xffd9a0, 0, 46, 0); lamp.position.set(0, 38, 0); world.add(lamp);   // the light the windows let in
    // shafts of light from the window ring down into the hall (seen when the front is cut away)
    beams = [];
    const bm = new THREE.MeshBasicMaterial({ color: 0xffe2a8, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    for (let i = 0; i < 16; i++) {
      const a = (i + 0.5) / 16 * Math.PI * 2, from = new THREE.Vector3(Math.cos(a) * 14.2, 42.5, Math.sin(a) * 14.2), to = new THREE.Vector3(Math.cos(a + 0.5) * 5, 1, Math.sin(a + 0.5) * 5);
      const len = from.distanceTo(to), m = new THREE.Mesh(new THREE.BoxGeometry(1.6, len, 1.6), bm);
      m.position.copy(from).add(to).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), from.clone().sub(to).normalize());
      m.userData.z = Math.min(from.z, to.z); world.add(m); beams.push(m);
    }
    M.beamMat = bm;
    M.scene.add(M.buildFloor());
  };
  M.surfaceBits = () => new THREE.MeshStandardMaterial({ roughness: 0.92, metalness: 0 });

  // ---------- the story as numbers
  const state = t => {
    const s = {};
    s.level = lerp(0.5, 64, ramp(t, 0.05, B.years + 0.3, k => 1 - Math.pow(1 - k, 1.6)));     // the building rises, layer by layer
    // two earthquakes: one on "two", one on "earthquakes"
    const q = (a, d) => Math.sin(prog(t, a, a + d) * Math.PI);
    s.shake = 0.55 * q(B.two - 0.05, 0.45) + 0.8 * q(B.quake, 0.75);
    s.fall = B.fell - 0.15;                                      // the first dome falls in
    s.clear = ramp(t, B.again - 0.5, B.again + 0.2);             // the rubble is cleared
    s.level1 = lerp(40.5, 62, ramp(t, B.again - 0.1, B.taller + 0.5, M.smooth));   // the new dome, layer by layer
    s.ribs = ramp(t, B.ribs - 0.15, B.ribs + 0.75) * (1 - ramp(t, B.windows + 0.2, B.windows + 0.9));
    s.win = ramp(t, B.windows - 0.15, B.windows + 0.7);
    s.cut = lerp(60, -0.5, ramp(t, B.inside - 0.25, B.inside + 0.75, M.smooth)) + 60 * ramp(t, B.cent - 0.2, B.cent + 0.9, M.smooth);
    s.lamp = s.win * (0.35 + 0.65 * ramp(t, B.inside, B.float + 0.3));
    s.year = t < B.six ? 532 : lerp(532, 537, ramp(t, B.six, B.years + 0.4)) + 21 * ramp(t, B.later - 0.1, B.later + 0.6) + 4 * ramp(t, B.again - 0.2, B.again + 0.5) + (2026 - 562) * ramp(t, B.cent - 0.2, B.cent + 0.9);
    return s;
  };

  // ---------- camera: [t, position, target, vertical fov]
  const KEYS = [
    [0.0, [96, 66, 126], [0, 16, 0], 34],                       // wide: the building rises out of its block
    [B.years + 0.4, [66, 58, 132], [0, 24, 0], 34],
    [B.quake + 0.2, [44, 64, 84], [0, 40, 0], 34],              // closer: the earthquakes
    [B.fell + 0.9, [34, 84, 70], [0, 42, 0], 36],                // over the dome: it falls in
    [B.taller + 0.6, [60, 62, 104], [0, 45, 0], 34],             // beside it: built again, 6 m taller
    [B.between, [-52, 72, 88], [0, 45, 0], 34],                 // round it: 40 ribs
    [B.windows + 0.9, [-44, 54, 74], [0, 44, 0], 34],           // close: 40 windows light up
    [B.inside + 1.0, [0, 34, 168], [0, 31, 0], 34],              // the front opens: inside, the dome floats on light
    [B.cent - 0.1, [3, 36, 138], [0, 34, -2], 34],
    [B.standing + 0.6, [112, 74, 196], [0, 22, 0], 34],         // the last picture: all of it
    [M.DUR, [122, 78, 210], [0, 22, 0], 34],
  ];
  const cam = M.cameraPath(KEYS, 0.15);

  // ---------- the 2D layer: stroked Inter Tight 800 (captions, labels, the year)
  const W = M.W, H = M.H, INK = M.PAL.ink, ACC = M.PAL.accent, LT = M.PAL.paper;
  const snap = v => Math.round(v / 2) * 2;
  const proj = v => { const p = v.clone().project(M.camera); return { x: (p.x * 0.5 + 0.5) * W, y: (1 - (p.y * 0.5 + 0.5)) * H }; };
  const CAPS = [                                        // two words each, the stressed one in the accent
    [B.built - 0.3, B.later - 0.25, [['Under', 0], ['six years', 1]]],
    [B.later - 0.1, B.dome - 0.3, [['Two', 0], ['earthquakes', 1]]],
    [B.dome - 0.2, B.again - 0.35, [['The dome', 0], ['fell in', 1]]],
    [B.again - 0.2, B.ribs - 0.3, [['Six metres', 0], ['taller', 1]]],
    [B.ribs - 0.2, B.between - 0.2, [['Forty', 0], ['ribs', 1]]],
    [B.between - 0.1, B.inside - 0.3, [['Forty', 0], ['windows', 1]]],
    [B.inside - 0.1, B.cent - 0.3, [['Floats on', 0], ['light', 1]]],
    [B.cent - 0.1, B.still - 0.3, [['Fifteen', 0], ['centuries', 1]]],
    [B.still - 0.15, M.DUR + 1, [['Still', 0], ['standing', 1]]],
  ];
  const caption = M.caption;                          // stroked capitals, word by word (core.js)
  // +6 m: the old top (dashed) and the new top, with a bracket beside the dome
  const taller = (g, t) => {
    const a = ramp(t, B.taller - 0.3, B.taller + 0.1) * (1 - ramp(t, B.ribs - 0.3, B.ribs));
    if (a < 0.5) return;
    const right = new THREE.Vector3().setFromMatrixColumn(M.camera.matrixWorld, 0);
    const y0 = M.DOME.base + M.DOME.rise0 + 0.5, y1 = M.DOME.base + M.DOME.rise1 + 0.5;
    const top0 = proj(new THREE.Vector3(0, y0, 0)), top1 = proj(new THREE.Vector3(0, y1, 0));
    const bx = Math.min(W - 300, top1.x + 260), b0 = { x: bx, y: top0.y }, b1 = { x: bx, y: top1.y };
    g.fillStyle = M.css(ACC);
    for (let x = snap(top0.x); x < b0.x; x += 24) g.fillRect(x, snap(top0.y), 12, 6);           // the old height, dashed
    g.fillRect(snap(top1.x), snap(top1.y), snap(b1.x - top1.x), 6);                               // the new height
    g.fillRect(snap(b1.x), snap(b1.y), 6, snap(b0.y - b1.y) + 6);                                 // the bracket
    M.label(g, '+6 m', b1.x + 26, (b0.y + b1.y) / 2 + 34, 100, ACC);
  };

  // ---------- one frame
  const tv = new THREE.Vector3(), col = new THREE.Color(), cA = M.color(M.PAL.accent), cG = M.color(M.C.glow).multiplyScalar(3.5), cR = M.color(M.C.lead2), cW = M.color(M.C.win);
  window.renderOut = t => {
    t = clamp(t, 0, M.DUR);
    const s = state(t);
    // earthquakes: the whole model jolts
    world.position.set(s.shake * M.noise(t * 23, 1) * 0.9, 0, s.shake * M.noise(t * 19, 2) * 0.9);
    bodyMat.userData.level.value = s.level; bodyMat.userData.cut.value = s.cut;
    // the first dome: rises with the building, then falls in (centre first), lands as rubble, is cleared
    const L0 = dome0.userData.list, g0 = 30;
    for (let i = 0; i < L0.length; i++) {
      const [x, y, z, c, kd, ang, r, h] = L0[i]; let X = x, Y = y, Z = z, sc = Y < s.level ? 1 : 0, rx = 0, rz = 0;
      const t0 = s.fall + 0.32 * (r / M.DOME.R) + h * 0.12, dt = t - t0;   // centre first
      if (dt > 0) {
        const floorY = 1.5 + Math.max(0, 4.5 * (1 - r / 13)) + h * 2.2, drop = Y - floorY, tl = Math.sqrt(2 * Math.max(0.01, drop) / g0), d = Math.min(dt, tl);
        const inK = Math.min(1, d / tl) * (r > 12 ? 1 - 11.5 / r : 0);
        X -= X * inK; Z -= Z * inK; Y = Math.max(floorY, Y - 0.5 * g0 * d * d);
        rx = d * (h - 0.5) * 9; rz = d * (M.h1(h * 91) - 0.5) * 9;
        sc *= 1 - ramp(s.clear, h * 0.5, h * 0.5 + 0.5);
      }
      if (Z > s.cut) sc = 0;
      dome0.userData.place(i, X, Y, Z, rx, rz, sc);
    }
    dome0.instanceMatrix.needsUpdate = true;
    // the second dome: built layer by layer, each cube growing into place; ribs and windows light up in turn
    const L1 = dome1.userData.list;
    for (let i = 0; i < L1.length; i++) {
      const [x, y, z, c, kd, ang, r, h] = L1[i], Y = y;
      let sc = t < B.again - 0.2 ? 0 : M.out(clamp((s.level1 - Y) / 1.4));
      if (z > s.cut) sc = 0;
      dome1.userData.place(i, x, Y, z, 0, 0, sc);
      if (kd === RIB) { const k = s.ribs * clamp((s.ribs * 1.25 - ang) * 8); col.copy(cR).lerp(cA, k); dome1.setColorAt(i, col); }
      if (kd === WIN) { const k = clamp((s.win * 1.25 - ang) * 8); col.copy(cW).lerp(cG, k); dome1.setColorAt(i, col); }
    }
    dome1.instanceMatrix.needsUpdate = true; dome1.instanceColor.needsUpdate = true;
    lamp.intensity = 5.5 * s.lamp;
    const bA = ramp(t, B.inside + 0.3, B.float) * (1 - ramp(t, B.cent - 0.2, B.cent + 0.4));
    M.beamMat.opacity = 0.16 * bA; for (const bmh of beams) bmh.visible = bA > 0.01 && bmh.userData.z < s.cut - 1;
    M.setSun(-38, 44, [0, 0, 0]);
    // camera (and a little of the earthquake)
    const c = cam(t);
    M.camera.position.set(c.pos[0] + s.shake * M.noise(t * 17, 3) * 0.7, c.pos[1] + s.shake * M.noise(t * 21, 4) * 0.5, c.pos[2]);
    M.camera.fov = c.fov; M.camera.updateProjectionMatrix(); M.camera.lookAt(tv.set(...c.tgt)); M.camera.updateMatrixWorld();
    // 2D layer
    const g = M.g; g.clearRect(0, 0, W, H);
    M.captions(g, t, CAPS);
    taller(g, t);
    const focus = Math.hypot(c.pos[0] - c.tgt[0], c.pos[1] - c.tgt[1], c.pos[2] - c.tgt[2]);
    M.post({ t, focus, aperture: 260, aoRadius: clamp(focus / 45, 0.8, 2.4), overDirty: true, exposure: 1 });
  };

  (async () => {
    const T0 = performance.now();
    M.init(); M.build(); M.post = M.makePost();
    try { await document.fonts.load('800 100px "Inter Tight"'); } catch (e) { }
    window.renderOut(0); window.renderOut(0); window.READY = true;
    M.stats = Object.assign(M.stats || {}, { loadMs: Math.round(performance.now() - T0), bits: dome0.count + dome1.count });
  })();
})();
