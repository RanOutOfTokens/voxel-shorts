// how long the page takes to build its voxels, how many faces and loose cubes it has (node qa/load.js)
const path = require('path'), fs = require('fs'), { pathToFileURL } = require('url');
const puppeteer = require(require.resolve('puppeteer-core', { paths: [path.join(__dirname, '..')] }));
const exe = [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].filter(Boolean).find(p => fs.existsSync(p));
(async () => {
  const br = await puppeteer.launch({ executablePath: exe, headless: 'new', args: ['--allow-file-access-from-files', '--ignore-gpu-blocklist', '--enable-gpu'] });
  const p = await br.newPage(); p.on('pageerror', e => console.log('PAGE ERROR', e.message));
  await p.setViewport({ width: 1080, height: 1920 });
  await p.goto(pathToFileURL(path.resolve(__dirname, '..', 'index.html')).href);
  await p.waitForFunction('window.READY === true', { timeout: 120000 });
  console.log(JSON.stringify(await p.evaluate(() => M.stats)), JSON.stringify(await p.evaluate(() => performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1e6) + ' MB heap' : '')));
  await br.close();
})();
