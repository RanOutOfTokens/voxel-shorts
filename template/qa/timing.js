// QA: page errors, how long one frame takes, and does the camera ever jump? (node qa/timing.js)
const path = require('path'), fs = require('fs'), os = require('os'), { pathToFileURL } = require('url');
const puppeteer = require(require.resolve('puppeteer-core', { paths: [path.join(__dirname, '..')] }));   // npm install in the film folder
const exe = [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  path.join(os.homedir(), 'AppData/Local/Google/Chrome/Application/chrome.exe'), '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/microsoft-edge'].filter(Boolean).find(p => fs.existsSync(p));
if (!exe) { console.error('No Chrome/Edge/Chromium found: set CHROME to its executable.'); process.exit(2); }
(async () => {
  const br = await puppeteer.launch({ executablePath: exe, headless: 'new', args: ['--allow-file-access-from-files', '--ignore-gpu-blocklist', '--enable-gpu', '--enable-webgl'] });
  const p = await br.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.setViewport({ width: 1080, height: 1920 });
  await p.goto(pathToFileURL(path.resolve(__dirname, '..', 'index.html')).href);
  await p.waitForFunction('window.READY === true', { timeout: 60000 });
  const r = await p.evaluate(() => {
    const gl = document.getElementById('c').getContext('webgl2'), dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const out = { gpu: dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : '?', dur: M.DUR, ms: {}, jumps: [] };
    const px = new Uint8Array(4);
    for (let i = 1; i <= 7; i++) {
      const t = +(M.DUR * i / 8).toFixed(2), a = performance.now();
      for (let j = 0; j < 4; j++) { window.renderOut(t + j / 60); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); }
      out.ms[t] = +((performance.now() - a) / 4).toFixed(1);
    }
    // camera: a jump = a sudden change of velocity between frames
    let prev = null, pv = null;
    for (let f = 0; f <= M.DUR * 60; f++) {
      window.renderOut(f / 60); const c = M.camera.position.clone();
      if (prev) { const v = c.clone().sub(prev); if (pv && v.clone().sub(pv).length() > 0.12) out.jumps.push([+(f / 60).toFixed(2), +v.clone().sub(pv).length().toFixed(3)]); pv = v; }
      prev = c; if (f % 6) f += 0;   // every frame
    }
    return out;
  });
  console.log(JSON.stringify(r), errs.length ? 'ERRORS: ' + errs.join(' | ') : 'no page errors');
  await br.close();
})();
