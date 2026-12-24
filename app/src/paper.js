// Newspaper furniture: masthead, index rail, section headers, engraved cuts.
import { h } from './ui.js';

export const ART = (name) => new URL(`../public/art/${name}.webp`, import.meta.url).href;
const BASE = import.meta.env.BASE_URL || '/';
export const art = (name) => `${BASE}art/${name}.webp`;

export const SECTIONS = [
  { id: '', title: 'Front page', note: 'The blind spot, in one picture' },
  { id: 'start', title: 'Set the edition', note: 'Three questions, 30 seconds' },
  { id: 'lab', title: 'The panel desk', note: 'Add and drop variants' },
  { id: 'design', title: 'Composing room', note: 'Grow a fairer panel' },
  { id: 'births', title: 'The births column', note: 'Babies, not percentages' },
  { id: 'yours', title: 'Your own panel', note: 'Paste a list, set in type' },
  { id: 'compare', title: 'Side by side', note: 'Two panels, one page' },
  { id: 'edition', title: 'Your edition', note: 'Print, letter, hand over' },
  { id: 'archive', title: 'Back issues', note: 'Saved work and history' },
  { id: 'reference', title: 'Reference desk', note: 'Who is in the database' },
  { id: 'method', title: 'Method & limits', note: 'Arithmetic and validation' }
];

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
      'Spotcheck',
      h('img.masthead-cut.r', { src: art('flying'), alt: '', 'aria-hidden': 'true' }),
      h('span.tiny', {}, 'The screening gazette')),
    h('hr.rule-double'),
    h('div.masthead-strap', {},
      h('span', {}, 'Eight recessive genes'),
      h('span', {}, '1,847 pathogenic variants'),
      h('span', {}, 'Nothing is uploaded'),
      h('span', {}, 'Free to read, free to print')),
    h('hr.rule'));
}

export function rail(current, extra) {
  const list = h('ul.rail-list', {}, SECTIONS.map((s) => h('li', {},
    h('a.rail-link', { href: `#/${s.id}`, 'aria-current': s.id === current ? 'page' : null },
      h('b', {}, s.title), h('span', {}, s.note)))));
  return h('nav.rail', { 'aria-label': 'Sections of this edition' },
    h('h2', {}, 'Inside'),
    h('div.rail-wrap', {}, list),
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
