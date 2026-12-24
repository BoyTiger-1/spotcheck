// Newspaper furniture: masthead, section tabs, page heads, engraved cuts.
import { h } from './ui.js';

const BASE = import.meta.env.BASE_URL || '/';
export const art = (name) => `${BASE}art/${name}.webp`;

/** The paper has six sections. Every page lives in one of them. */
export const GROUPS = [
  { id: 'front', tab: 'Front page', hue: 'red', pages: [''] },
  { id: 'setup', tab: 'Start here', hue: 'gold', pages: ['start'] },
  { id: 'panels', tab: 'Panels', hue: 'teal', pages: ['lab', 'design', 'yours'] },
  { id: 'babies', tab: 'Babies', hue: 'blue', pages: ['births', 'compare'] },
  { id: 'handover', tab: 'Hand it over', hue: 'green', pages: ['edition', 'archive'] },
  { id: 'behind', tab: 'Behind the numbers', hue: 'ink', pages: ['reference', 'method'] }
];

export const SECTIONS = [
  { id: '', title: 'Front page', note: 'The blind spot, in one picture' },
  { id: 'start', title: 'Set up my programme', note: 'Three questions, 30 seconds' },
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

export const DATELINE = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

export function masthead() {
  return h('header.masthead', {},
    h('div.masthead-top', {},
      h('span', {}, DATELINE),
      h('span', {}, 'A public-health instrument · not medical advice'),
      h('span', {}, 'gnomAD v4.1.0 · ClinVar 2026-10-11')),
    h('hr.rule-thick'),
    h('div.masthead-name', {},
      h('img.masthead-cut.l', { src: art('flying'), alt: '', 'aria-hidden': 'true' }),
      h('span.masthead-word', {}, 'Spotcheck'),
      h('span.tiny', {}, 'The screening gazette'),
      h('img.masthead-cut.r', { src: art('flying'), alt: '', 'aria-hidden': 'true' })),
    h('hr.rule-double'),
    h('div.masthead-strap', {},
      h('span', {}, 'Eight recessive genes'),
      h('span', {}, '1,847 pathogenic variants'),
      h('span', {}, 'Nothing is uploaded'),
      h('span', {}, 'Free to read, free to print')),
    h('hr.rule'));
}

/** Section tabs, the way a folded paper shows its sections — plus the pages of the open one. */
export function rail(current, extra) {
  const open = groupOf(current);
  const tabs = h('ul.tabs', {}, GROUPS.map((g) => {
    const first = g.pages[0];
    const isOpen = g.id === open.id;
    return h('li.tab', { 'data-hue': g.hue, 'data-open': isOpen ? '' : null },
      h('a.tab-link', { href: `#/${first}`, 'aria-current': isOpen ? 'true' : 'false' }, g.tab),
      isOpen && g.pages.length > 1
        ? h('ul.tab-pages', {}, g.pages.map((p) => {
            const s = sectionOf(p);
            return h('li', {}, h('a.tab-page', { href: `#/${p}`, 'aria-current': p === current ? 'page' : null },
              h('b', {}, s.title), h('span', {}, s.note)));
          }))
        : null);
  }));
  return h('nav.rail', { 'aria-label': 'Sections of this edition' },
    h('h2', {}, 'The sections'),
    h('div.rail-wrap', {}, tabs),
    extra || null);
}

/** Section header: kicker, headline, standfirst, plus a right-hand note column. */
export function head({ kicker, title, stand, aside, cut }) {
  return h('div.page-head', {},
    h('div', {},
      kicker ? h('p.kicker', {}, kicker) : null,
      h('h1.hed.hed-l', {}, title),
      stand ? h('p.standfirst', { style: { marginTop: '.5rem' } }, stand) : null),
    h('div', {},
      cut ? h('img.cut', { src: art(cut), alt: '', style: { width: '160px', marginLeft: 'auto' } }) : null,
      aside ? h('p.meta', {}, aside) : null));
}

export function band(title, note, ...kids) {
  return h('section.band', {},
    h('div.band-head', {}, h('h2.hed.hed-m', {}, title), note ? h('p.meta', {}, note) : null),
    ...kids);
}

/** "Continued on …" link, the way a broadsheet jumps between pages. */
export function jump(label, href) {
  return h('a.jump', { href }, label, h('span', {}, ' →'));
}
