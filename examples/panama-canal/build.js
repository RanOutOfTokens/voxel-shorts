// build.js: the Panama Canal in voxels, two worlds that share the same space and swap with a voxel ring-wipe:
//  - THE MAP (1 voxel = about 400 m, heights exaggerated): the isthmus between the Atlantic (north, -Z, top of the
//    frame) and the Pacific (south, +Z), Gatun Lake high in the middle, the canal's line across;
//  - THE LOCKS (1 voxel = 0.5 m, a diorama, proportions shortened for a tall frame): three chambers that climb
//    26 m from the Atlantic channel to the lake, gates, water in each chamber, a container ship.
// Facts: Gatun Lake is 26 m above sea level; Gatun Locks lift ships in three steps; no pumps (gravity feeds the
// chambers from the lake); about 200 million litres of fresh water per ship transit; opened 1914.
(function () {
  const C = M.C = {
    grass: [118, 168, 82], grass2: [98, 148, 66], hill: [84, 132, 60], hill2: [70, 116, 52], sand: [226, 210, 160], rock: [150, 140, 128],
    soil1: [196, 158, 114], soil2: [168, 128, 94], soil3: [138, 106, 82], sea: [58, 128, 196], sea2: [46, 108, 176], lake: [84, 160, 214], seabed: [94, 120, 140],
    concrete: [214, 212, 204], concrete2: [188, 186, 178], dark: [70, 74, 82], route: [234, 92, 36],
    hullRed: [176, 52, 42], hull: [44, 52, 66], deck: [120, 128, 136], white: [240, 240, 236], glass: [70, 110, 150],
    box: [[224, 86, 52], [62, 120, 180], [236, 188, 64], [88, 150, 96], [226, 226, 222], [150, 82, 160]],
    gate: [96, 104, 112], tower: [236, 232, 220], roof: [176, 70, 52], leaf: [80, 134, 62], trunk: [112, 84, 58],
  };

  // ---------- the map
  M.MAP = { lake: 3, G: [-9, -21], P: [12, 23] };       // lake level (voxels), Gatun locks, the Pacific locks
  const coastN = x => -24 + 6 * Math.sin(x * 0.07 + 0.4) + 3 * Math.sin(x * 0.19 + 2);
  const coastS = x => 24 + 7 * Math.sin(x * 0.05 + 1.3) + 3 * Math.sin(x * 0.23);
  const lakeAt = (x, z) => Math.hypot((x + 3) / 15, (z + 6) / 12) + 0.18 * Math.sin(x * 0.5) * Math.sin(z * 0.4) < 1 || Math.hypot((x - 6) / 6, (z - 6) / 8) < 1;
  const canalAt = (x, z) => {                       // the channel from the lake to the Pacific (the Culebra Cut) and to the Atlantic
    const d = (ax, az, bx, bz) => { const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2))); return Math.hypot(x - ax - t * (bx - ax), z - az - t * (bz - az)); };
    return d(6, 8, 12, 26) < 1.3 || d(-9, -16, -9, -40) < 1.3;
  };
  M.mapHeight = (x, z) => {
    const n = Math.sin(x * 0.21) * Math.cos(z * 0.17) + 0.6 * Math.sin(x * 0.53 + z * 0.31) + 0.3 * Math.sin(x * 1.1 - z * 0.7);
    return M.MAP.lake + 1.5 + Math.max(0, n) * 4.2;
  };
  M.buildMap = () => {
    const v = new M.Vox([-50, -8, -78], [50, 16, 78], 1);
    v.fill([-48, -7, -76, 48, 0, 76], () => true, (X, Y, Z) => Y > -1 ? C.seabed : Y > -4 ? C.soil2 : C.soil3);   // the block
    v.fill([-48, -1, -76, 48, 0, 76], () => true, (X, Y, Z) => (M.h1(X * 3.7 + Z * 1.3) > 0.5 ? C.sea : C.sea2));   // the sea
    v.fill([-48, 0, -76, 48, 16, 76], (X, Y, Z) => {
      if (Z < coastN(X) || Z > coastS(X)) return false;
      if (lakeAt(X, Z)) return Y < M.MAP.lake - 1;                // the lake's water is its own layer (it rises)
      if (canalAt(X, Z)) return Y < (Z < -16 || Z > 18 ? 0 : M.MAP.lake);
      return Y < M.mapHeight(X, Z);
    }, (X, Y, Z) => {
      if (lakeAt(X, Z)) return C.soil1;
      const top = M.mapHeight(X, Z), beach = Math.min(Z - coastN(X), coastS(X) - Z) < 2;
      if (canalAt(X, Z) && !lakeAt(X, Z)) return Y > (Z < -16 || Z > 18 ? -1 : M.MAP.lake - 1) ? C.lake : C.soil1;
      if (Y < top - 1) return Y < 1 ? C.soil2 : C.soil1;
      return beach ? C.sand : top > M.MAP.lake + 4.5 ? (M.h1(X + Z * 7) > 0.5 ? C.hill : C.hill2) : (M.h1(X * 2 + Z * 5) > 0.5 ? C.grass : C.grass2);
    });
    // little trees on the hills
    for (let i = 0; i < 90; i++) {
      const x = Math.floor(-46 + M.h1(i * 3.3) * 92), z = Math.floor(-30 + M.h1(i * 7.1) * 60);
      if (z < coastN(x) + 2 || z > coastS(x) - 2 || lakeAt(x, z) || canalAt(x, z)) continue;
      const h = Math.ceil(M.mapHeight(x + 0.5, z + 0.5));
      v.box(x, h, z, x + 1, h + 1, z + 1, C.leaf);
    }
    return v;
  };
  M.lakeAtMap = lakeAt;
  M.buildLake = () => { const v = new M.Vox([-50, M.MAP.lake - 1, -78], [50, M.MAP.lake, 78], 1); v.fill([-48, M.MAP.lake - 1, -76, 48, M.MAP.lake, 76], (X, Y, Z) => Z > coastN(X) && Z < coastS(X) && lakeAt(X, Z), (X, Y, Z) => (M.h1(X * 2.1 + Z * 3.3) > 0.5 ? C.lake : C.lake.map(q => q * 0.92))); return v; };
  M.ROUTE = [[-9, -50], [-9, -21], [-4, -8], [5, 6], [12, 26], [12, 50]];   // the canal's line on the map (map units)

  // ---------- the locks
  // chambers k = 0, 1, 2 along +Z; levels: sea 0, then 8.5, 17.5, lake 26 (each step about 8.7 m)
  const L = M.LOCK = { w: 8, wall: 13, top: 30, floor: -6, z: [-66, -22, 22, 66], lv: [0, 8.5, 17.5, 26] };
  M.buildLocks = () => {
    const v = new M.Vox([-40, -14, -100], [40, 34, 100]);
    // the ground block: terraces that step down with the chambers (so the staircase reads), the sea side lowest
    const ground = M.lockGround = (X, Z) => Z < L.z[0] - 6 ? 4 : Z < L.z[1] ? L.lv[1] + 4 : Z < L.z[2] ? L.lv[2] + 4 : L.top;
    v.fill([-38, -13, -98, 38, L.top, 98], (X, Y, Z) => Y < ground(X, Z), (X, Y, Z) => {
      const g = ground(X, Z);
      return Y > g - 0.6 ? (M.h1(X * 3.1 + Z * 1.7) > 0.5 ? C.grass : C.grass2) : Y > g - 3 ? C.soil1 : Y > -6 ? C.soil2 : C.soil3;
    });
    // the channel: carved through everything
    v.fill([-L.w, -6, -98, L.w, 34, 98], () => true, 0);
    // the lake beyond the last gate: wide open water area (carved), and the Atlantic channel before the first
    v.fill([-36, -6, L.z[3] + 2, 36, 34, 98], (X, Y, Z) => Math.hypot(X / 36, (Z - 98) / 34) < 1, 0);
    v.fill([-24, -6, -98, 24, 34, L.z[0] - 8], () => true, 0);
    // the lock walls: concrete, stepping up with each chamber
    for (let k = 0; k < 3; k++) {
      const z0 = L.z[k] - 2, z1 = L.z[k + 1] + 2, top = L.lv[k + 1] + 4;
      for (const s of [-1, 1]) v.fill([s > 0 ? L.w : -L.wall, L.floor, z0, s > 0 ? L.wall : -L.w, top, z1], () => true, (X, Y, Z) => Y > top - 0.6 ? C.concrete2 : (Math.floor(Y * 2) % 8 === 0 ? C.concrete2 : C.concrete));
      v.fill([-L.wall, L.floor - 1, z0, L.wall, L.floor, z1], () => true, C.concrete2);   // the chamber floor
    }
    // the sea's floor and the lake's floor
    v.fill([-24, -7, -98, 24, -6, L.z[0]], () => true, C.seabed);
    // a control house beside the middle chamber
    const gh = L.lv[2] + 4;
    v.fill([-26, gh, 2, -16, gh + 7, 12], () => true, (X, Y, Z) => (Y > gh + 2 && Y < gh + 5 && (Math.floor(X) % 3 === 0 || Math.floor(Z) % 3 === 0)) ? C.glass : C.tower);
    v.fill([-26.5, gh + 7, 1.5, -15.5, gh + 8, 12.5], () => true, C.roof);
    // trees
    for (let i = 0; i < 30; i++) {
      const x = (M.h1(i * 5.1) > 0.5 ? 1 : -1) * (18 + M.h1(i * 2.3) * 18), z = -60 + M.h1(i * 9.7) * 150;
      if (z < L.z[0] - 6 || (x < -14 && x > -28 && z > 0 && z < 14) || Math.hypot(x / 36, (z - 98) / 34) < 1.05) continue;
      const gy = ground(x, z);
      v.box(x, gy, z, x + 1, gy + 3, z + 1, C.trunk);
      v.fill([x - 2.5, gy + 2, z - 2.5, x + 3.5, gy + 7, z + 3.5], (X, Y, Z) => Math.hypot(X - x - 0.5, (Y - gy - 4.5) * 1.2, Z - z - 0.5) < 2.6, C.leaf);
    }
    return v;
  };
  // one gate leaf (a thick steel slab, hinge at x = 0, length along +X)
  M.buildGateLeaf = h => { const v = new M.Vox([0, 0, -1], [8.5, h, 1]); v.fill([0, 0, -0.75, 8.5, h, 0.75], () => true, (X, Y, Z) => (Math.floor(Y) % 3 === 0 ? C.dark : C.gate)); return v; };
  // the container ship: about 34 m long (along Z), 9 m wide, bow toward +Z
  M.buildShip = () => {
    const v = new M.Vox([-6, -4, -20], [6, 14, 20]);
    const hw = (Z, Y) => { const b = Z > 10 ? Math.sqrt(Math.max(0, 1 - ((Z - 10) / 7.5) ** 2)) : Z < -14 ? 0.85 + 0.15 * (Z + 17) / 3 : 1; return 4.5 * b * (Y < -1 ? 0.88 : 1); };
    v.fill([-6, -3.5, -17, 6, 3, 17.5], (X, Y, Z) => Math.abs(X) < hw(Z, Y), (X, Y, Z) => Y < -0.5 ? C.hullRed : Y > 2.4 ? C.deck : C.hull);
    // containers: rows of coloured boxes on deck
    for (let z = -9; z < 10; z += 3.5) for (let x = -3.5; x < 3.5; x += 2.5) {
      const h = 2 + Math.floor(M.h1(x * 3 + z * 7) * 3) * 1.5, c = C.box[Math.floor(M.h1(x * 11 + z * 5) * C.box.length)];
      v.fill([x, 3, z, x + 2.4, 3 + h, z + 3.4], () => true, (X, Y, Z) => (Math.floor(Y * 2) % 3 === 0 ? c.map(q => q * 0.82) : c));
    }
    // the bridge at the stern
    v.fill([-4, 3, -15.5, 4, 11, -11], () => true, (X, Y, Z) => (Y > 9 && Y < 10.5 && (Z > -11.6 || Math.abs(X) > 3.5)) ? C.glass : C.white);
    v.fill([-1, 11, -14, 1, 13, -12.5], () => true, C.hullRed);
    return v;
  };
  M.buildFloor = () => {
    const f = new THREE.Mesh(new THREE.PlaneGeometry(2000, 2000).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: M.color(M.PAL.floor), roughness: 1 }));
    f.position.y = -30; f.receiveShadow = true; return f;
  };
})();
