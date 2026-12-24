// node tools/art/print.mjs [scene...]  → public/art/<scene>.webp
import { writeFileSync, readFileSync } from 'node:fs';
import { launch } from '../../tests/chrome.mjs';
const url64 = (t) => 'data:text/javascript;base64,' + Buffer.from(t).toString('base64');
const read = (f) => readFileSync(new URL(f, import.meta.url), 'utf8');
const b64 = (f) => url64(read(f).replace("'./storks.js'", `'${url64(read('./storks.js'))}'`));
const SCALE = { fly0: 1, fly1: 1, fly2: 1, fly3: 1, parcel: 1, town: 1.5, marsh: 1.5, sky: 1.1, night: 1.5, water: 1.5 };
const browser = await launch(); const page = await browser.newPage();
await page.goto('about:blank');
const names = process.argv.slice(2).length ? process.argv.slice(2) : await page.evaluate(async (s) => Object.keys((await import(s)).scenes), b64('./scenes.js'));
for (const n of names) {
  const url = await page.evaluate(async ([e, s, n, k]) => { const { engrave } = await import(e); const { scenes } = await import(s); return engrave(scenes[n](), k); }, [b64('./engraver.js'), b64('./scenes.js'), n, SCALE[n] ?? 2]);
  const buf = Buffer.from(url.split(',')[1], 'base64');
  writeFileSync(new URL(`../../public/art/${n}.webp`, import.meta.url), buf); console.log(n, (buf.length / 1024).toFixed(0) + ' KB');
}
await browser.close();
