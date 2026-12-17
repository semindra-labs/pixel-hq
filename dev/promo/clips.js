/*
 * Records README pictures from the real office (dev/preview.html), with a drawn mouse pointer.
 *
 *   npm install in dev/launch-video (once), then: node dev/promo/clips.js [name ...]
 *
 * Names: seasons-christmas seasons-halloween change-receipt daily-report task-board record-gif
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const { pathToFileURL } = require('url');
const ROOT = path.resolve(__dirname, '..', '..');
const MODULES = path.join(ROOT, 'dev/launch-video/node_modules');
const puppeteer = require(path.join(MODULES, 'puppeteer-core'));
const ffmpeg = require(path.join(MODULES, 'ffmpeg-static'));
const chrome = [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome'].find((p) => p && fs.existsSync(p));
const MEDIA = path.join(ROOT, 'docs/media');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function open(browser, o) {
  const page = await browser.newPage();
  await page.setViewport({ width: o.w, height: o.h, deviceScaleFactor: o.scale || 1 });
  // Styles go in before the office measures the page: a change of shape afterwards makes it reload.
  await page.evaluateOnNewDocument((toolbar, orientation) => {
    sessionStorage.setItem('orientation', orientation);
    const sheet = new CSSStyleSheet();
    sheet.replaceSync('#controls,#gifPreview' + (toolbar ? '' : ',#toolbar') + '{display:none!important}');
    document.adoptedStyleSheets = [sheet];
  }, !!o.toolbar, o.orientation || 'wide');
  await page.goto(pathToFileURL(path.join(ROOT, 'dev/preview.html')).href);
  await wait(5000);
  await page.evaluate((season, hour) => {
    window.__pixelOffice.setSeason(season);
    window.__pixelOffice.setHour(hour);
    const c = document.createElement('div');
    c.id = 'pointer';
    c.style.cssText = 'position:fixed;left:-50px;top:-50px;z-index:99;pointer-events:none';
    c.innerHTML = '<svg width="16" height="22" viewBox="0 0 16 22"><path d="M1 1v16l4-4 3 7 3-1-3-7h6z" fill="#fff" stroke="#000"/></svg>';
    document.body.append(c);
    addEventListener('mousemove', (e) => { c.style.left = e.clientX + 'px'; c.style.top = e.clientY + 'px'; }, true);
  }, o.season || 'off', o.hour || 12);
  await wait(o.settle || 6000);
  return page;
}

/** Films the page while `script` runs, then writes docs/media/<name>.gif. */
async function film(page, name, clip, fps, script) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pixel-hq-clip-'));
  const times = [];
  let rolling = true;
  const camera = (async () => {
    while (rolling) {
      const t = Date.now();
      await page.screenshot({ path: path.join(dir, times.length + '.png'), clip });
      times.push(t);
      await wait(Math.max(0, 1000 / fps - (Date.now() - t)));
    }
  })();
  await script();
  rolling = false;
  await camera;
  const list = times.map((t, i) => `file '${i}.png'
duration ${((times[i + 1] || t + 1000 / fps) - t) / 1000}`).join(os.EOL);
  fs.writeFileSync(path.join(dir, 'list.txt'), list);
  const out = path.join(MEDIA, name + '.gif');
  execFileSync(ffmpeg, ['-v', 'error', '-y', '-f', 'concat', '-i', path.join(dir, 'list.txt'), '-vf',
    `fps=${fps},split[a][b];[a]palettegen=max_colors=128:stats_mode=diff[p];[b][p]paletteuse=dither=none:diff_mode=rectangle`, '-loop', '0', out]);
  console.log(name, times.length, 'frames', Math.round(fs.statSync(out).size / 1024), 'KB');
}

const at = (page, x, y) => page.evaluate((a, b) => window.__pixelOffice.toClient(a, b), x, y);
const resource = async (page, key) => {
  const r = await page.evaluate((k) => { const q = window.__pixelOffice.RESOURCES[k]; return { x: q.x + q.w / 2, y: q.y + q.h / 2 }; }, key);
  return at(page, r.x, r.y);
};
const centre = (page, selector) => page.$eval(selector, (e) => { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
const glide = (page, p) => page.mouse.move(p.x, p.y, { steps: 18 });

const CLIPS = {
  async 'seasons-christmas'(b) {
    const page = await open(b, { w: 1249, h: 444, scale: 2, season: 'christmas', hour: 19.6, settle: 11000 });
    await page.screenshot({ path: path.join(MEDIA, 'seasons-christmas.png') });
  },
  async 'seasons-halloween'(b) {
    const page = await open(b, { w: 1249, h: 444, scale: 2, season: 'halloween', hour: 23, settle: 11000 });
    await page.screenshot({ path: path.join(MEDIA, 'seasons-halloween.png') });
  },
  async 'change-receipt'(b) {
    const page = await open(b, { w: 1463, h: 520 });
    await page.mouse.move(430, 270);
    await film(page, 'change-receipt', { x: 0, y: 0, width: 820, height: 520 }, 9, async () => {
      await wait(900);
      await page.evaluate(`(() => { const a = fake.agents[0]; setState(a, STATES[5]); a.receipt = { ...a.receipt, at: Date.now() }; sendAgents(); })()`);
      await wait(3200);
      const ada = await page.evaluate(() => { const a = window.__pixelOffice.actors.get('a0'); return window.__pixelOffice.toClient(a.x, a.y); });
      await glide(page, { x: ada.x, y: ada.y - 8 });
      await wait(300);
      await page.mouse.click(ada.x, ada.y - 8);
      await wait(1800);
      await glide(page, await centre(page, '.receipt-file'));
      await wait(2200);
    });
  },
  async 'daily-report'(b) {
    const page = await open(b, { w: 760, h: 672, toolbar: true, orientation: 'stacked' });
    await page.mouse.move(280, 200);
    await film(page, 'daily-report', undefined, 8, async () => {
      await wait(900);
      const printer = await resource(page, 'printer');
      await glide(page, printer);
      await wait(1400);
      await page.mouse.click(printer.x, printer.y);
      await wait(3000);
      const back = await centre(page, '[data-r="day"]');
      await glide(page, back);
      await wait(600);
      await page.mouse.click(back.x, back.y);
      await wait(2600);
    });
  },
  async 'task-board'(b) {
    const page = await open(b, { w: 2000, h: 711 });
    await page.mouse.move(370, 310);
    await film(page, 'task-board', { x: 0, y: 0, width: 820, height: 520 }, 9, async () => {
      await wait(1500);
      const board = await resource(page, 'board');
      await glide(page, board);
      const step = `(() => { const t = fake.agents[0].todos; const i = t.findIndex((x) => x.status === 'active'); t[i].status = 'done'; if (t[i + 1]) t[i + 1].status = 'active'; sendAgents(); })()`;
      await wait(2000);
      await page.evaluate(step);
      await page.mouse.move(board.x + 1, board.y); // the tip redraws when the mouse moves
      await wait(2200);
      await page.evaluate(step);
      await page.mouse.move(board.x + 2, board.y); // the tip redraws when the mouse moves
      await wait(2200);
    });
  },
  async 'record-gif'(b) {
    const page = await open(b, { w: 960, h: 600, toolbar: true });
    await page.mouse.move(600, 80);
    await film(page, 'record-gif', undefined, 7, async () => {
      await wait(800);
      const rec = await centre(page, '#recBtn');
      await glide(page, rec);
      await wait(500);
      await page.mouse.click(rec.x, rec.y);
      await wait(600);
      await glide(page, { x: 440, y: 110 });
      await page.$eval('#testRun', (e) => e.click());
      await wait(2500);
      await page.$eval('#testPass', (e) => e.click());
      await wait(7000);
    });
  },
};

(async () => {
  const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(CLIPS);
  const browser = await puppeteer.launch({ executablePath: chrome, headless: true });
  for (const name of names) await CLIPS[name](browser);
  await browser.close();
})();
