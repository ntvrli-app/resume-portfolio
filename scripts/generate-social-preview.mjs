/** Rebuild the static social card: CHROMIUM_PATH=/path/to/chromium node scripts/generate-social-preview.mjs */
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const root = new URL('../', import.meta.url);
const font = async (path) => (await readFile(new URL(path, root))).toString('base64');
const [sans, mono] = await Promise.all([
  font('node_modules/@fontsource-variable/dm-sans/files/dm-sans-latin-wght-normal.woff2'),
  font('node_modules/@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-400-normal.woff2'),
]);
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
});

try {
  const page = await browser.newPage({
    viewport: { width: 1200, height: 630 },
    deviceScaleFactor: 1,
  });
  await page.setContent(`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><style>
@font-face { font-family: DM; font-weight: 100 1000; src: url(data:font/woff2;base64,${sans}) format('woff2'); }
@font-face { font-family: Plex; font-weight: 400; src: url(data:font/woff2;base64,${mono}) format('woff2'); }
* { box-sizing: border-box; }
body { margin: 0; width: 1200px; height: 630px; background: #f7f7f2; color: #202921; font-family: DM, sans-serif; }
main { height: 100%; padding: 49px 62px 42px; border-top: 7px solid #265340; position: relative; overflow: hidden; }
header { display: flex; justify-content: space-between; align-items: center; padding-bottom: 27px; border-bottom: 1px solid #d3dace; }
.identity { display: flex; align-items: center; gap: 26px; }
.wordmark { font-weight: 700; font-size: 37px; letter-spacing: -2px; line-height: 1; }
.wordmark span { color: #56834c; }
.name { padding-left: 25px; border-left: 1px solid #c8d1c2; font-size: 17px; font-weight: 500; letter-spacing: -.3px; }
.role { font-family: Plex, monospace; font-size: 12px; letter-spacing: 1.1px; color: #52634e; }
.eyebrow { font-family: Plex, monospace; font-size: 11px; letter-spacing: 1.5px; display: flex; align-items: center; gap: 9px; margin: 40px 0 20px; color: #42613a; }
.dot { width: 7px; height: 7px; border-radius: 50%; background: #56834c; }
h1 { margin: 0; font-weight: 500; font-size: 86px; line-height: 1.02; letter-spacing: -4.7px; position: relative; z-index: 1; }
h1 span { color: #507344; }
.support { margin-top: 24px; font-size: 19px; line-height: 1.6; color: #5f6f59; letter-spacing: -.2px; }
.mark { position: absolute; right: 57px; top: 200px; width: 166px; height: 166px; border: 1px solid #b9c9ac; border-radius: 50%; display: grid; place-items: center; }
.mark::before { content: ''; position: absolute; inset: 14px; border: 1px dashed #bdcbb1; border-radius: 50%; }
.mark-core { height: 92px; width: 92px; background: #265340; color: #dbf3b2; border-radius: 50%; display: grid; place-items: center; }
.mark svg { height: 43px; width: 43px; }
.mark-label { position: absolute; right: 57px; top: 391px; width: 166px; text-align: center; font-family: Plex, monospace; font-size: 9px; letter-spacing: 1.2px; line-height: 1.8; color: #526c46; }
footer { position: absolute; left: 62px; right: 62px; bottom: 44px; border-top: 1px solid #d3dace; padding-top: 24px; display: flex; align-items: center; justify-content: space-between; }
.labs { display: flex; gap: 27px; font-size: 15px; font-weight: 500; }
.lab { display: flex; align-items: center; gap: 10px; }
.number { font-family: Plex, monospace; color: #627659; font-size: 10px; border: 1px solid #cdd8c3; width: 25px; height: 25px; display: grid; place-items: center; border-radius: 5px; }
.inspect { font-family: Plex, monospace; font-size: 11px; color: #42613a; display: flex; align-items: center; gap: 12px; }
.inspect svg { height: 17px; width: 17px; }
</style></head><body><main>
<header><div class="identity"><div class="wordmark">taahir<span>.</span></div><div class="name">Taahir Bhamjee</div></div><div class="role">SOFTWARE &amp; PRODUCT ENGINEER</div></header>
<div class="eyebrow"><span class="dot"></span> ENGINEERING PORTFOLIO / OPEN SOURCE</div>
<h1>Building systems<br><span>you can trust.</span></h1>
<p class="support">Working experiments. Visible decisions. Evidence you can inspect.</p>
<div class="mark"><div class="mark-core"><svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M24 5 39 11v12c0 10-8 17-15 20-7-3-15-10-15-20V11Z"/><path d="m16 24 6 6 11-12"/></svg></div></div>
<div class="mark-label">BUILT TO BE<br>OPEN TO INSPECTION</div>
<footer><div class="labs"><div class="lab"><span class="number">01</span>Conduct / System design</div><div class="lab"><span class="number">02</span>Three open-source labs</div></div><div class="inspect">EXPLORE THE WORK <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M6 18 18 6M6 6h12v12"/></svg></div></footer>
</main></body></html>`);
  await page.evaluate(() => document.fonts.ready);
  if (
    !(await page.evaluate(
      () => document.fonts.check('500 86px DM') && document.fonts.check('11px Plex'),
    ))
  )
    throw new Error('Social card fonts did not load.');
  await page.screenshot({ path: fileURLToPath(new URL('public/social-preview.png', root)) });
  console.log('Generated public/social-preview.png (1200 × 630).');
} finally {
  await browser.close();
}
