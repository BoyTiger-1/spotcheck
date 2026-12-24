import './styles/paper.css';
import './styles/front.css';
import './styles/tools.css';
import { h } from './ui.js';
import { masthead, rail, SECTIONS, groupOf, DATELINE } from './paper.js';
import { state, subscribe } from './state.js';
import { loadPanels, loadIndex } from './data.js';

const views = {
  '': () => import('./views/front.js'),
  start: () => import('./views/start.js'),
  lab: () => import('./views/lab.js'),
  design: () => import('./views/design.js'),
  births: () => import('./views/births.js'),
  yours: () => import('./views/yours.js'),
  compare: () => import('./views/compare.js'),
  edition: () => import('./views/edition.js'),
  archive: () => import('./views/archive.js'),
  reference: () => import('./views/reference.js'),
  method: () => import('./views/method.js')
};

const app = document.getElementById('app');
let teardown = null;
let railEl = null;

let flagEl = null;
function chrome() {
  railEl = rail('');
  flagEl = h('div.flag');
  const main = h('main', { id: 'main', tabindex: '-1' });
  app.append(h('div.sheet', {}, masthead(), flagEl, h('div.frame', {}, railEl, main)));
  return main;
}

const parse = () => {
  const raw = location.hash.replace(/^#\/?/, '');
  const [path, qs] = raw.split('?');
  return { path: path.replace(/\/$/, ''), params: new URLSearchParams(qs || '') };
};

async function render(main) {
  const { path, params } = parse();
  const key = views[path] ? path : '';
  if (!views[path] && path) location.hash = '#/';
  teardown?.();
  teardown = null;
  main.replaceChildren(h('p.meta', { style: { padding: '40px 0' } }, 'Setting the page…'));
  railEl.replaceWith(railEl = rail(key));
  document.body.dataset.route = key || 'front';
  document.body.dataset.sec = groupOf(key).id;
  document.body.dataset.hue = groupOf(key).hue;
  const title = SECTIONS.find((s) => s.id === key)?.title ?? 'Front page';
  const group = groupOf(key);
  const note = SECTIONS.find((s) => s.id === key)?.note ?? '';
  flagEl.replaceChildren(
    h('span.flag-sec', {}, group.tab),
    h('span.flag-title', {}, group.tab === title ? note : title),
    h('span.flag-date', {}, DATELINE));
  document.title = key ? `${title} — Spotcheck` : 'Spotcheck — who does your screening panel miss?';
  try {
    const [{ default: view }, panels, index] = await Promise.all([views[key](), loadPanels(), loadIndex()]);
    const root = h('div');
    main.replaceChildren(root);
    const result = await view({ root, panels, index, params, go });
    teardown = typeof result === 'function' ? result : null;
    if (!params.get('keep')) window.scrollTo({ top: 0, behavior: 'instant' });
  } catch (err) {
    console.error(err);
    main.replaceChildren(h('div.page', {},
      h('p.kicker', {}, 'Stop press'),
      h('h1.hed.hed-l', {}, 'This section would not print.'),
      h('p.standfirst', {}, 'Something went wrong while building the page. The rest of the edition still works.'),
      h('p.meta', {}, String(err && err.message ? err.message : err)),
      h('p', {}, h('a.btn', { href: '#/' }, 'Back to the front page'))));
  }
}

export function go(hash) {
  if (location.hash === hash) render(document.getElementById('main'));
  else location.hash = hash;
}

const main = chrome();
addEventListener('hashchange', () => render(main));
subscribe(() => { document.querySelectorAll('[data-live-gene]').forEach((el) => { el.textContent = state.gene; }); });
render(main);
