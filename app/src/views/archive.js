import { h, pct, num, toast, popLabel } from '../ui.js';
import { head, band, art } from '../paper.js';
import { loadGene } from '../data.js';
import { state, deleteSaved, renameSaved, setPanel, useGene, pinCompare, unpinCompare, note, update } from '../state.js';
import { decodePanel, detection, MAIN_POPS } from '../model.js';

export default async function archive({ root, panels, index, go }) {
  const opt = { ...state.opt, pops: state.opt.pops?.length ? state.opt.pops : MAIN_POPS };
  const genes = {};
  for (const s of state.saved) if (!genes[s.gene]) genes[s.gene] = await loadGene(s.gene);
  const list = h('div');
  const pinned = h('div');

  function paint() {
    if (!state.saved.length) {
      list.replaceChildren(h('div.empty', {},
        h('img.cut', { src: art('volumes'), alt: '', style: { width: '220px', margin: '0 auto 10px' } }),
        h('h3', {}, 'No back issues yet'),
        h('p.meta', {}, 'Panels you save appear here, with the date and what they reached. Saving happens in this browser: no account, no server.'),
        h('div.btnrow', { style: { justifyContent: 'center', marginTop: '12px' } },
          h('a.btn.btn-red', { href: '#/lab' }, 'Build one on the panel desk'),
          h('a.btn', { href: '#/design' }, 'Let the composing room build one'))));
    } else {
      list.replaceChildren(...state.saved.map((s) => {
        const gene = genes[s.gene];
        const panel = gene ? decodePanel(s.code, gene) : [];
        const d = gene ? detection(gene, panel, { ...opt, ...(s.opt || {}), pops: opt.pops }) : {};
        const worst = gene ? Math.min(...opt.pops.map((p) => d[p] ?? 0)) : 0;
        const isPinned = state.compare.some((c) => c.id === s.id);
        return h('div.saved-row', {},
          h('div', {},
            h('b', {}, s.name),
            h('p.meta', {}, `${s.gene} · ${panel.length} variants · saved ${new Date(s.when).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}`)),
          h('div.meta.num', {}, gene ? `worst group ${pct(worst, 1)}` : '—'),
          h('div.btnrow', {},
            h('button.btn', { type: 'button', onclick: () => { useGene(s.gene); setPanel(panel, s.gene); toast('Opened on the panel desk'); go('#/lab'); } }, 'Open'),
            h('button.btn.btn-ghost', { type: 'button', onclick: () => { isPinned ? unpinCompare(s.id) : pinCompare({ id: s.id, name: s.name, gene: s.gene, code: s.code }); paint(); } }, isPinned ? 'Unpin' : 'Pin'),
            h('button.btn.btn-ghost', { type: 'button', onclick: () => { const n = prompt('Rename', s.name); if (n) { renameSaved(s.id, n); paint(); } } }, 'Rename'),
            h('button.btn.btn-ghost', { type: 'button', onclick: () => { if (confirm(`Delete “${s.name}”?`)) { deleteSaved(s.id); paint(); } } }, 'Delete')));
      }));
    }
    pinned.replaceChildren(state.compare.length
      ? h('div', {}, state.compare.map((c) => h('div.slat', {}, h('b', {}, c.name), h('span.meta', {}, c.gene))),
        h('p', { style: { marginTop: '10px' } }, h('a.btn.btn-red', { href: '#/compare' }, 'Open side by side')))
      : h('p.meta', {}, 'Pin up to two panels and they go to the side-by-side page.'));
  }

  root.append(h('div.page', {},
    head({ kicker: 'Kept in this browser', title: 'Everything you have kept.',
      stand: 'Saved panels, what each reached, and a short record of what you did. All of it lives in this browser; clearing site data clears it.',
      cut: 'volumes' }),
    h('div.workgrid', {},
      h('div', {}, list,
        band('Your working record', 'The last things you did, most recent first.',
          state.journal.length
            ? h('ul.timeline', {}, state.journal.slice(0, 24).map((j) => h('li', {},
              h('time', {}, new Date(j.when).toLocaleString('en-GB', { dateStyle: 'short', timeStyle: 'short' })),
              h('span', {}, j.what, j.where ? h('span.meta', {}, ' ', h('a.jump', { href: j.where }, 'go back')) : null))))
            : h('p.meta', {}, 'Nothing recorded yet.'),
          h('div.btnrow', { style: { marginTop: '14px' } },
            h('button.btn.btn-ghost', { type: 'button', onclick: () => { update({ journal: [] }); paint(); location.reload(); } }, 'Clear the record')))),
      h('aside', {},
        h('div.boxout', {}, h('h3', {}, 'Pinned for comparison'), pinned),
        h('div.boxout', { style: { marginTop: '18px' } }, h('h3', {}, 'Where your work lives'),
          h('p.meta', {}, 'In this browser’s local storage, under one key. Nothing is sent anywhere, there is no account, and a share link carries the panel itself in the URL rather than pointing at a server.'))))));
  paint();
}
