// Screenshot every page at three widths. Uses the local dev/preview server.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
const BASE = process.env.BASE || 'http://localhost:5111';
const OUT = new URL('../../docs/screens/', import.meta.url).pathname;
const SIZES = [[1440, 900], [1920, 1080], [390, 844]];
const PAGES = process.env.ONLY ? process.env.ONLY.split(',').map((p) => p.split('=')) :
  [['home', '#/'], ['lab', '#/lab'], ['design', '#/design'], ['births', '#/births'],
   ['reference', '#/reference'], ['check', '#/check'], ['saved', '#/saved'], ['method', '#/method']];
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME ||
  '/Users/ronit/Library/Caches/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-mac-arm64/chrome-headless-shell' });
const errors = [];
for (const [w, hgt] of SIZES) {
  const ctx = await browser.newContext({ viewport: { width: w, height: hgt }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`${w} ${m.text()}`); });
  page.on('pageerror', (e) => errors.push(`${w} ${e.message}`));
  for (const [name, hash] of PAGES) {
    await page.goto(`${BASE}/${hash}`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(900);
    await page.screenshot({ path: `${OUT}${name}-${w}.png`, fullPage: w !== 1440 ? false : true });
    if (w === 1440) await page.screenshot({ path: `${OUT}${name}-fold-1440.png` });
  }
  await ctx.close();
}
await browser.close();
if (errors.length) { console.error('Console errors:\n' + errors.join('\n')); process.exit(1); }
console.log('screens written to', OUT);
