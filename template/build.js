// build.js: Hagia Sophia in voxels (1 voxel = 1 m), standing on a cut block of ground.
// X runs east (+) to west (-), Z south (+) to north (-), Y up; the floor under the dome's centre is (0, 0, 0).
// Rough real sizes: main body about 80 x 70 m, dome about 31 m across, its top about 55 m up, minarets about 60 m.
(function () {
  const C = M.C = {
    wall: [214, 150, 116], wall2: [192, 128, 98], trim: [236, 196, 160], lead: [126, 138, 152], lead2: [104, 116, 132],
    win: [48, 54, 72], mosaic: [214, 172, 92], mosaic2: [190, 146, 70], glow: [255, 230, 168], marble: [232, 226, 214], minaret: [238, 230, 214], gold: [228, 182, 74],
    pave: [226, 218, 202], grass: [124, 170, 84], grass2: [104, 150, 70], leaf: [84, 136, 66], trunk: [120, 88, 60],
    soil1: [204, 168, 124], soil2: [176, 136, 100], soil3: [146, 112, 86], rock: [124, 116, 108],
  };
  const R = 15.5;                       // dome radius
  M.DOME = { R, base: 41, rise0: 13, rise1: 19 };   // rise0 = the first dome (fell 558), rise1 = the dome rebuilt higher

  // a dome shell (outer surface of an ellipsoid), with 40 ribs and 40 windows round its foot
  M.domeTest = (rise, base = M.DOME.base) => (X, Y, Z) => {
    if (Y < base) return false;
    const r = Math.hypot(X, Z), e = (r * r) / (R * R) + ((Y - base) * (Y - base)) / (rise * rise);
    const a = (Math.atan2(Z, X) / (Math.PI * 2) + 1) % 1, f = a * 40 - Math.floor(a * 40), rib = Math.min(f, 1 - f) / 40 * Math.PI * 2 * r < 0.55 && Y > base + 3 && r > 6;   // a 1-voxel line
    const er = (r * r) / ((R + 1) * (R + 1)) + ((Y - base) * (Y - base)) / ((rise + 1) * (rise + 1));
    return (e <= 1 || (rib && er <= 1)) && e > Math.pow((R - 1.8) / R, 2);       // 40 ribs stand one voxel proud
  };
  M.domeColour = (rise, base = M.DOME.base) => (X, Y, Z) => {
    const a = (Math.atan2(Z, X) / (Math.PI * 2) + 1) % 1, k = a * 40, f = k - Math.floor(k);
    if (Y < base + 3) return f > 0.3 && f < 0.7 ? C.win : C.trim;                                // the ring of 40 windows
    const r = Math.hypot(X, Z), e = (r * r) / (R * R) + ((Y - base) * (Y - base)) / (rise * rise);
    if (e < Math.pow((R - 1.0) / R, 2)) return M.h1(X * 5.1 + Y * 3.3 + Z * 7.7) > 0.25 ? C.mosaic : C.mosaic2;   // inside: gold mosaic
    return Math.min(f, 1 - f) / 40 * Math.PI * 2 * r < 0.55 && r > 6 && e > 1.0 ? C.lead2 : C.lead;                                       // 40 ribs (the proud voxels)
  };

  M.buildSophia = () => {
    const v = new M.Vox([-60, -14, -56], [60, 66, 56]);
    // ---- the ground block: soil layers under a paved, planted top
    v.fill([-58, -13, -50, 58, 0, 50], () => true, (X, Y, Z) => {
      const w = Math.sin(X * 0.11) * 0.8 + Math.sin(Z * 0.07 + 1) * 0.6;
      return Y > -1 ? C.pave : Y > -4 + w ? C.soil1 : Y > -8 + w ? C.soil2 : Y > -11.5 + w ? C.soil3 : C.rock;
    });
    v.fill([-58, -1, -50, 58, 0, 50], (X, Y, Z) => (Math.abs(X) > 46 || Math.abs(Z) > 41) && !(Math.abs(Z) < 4 && X < 0), (X, Y, Z) => (M.h1(X * 3.1 + Z * 7.7) > 0.5 ? C.grass : C.grass2));
    // trees in the gardens
    for (let i = 0; i < 26; i++) {
      const tx = Math.round(-55 + M.h1(i * 9.1) * 110), tz = Math.round((M.h1(i * 4.3) > 0.5 ? 1 : -1) * (43 + M.h1(i * 2.7) * 5));
      const h = 3 + Math.floor(M.h1(i * 5.5) * 3);
      v.box(tx, 0, tz, tx + 1, h, tz + 1, C.trunk);
      v.fill([tx - 3, h - 1, tz - 3, tx + 4, h + 4, tz + 4], (X, Y, Z) => Math.hypot(X - tx - 0.5, (Y - h - 1) * 1.2, Z - tz - 0.5) < 2.6, C.leaf);
    }
    // ---- the main body: aisles and galleries, with two rows of windows
    v.fill([-36, 0, -33, 36, 24, 33], () => true, (X, Y, Z) => {
      const edge = Math.abs(X) > 35 || Math.abs(Z) > 32;
      const row = (Y > 5 && Y < 9) || (Y > 14 && Y < 18);
      const col = Math.abs(X) > 35 ? (Math.abs(Z) % 4 > 2.2) : (Math.abs(X) % 4 > 2.2);
      if (edge && row && col) return C.win;
      return Y > 23 ? C.lead : (Y > 21.5 ? C.trim : (Y < 1 ? C.wall2 : C.wall));
    });
    // the narthex on the west side and the apse on the east
    v.fill([-44, 0, -24, -36, 17, 24], () => true, (X, Y, Z) => Y > 16 ? C.lead : (X < -43 && Y > 5 && Y < 12 && Math.abs(Z) % 4 > 2.2 ? C.win : C.wall));
    v.fill([36, 0, -10, 46, 26, 10], (X, Y, Z) => X < 36.5 || Math.hypot(X - 36, Z) < 9.5, (X, Y, Z) => Y > 25 ? C.lead : (Y > 10 && Y < 16 && M.h1(Math.floor(Math.atan2(Z, X - 36) * 3)) > 0.3 && Math.hypot(X - 36, Z) > 8.6 ? C.win : C.wall));
    // ---- the four great buttress towers (north and south)
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const x0 = sx > 0 ? 11 : -19, z0 = sz > 0 ? 17 : -38;
      v.fill([x0, 0, z0, x0 + 8, 36, z0 + 21], (X, Y, Z) => Y < 32 + (sz > 0 ? (z0 + 21 - Z) : (Z - z0)) * 0.25, (X, Y, Z) => Y > 30 ? C.lead : C.wall2);
    }
    // ---- the central square: walls up to the dome, the big arched north and south walls full of windows
    v.fill([-16, 24, -16, 16, 41, 16], () => true, (X, Y, Z) => {
      const tymp = Math.abs(Z) > 15 && Math.abs(X) < 13 && Y > 26 && Y < 38;
      if (tymp && Math.abs(X) % 4 > 2.3 && (Y % 6) > 2.5) return C.win;
      return Y > 39 ? C.trim : C.wall;
    });
    // ---- east and west half domes, and the four small half domes beside them
    for (const s of [-1, 1]) {
      v.fill([s > 0 ? 15 : -32, 24, -16, s > 0 ? 32 : -15, 40, 16], (X, Y, Z) => Math.hypot(X - 16 * s, Z) < 15.5 && X * s > 15, (X, Y, Z) => Y > 38 ? C.trim : C.wall);
      v.fill([s > 0 ? 15 : -32, 40, -16, s > 0 ? 32 : -15, 52, 16], (X, Y, Z) => X * s > 15 && (Math.pow(X - 16 * s, 2) + Z * Z) / (15.5 * 15.5) + Math.pow(Y - 40, 2) / 121 <= 1, (X, Y, Z) => (Y < 42 && (Math.floor(Math.atan2(Z, X - 16 * s) * 4) % 2 === 0) && Math.hypot(X - 16 * s, Z) > 14.4) ? C.win : C.lead);
      for (const zz of [-9, 9]) v.fill([s > 0 ? 22 : -36, 24, zz - 8, s > 0 ? 36 : -22, 32, zz + 8], (X, Y, Z) => (Math.pow(X - 28 * s, 2) + Math.pow(Z - zz, 2)) / 49 + Math.pow(Y - 24, 2) / 49 <= 1 && X * s > 22, C.lead);
    }
    // ---- the dome is not in this grid: it is built in its own grids, so it can fall and be built again
    // ---- the four minarets
    for (const [mx, mz] of [[-41, -37], [-41, 37], [39, -37], [39, 37]]) {
      const top = 52 + (mx < 0 ? 0 : -4);
      v.fill([mx - 3, 0, mz - 3, mx + 4, top + 12, mz + 4], (X, Y, Z) => {
        const r = Math.hypot(X - mx - 0.5, Z - mz - 0.5);
        if (Y < 6) return r < 3.2;                                      // the base
        if (Y < top) return r < 1.9 || ((Math.abs(Y - 30) < 0.6 || Math.abs(Y - top + 9) < 0.6) && r < 3.0);   // shaft and balconies
        return r < 1.9 * (1 - (Y - top) / 11);                          // the cone
      }, (X, Y, Z) => Y >= top ? (Y > top + 9.5 ? C.gold : C.lead) : C.minaret);
    }
    // ---- the inside: the building is not a solid block. Thick outer walls; inside, the nave (open up to the domes),
    // aisles with rows of marble columns, a gallery floor half way up and a marble floor, so that a building rising
    // layer by layer (or cut open) shows a real interior.
    const nave = (X, Z) => Math.hypot(X, Z) < 13.5 || (Math.abs(Z) < 13.5 && Math.abs(X) < 30 && Math.hypot(Math.abs(X) - 16, Z) < 14.2) || (Math.abs(Z) < 13.5 && Math.abs(X) < 16);
    const inBody = (X, Z) => Math.abs(X) < 33.5 && Math.abs(Z) < 30.5;
    const pier = (X, Z) => (Math.abs(Math.abs(X) - 14.5) < 1.6 && Math.abs(Math.abs(Z) - 14.5) < 1.6);          // the four great piers
    const column = (X, Z) => { const fx = ((X % 4.5) + 4.5) % 4.5, fz = ((Z % 4.5) + 4.5) % 4.5; return fx < 1 && fz < 1; };
    v.fill([-33.5, 1, -30.5, 33.5, 22.5, 30.5], (X, Y, Z) => inBody(X, Z) && !pier(X, Z), (X, Y, Z) => {
      if (nave(X, Z)) return 0;                                                        // the nave: open
      if (Math.abs(Y - 12.25) < 0.3) return C.trim;                                    // the gallery floor
      if (column(X, Z)) return C.marble;                                               // columns in the aisles and the gallery
      if (Math.abs(Z) > 14.5 && Math.abs(Z) < 15.5 && Math.abs(X) < 16 && Y > 13) return C.wall;   // the gallery's arcade wall
      return 0;
    });
    // the nave stays open above the aisles' roof, up to the domes (the central square, the half domes' halls)
    v.fill([-32, 22.5, -15, 32, 41, 15], (X, Y, Z) => nave(X, Z) && Y < (Math.hypot(X, Z) < 13.5 ? 41 : 39.5), 0);
    // floors: marble in a two-tone grid
    v.fill([-33.5, 0, -30.5, 33.5, 1, 30.5], (X, Y, Z) => inBody(X, Z), (X, Y, Z) => ((Math.floor(X / 2) + Math.floor(Z / 2)) % 2 ? C.marble : C.trim));
    return v;
  };
  // the domes in their own grids: rise0 (the first, lower one) and rise1 (rebuilt higher)
  M.buildDome = rise => {
    const v = new M.Vox([-17, 40, -17], [17, 62, 17]);
    v.fill([-17, M.DOME.base, -17, 17, 62, 17], M.domeTest(rise), M.domeColour(rise));
    // the gold crescent finial on top of the dome
    v.box(0, M.DOME.base + rise, 0, 1, M.DOME.base + rise + 2, 1, C.gold);
    return v;
  };
})();
// the floor far below the floating block (it takes the block's shadow)
M.buildFloor = () => {
  const f = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: M.color(M.PAL.floor), roughness: 1 }));
  f.position.y = -26; f.receiveShadow = true; return f;
};
