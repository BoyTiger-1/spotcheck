// Browser tests: the three things a first-time visitor actually does, plus the
// flows that persist or share state. Run against the dev or preview server.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';

const BASE = process.env.BASE || 'http://localhost:5111';
const EXEC = process.env.CHROME ||
  '/Users/ronit/Library/Caches/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-mac-arm64/chrome-headless-shell';

const browser = await chromium.launch({ executablePath: EXEC });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();
const problems = [];
page.on('pageerror', (e) => problems.push(`page error: ${e.message}`));
page.on('console', (m) => { if (m.type() === 'error') problems.push(`console: ${m.text()}`); });

const tests = [];
const test = (name, fn) => tests.push([name, fn]);
const pctOf = (s) => Number(String(s).match(/(\d+(?:\.\d+)?)\s*%/)?.[1] ?? NaN);

test('home shows a live detection gap and the slider changes it', async () => {
  await page.goto(`${BASE}/#/`, { waitUntil: 'networkidle' });
  await page.waitForSelector('.hero-fig b');
  const figs = await page.$$eval('.hero-fig b', (n) => n.map((x) => x.textContent));
  assert.equal(figs.length, 2);
  const [best, worst] = figs.map(pctOf);
  assert.ok(best > worst, `best ${best} should beat worst ${worst}`);
  assert.ok(worst < 20, `ACMG-23 worst group should be low, got ${worst}`);
  await page.fill('.hero-slider input[type=range]', '45');
  await page.dispatchEvent('.hero-slider input[type=range]', 'input');
  await page.waitForTimeout(400);
  const after = pctOf((await page.$$eval('.hero-fig b', (n) => n.map((x) => x.textContent)))[1]);
  assert.ok(after > worst + 20, `a 45-variant fair panel should lift the worst group well above ${worst}, got ${after}`);
});

test('home presets repaint the spot field', async () => {
  await page.goto(`${BASE}/#/`, { waitUntil: 'networkidle' });
  const shot = async () => (await page.locator('canvas.hero-canvas').screenshot()).toString('base64').length;
  const a = await shot();
  await page.click('text=The same 23, chosen for everyone');
  await page.waitForTimeout(800);
  const b = await shot();
  assert.notEqual(a, b, 'the canvas should look different after switching panel');
});

test('lab: clicking a variant row changes the panel and the numbers', async () => {
  await page.goto(`${BASE}/#/lab`, { waitUntil: 'networkidle' });
  await page.click('text=ACMG-23 (2004)');
  await page.waitForTimeout(300);
  const bars = async () => (await page.$$eval('.detrow-val', (n) => n.map((x) => x.textContent))).join(' ');
  const before = await bars();
  const count = async () => Number((await page.textContent('.answer .meta')).match(/(\d+) of/)[1]);
  const n0 = await count();
  await page.click('.vtable tbody tr:not([data-on="1"])');
  await page.waitForTimeout(300);
  assert.equal(await count(), n0 + 1, 'the panel should grow by one');
  assert.notEqual(await bars(), before, 'at least one group detection should move');
});

test('lab: switching gene reloads data and keeps working', async () => {
  await page.goto(`${BASE}/#/lab`, { waitUntil: 'networkidle' });
  await page.click('.rail-list button:has-text("HBB")');
  await page.waitForTimeout(500);
  const meta = await page.textContent('.answer .meta');
  assert.match(meta, /HBB/);
  const rows = await page.$$('.vtable tbody tr');
  assert.ok(rows.length > 10, 'HBB should list variants');
});

test('lab: the three read-out modes give different figures', async () => {
  await page.goto(`${BASE}/#/lab`, { waitUntil: 'networkidle' });
  const read = async () => pctOf(await page.textContent('.answer-fig'));
  const allele = await read();
  await page.click('button:has-text("Affected newborn, ≥1 variant")');
  await page.waitForTimeout(250);
  const atLeastOne = await read();
  await page.click('button:has-text("Affected newborn, both")');
  await page.waitForTimeout(250);
  const both = await read();
  assert.ok(atLeastOne >= allele && allele >= both, `${atLeastOne} >= ${allele} >= ${both}`);
});

test('saving a panel puts it on the saved page and the share link restores it', async () => {
  await page.goto(`${BASE}/#/lab?g=CFTR`, { waitUntil: 'networkidle' });
  await page.click('button:has-text("Equity-first 23")');
  await page.waitForTimeout(300);
  page.on('dialog', (d) => d.accept('browser test panel'));
  await page.click('button:has-text("Save panel")');
  await page.waitForTimeout(400);
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('spotcheck.v1')).saved[0].size), 23);
  await page.goto(`${BASE}/#/saved`, { waitUntil: 'networkidle' });
  await page.waitForSelector('.savedrow');
  assert.match(await page.textContent('.savedrow'), /browser test panel/);

  const url = await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('spotcheck.v1')).saved[0];
    return `#/lab?g=${s.gene}&p=${encodeURIComponent(s.code)}`;
  });
  await page.goto(`${BASE}/${url}`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(400);
  assert.match(await page.textContent('.answer .meta'), /23 of/);
});

test('your panel: a pasted legacy list is parsed in the browser', async () => {
  await page.goto(`${BASE}/#/check`, { waitUntil: 'networkidle' });
  await page.fill('textarea', 'F508del, G542X\nG551D\nnonsense-token');
  await page.click('button:has-text("Score this panel")');
  await page.waitForSelector('.answer-fig');
  assert.match(await page.textContent('.answer .meta'), /3 variants recognised, 1 not recognised/);
  const rows = await page.$$('.block table tbody tr');
  assert.ok(rows.length >= 3);
});

test('births: changing the mix changes the number of missed babies', async () => {
  await page.goto(`${BASE}/#/lab?g=CFTR`, { waitUntil: 'networkidle' });
  await page.click('button:has-text("ACMG-23")');
  await page.goto(`${BASE}/#/births`, { waitUntil: 'networkidle' });
  await page.click('button:has-text("Mostly European")');
  await page.waitForTimeout(400);
  const share = async () => Number((await page.$$eval('.birthstats .stat-v', (n) => n.map((x) => x.textContent)))[2].replace('%', ''));
  const euro = await share();
  await page.click('button:has-text("Diverse urban")');
  await page.waitForTimeout(400);
  const diverse = await share();
  assert.ok(diverse > euro, `a more diverse mix should miss a larger share of affected babies (${diverse}% vs ${euro}%)`);
});

test('method page states the validation error and lists references', async () => {
  await page.goto(`${BASE}/#/method`, { waitUntil: 'networkidle' });
  const mae = await page.textContent('.stat-v');
  assert.match(mae, /pts/);
  assert.ok(Number(mae.split(' ')[0]) < 10, `mean absolute error should be small, got ${mae}`);
  const refs = await page.$$('ol.refs li');
  assert.ok(refs.length >= 8, 'at least eight references');
});

test('keyboard: the skip link and nav are reachable, headings are in order', async () => {
  await page.goto(`${BASE}/#/lab`, { waitUntil: 'networkidle' });
  // the skip link is the first thing in the tab order, and tabbing on reaches the nav
  const firstTabbable = await page.evaluate(() =>
    document.querySelector('a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"])').textContent);
  assert.match(firstTabbable, /Skip to content/);
  await page.focus('.brand');
  await page.keyboard.press('Tab');
  const next = await page.evaluate(() => document.activeElement.getAttribute('href'));
  assert.equal(next, '#/lab', `after the brand, the first nav link should take focus, got ${next}`);
  // the skip link must become visible when focused
  await page.focus('.skip');
  assert.ok(await page.$eval('.skip', (e) => e.getBoundingClientRect().left >= 0), 'focused skip link must be on screen');
  const h1 = await page.$$('h1');
  assert.equal(h1.length, 1, 'one h1 per page');
});

test('mobile: no horizontal overflow on any page', async () => {
  const m = await ctx.newPage();
  for (const hash of ['#/', '#/lab', '#/design', '#/births', '#/reference', '#/check', '#/saved', '#/method']) {
    await m.setViewportSize({ width: 390, height: 844 });
    await m.goto(`${BASE}/${hash}`, { waitUntil: 'networkidle' });
    await m.waitForTimeout(500);
    const over = await m.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    assert.ok(over <= 2, `${hash} overflows by ${over}px`);
  }
  await m.close();
});

let failed = 0;
for (const [name, fn] of tests) {
  try { await fn(); console.log(`ok   ${name}`); }
  catch (e) { failed++; console.error(`FAIL ${name}\n     ${e.message}`); }
}
await browser.close();
if (problems.length) { console.error('\nconsole/page errors:\n' + problems.join('\n')); failed++; }
console.log(`\n${tests.length - failed} of ${tests.length} browser tests passed`);
process.exit(failed ? 1 : 0);
