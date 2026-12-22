import './styles/base.css';
import './styles/app.css';
import './styles/home.css';
import { h } from './ui.js';
import { loadIndex, loadPanels } from './data.js';

const ROUTES = [
  { path: '/', label: 'Home', view: () => import('./views/home.js') },
  { path: '/lab', label: 'Panel lab', view: () => import('./views/lab.js') },
  { path: '/design', label: 'Build a panel', view: () => import('./views/design.js') },
  { path: '/births', label: 'Births', view: () => import('./views/births.js') },
  { path: '/reference', label: 'Reference data', view: () => import('./views/reference.js') },
  { path: '/check', label: 'Your panel', view: () => import('./views/check.js') },
  { path: '/saved', label: 'Saved', view: () => import('./views/saved.js') },
  { path: '/method', label: 'Method', view: () => import('./views/method.js') }
];

const app = document.querySelector('#app');
let current = null;

function parseHash() {
  const raw = location.hash.replace(/^#/, '') || '/';
  const [path, qs] = raw.split('?');
  return { path: path || '/', params: new URLSearchParams(qs || '') };
}

function shell() {
  const nav = h('nav.main', { 'aria-label': 'Sections' },
    ROUTES.filter((r) => r.path !== '/').map((r) => h('a', { href: `#${r.path}` }, r.label)));
  const header = h('header.top', {},
    h('a.brand', { href: '#/' }, h('span.mark'), h('span', {}, 'Spotcheck')), nav);
  const main = h('main', { id: 'main', tabindex: '-1' });
  const footer = h('footer.bottom', {},
    h('p', {}, 'Spotcheck is a research and teaching tool for people who design or study genetic screening panels. ',
      'It does not diagnose anyone, does not give medical advice, and says nothing about any individual person. ',
      'Ancestry groups here are gnomAD genetic ancestry groups, which are not races.'),
    h('nav', {}, h('a', { href: '#/method' }, 'Method and limits'), h('a', { href: '#/reference' }, 'Reference data'),
      h('a', { href: 'https://gnomad.broadinstitute.org/', rel: 'noopener', target: '_blank' }, 'gnomAD')));
  app.append(header, main, footer);
  document.body.classList.add('shell');
  return { nav, main };
}

const { nav, main } = shell();

async function render() {
  const { path, params } = parseHash();
  const route = ROUTES.find((r) => r.path === path) || ROUTES[0];
  for (const a of nav.querySelectorAll('a')) {
    a.toggleAttribute('aria-current', a.getAttribute('href') === `#${route.path}`);
    if (a.getAttribute('href') === `#${route.path}`) a.setAttribute('aria-current', 'page');
  }
  document.body.dataset.route = route.path.slice(1) || 'home';
  current?.destroy?.();
  main.replaceChildren(h('div.page', {}, h('p.meta', {}, 'Loading…')));
  try {
    const [mod, index, panels] = await Promise.all([route.view(), loadIndex(), loadPanels()]);
    const node = h('div');
    current = await mod.default({ root: node, params, index, panels });
    main.replaceChildren(node);
  } catch (err) {
    console.error(err);
    main.replaceChildren(h('div.page', {},
      h('h1.title', {}, 'That did not load'),
      h('p.lead', {}, String(err.message || err)),
      h('p', {}, h('button.btn', { onClick: () => render() }, 'Try again'), ' ',
        h('a.btn', { href: '#/' }, 'Go home'))));
  }
  if (!location.hash.includes('noscroll')) window.scrollTo({ top: 0 });
  document.title = route.path === '/' ? 'Spotcheck — who your screening panel misses' : `${route.label} · Spotcheck`;
}

// Tables can be wider than a phone. Wrap any table in a scrolling box so the
// page itself never scrolls sideways, whatever a view renders.
function wrapTables() {
  for (const t of main.querySelectorAll('table')) {
    if (t.parentElement?.classList.contains('tablescroll')) continue;
    const box = h('div.tablescroll');
    t.replaceWith(box);
    box.append(t);
  }
}
new MutationObserver(() => wrapTables()).observe(main, { childList: true, subtree: true });

window.addEventListener('hashchange', render);
render();
