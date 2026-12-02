// voxel.js: the world is built from voxels and drawn as real 3D cubes at full resolution.
// The look comes from the model, not from a screen filter: every cube face is lit by the sun, casts and takes shadows,
// and every corner carries its own ambient occlusion (the darkening where cubes meet), like a voxel-art render.
//
//   const v = new M.Vox([x0, y0, z0], [x1, y1, z1]);    // bounds in metres; the voxel size is M.VS metres
//   v.set(x, y, z, colour) · v.box(x0, y0, z0, x1, y1, z1, colour) · v.fill(bounds, test, colour)   (all in metres)
//        colour = [r, g, b] (sRGB 0..255), a function of the voxel's centre (X, Y, Z), or 0 to clear
//   v.mesh()  → one BufferGeometry: only the faces that touch air, with per-vertex colour, AO and the voxel's centre
//   v.list()  → every filled voxel as [X, Y, Z (centre, metres), colour]
//   M.voxBits(list) → an InstancedMesh of loose cubes (for voxels that move: falling, flying back)
(function () {
  M.VS = 0.5;                                      // voxel size in metres (0.5 = fine; 1 = chunky)
  const AO = [0.52, 0.68, 0.84, 1.0];             // brightness of a corner with 3, 2, 1, 0 neighbours around it
  class Vox {
    constructor(min, max, size = M.VS) {
      this.s = size; this.min = min;
      this.sx = Math.round((max[0] - min[0]) / size); this.sy = Math.round((max[1] - min[1]) / size); this.sz = Math.round((max[2] - min[2]) / size);
      this.d = new Int32Array(this.sx * this.sy * this.sz);   // 0 = air, else 0xRRGGBB + 1
    }
    // index of voxel (ix, iy, iz) in the grid, or -1 outside
    k(ix, iy, iz) { return ix < 0 || iy < 0 || iz < 0 || ix >= this.sx || iy >= this.sy || iz >= this.sz ? -1 : (iy * this.sz + iz) * this.sx + ix; }
    at(ix, iy, iz) { const k = this.k(ix, iy, iz); return k < 0 ? 0 : this.d[k]; }
    set(x, y, z, c) {
      const k = this.k(Math.floor((x - this.min[0]) / this.s), Math.floor((y - this.min[1]) / this.s), Math.floor((z - this.min[2]) / this.s));
      if (k >= 0) this.d[k] = c ? ((c[0] << 16) | (c[1] << 8) | c[2]) + 1 : 0;
    }
    // fill every voxel whose centre (X, Y, Z) lies in bounds [x0, y0, z0, x1, y1, z1] and passes test(X, Y, Z)
    fill(b, test, c) {
      const s = this.s, m = this.min, lo = i => Math.max(0, Math.floor((b[i] - m[i]) / s)), hi = (i, n) => Math.min(n, Math.ceil((b[i + 3] - m[i]) / s));
      for (let iy = lo(1); iy < hi(1, this.sy); iy++) for (let iz = lo(2); iz < hi(2, this.sz); iz++) for (let ix = lo(0); ix < hi(0, this.sx); ix++) {
        const X = m[0] + (ix + 0.5) * s, Y = m[1] + (iy + 0.5) * s, Z = m[2] + (iz + 0.5) * s;
        if (X < b[0] || X > b[3] || Y < b[1] || Y > b[4] || Z < b[2] || Z > b[5] || !test(X, Y, Z)) continue;
        const col = typeof c === 'function' ? c(X, Y, Z) : c;
        this.d[(iy * this.sz + iz) * this.sx + ix] = col ? ((col[0] << 16) | (col[1] << 8) | col[2]) + 1 : 0;
      }
    }
    box(x0, y0, z0, x1, y1, z1, c) { this.fill([x0, y0, z0, x1, y1, z1], () => true, c); }
    mesh(opt = {}) {
      const jit = opt.jitter == null ? 0.045 : opt.jitter, s = this.s, m = this.min;
      let cap = 1 << 20, n = 0, P = new Float32Array(cap * 3), Nn = new Int8Array(cap * 3), C = new Float32Array(cap * 3), H = new Float32Array(cap * 3);
      let I = new Uint32Array(cap * 1.5), ni = 0;
      const grow = () => {
        cap *= 2; const g3 = (a, T) => { const b = new T(cap * 3); b.set(a); return b; };
        P = g3(P, Float32Array); Nn = g3(Nn, Int8Array); C = g3(C, Float32Array); H = g3(H, Float32Array);
        const i2 = new Uint32Array(cap * 1.5); i2.set(I); I = i2;
      };
      // per face: normal, the 4 corners (unit offsets, counter-clockwise from outside), and for each corner the two side
      // neighbours and the corner neighbour in the layer the face looks into (for AO)
      const FACES = [
        [[1, 0, 0], [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]]], [[-1, 0, 0], [[0, 0, 1], [0, 1, 1], [0, 1, 0], [0, 0, 0]]],
        [[0, 1, 0], [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]]], [[0, -1, 0], [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]]],
        [[0, 0, 1], [[1, 0, 1], [1, 1, 1], [0, 1, 1], [0, 0, 1]]], [[0, 0, -1], [[0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 0]]],
      ].map(([nr, cs]) => {
        const ax = [0, 1, 2].filter(k => nr[k] === 0);
        return { nr, cs: cs.map(c => {
          const o = c.map(v => v * 2 - 1), s1 = [...nr], s2 = [...nr], cc = [...nr];
          s1[ax[0]] += o[ax[0]]; s2[ax[1]] += o[ax[1]]; cc[ax[0]] += o[ax[0]]; cc[ax[1]] += o[ax[1]];
          return { c, s1, s2, cc };
        }) };
      });
      const lut = new Float32Array(256); for (let i = 0; i < 256; i++) { const v = i / 255; lut[i] = v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }
      const at = (x, y, z) => this.at(x, y, z) !== 0;
      const ao = [0, 0, 0, 0];
      for (let iy = 0; iy < this.sy; iy++) for (let iz = 0; iz < this.sz; iz++) for (let ix = 0; ix < this.sx; ix++) {
        const v = this.d[(iy * this.sz + iz) * this.sx + ix]; if (!v) continue;
        const col = v - 1, j = 1 + (M.h1(ix * 73.1 + iy * 19.7 + iz * 41.3) - 0.5) * 2 * jit;   // each cube a touch lighter or darker
        const r = lut[Math.min(255, Math.round(((col >> 16) & 255) * j))], g = lut[Math.min(255, Math.round(((col >> 8) & 255) * j))], b = lut[Math.min(255, Math.round((col & 255) * j))];
        const cx = m[0] + (ix + 0.5) * s, cy = m[1] + (iy + 0.5) * s, cz = m[2] + (iz + 0.5) * s;
        for (const F of FACES) {
          const nr = F.nr;
          if (at(ix + nr[0], iy + nr[1], iz + nr[2])) continue;
          if (n + 4 > cap) grow();
          const base = n;
          for (let q = 0; q < 4; q++) {
            const { c, s1, s2, cc } = F.cs[q];
            const A = at(ix + s1[0], iy + s1[1], iz + s1[2]) ? 1 : 0, B = at(ix + s2[0], iy + s2[1], iz + s2[2]) ? 1 : 0, Cc = at(ix + cc[0], iy + cc[1], iz + cc[2]) ? 1 : 0;
            const occ = A && B ? 0 : 3 - (A + B + Cc); ao[q] = occ; const k = AO[occ];
            const p = n * 3;
            P[p] = m[0] + (ix + c[0]) * s; P[p + 1] = m[1] + (iy + c[1]) * s; P[p + 2] = m[2] + (iz + c[2]) * s;
            Nn[p] = nr[0]; Nn[p + 1] = nr[1]; Nn[p + 2] = nr[2];
            C[p] = r * k; C[p + 1] = g * k; C[p + 2] = b * k;
            H[p] = cx; H[p + 1] = cy; H[p + 2] = cz;
            n++;
          }
          // flip the quad's diagonal so the AO gradient does not crease
          if (ao[0] + ao[2] > ao[1] + ao[3]) { I[ni++] = base; I[ni++] = base + 1; I[ni++] = base + 2; I[ni++] = base; I[ni++] = base + 2; I[ni++] = base + 3; }
          else { I[ni++] = base + 1; I[ni++] = base + 2; I[ni++] = base + 3; I[ni++] = base + 1; I[ni++] = base + 3; I[ni++] = base; }
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(P.slice(0, n * 3), 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(Nn.slice(0, n * 3), 3, true));
      geo.setAttribute('color', new THREE.BufferAttribute(C.slice(0, n * 3), 3));
      geo.setAttribute('vc', new THREE.BufferAttribute(H.slice(0, n * 3), 3));
      geo.setIndex(new THREE.BufferAttribute(I.slice(0, ni), 1));
      M.stats = Object.assign(M.stats || {}, { faces: (M.stats && M.stats.faces || 0) + n / 4 });
      return geo;
    }
    list(test) {
      const out = [], s = this.s, m = this.min;
      for (let iy = 0; iy < this.sy; iy++) for (let iz = 0; iz < this.sz; iz++) for (let ix = 0; ix < this.sx; ix++) {
        const v = this.d[(iy * this.sz + iz) * this.sx + ix]; if (!v) continue;
        const X = m[0] + (ix + 0.5) * s, Y = m[1] + (iy + 0.5) * s, Z = m[2] + (iz + 0.5) * s;
        // only cubes with at least one open side (the hidden middle of a thick shell is never seen)
        if (this.at(ix + 1, iy, iz) && this.at(ix - 1, iy, iz) && this.at(ix, iy + 1, iz) && this.at(ix, iy - 1, iz) && this.at(ix, iy, iz + 1) && this.at(ix, iy, iz - 1)) continue;
        if (!test || test(X, Y, Z)) out.push([X, Y, Z, v - 1]);
      }
      return out;
    }
  }
  M.Vox = Vox;

  // a material for voxel meshes: vertex colours (with the AO baked in), plus
  //  - a build level: voxels whose centre is above uLevel are not drawn, so a building rises layer by layer;
  //  - a ring wipe: ring = (cx, cz, r, mode): mode 1 hides voxels inside r, mode -1 hides those outside (two worlds swap);
  //  - a section: voxels whose centre is in front of uCut (z, only below uCutY) or beyond uCutX (x) are not drawn, and wherever that opens a solid wall,
  //    its inside is shown flat in a cut colour (the back faces): soil layers below ground, brick above, like the
  //    section of an architect's model
  // o.soil = false: the section is one flat colour everywhere (a ship), instead of soil below Y = 0
  M.voxMaterial = (o = {}) => {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0, side: THREE.DoubleSide, shadowSide: THREE.FrontSide });
    m.userData.level = { value: 1e9 }; m.userData.cut = { value: 1e9 }; m.userData.cutX = { value: 1e9 }; m.userData.cutY = { value: 1e9 }; m.userData.ring = { value: new THREE.Vector4(0, 0, 0, 0) }; m.userData.cutCol = { value: M.color([232, 178, 146]) };
    const soil = [M.color([196, 158, 114]), M.color([168, 128, 94]), M.color([138, 106, 82])].map(c => `vec3(${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)})`);
    m.onBeforeCompile = sh => {
      sh.uniforms.uLevel = m.userData.level; sh.uniforms.uCut = m.userData.cut; sh.uniforms.uCutX = m.userData.cutX; sh.uniforms.uCutY = m.userData.cutY; sh.uniforms.uRing = m.userData.ring; sh.uniforms.uCutCol = m.userData.cutCol;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 vc; varying vec3 vVc;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvVc = vc;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vVc; uniform float uLevel, uCut, uCutX, uCutY; uniform vec3 uCutCol; uniform vec4 uRing;').replace('void main() {', 'void main() {\n  if (vVc.y > uLevel || (vVc.z > uCut && vVc.y < uCutY) || vVc.x > uCutX) discard;\n  float rd = length(vVc.xz - uRing.xy);\n  if ((uRing.w > 0.5 && rd < uRing.z) || (uRing.w < -0.5 && rd > uRing.z)) discard;')
        .replace('#include <color_fragment>', '#include <color_fragment>\n  vec3 cutC = ' + (o.soil === false ? 'uCutCol' : 'vVc.y > 0.0 ? uCutCol : (vVc.y > -4.0 ? ' + soil[0] + ' : (vVc.y > -8.0 ? ' + soil[1] + ' : ' + soil[2] + '))') + ';\n  if (!gl_FrontFacing) diffuseColor.rgb = vec3(0.0);')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  if (!gl_FrontFacing) totalEmissiveRadiance = cutC * 0.92;');
    };
    return m;
  };
  // loose cubes: one instance per voxel; place(i, x, y, z, rx, rz, scale) moves one. Colours are per instance.
  M.voxBits = (list, mat) => {
    const geo = new THREE.BoxGeometry(M.VS, M.VS, M.VS);
    const im = new THREE.InstancedMesh(geo, mat || new THREE.MeshStandardMaterial({ roughness: 0.9 }), list.length);
    im.castShadow = im.receiveShadow = true;
    const col = new THREE.Color();
    list.forEach((v, i) => { const c = v[3]; col.setRGB(((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255, THREE.SRGBColorSpace); im.setColorAt(i, col); });
    const o = new THREE.Object3D();
    im.userData.place = (i, x, y, z, rx = 0, rz = 0, s = 1) => { o.position.set(x, y, z); o.rotation.set(rx, 0, rz); o.scale.setScalar(s); o.updateMatrix(); im.setMatrixAt(i, o.matrix); };
    im.userData.list = list;
    return im;
  };
})();
