// Preview player: open index.html in Chrome/Edge and press Space (or the Play button) to watch the film with its sound.
// Arrow keys step ±1 s (Shift: ±1 frame), the slider scrubs. It does nothing when the page is driven by the renderer
// (navigator.webdriver), so renders and stills never contain it. Chrome may need --allow-file-access-from-files for
// the sound when opened from disk; if the sound does not play, run a tiny local server: `npx http-server` or
// `python -m http.server` in this folder and open http://localhost:8080.
(function () {
  if (navigator.webdriver) return;
  const bar = document.getElementById('bar'), pp = document.getElementById('pp'), seek = document.getElementById('seek'), tc = document.getElementById('tc');
  bar.style.display = 'flex';
  const DUR = (window.M && M.DUR) || 20;
  const au = new Audio('audio/mix.wav'); au.preload = 'auto';
  let t = 0, playing = false, t0 = 0, p0 = 0;
  const draw = () => { if (window.READY) window.renderOut(Math.min(t, DUR - 1e-3)); seek.value = Math.round(t / DUR * 1000); tc.textContent = t.toFixed(2) + ' / ' + DUR.toFixed(2); };
  const loop = now => {
    if (!playing) return;
    t = au.readyState >= 2 && !au.paused ? au.currentTime : p0 + (now - t0) / 1000;
    if (t >= DUR) { t = DUR; playing = false; pp.textContent = 'Play'; au.pause(); }
    draw(); if (playing) requestAnimationFrame(loop);
  };
  const play = () => {
    if (t >= DUR - .01) t = 0;
    playing = true; pp.textContent = 'Pause'; p0 = t; t0 = performance.now();
    au.currentTime = t; au.play().catch(() => {});
    requestAnimationFrame(loop);
  };
  const pause = () => { playing = false; pp.textContent = 'Play'; au.pause(); };
  const jump = v => { t = Math.max(0, Math.min(DUR, v)); if (playing) { au.currentTime = t; p0 = t; t0 = performance.now(); } draw(); };
  pp.onclick = () => (playing ? pause() : play());
  seek.oninput = () => jump(seek.value / 1000 * DUR);
  addEventListener('keydown', e => {
    if (e.code === 'Space') { e.preventDefault(); playing ? pause() : play(); }
    if (e.code === 'ArrowRight') jump(t + (e.shiftKey ? 1 / 60 : 1));
    if (e.code === 'ArrowLeft') jump(t - (e.shiftKey ? 1 / 60 : 1));
  });
  const wait = setInterval(() => { if (window.READY) { clearInterval(wait); draw(); } }, 50);
})();
