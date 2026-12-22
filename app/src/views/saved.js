import { h, pct, popShort, toast, download } from '../ui.js';
import { loadGene } from '../data.js';
import { decodePanel, detection, outcomes } from '../model.js';
import { state, update, setPanel, deleteSaved } from '../state.js';

export default async function saved({ root, index }) {
  const list = h('div');
  root.append(h('div.page', {},
    h('div.toolhead', {},
      h('h1', {}, 'Saved panels'),
      h('p.lead', {}, 'Kept in this browser only, on this device. Clearing site data removes them, and nobody else can see them.')),
    list));

  async function render() {
    if (!state.saved.length) {
      list.replaceChildren(h('div.block', {}, h('div.empty', {},
        h('p', {}, 'Nothing saved yet.'),
        h('p', {}, 'Build a panel in the ', h('a', { href: '#/lab' }, 'panel lab'), ' and press ', h('b', {}, 'Save panel'), '. ',
          'Saved panels keep their gene, their variants and the settings you scored them with.'))));
      return;
    }
    const rows = [];
    for (const s of state.saved) {
      const gene = await loadGene(s.gene);
      const panel = decodePanel(s.code, gene);
      const pops = s.opt?.pops || state.opt.pops;
      const d = detection(gene, panel, { ...state.opt, ...s.opt, pops });
      const worst = pops.reduce((a, p) => (d[p] < d[a] ? p : a), pops[0]);
      rows.push(h('div.savedrow', {},
        h('div', {},
          h('p', { style: { margin: '0 0 0.2rem' } }, h('b', {}, s.name)),
          h('p.meta', { style: { margin: 0 } },
            `${s.gene} · ${panel.length} variants · worst-served ${popShort(worst)} ${pct(d[worst])} · `,
            `${pct(outcomes(d[worst]).atLeastOne)} chance of seeing a variant in an affected newborn there · saved ${new Date(s.when).toLocaleDateString()}`)),
        h('div.hero-btns', {},
          h('button.btn.sm', { onClick: () => { update({ gene: s.gene }, { quiet: true }); setPanel(panel); location.hash = '#/lab'; } }, 'Open'),
          h('button.btn.sm', { onClick: async () => {
            const url = new URL(location.href);
            url.hash = `#/lab?g=${s.gene}&p=${encodeURIComponent(s.code)}`;
            try { await navigator.clipboard.writeText(url.toString()); toast('Link copied'); } catch { prompt('Copy this link', url.toString()); }
          } }, 'Share'),
          h('button.btn.sm', { onClick: () => {
            download(`spotcheck-${s.gene}-${s.name.replace(/\W+/g, '-')}.csv`,
              ['hgvsc', ...panel].join('\n'));
          } }, 'Export'),
          h('button.btn.sm', { onClick: () => { if (confirm(`Delete “${s.name}”?`)) { deleteSaved(s.id); render(); } } }, 'Delete'))));
    }
    list.replaceChildren(h('div.block', {}, h('div.savedlist', {}, rows)));
  }

  await render();
  return {};
}
