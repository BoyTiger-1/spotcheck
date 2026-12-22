import { h, pct, popShort, popLabel, tableView, stat, download, toast, num } from '../ui.js';
import { loadGene } from '../data.js';
import { births, detection, buildPanel, normaliseMix, epidemiology, outcomes, poolVariants } from '../model.js';
import { state, update, useGene } from '../state.js';

const MIXES = {
  'Even across groups': { nfe: 12.5, afr: 12.5, amr: 12.5, eas: 12.5, sas: 12.5, asj: 12.5, mid: 12.5, fin: 12.5 },
  'Mostly European': { nfe: 80, afr: 6, amr: 6, eas: 3, sas: 3, asj: 1, mid: 1, fin: 0 },
  'Diverse urban': { nfe: 35, afr: 22, amr: 24, eas: 8, sas: 7, asj: 2, mid: 2, fin: 0 }
};

export default async function birthsView({ root, params, index, panels }) {
  if (params.get('g') && index.genes[params.get('g')]) useGene(params.get('g'));
  let gene = await loadGene(state.gene);
  let k = Math.max(5, Math.min(60, state.panel.length || 23));
  const out = h('div');
  const mixBox = h('div.mixgrid');
  const statsSlot = h('div.birthstats');

  const geneSel = h('select', { 'aria-label': 'Gene',
    onChange: async (e) => { useGene(e.target.value); gene = await loadGene(e.target.value); draw(); } },
    Object.values(index.genes).map((g) => h('option', { value: g.gene, selected: g.gene === gene.gene }, `${g.gene} — ${g.disease}`)));

  root.append(h('div.page', {},
    h('div.toolhead', {},
      h('h1', {}, 'Per 100,000 births'),
      h('p.lead', {}, 'A detection rate is abstract. Set the ancestry mix of the babies a programme screens and the same arithmetic ',
        'becomes a count of affected newborns whose screen would show nothing at all.')),
    h('div.block', {},
      h('h2', {}, 'The babies you screen'),
      h('p.lead', {}, 'Shares, in percent. They are rescaled to add to 100. Nothing here leaves your browser.'),
      h('div.hero-btns.no-print', { style: { margin: '0 0 1.25rem' } },
        Object.keys(MIXES).map((name) => h('button.btn.sm', { onClick: () => { update({ mix: { ...MIXES[name] } }); renderMix(); draw(); } }, name)),
        h('label.hero-slider', { style: { minWidth: '220px' } }, h('span.meta', {}, 'Gene'), geneSel)),
      h('div.birthsplit', {}, mixBox, statsSlot)),
    out));

  function renderMix() {
    mixBox.replaceChildren(...state.opt.pops.map((p) => {
      const o = h('output', {}, `${Number(state.mix[p] ?? 0).toFixed(0)}%`);
      return h('label.mixrow', {},
        h('span', { title: popLabel(p) }, popShort(p)),
        h('input', { type: 'range', min: '0', max: '100', value: String(state.mix[p] ?? 0), 'aria-label': popLabel(p),
          onInput: (e) => { state.mix[p] = Number(e.target.value); o.textContent = `${e.target.value}%`; update({ mix: state.mix }, { quiet: true }); draw(); } }),
        o);
    }));
  }

  function draw() {
    const opt = state.opt;
    const mix = normaliseMix(Object.fromEntries(opt.pops.map((p) => [p, state.mix[p] ?? 0])));
    const n = poolVariants(gene, opt).length;
    const size = Math.min(k, n);
    const options = [
      { name: 'Your current panel', panel: state.panel.filter((c) => poolVariants(gene, opt).some((v) => v.c === c)) },
      ...(panels.presets[gene.gene] || []).map((p) => ({ name: p.name, panel: p.variants, source: p.source })),
      { name: `Commonest ${size}`, panel: buildPanel(gene, size, 'frequency', opt) },
      { name: `Equity-first ${size}`, panel: buildPanel(gene, size, 'maximin', opt) },
      { name: 'Every known pathogenic variant', panel: poolVariants(gene, opt).map((v) => v.c) }
    ].filter((o) => o.panel.length);

    const results = options.map((o) => ({ ...o, b: births(gene, o.panel, mix, opt), d: detection(gene, o.panel, opt) }));
    const base = results[0];
    const best = results[results.length - 1];
    const epi = epidemiology(gene, opt);

    statsSlot.replaceChildren(
      stat(base.b.per100k.toFixed(1), `babies per 100,000 born with ${gene.disease.toLowerCase()} in this mix`),
      stat(base.b.missed100k.toFixed(1), 'of them whose screen would find no variant at all, with your current panel', { tone: 'bad' }),
      stat(base.b.per100k ? pct(base.b.missed100k / base.b.per100k) : '0%',
        'of affected babies in this mix would have a screen that finds nothing', { tone: 'bad' }),
      stat(best.b.missed100k.toFixed(1), 'missed per 100,000 if every known pathogenic variant were on the panel',
        { sub: `${base.panel.length} of ${n} known variants are on your panel` }));

    out.replaceChildren(
      h('div.block', {},
        h('h2', {}, 'Where the missed babies are'),
        h('p.lead', {}, 'Each spot is one affected newborn per million births in this mix, grouped by ancestry. ',
          'Lit spots are the ones a screen would catch.'),
        babyField(base, mix),
        tableView(['Ancestry group', 'Share of births', 'Affected per 100,000', 'Allele detection', 'Missed per 100,000'],
          base.b.rows.filter((r) => r.weight > 0).map((r) => [popLabel(r.pop), pct(r.weight, 1), r.affected.toFixed(2), pct(r.d, 1), r.missed.toFixed(2)]),
          { caption: 'Show the numbers by group' })),
      h('div.block', {},
        h('h2', {}, 'Panels side by side'),
        h('table', {}, h('thead', {}, h('tr', {}, h('th', {}, 'Panel'), h('th.num', {}, 'Variants'),
          h('th.num', {}, 'Worst group'), h('th.num', {}, 'Missed per 100,000'), h('th.num', {}, 'Missed per year in 3.6M births'))),
          h('tbody', {}, results.map((r) => {
            const worst = opt.pops.reduce((a, p) => (r.d[p] < r.d[a] ? p : a), opt.pops[0]);
            return h('tr', {}, h('td', {}, r.name, r.source ? h('small.faint', {}, ` ${r.source}`) : null),
              h('td.num', {}, r.panel.length),
              h('td.num', {}, `${popShort(worst)} ${pct(r.d[worst])}`),
              h('td.num', {}, r.b.missed100k.toFixed(1)),
              h('td.num', {}, (r.b.missed100k * 36).toFixed(0)));
          }))),
        h('p.meta.faint', {}, 'The last column scales the same rate to roughly the number of babies born in the United States in a year. ',
          'It assumes this ancestry mix everywhere, which no real country has.')),
      h('div.block', {},
        h('h2', {}, 'Take it away'),
        h('p.lead', {}, 'A one-page summary of this comparison for a lab meeting or a class.'),
        h('div.actions.no-print', {},
          h('button.btn.primary', { onClick: () => window.print() }, 'Print this page'),
          h('button.btn', { onClick: () => exportPlan(results, mix, gene) }, 'Export CSV'))));

    function babyField(res, mix) {
      const wrap = h('div.babyfield');
      for (const p of opt.pops) {
        const per1m = epi[p].affected * (mix[p] ?? 0) * 1e6;
        const spots = Math.round(per1m);
        if (!spots && !(mix[p] > 0)) continue;
        const found = Math.round(spots * outcomes(res.d[p] ?? 0).atLeastOne);
        wrap.append(h('div.babyrow', {},
          h('div.detrow-label', { title: popLabel(p) }, popShort(p)),
          h('div.babydots', {}, Array.from({ length: Math.min(spots, 160) }, (_, i) =>
            h('i', { class: i < found ? 'found' : 'missed', title: i < found ? 'screen finds at least one variant' : 'screen finds nothing' }))),
          h('em.meta', {}, spots ? `${found}/${spots}` : '—')));
      }
      return wrap;
    }
  }

  function exportPlan(results, mix, gene) {
    const lines = [`Spotcheck panel comparison, ${gene.gene} (${gene.disease})`,
      `ancestry mix: ${Object.entries(mix).filter(([, v]) => v > 0).map(([p, v]) => `${p} ${(100 * v).toFixed(0)}%`).join(' | ')}`,
      '', 'panel,variants,missed_per_100000_births,worst_group,worst_group_allele_detection'];
    for (const r of results) {
      const worst = state.opt.pops.reduce((a, p) => (r.d[p] < r.d[a] ? p : a), state.opt.pops[0]);
      lines.push([`"${r.name}"`, r.panel.length, r.b.missed100k.toFixed(2), worst, r.d[worst].toFixed(4)].join(','));
    }
    lines.push('', '# gnomAD v4.1.0 joint allele counts; ClinVar 2026-10-11; Hardy-Weinberg within each ancestry group.');
    download(`spotcheck-births-${gene.gene}.csv`, lines.join('\n'));
    toast('Comparison exported');
  }

  renderMix();
  draw();
  return {};
}
