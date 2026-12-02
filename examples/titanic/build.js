// build.js: Titanic in voxels (a diorama: the ship is shortened to 122 m, 0.5 m voxels), cut along its centreline so
// you see the 16 compartments inside, floating in a cut block of sea.
// X runs along the ship (bow +X), Y up (the waterline is Y = 0), Z across (starboard +Z, the side that is cut away).
// Facts: she could float with four compartments flooded; the iceberg opened five; the watertight bulkheads ended a
// few decks below the top, so water spilled over them as the bow went down; struck 23:40, sank 02:20 (2 h 40 min),
// breaking in two near the surface.
(function () {
  const C = M.C = {
    hull: [34, 36, 42], red: [150, 44, 38], band: [226, 196, 120], white: [240, 238, 232], win: [52, 60, 76], deck: [196, 168, 128],
    buff: [214, 160, 82], black: [30, 30, 34], inner: [218, 210, 192], bulk: [200, 192, 176], ice: [236, 246, 252], ice2: [200, 228, 244], ice3: [168, 208, 236],
  };
  // 15 bulkheads -> 16 compartments, numbered from the bow; the break comes at the bulkhead at x = -8
  M.BULK = [52, 44.5, 37, 29.5, 22, 14.5, 7, -0.5, -8, -15.5, -23, -30.5, -38, -45.5, -53];
  M.SHIP = { bow: 61, stern: -61, keel: -8, btop: 2, deck: 6, BREAK: -8 };
  const S = M.SHIP;
  // half the beam at (x, y)
  const beam = (x, y) => {
    let b = 7;
    if (x > 38) b = 7 * Math.sqrt(Math.max(0, 1 - ((x - 38) / (S.bow - 38)) ** 2.2));
    if (x < -46) b = 7 * Math.sqrt(Math.max(0, 1 - ((x + 46) / (S.stern + 46)) ** 2));
    if (y < -4) b *= 1 - 0.45 * ((-4 - y) / 4) ** 2;
    return b;
  };
  M.beam = beam;
  // one piece of the ship: the part with x in [x0, x1)
  M.buildShipPiece = (x0, x1) => {
    const v = new M.Vox([Math.max(x0, -63), -10, -8], [Math.min(x1, 63), 28, 8]);
    const bow = x => x > S.bow - 0.01;
    // the hull: a shell (black above the waterline, red below, cream inside), a flat bottom, the main deck on top
    v.fill([x0, S.keel, -8, x1, S.deck + 0.5, 8], (X, Y, Z) => {
      const b = beam(X, Y); if (Math.abs(Z) > b) return false;
      if (Math.abs(Z) > b - 1.0 || Y < S.keel + 0.5 || Y > S.deck - 0.5) return true;              // shell, bottom, deck
      if (Math.abs(Y - S.btop) < 0.25 && false) return true;
      if (M.BULK.some(bx => Math.abs(X - bx) < 0.3) && Y < S.btop) return true;                    // bulkheads (stop short of the top)
      if (Math.abs(Y - S.btop - 2) < 0.26 && Math.abs(Z) > b - 2.5) return true;                   // a ledge (the E deck's edge)
      return false;
    }, (X, Y, Z) => {
      const b = beam(X, Y), outer = Math.abs(Z) > b - 0.5;
      if (Y > S.deck - 0.5) return C.deck;
      if (!outer) return M.BULK.some(bx => Math.abs(X - bx) < 0.3) ? C.bulk : C.inner;
      if (Math.abs(Y - 4.25) < 0.26) return C.band;
      if (Y > -0.5 && Y < 5 && Math.abs(Y - 2.5) < 0.3 && Math.floor(X) % 2 === 0) return C.win;                // portholes
      return Y < -0.5 ? C.red : C.hull;
    });
    // the superstructure: white decks with windows, the boat deck on top
    v.fill([Math.max(x0, -40), S.deck, -8, Math.min(x1, 36), 12.5, 8], (X, Y, Z) => Math.abs(Z) < beam(X, 3) - 1.2 - (Y > 9.5 ? 0.8 : 0) && !(Math.abs(Z) < beam(X, 3) - 2.4 && Y < 12) || Y > 12,
      (X, Y, Z) => Y > 12 ? C.deck : ((Math.abs(Y - 7.75) < 0.6 || Math.abs(Y - 10.75) < 0.6) && Math.floor(X * 2) % 3 === 0 ? C.win : C.white));
    // four funnels, raked a little
    for (const fx of [27, 13, -1, -15]) {
      if (fx < x0 - 3 || fx >= x1 + 3) continue;
      v.fill([fx - 4, 12.5, -3, fx + 4, 23, 3], (X, Y, Z) => Math.hypot((X - fx + (Y - 12.5) * 0.18) / 2.5, Z / 2.1) < 1 && X >= x0 && X < x1, (X, Y, Z) => Y > 21 ? C.black : C.buff);
    }
    // masts
    for (const mx of [47, -50]) if (mx >= x0 && mx < x1) v.fill([mx - 0.5, S.deck, -0.5, mx + 0.5, 26, 0.5], () => true, C.hull);
    return v;
  };
  // the iceberg
  M.buildIceberg = () => {
    const v = new M.Vox([-12, -14, -10], [12, 14, 10]);
    v.fill([-12, -14, -10, 12, 14, 10], (X, Y, Z) => {
      const n = Math.sin(X * 0.7 + Y * 0.3) * 1.2 + Math.sin(Z * 0.9 - Y * 0.5) * 1.0 + Math.sin(X * 1.7 + Z * 1.3) * 0.5;
      const r = Y > 0 ? 7.5 * (1 - Y / 13) + n : 10 + n * 1.3 - Math.abs(Y) * 0.15;
      return Math.hypot(X, Z) < r && Y > -13;
    }, (X, Y, Z) => (Y < 0 ? C.ice3 : M.h1(X * 3 + Y * 5 + Z * 7) > 0.6 ? C.ice2 : C.ice));
    return v;
  };
  // the sea: a block of voxel water behind the cut (its front face is the section of the sea: lighter near the top,
  // darker with depth), a wavy surface with a little foam, reaching to the horizon
  M.buildSea = () => {
    const v = new M.Vox([-280, -96, -150], [200, 2, -8], 1);
    v.fill([-280, -95, -150, 200, 1, -8], (X, Y, Z) => {
      if (Y < 0) return true;
      const w = Math.sin(X * 0.31 + Z * 0.17) + Math.sin(X * 0.13 - Z * 0.41 + 1.7) + 0.6 * Math.sin(X * 0.71 + Z * 0.53);
      return w > 1.75;                                                    // a few wave crests, one voxel proud
    }, (X, Y, Z) => {
      if (Y > -1) return M.h1(X * 7.1 + Z * 3.3) > 0.93 ? [214, 234, 246] : M.h1(X * 1.3 + Z * 9.1) > 0.5 ? [70, 148, 210] : [60, 136, 200];
      return Y > -5 ? [54, 124, 192] : Y > -13 ? [44, 104, 172] : Y > -25 ? [34, 84, 150] : Y > -50 ? [26, 66, 128] : [20, 52, 108];
    });
    return v;
  };
  M.buildFloor = () => {
    const f = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: M.color(M.PAL.floor), roughness: 1 }));
    f.position.y = -90; f.receiveShadow = true; return f;
  };
})();
