// post.js: the lens. The scene is drawn once into a multisampled target (colour + depth); then
//   1. ambient occlusion from the depth alone, at half size (soft contact shadows on top of the voxels' own AO),
//   2. a depth-aware blur of it,
//   3. the final pass: AO, depth of field (a diorama feel), tone mapping, a light vignette, fine grain, and the 2D
//      layer (type and marks from film.js) on top.
// Cheap on purpose: 4 full-screen passes, 12 AO samples, 22 blur taps. Everything ends on one canvas (the renderer reads it).
(function () {
  const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
  const DEPTH = `
    uniform sampler2D tDepth; uniform float near, far; uniform vec2 pInv;   // pInv = (1/P[0][0], 1/P[1][1])
    float viewZ(vec2 uv){ float d = texture2D(tDepth, uv).x; return (near * far) / ((far - near) * d - far); }  // negative
    vec3 viewPos(vec2 uv){ float z = viewZ(uv); return vec3((uv * 2.0 - 1.0) * pInv * -z, z); }`;
  const AO = {
    uniforms: { tDepth: { value: null }, near: { value: 1 }, far: { value: 100 }, pInv: { value: new THREE.Vector2() }, P11: { value: 1 }, radius: { value: 1.4 }, res: { value: new THREE.Vector2() } },
    vertexShader: VERT,
    fragmentShader: `
      varying vec2 vUv; uniform float P11, radius; uniform vec2 res; ${DEPTH}
      void main(){
        float d0 = texture2D(tDepth, vUv).x; if (d0 >= 0.99999) { gl_FragColor = vec4(1.0); return; }
        vec3 p = viewPos(vUv); vec2 px = 1.0 / res;
        vec3 pr = viewPos(vUv + vec2(px.x, 0.0)), pl = viewPos(vUv - vec2(px.x, 0.0)), pu = viewPos(vUv + vec2(0.0, px.y)), pd = viewPos(vUv - vec2(0.0, px.y));
        vec3 dx = abs(pr.z - p.z) < abs(pl.z - p.z) ? pr - p : p - pl, dy = abs(pu.z - p.z) < abs(pd.z - p.z) ? pu - p : p - pd;
        vec3 n = normalize(cross(dx, dy));
        float rr = radius * P11 * 0.5 / -p.z;
        float ign = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
        float occ = 0.0;
        for (int i = 0; i < 12; i++) {
          float fi = float(i) + ign, a = fi * 2.39996, r = sqrt(fi / 12.0) * rr;
          vec3 q = viewPos(vUv + vec2(cos(a), sin(a) * res.x / res.y) * r);
          vec3 v = q - p; float d2 = dot(v, v);
          float fall = max(0.0, 1.0 - d2 / (radius * radius * 4.0));
          occ += max(0.0, dot(n, v) * inversesqrt(d2 + 1e-4) - 0.12) * fall;
        }
        gl_FragColor = vec4(vec3(clamp(1.0 - occ / 12.0 * 2.6, 0.0, 1.0)), 1.0);
      }`,
  };
  const BLUR = {
    uniforms: { tAO: { value: null }, tDepth: { value: null }, near: { value: 1 }, far: { value: 100 }, pInv: { value: new THREE.Vector2() }, dir: { value: new THREE.Vector2() } },
    vertexShader: VERT,
    fragmentShader: `
      varying vec2 vUv; uniform sampler2D tAO; uniform vec2 dir; ${DEPTH}
      void main(){
        float z0 = viewZ(vUv), s = 0.0, w = 0.0;
        for (int i = -5; i <= 5; i++) {
          vec2 uv = vUv + dir * float(i);
          float k = exp(-float(i * i) / 18.0) * exp(-abs(viewZ(uv) - z0) / (0.02 * -z0));
          s += texture2D(tAO, uv).r * k; w += k;
        }
        gl_FragColor = vec4(vec3(s / w), 1.0);
      }`,
  };
  const FINAL = {
    uniforms: {
      tColor: { value: null }, tAO: { value: null }, tDepth: { value: null }, tOver: { value: null }, near: { value: 1 }, far: { value: 100 }, pInv: { value: new THREE.Vector2() },
      res: { value: new THREE.Vector2() }, focus: { value: 50 }, aperture: { value: 0 }, maxBlur: { value: 9 }, aoAmt: { value: 0.85 },
      time: { value: 0 }, grain: { value: 0.022 }, vig: { value: 0.16 }, exposure: { value: 1.0 },
    },
    vertexShader: VERT,
    fragmentShader: `
      varying vec2 vUv; uniform sampler2D tColor, tAO, tOver; uniform vec2 res; uniform float focus, aperture, maxBlur, aoAmt, time, grain, vig, exposure; ${DEPTH}
      float h(vec2 p){ vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      vec3 shade(vec2 uv){ return texture2D(tColor, uv).rgb * mix(1.0, texture2D(tAO, uv).r, aoAmt); }
      float coc(vec2 uv){ return clamp(abs(1.0 / focus - 1.0 / max(0.1, -viewZ(uv))) * aperture, 0.0, maxBlur); }
      // Khronos PBR neutral tone mapping (keeps whites white and hues true)
      vec3 neutral(vec3 c){
        const float s = 0.8 - 0.04, ds = 0.15; float x = min(c.r, min(c.g, c.b)); float off = x < 0.08 ? x - 6.25 * x * x : 0.04; c -= off;
        float pk = max(c.r, max(c.g, c.b)); if (pk < s) return c; float d = 1.0 - s; float np = 1.0 - d * d / (pk + d - s); c *= np / pk;
        float g = 1.0 - 1.0 / (ds * (pk - np) + 1.0); return mix(c, np * vec3(1.0), g);
      }
      vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
      void main(){
        vec3 col = shade(vUv);
        if (aperture > 0.0) {                                          // gather depth of field
          float c0 = coc(vUv); vec3 acc = col; float tot = 1.0;
          if (c0 > 0.4) for (int i = 0; i < 22; i++) {
            float fi = float(i) + 0.5, a = fi * 2.39996, r = sqrt(fi / 22.0) * c0;
            vec2 uv = vUv + vec2(cos(a), sin(a)) * r / res;
            float ci = coc(uv); float w = smoothstep(r - 1.0, r + 1.0, max(ci, c0 * 0.5));
            acc += shade(uv) * w; tot += w;
          }
          col = acc / tot;
        }
        col = srgb(clamp(neutral(col * exposure), 0.0, 1.0));
        vec2 c = vUv - 0.5; col *= 1.0 - vig * smoothstep(0.15, 0.75, dot(c * vec2(1.0, 0.6), c * vec2(1.0, 0.6)) * 2.6);
        vec4 o = texture2D(tOver, vec2(vUv.x, 1.0 - vUv.y));            // the 2D layer (premultiplied)
        col = col * (1.0 - o.a) + o.rgb;
        col += (h(gl_FragCoord.xy + fract(time * 7.13) * 911.0) - 0.5) * grain;
        gl_FragColor = vec4(col, 1.0);
      }`,
  };

  M.makePost = () => {
    const r = M.renderer, W = M.W, H = M.H, hw = W >> 1, hh = H >> 1;
    const depth = new THREE.DepthTexture(W, H); depth.type = THREE.UnsignedIntType;
    const rtScene = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4, depthTexture: depth });
    const rtA = new THREE.WebGLRenderTarget(hw, hh), rtB = new THREE.WebGLRenderTarget(hw, hh);
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), qs = new THREE.Scene(); qs.add(quad);
    const oc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const mk = def => new THREE.ShaderMaterial({ uniforms: THREE.UniformsUtils.clone(def.uniforms), vertexShader: def.vertexShader, fragmentShader: def.fragmentShader, depthTest: false, depthWrite: false });
    const ao = mk(AO), blur = mk(BLUR), fin = mk(FINAL);
    // the 2D layer: an offscreen canvas uploaded as a texture each frame
    const over = M.over = document.createElement('canvas'); over.width = W; over.height = H;
    M.g = over.getContext('2d');
    const otex = new THREE.CanvasTexture(over); otex.premultiplyAlpha = true; otex.colorSpace = THREE.NoColorSpace;
    otex.minFilter = otex.magFilter = THREE.LinearFilter; otex.generateMipmaps = false; otex.flipY = false;
    const pass = (mat, target) => { quad.material = mat; r.setRenderTarget(target); r.render(qs, oc); };
    return (o) => {
      const cam = M.camera, pInv = new THREE.Vector2(1 / cam.projectionMatrix.elements[0], 1 / cam.projectionMatrix.elements[5]);
      for (const m of [ao, blur, fin]) { m.uniforms.tDepth.value = depth; m.uniforms.near.value = cam.near; m.uniforms.far.value = cam.far; m.uniforms.pInv.value.copy(pInv); }
      r.setRenderTarget(rtScene); r.render(M.scene, cam);
      ao.uniforms.P11.value = cam.projectionMatrix.elements[5]; ao.uniforms.radius.value = o.aoRadius || 1.4; ao.uniforms.res.value.set(hw, hh);
      pass(ao, rtA);
      blur.uniforms.tAO.value = rtA.texture; blur.uniforms.dir.value.set(1.4 / hw, 0); pass(blur, rtB);
      blur.uniforms.tAO.value = rtB.texture; blur.uniforms.dir.value.set(0, 1.4 / hh); pass(blur, rtA);
      otex.needsUpdate = true;
      const u = fin.uniforms;
      u.tColor.value = rtScene.texture; u.tAO.value = rtA.texture; u.tOver.value = otex; u.res.value.set(W, H);
      u.focus.value = o.focus || 50; u.aperture.value = o.aperture || 0; u.time.value = o.t || 0; u.exposure.value = o.exposure || 1;
      pass(fin, null);
    };
  };
})();
