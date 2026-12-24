// Gallery shots: writes ../docs/*.png at 1440x900 (plus two phone shots).
// Seeds a little saved work first so no page is photographed empty.
import { launch } from './chrome.mjs';
import { mkdirSync } from 'node:fs';

const BASE = process.env.BASE || 'http://localhost:5133';
const OUT = new URL('../../docs/', import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });
const browser = await launch();

const seed = {
  gene: 'CFTR',
  programme: { name: 'Riverside newborn screening review', kind: 'urban', births: 62000, floor: 0.8, setUp: true, budget: 23 },
  mix: { nfe: 30, afr: 22, amr: 25, eas: 12, sas: 7, asj: 2, mid: 2, fin: 0 },
  journal: [
    { what: 'Compared ACMG-23 (2004) with 23 chosen for the floor', where: '#/compare', when: new Date(Date.now() - 36e5).toISOString() },
    { what: 'Saved “ACMG-23 as we run it”', where: '#/archive', when: new Date(Date.now() - 72e5).toISOString() },
    { what: 'Set a births mix for CFTR', where: '#/births', when: new Date(Date.now() - 9e6).toISOString() }
  ]
};

async function page(width = 1440, height = 900) {
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1 });
  const p = await ctx.newPage();
  await p.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  await p.evaluate((s) => {
    localStorage.clear();
    const panel = ['c.1521_1523del', 'c.1624G>T', 'c.1652G>A', 'c.3846G>A', 'c.3909C>G', 'c.1657C>T', 'c.489+1G>T',
      'c.1585-1G>A', 'c.3484C>T', 'c.1040G>C', 'c.1364C>A', 'c.1519_1521del', 'c.2657+5G>A', 'c.2988+1G>A',
      'c.1766+1G>A', 'c.2052del', 'c.579+1G>T', 'c.948del', 'c.254G>A', 'c.1000C>T', 'c.1679G>C'];
    localStorage.setItem('spotcheck.v1', JSON.stringify({
      ...s, panel, panels: { CFTR: panel },
      opt: { vvcc: false, minStars: 1, pops: ['afr', 'amr', 'asj', 'eas', 'fin', 'mid', 'nfe', 'sas'] },
      saved: [
        { id: 'a1', name: 'ACMG-23 as we run it', gene: 'CFTR', size: 21, code: '', when: new Date(Date.now() - 72e5).toISOString(), opt: {} }
      ],
      compare: []
    }));
  }, seed);
  return [p, ctx];
}

const shots = [
  ['01-front', '', 1440, 900, null],
  ['02-the-same-23-for-everyone', '', 1440, 900, async (p) => {
    await p.click('text=The same number, chosen for everyone');
    await p.waitForTimeout(900);
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.waitForTimeout(300);
  }],
  ['03-panel-desk', 'lab', 1440, 900, null],
  ['04-composing-room', 'design', 1440, 900, null],
  ['05-births-column', 'births', 1440, 900, null],
  ['06-side-by-side', 'compare', 1440, 900, null],
  ['07-your-edition', 'edition', 1440, 900, null],
  ['08-set-the-edition', 'start', 1440, 900, null],
  ['09-your-own-panel', 'yours', 1440, 900, null],
  ['10-reference-desk', 'reference', 1440, 900, null],
  ['11-method-and-limits', 'method', 1440, 900, null],
  ['12-back-issues', 'archive', 1440, 900, null],
  ['phone-front', '', 390, 844, null],
  ['phone-panel-desk', 'lab', 390, 844, null]
];

for (const [name, route, w, h, act] of shots) {
  const [p, ctx] = await page(w, h);
  await p.goto(`${BASE}/#/${route}`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(900);
  if (act) await act(p);
  await p.screenshot({ path: `${OUT}${name}.png` });
  console.log(name);
  await ctx.close();
}
await browser.close();
