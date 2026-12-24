// The furniture: a slim top bar, the section list, page ledes and the footer.
import { h } from './ui.js';

const BASE = import.meta.env.BASE_URL || '/';
export const art = (name) => `${BASE}art/${name}.webp`;

export const GROUPS = [
  { id: 'front', tab: 'Front page', hue: 'sky', pages: [''] },
  { id: 'setup', tab: 'Start here', hue: 'yellow', pages: ['start'] },
  { id: 'panels', tab: 'Panels', hue: 'green', pages: ['lab', 'design', 'yours'] },
  { id: 'babies', tab: 'Babies', hue: 'blue', pages: ['births', 'compare'] },
  { id: 'handover', tab: 'Hand it over', hue: 'red', pages: ['edition', 'archive'] },
  { id: 'behind', tab: 'Behind the numbers', hue: 'violet', pages: ['reference', 'method'] }
];

export const SECTIONS = [
  { id: '', title: 'Front page', note: 'The blind spot, in one picture' },
  { id: 'start', title: 'Start here', note: 'Three questions, about 30 seconds' },
  { id: 'lab', title: 'Pick the variants', note: 'Add and drop, watch every group move' },
  { id: 'design', title: 'Build a fairer panel', note: 'Grow one variant at a time' },
  { id: 'yours', title: 'Paste my own list', note: 'Your panel, read and checked' },
  { id: 'births', title: 'Babies missed each year', note: 'Percentages, counted as children' },
  { id: 'compare', title: 'Compare two panels', note: 'Side by side, group by group' },
  { id: 'edition', title: 'Print and hand over', note: 'A briefing and a letter' },
  { id: 'archive', title: 'My saved work', note: 'Saved panels and what you did' },
  { id: 'reference', title: 'Who is in the data', note: 'Genes, variants, sources' },
  { id: 'method', title: 'How the maths works', note: 'Arithmetic, checks and limits' }
];

export const groupOf = (route) => GROUPS.find((g) => g.pages.includes(route)) || GROUPS[0];
export const sectionOf = (route) => SECTIONS.find((s) => s.id === route);
export const DATELINE = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
export const CAVEAT = 'A desk calculation from public population data. Not medical advice, and nothing about any individual.';

/** Slim bar: name, the six sections, one main button. */
export function topbar(current) {
  const open = groupOf(current);
  const links = GROUPS.map((g) => h('a.bar-link', {
    href: `#/${g.pages[0]}`, 'aria-current': g.id === open.id ? 'page' : null
  }, g.tab));
  return h('header.topbar', {},
    h('a.brand', { href: '#/', 'aria-current': open.id === 'front' ? 'page' : null },
      h('img', { src: art('fly2'), alt: '' }), 'Spotcheck'),
    h('nav.bar-nav', { 'aria-label': 'Sections' }, links),
    h('div.bar-cta', {}, h('a.btn.btn-red', { href: '#/start' }, 'Set up my programme')),
    h('button.btn.btn-ghost.bar-menu', { type: 'button', 'aria-expanded': 'false',
      onclick: (e) => {
        const bar = e.target.closest('.topbar');
        const open2 = bar.classList.toggle('open');
        e.target.setAttribute('aria-expanded', String(open2));
      } }, 'Sections'));
}

/** The other pages of this section, one press away. */
function subnav() {
  const here = location.hash.replace(/^#\/?/, '').split('?')[0];
  const g = groupOf(here);
  if (g.pages.length < 2) return null;
  return h('nav.subnav', { 'aria-label': `Pages in ${g.tab}` }, g.pages.map((p) =>
    h('a', { href: `#/${p}`, 'aria-current': p === here ? 'page' : null }, sectionOf(p).title)));
}

/** Every inner page opens on its section's colour with a picture leading. */
export function head({ title, stand, cut, picture, action }) {
  return h('section.lede', {}, h('div.wrap', {},
    h('div.lede-words', {}, subnav(),
      h('h1.hed.hed-l', {}, title),
      stand ? h('p.standfirst', {}, stand) : null,
      action || null,
      h('p.caveat', {}, CAVEAT)),
    picture || (cut ? h('img.lede-art', { src: art(cut), alt: '' }) : null)));
}

export function band(title, note, ...kids) {
  return h('section.band', {},
    h('div.band-head', {}, h('h2.hed.hed-m', {}, title), note ? h('p.meta', {}, note) : null),
    ...kids);
}

export function jump(label, href) { return h('a.jump', { href }, label, h('span', {}, ' →')); }

export function footer() {
  return h('footer.foot', {}, h('div.wrap', {},
    h('div', {},
      h('h3', {}, 'Spotcheck'),
      h('p', {}, 'Who does a genetic screening panel miss, and what a fairer panel of the same size would find.'),
      h('p', {}, CAVEAT)),
    h('div', {},
      h('h3', {}, 'Sections'),
      h('ul', {}, GROUPS.map((g) => h('li', {}, h('a', { href: `#/${g.pages[0]}` }, g.tab))))),
    h('div', {},
      h('h3', {}, 'Data'),
      h('p', {}, 'gnomAD v4.1.0 joint allele frequencies · ClinVar 2026-10-11 · 1,847 modelled variants in eight genes.'),
      h('p', {}, 'Everything runs in your browser. Nothing is uploaded; saved work stays in this browser.')),
    h('div', {},
      h('h3', {}, 'This edition'),
      h('p', {}, DATELINE),
      h('p', {}, h('a', { href: '#/method' }, 'How the maths works'), ' · ', h('a', { href: '#/reference' }, 'Who is in the data')))));
}
