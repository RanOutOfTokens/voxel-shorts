// core.js: maths, timing helpers, the camera path, the palette and the renderer. Everything hangs off window.M.
// The picture is a pure function of t (seconds): no Math.random, no clocks, no state carried between frames.
(function () {
  const M = window.M = {};
  M.W = 1080; M.H = 1920; M.FPS = 60;

  // ---------- small maths
  M.clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  M.lerp = (a, b, k) => a + (b - a) * k;
  M.prog = (t, a, b) => M.clamp((t - a) / (b - a));                 // 0 before a, 1 after b
  M.smooth = k => k * k * (3 - 2 * k);
  M.ease = k => k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;   // in-out cubic
  M.out = k => 1 - Math.pow(1 - k, 3);                              // out cubic
  M.outQuint = k => 1 - Math.pow(1 - k, 5);
  M.ramp = (t, a, b, f = M.ease) => f(M.prog(t, a, b));
  M.h1 = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };   // seeded 0..1
  M.noise = (t, seed) => {                                          // smooth 1D value noise, -1..1
    const i = Math.floor(t), f = t - i, u = f * f * (3 - 2 * f);
    return M.lerp(M.h1(i + seed * 57.3), M.h1(i + 1 + seed * 57.3), u) * 2 - 1;
  };

  // ---------- the voice: word timings from words.js (window.WORDS = [{w, s, e}])
  M.WORDS = window.WORDS || [];
  const norm = s => s.toLowerCase().replace(/[^a-z0-9]/g, '');
  // at('dome', 2) = start of the 2nd word "dome"; at('dome', 1, 'e') = its end
  M.at = (word, nth = 1, key = 's') => {
    let n = 0;
    for (const w of M.WORDS) if (norm(w.w) === norm(word) && ++n === nth) return w[key];
    throw new Error('word not found in words.js: ' + word + ' #' + nth);
  };
  M.VO_END = M.WORDS.length ? M.WORDS[M.WORDS.length - 1].e : 20;

  // ---------- camera: keys [t, [px,py,pz], [tx,ty,tz], fov]. A cubic Hermite spline through all keys, so the camera
  // moves in one continuous take; the first and last key ease in and out. A slow hand-held drift rides on top (amplitude in metres).
  M.cameraPath = (keys, drift = 0.06) => {
    const T = keys.map(k => k[0]);
    const comp = keys.map(k => [...k[1], ...k[2], k[3]]);
    const n = keys.length, D = comp[0].length;
    // monotone tangents (Fritsch-Carlson): smooth, and never overshooting a key (a big move after a key, like a rise
    // to a map, cannot pull the camera backwards or down before it)
    const tang = comp.map((c, i) => c.map((v, d) => {
      if (i === 0 || i === n - 1) return 0;
      const h0 = T[i] - T[i - 1], h1 = T[i + 1] - T[i], d0 = (comp[i][d] - comp[i - 1][d]) / h0, d1 = (comp[i + 1][d] - comp[i][d]) / h1;
      if (d0 * d1 <= 0) return 0;
      const w1 = 2 * h1 + h0, w2 = h1 + 2 * h0;
      return (w1 + w2) / (w1 / d0 + w2 / d1);
    }));
    return t => {
      let i = 0; while (i < n - 2 && t > T[i + 1]) i++;
      const h = T[i + 1] - T[i], u = M.clamp((t - T[i]) / h);
      const h00 = 2 * u * u * u - 3 * u * u + 1, h10 = u * u * u - 2 * u * u + u, h01 = -2 * u * u * u + 3 * u * u, h11 = u * u * u - u * u;
      const v = new Array(D);
      for (let d = 0; d < D; d++) v[d] = h00 * comp[i][d] + h10 * h * tang[i][d] + h01 * comp[i + 1][d] + h11 * h * tang[i + 1][d];
      if (t < T[0]) for (let d = 0; d < D; d++) v[d] = comp[0][d];
      if (t > T[n - 1]) for (let d = 0; d < D; d++) v[d] = comp[n - 1][d];
      const dr = [M.noise(t * 0.35, 1), M.noise(t * 0.31, 2), M.noise(t * 0.27, 3)];
      return { pos: [v[0] + dr[0] * drift, v[1] + dr[1] * drift, v[2] + dr[2] * drift], tgt: [v[3], v[4], v[5]], fov: v[6] };
    };
  };

  // ---------- the palette (sRGB 0..255): a bright day. Models choose their own colours; these are the room and the type.
  M.PAL = {
    accent: [234, 92, 36],       // burnt orange: the ONE colour for what the voice names (type, marks, a highlight)
    ink: [40, 34, 46],           // dark marks and edges
    paper: [255, 251, 240],      // the light letter fill
    bgTop: [150, 196, 236], bgBot: [232, 236, 228],   // the sky behind everything
    fog: [210, 226, 236], floor: [214, 222, 214],     // haze, and the floor far below the floating block
  };
  M.lin = c => c.map(v => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
  M.color = c => new THREE.Color().setRGB(...M.lin(c));
  M.css = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

  // ---------- renderer, scene, lights
  M.init = () => {
    const canvas = document.getElementById('c');
    const r = M.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
    r.setPixelRatio(1); r.setSize(M.W, M.H, false);
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.outputColorSpace = THREE.LinearSRGBColorSpace;          // the final pass in post.js does tone mapping + sRGB
    const scene = M.scene = new THREE.Scene();
    M.camera = new THREE.PerspectiveCamera(30, M.W / M.H, 1, 900);
    // a cool sky fill and a warm sun with soft shadows
    M.hemi = new THREE.HemisphereLight(0xcfe4ff, 0x9a8a70, 1.25); scene.add(M.hemi);
    const sun = M.sun = new THREE.DirectionalLight(0xfff2dc, 3.6);
    const sc = sun.shadow.camera; sc.left = -75; sc.right = 75; sc.top = 75; sc.bottom = -75; sc.near = 1; sc.far = 320;
    sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096);
    sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; sun.shadow.radius = 3;
    scene.add(sun); scene.add(sun.target);
    // the sky: a vertical gradient behind everything
    const bc = document.createElement('canvas'); bc.width = 4; bc.height = 512;
    const bg = bc.getContext('2d'), gr = bg.createLinearGradient(0, 0, 0, 512);
    gr.addColorStop(0, M.css(M.PAL.bgTop)); gr.addColorStop(1, M.css(M.PAL.bgBot)); bg.fillStyle = gr; bg.fillRect(0, 0, 4, 512);
    const bt = new THREE.CanvasTexture(bc); bt.colorSpace = THREE.SRGBColorSpace; scene.background = bt;
    scene.fog = new THREE.Fog(new THREE.Color().setRGB(...M.lin(M.PAL.fog)), 220, 600);   // far things melt into the sky
  };
  // the sun as azimuth/elevation (degrees) around a target point
  M.setSun = (az, el, at = [0, 0, 0]) => {
    const a = az * Math.PI / 180, e = Math.min(80, el) * Math.PI / 180, d = 200;
    M.sun.position.set(at[0] + Math.cos(e) * Math.sin(a) * d, at[1] + Math.sin(e) * d, at[2] + Math.cos(e) * Math.cos(a) * d);
    M.sun.target.position.set(...at); M.sun.target.updateMatrixWorld();
  };

  // ---------- type: Inter Tight 800, as written (sentence case), tight; plain words white, the stressed word in the
  // accent colour. It stays clear of the busy voxels without a stroke or a box: a soft dark cloud sits behind the
  // words (sized to them), and every letter has a wide and a tight shadow.
  const FONT = px => `800 ${px}px "Inter Tight"`, TRACK = -2;
  const cloud = (g, cx, cy, w, h, a) => {           // a soft dark ellipse behind a block of type
    const r = Math.max(w, h) / 2, grd = g.createRadialGradient(0, 0, 0, 0, 0, r);
    grd.addColorStop(0, `rgba(8,10,20,${0.58 * a})`); grd.addColorStop(0.55, `rgba(8,10,20,${0.38 * a})`); grd.addColorStop(1, 'rgba(8,10,20,0)');
    g.save(); g.translate(cx, cy); g.scale(w / (2 * r), h / (2 * r)); g.fillStyle = grd; g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fill(); g.restore();
  };
  const letters = (g, text, x, y, a) => {           // fill with a wide soft shadow, then again with a tight one
    g.globalAlpha = a; g.shadowColor = 'rgba(6,8,16,0.65)'; g.shadowBlur = 28; g.shadowOffsetY = 4; g.fillText(text, x, y);
    g.shadowColor = 'rgba(6,8,16,0.55)'; g.shadowBlur = 5; g.shadowOffsetY = 2; g.fillText(text, x, y);
  };
  // M.label: one line of type in the scene (an ocean on a map, "+6 m", a compartment number). o = {align, a, cloud}
  M.label = (g, text, x, y, px, fill, o = {}) => {
    const a = o.a == null ? 1 : o.a; if (a <= 0.001) return;
    g.save(); g.font = FONT(px); g.textAlign = o.align || 'left'; if ('letterSpacing' in g) g.letterSpacing = TRACK + 'px';
    if (o.cloud !== false) { const w = g.measureText(text).width, cx = o.align === 'center' ? x : o.align === 'right' ? x - w / 2 : x + w / 2; cloud(g, cx, y - px * 0.35, w + px * 1.6, px * 2.1, a); }
    g.fillStyle = M.css(fill); letters(g, text, x, y, a); g.restore();
  };
  // captions: [t0, t1, [[word, accent?], …]] — two words is best. Centred on x = 504 (clear of the Shorts buttons), at
  // y = 1350 (above the title area). Words rise in one after another; a caption leaves before the next one comes.
  const PX = 100;
  M.caption = (g, t, c, y = 1350, until = Infinity) => {
    const [t0, t10, words] = c, t1 = Math.min(t10, until); if (t < t0 || t > t1 + 0.3) return;
    const fade = 1 - M.ramp(t, t1, t1 + 0.3);
    g.save(); g.font = FONT(PX); if ('letterSpacing' in g) g.letterSpacing = TRACK + 'px';
    const ws = words.map(([w]) => g.measureText(w).width), sp = 26, lh = 112, lines = [[]]; let lw = 0;
    words.forEach((wd, i) => { if (lw && lw + sp + ws[i] > 860) { lines.push([]); lw = 0; } lines[lines.length - 1].push(i); lw += (lw ? sp : 0) + ws[i]; });
    const widths = lines.map(ln => ln.reduce((a, i) => a + ws[i], 0) + sp * (ln.length - 1));
    cloud(g, 504, y - PX * 0.35 + (lines.length - 1) * lh / 2, Math.max(...widths) + 220, lines.length * lh + 150, M.ramp(t, t0, t0 + 0.35) * fade);
    lines.forEach((ln, li) => {
      let x = 504 - widths[li] / 2;
      for (const i of ln) {
        const k = M.ramp(t, t0 + i * 0.12, t0 + i * 0.12 + 0.42, M.out), a = k * fade;
        if (a > 0.001) { g.fillStyle = M.css(words[i][1] ? M.PAL.accent : M.PAL.paper); letters(g, words[i][0], x, y + li * lh + (1 - k) * 16, a); }
        x += ws[i] + sp;
      }
    });
    g.restore();
  };
  // all captions of a film: only one at a time (each one leaves just before the next one starts)
  // (?nocap hides them: clean stills for thumbnails or font tests)
  const NOCAP = new URLSearchParams(location.search).has('nocap');
  M.captions = (g, t, caps, y = 1350) => !NOCAP && caps.forEach((c, i) => M.caption(g, t, c, y, i + 1 < caps.length ? caps[i + 1][0] - 0.3 : Infinity));
})();
