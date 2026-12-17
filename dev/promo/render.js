/*
 * Renders the share images from the real office (dev/preview.html).
 *
 *   npm install in dev/launch-video (once), then: node dev/promo/render.js
 *
 *   docs/media/social-preview.png            1280x640, for GitHub's social preview and link cards
 *   docs/media/social-preview-christmas.png  the same, in the Christmas theme
 *   media/walkthrough/*.png                  pictures for the Get started walkthrough
 */
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const ROOT = path.resolve(__dirname, '..', '..');
const puppeteer = require(path.join(ROOT, 'dev/launch-video/node_modules/puppeteer-core'));
const chrome = [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome'].find((p) => p && fs.existsSync(p));
const font = path.join(ROOT, 'dev/launch-video/node_modules/@fontsource/press-start-2p/files/press-start-2p-latin-400-normal.woff2');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function office(browser, season, hour, w, h) {
  const page = await browser.newPage();
  await page.setViewport({ width: w, height: h });
  // Styles go in before the office measures the page: a change of shape afterwards makes it reload.
  await page.evaluateOnNewDocument(() => {
    sessionStorage.setItem('orientation', 'wide');
    const sheet = new CSSStyleSheet();
    sheet.replaceSync('#controls,#toolbar{display:none!important}');
    document.adoptedStyleSheets = [sheet];
  });
  await page.goto(pathToFileURL(path.join(ROOT, 'dev/preview.html')).href);
  await wait(5000); // it may still reload once to fit the window
  await page.evaluate('fake.agents[1].name = "api agent"; sendAgents()');
  for (const [id, want] of [['seasonBtn', season], ['hourBtn', hour]]) {
    for (let i = 0; i < 30; i++) {
      const text = await page.$eval('#' + id, (b) => b.textContent);
      if (text.toLowerCase().includes(want)) break;
      await page.$eval('#' + id, (b) => b.click());
    }
    console.log(await page.$eval('#' + id, (b) => b.textContent));
  }
  await wait(9000); // let everyone reach their place
  const png = await page.screenshot({ type: 'png' });
  await page.close();
  return png;
}

async function card(browser, shot, out, line) {
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 640 });
  await page.setContent(`<style>@font-face{font-family:P;src:url(data:font/woff2;base64,${fs.readFileSync(font).toString('base64')})}
  *{margin:0;box-sizing:border-box}body{width:1280px;height:640px;background:#14162a;color:#fff;font-family:P;overflow:hidden}
  header{height:184px;padding:38px 48px;display:flex;align-items:center;gap:30px}header img{width:104px;height:104px;image-rendering:pixelated;border:4px solid #f5d67b}
  h1{font-size:46px;color:#f5d67b;font-weight:400}p{font-size:19px;margin-top:24px;color:#dfe3ff}
  .o{display:block;width:1280px;height:456px;object-fit:cover;object-position:top;border-top:4px solid #f5d67b}</style>
  <header><img src="data:image/png;base64,${fs.readFileSync(path.join(ROOT, 'media/icon.png')).toString('base64')}"><div><h1>Pixel HQ</h1><p>${line}</p></div></header>
  <img class="o" src="data:image/png;base64,${Buffer.from(shot).toString('base64')}">`);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: out });
  await page.close();
}

(async () => {
  const browser = await puppeteer.launch({ executablePath: chrome, headless: true });
  const media = path.join(ROOT, 'docs/media');
  const walk = path.join(ROOT, 'media/walkthrough');
  const day = await office(browser, 'off', '12', 1280, 456);
  fs.writeFileSync(path.join(walk, 'office.png'), day);
  await card(browser, day, path.join(media, 'social-preview.png'), 'An office for your Claude Code agents');
  const xmas = await office(browser, 'christmas', '19.6', 1280, 456);
  await card(browser, xmas, path.join(media, 'social-preview-christmas.png'), 'Your Claude Code agents, in Santa hats');
  const page = await browser.newPage();
  await page.setViewport({ width: 640, height: 400 });
  await page.setContent(`<style>*{margin:0}div{width:640px;height:400px;background:url(data:image/png;base64,${Buffer.from(day).toString('base64')}) 0 0/auto 400px}</style><div></div>`);
  await page.screenshot({ path: path.join(walk, 'agents.png') });
  await browser.close();
})();
