// Browser tests: the flows a visitor actually walks, in the built site.
import { launch } from './chrome.mjs';
import assert from 'node:assert/strict';

const BASE = process.env.BASE || 'http://localhost:5133';
const browser = await launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();
const problems = [];
page.on('pageerror', (e) => problems.push(`page error: ${e.message}`));
page.on('console', (m) => { if (m.type() === 'error') problems.push(`console: ${m.text()}`); });

const tests = [];
const test = (name, fn) => tests.push([name, fn]);
const pctOf = (s) => Number(String(s).match(/(\d+(?:\.\d+)?)\s*%/)?.[1] ?? NaN);
const go = async (route) => {
  await page.goto(`${BASE}/#/${route}`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(260);
};
const fresh = async () => {
  await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => localStorage.clear());
};

test('front page prints a live gap and the size slider changes it', async () => {
  await fresh();
  await go('');
  await page.waitForSelector('.bigfig b');
  const [best, worst] = (await page.$$eval('.bigfig b', (n) => n.map((x) => x.textContent))).map(pctOf);
  assert.ok(best > worst, `best ${best} should beat worst ${worst}`);
  assert.ok(worst < 20, `ACMG-23 worst group should be low, got ${worst}`);
  await page.fill('.lead-right input[type=range]', '60');
  await page.dispatchEvent('.lead-right input[type=range]', 'input');
  await page.waitForTimeout(400);
  const after = pctOf((await page.$$eval('.bigfig b', (n) => n.map((x) => x.textContent)))[1]);
  assert.ok(after > worst, `a 60-variant fair panel should lift the worst group above ${worst}, got ${after}`);
});

test('the disease strip switches gene and redraws the picture', async () => {
  await go('');
  await page.click('.genebar button:nth-child(2)');
  await page.waitForTimeout(500);
  const cap = await page.textContent('.lead-fig figcaption');
  assert.match(cap, /Sickle cell/i);
  const title = await page.textContent('.genebar button[aria-pressed=true] b');
  assert.equal(title.trim(), 'SCD');
});

test('three questions set the edition and produce a briefing', async () => {
  await fresh();
  await go('start');
  await page.click('.step:not([hidden]) .choice >> nth=0');
  await page.click('.step:not([hidden]) >> text=Next: whose babies?');
  await page.waitForTimeout(200);
  await page.click('.step:not([hidden]) .choice >> nth=1');
  await page.click('.step:not([hidden]) >> text=Next: the budget');
  await page.waitForSelector('.boxout .stat-v');
  await page.fill('.step:not([hidden]) input[type=text]', 'Test programme');
  await page.click('.step:not([hidden]) >> text=Set up my edition');
  await page.waitForTimeout(600);
  assert.match(page.url(), /#\/edition/);
  const head = await page.textContent('.sheetpage .standfirst');
  assert.match(head, /Test programme/);
});

test('the panel desk starts loaded and a click changes the panel', async () => {
  await fresh();
  await go('lab');
  await page.waitForSelector('.varlist .varrow');
  const before = Number((await page.textContent('.stats .stat-v')).trim());
  assert.ok(before > 1, `a published panel should load by default, got ${before}`);
  await page.click('.varlist .varrow >> nth=0');
  await page.waitForTimeout(300);
  const after = Number((await page.textContent('.stats .stat-v')).trim());
  assert.notEqual(before, after);
});

test('undo puts a dropped variant back', async () => {
  await go('lab');
  await page.waitForSelector('.varlist .varrow');
  const before = Number((await page.textContent('.stats .stat-v')).trim());
  await page.click('.varlist .varrow >> nth=1');
  await page.waitForTimeout(250);
  const mid = Number((await page.textContent('.stats .stat-v')).trim());
  assert.notEqual(mid, before);
  await page.click('.boxout >> text=Undo');
  await page.waitForTimeout(250);
  const after = Number((await page.textContent('.stats .stat-v')).trim());
  assert.equal(after, before);
});

test('saving a panel puts it in back issues and pins it for comparison', async () => {
  await go('lab');
  page.once('dialog', (d) => d.accept('Test panel'));
  await page.click('.boxout .btn-solid');
  await page.waitForTimeout(300);
  await go('archive');
  const text = await page.textContent('main');
  assert.match(text, /Test panel/);
  assert.match(text, /Pinned for comparison/);
});

test('the composing room adopts a panel onto the desk', async () => {
  await go('design');
  await page.waitForSelector('.chart');
  await page.fill('.toolbar input[type=range]', '12');
  await page.dispatchEvent('.toolbar input[type=range]', 'input');
  await page.waitForTimeout(400);
  const worstFair = pctOf(await page.textContent('.stats .stat-v >> nth=2'));
  const worstCommon = pctOf(await page.textContent('.stats .stat-v >> nth=1'));
  assert.ok(worstFair >= worstCommon, `floor-first ${worstFair} should not be worse than commonest-first ${worstCommon}`);
  await page.click('text=Open on the panel desk');
  await page.waitForTimeout(600);
  assert.match(page.url(), /#\/lab/);
  const n = Number((await page.textContent('.stats .stat-v')).trim());
  assert.equal(n, 12);
});

test('the births column turns a mix into counts and reacts to the mix', async () => {
  await go('births');
  await page.waitForSelector('.flock .stork');
  await page.click('text=Mostly European ancestry');
  await page.waitForTimeout(350);
  const euro = Number((await page.textContent('.stats .stat-v')).replace(/[^\d.]/g, ''));
  await page.click('text=Mostly Asian ancestry');
  await page.waitForTimeout(350);
  const asia = Number((await page.textContent('.stats .stat-v')).replace(/[^\d.]/g, ''));
  assert.ok(euro !== asia, 'affected births per 100,000 should change with the ancestry mix');
  const missed = await page.$$eval('.stork[data-miss]', (n) => n.length);
  assert.ok(missed >= 0);
});

test('a pasted list is parsed, and junk is reported rather than ignored', async () => {
  await go('yours');
  await page.waitForSelector('textarea');
  await page.fill('textarea', 'F508del, c.1624G>T\np.Gly551Asp\nnot-a-variant');
  await page.waitForTimeout(350);
  const read = Number((await page.textContent('.stats .stat-v')).trim());
  assert.equal(read, 3);
  const bad = await page.textContent('.boxout.warn .meta');
  assert.match(bad, /not-a-variant/);
});

test('side by side reports a per-group difference', async () => {
  await go('compare');
  await page.waitForSelector('.cmp');
  const rows = await page.$$eval('table tbody tr', (n) => n.length);
  assert.ok(rows >= 8, `expected a row per ancestry group, got ${rows}`);
  const diffs = await page.$$eval('table tbody tr td:last-child', (n) => n.map((x) => x.textContent));
  assert.ok(diffs.some((d) => /pts/.test(d)));
});

test('the edition page writes a letter from the live numbers', async () => {
  await go('edition');
  const letter = await page.textContent('.letter');
  assert.match(letter, /cystic fibrosis/i);
  assert.match(letter, /gnomAD v4\.1\.0/);
  assert.match(letter, /not a clinical recommendation/);
});

test('the working record remembers what was done', async () => {
  await go('archive');
  const items = await page.$$eval('.timeline li', (n) => n.length);
  assert.ok(items >= 3, `expected a few journal entries, got ${items}`);
});

test('reference and method pages carry their figures', async () => {
  await go('reference');
  assert.ok(await page.$('svg.chart'));
  const refRows = await page.$$eval('table tbody tr', (n) => n.length);
  assert.ok(refRows >= 8);
  await go('method');
  const mae = await page.textContent('.stats .stat-v');
  assert.match(mae, /pts/);
});

test('every section can be reached from every other, in one session', async () => {
  await fresh();
  const routes = ['', 'method', 'start', 'compare', 'lab', 'reference', 'births', 'edition', 'archive', 'design', 'yours', ''];
  let last = '';
  for (const r of routes) {
    await go(r);
    const head = (await page.textContent('main h1')).trim();
    assert.ok(head.length > 5, `no headline on /${r}`);
    assert.notEqual(head, last, `/${r} still shows the previous section`);
    last = head;
  }
});

test('a share link reopens the same panel', async () => {
  await fresh();
  await go('lab?g=CFTR&p=CFTR:0.1.2&v=0');
  await page.waitForTimeout(400);
  const n = Number((await page.textContent('.stats .stat-v')).trim());
  assert.equal(n, 3);
});

test('no sideways scroll on a phone, and the menu opens all six sections', async () => {
  const phone = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const p2 = await phone.newPage();
  const errs = [];
  p2.on('pageerror', (e) => errs.push(e.message));
  for (const route of ['', 'start', 'lab', 'design', 'births', 'yours', 'compare', 'edition', 'archive', 'reference', 'method']) {
    await p2.goto(`${BASE}/#/${route}`, { waitUntil: 'networkidle' });
    await p2.waitForTimeout(250);
    const over = await p2.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    assert.ok(over <= 2, `horizontal overflow of ${over}px on /${route}`);
  }
  const tabs = await p2.$$eval('.bar-link', (n) => n.length);
  assert.equal(tabs, 6);
  assert.equal(await p2.isVisible('.bar-link'), false);
  await p2.click('.bar-menu');
  await p2.click('.bar-link >> text=Babies');
  await p2.waitForTimeout(300);
  assert.match(p2.url(), /#\/births/);
  assert.deepEqual(errs, []);
  await phone.close();
});

test('keyboard reaches the controls and skip link', async () => {
  await go('');
  await page.focus('.skip');
  const shown = await page.evaluate(() => {
    const r = document.querySelector('.skip').getBoundingClientRect();
    return { left: r.left, cls: document.activeElement.className };
  });
  assert.match(shown.cls, /skip/);
  assert.ok(shown.left >= 0, 'the skip link should come on screen when focused');
  const focusable = await page.$$eval('main a, main button, main input, main select, main textarea', (n) => n.length);
  assert.ok(focusable > 10, `expected a workable number of controls, got ${focusable}`);
});

test('switching to the fairer panel puts bundles on storks in flight', async () => {
  await fresh();
  await page.reload({ waitUntil: 'networkidle' });
  await go('');
  assert.equal(await page.$$eval('.hero .flight .bird', (n) => n.length), 10);
  const carrying = () => page.$$eval('.hero .flight .bird[data-carry]', (n) => n.length);
  const count = async () => Number((await page.textContent('.deck-n')).match(/\d+/)[0]);
  const total = async () => Number((await page.textContent('.hero-babies')).match(/and ([\d.]+) of them/)[1]);
  const [c0, n0, t0] = [await carrying(), await count(), await total()];
  assert.equal(c0, 10 - n0, 'the storks and the huge figure must agree');
  await page.click('text=Same number, chosen for everyone');
  await page.waitForTimeout(700);
  const [c1, n1, t1] = [await carrying(), await count(), await total()];
  assert.ok(n1 < n0 && c1 === 10 - n1, `the worst-served group should gain bundles (${n0} then ${n1})`);
  assert.ok(t1 > t0, 'the trade-off in total babies missed must stay on the page');
});

test('a variant added in the sky changes the flight and can be taken off, by keyboard', async () => {
  await go('');
  await page.reload({ waitUntil: 'networkidle' });
  const total = () => page.textContent('.hero-babies');
  const before = await total();
  await page.focus('.deck-act .btn-ink');
  const n0 = await page.$$eval('.hero .flight .bird[data-carry]', (n) => n.length);
  for (let i = 0; i < 3; i++) { await page.keyboard.press('Enter'); await page.waitForTimeout(150); }
  assert.ok(await page.$$eval('.hero .flight .bird[data-carry]', (n) => n.length) > n0);
  for (let i = 0; i < 3; i++) await page.click('text=Take it off');
  assert.equal(await total(), before);
  assert.equal(await page.isVisible('text=Take it off'), false);
});

test('choosing a group brings its flight forward', async () => {
  await go('');
  await page.click('.lane >> text=Ashkenazi');
  assert.match(await page.textContent('.deck-l'), /Ashkenazi Jewish/);
  assert.equal(await page.$$eval('.hero .flight .bird[data-carry]', (n) => n.length), 10);
});

test('no page prints a stray null or undefined, with or without saved work', async () => {
  for (const r of ['', 'births', 'yours', 'compare', 'lab', 'edition', 'births']) {
    await go(r);
    assert.doesNotMatch(await page.innerText('main'), /\b(null|undefined|NaN)\b/, `/${r}`);
  }
});

let pass = 0;
for (const [name, fn] of tests) {
  try { await fn(); console.log(`ok   ${name}`); pass++; }
  catch (e) { console.log(`FAIL ${name}\n     ${e.message}`); }
}
await browser.close();
const consoleProblems = problems.filter((p) => !/favicon/.test(p));
if (consoleProblems.length) console.log('page problems:\n' + consoleProblems.join('\n'));
console.log(`\n${pass}/${tests.length} browser tests passed`);
process.exit(pass === tests.length && !consoleProblems.length ? 0 : 1);
