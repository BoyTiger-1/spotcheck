import { h, pct, popShort, popLabel, detectionChart, tableView, toast, download } from '../ui.js';
import { loadGene } from '../data.js';
import { parsePanel, detection, outcomes, buildPanel, poolVariants } from '../model.js';
import { state, update, useGene, setPanel } from '../state.js';

const SAMPLE = `# paste a panel: one variant per line, or comma separated
F508del
G542X
G551D
W1282X
N1303K
R553X
621+1G>T
1717-1G>A
R1162X
R347P`;

export default async function check({ root, params, index, panels }) {
  if (params.get('g') && index.genes[params.get('g')]) useGene(params.get('g'));
  let gene = await loadGene(state.gene);
  const result = h('div');
  const box = h('textarea', { spellcheck: 'false', 'aria-label': 'Your variant list',
    placeholder: 'c.1521_1523del, p.Gly542Ter, 7-117559590-ATCT-A, F508del …' });

  const geneSel = h('select', { 'aria-label': 'Gene',
    onChange: async (e) => { useGene(e.target.value); gene = await loadGene(e.target.value); run(); } },
    Object.values(index.genes).map((g) => h('option', { value: g.gene, selected: g.gene === gene.gene }, `${g.gene} — ${g.disease}`)));

  root.append(h('div.page', {},
    h('div.toolhead', {},
      h('h1', {}, 'Check your own panel'),
      h('p.lead', {}, 'Paste the variant list your laboratory, state programme or class actually uses. ',
        'It is parsed and scored here in the page: nothing is uploaded, and nothing is stored unless you press save.')),
    h('div.cols2', { style: { marginTop: '2rem' } },
      h('div', {},
        h('div.hero-btns.no-print', { style: { marginBottom: '0.8rem' } },
          h('label.hero-slider', { style: { minWidth: '240px' } }, h('span.meta', {}, 'Gene'), geneSel),
          h('button.btn.sm', { onClick: () => { box.value = SAMPLE; run(); } }, 'Use a sample list'),
          h('button.btn.sm', { onClick: () => { box.value = ''; run(); } }, 'Clear')),
        box,
        h('div.hero-btns.no-print', { style: { marginTop: '0.8rem' } },
          h('button.btn.primary', { onClick: () => run() }, 'Score this panel'),
          h('label.btn.sm', {}, 'Open a file…',
            h('input', { type: 'file', accept: '.txt,.csv,.tsv', style: { display: 'none' },
              onChange: async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                if (f.size > 2_000_000) { toast('That file is larger than 2 MB'); return; }
                box.value = await f.text();
                run();
              } }))),
        h('p.meta.faint', { style: { marginTop: '0.8rem' } },
          'Accepted: HGVS coding (c.1521_1523del), protein (p.Phe508del), gnomAD ids (7-117559590-ATCT-A) and legacy names (F508del, G542X, 35delG, HbS). ',
          'Lines beginning with # are ignored.')),
      h('div', {},
        h('p.meta', {}, 'This page does not accept personal genetic data'),
        h('p.lead', {}, 'A panel is a list of variant names, not anyone\'s genome. ',
          'Spotcheck has no server to send data to and no account system; everything you see is computed by the JavaScript in this page. ',
          'If you ever paste something private into a web tool, check that first.'),
        compareBox())),
    result));

  function compareBox() {
    const presets = panels.presets[gene.gene] || [];
    const extra = [
      { name: 'Commonest 23 by frequency', variants: buildPanel(gene, 23, 'frequency', state.opt) },
      { name: 'Equity-first 23', variants: buildPanel(gene, 23, 'maximin', state.opt) }
    ];
    const rows = [...presets, ...extra].map((p) => {
      const d = detection(gene, p.variants, state.opt);
      const worst = state.opt.pops.reduce((a, q) => (d[q] < d[a] ? q : a), state.opt.pops[0]);
      return h('tr', {}, h('td', {}, p.name), h('td.num', {}, p.variants.length),
        h('td.num', {}, `${popShort(worst)} ${pct(d[worst])}`));
    });
    return h('div', { style: { marginTop: '2rem' } },
      h('p.meta', {}, `For comparison \u00b7 ${gene.gene}`),
      h('table', {}, h('thead', {}, h('tr', {}, h('th', {}, 'Panel'), h('th.num', {}, 'Variants'), h('th.num', {}, 'Worst-served group'))),
        h('tbody', {}, rows)));
  }

  function run() {
    const text = box.value.trim();
    if (!text) {
      result.replaceChildren(h('div.block', {}, h('div.empty', {},
        h('p', {}, 'Paste a list on the left, or press ', h('b', {}, 'Use a sample list'), ' to see what a 10-variant CFTR panel does.'),
        h('p.meta.faint', { style: { margin: 0 } }, 'Nothing has been read yet.'))));
      return;
    }
    const { matched, unmatched } = parsePanel(text, gene, panels.legacy[gene.gene] || {});
    const panel = matched.filter((v) => poolVariants(gene, state.opt).some((x) => x.c === v.c)).map((v) => v.c);
    if (!panel.length) {
      result.replaceChildren(h('div.block', {}, h('div.empty', {},
        h('p', {}, `None of those ${unmatched.length + matched.length} entries matched a pathogenic ${gene.gene} variant with a gnomAD record.`),
        h('p', {}, 'Check the gene above, or try HGVS coding notation.'),
        unmatched.length ? h('p.meta.faint', {}, `not recognised: ${unmatched.slice(0, 12).join(', ')}`) : null)));
      return;
    }
    const d = detection(gene, panel, state.opt);
    const pops = state.opt.pops;
    const worst = pops.reduce((a, p) => (d[p] < d[a] ? p : a), pops[0]);
    const best = pops.reduce((a, p) => (d[p] > d[a] ? p : a), pops[0]);
    const fair = detection(gene, buildPanel(gene, panel.length, 'maximin', state.opt), state.opt);
    const fairWorst = pops.reduce((a, p) => (fair[p] < fair[a] ? p : a), pops[0]);

    result.replaceChildren(
      h('div.block', {},
        h('div.answer', {},
          h('p.meta', {}, `${panel.length} variants recognised${unmatched.length ? `, ${unmatched.length} not recognised` : ''} · ${gene.gene}`),
          h('div.answer-fig', {}, h('span', { class: d[worst] < 0.5 ? 'bad' : 'lit' }, pct(d[worst]))),
          h('p.answer-say', {}, `of the disease alleles carried by ${popLabel(worst)} genomes are on your panel. `,
            `Its best-served group is ${popShort(best)}, at ${pct(d[best])}.`)),
        detectionChart(d, pops, { compare: fair, compareName: `equity-first ${panel.length}` }),
        h('p.meta.faint', {}, `the thin line is what ${panel.length} variants chosen to lift the worst-served group would reach — ${pct(fair[fairWorst])} for ${popShort(fairWorst)}`),
        tableView(['Ancestry group', 'Your panel', `Equity-first ${panel.length}`, 'Affected newborn, ≥1 variant'],
          pops.map((p) => [popLabel(p), pct(d[p], 1), pct(fair[p], 1), pct(outcomes(d[p]).atLeastOne, 1)]))),
      h('div.block', {},
        h('h2', {}, 'What was read'),
        h('table', {}, h('thead', {}, h('tr', {}, h('th', {}, 'Variant'), h('th', {}, 'HGVS'), h('th', {}, 'ClinVar'), h('th', {}, 'Note'))),
          h('tbody', {}, matched.map((v) => h('tr', {},
            h('td', {}, v.p || v.c), h('td.vcode', {}, v.c), h('td.dim', {}, `${v.sig} ${'★'.repeat(v.st || 0)}`),
            h('td.dim', {}, v.note || (poolVariants(gene, state.opt).some((x) => x.c === v.c) ? '' : 'excluded from the pool by your settings')))))),
        unmatched.length ? h('p.meta.faint', { style: { marginTop: '1rem' } }, `Not recognised: ${unmatched.join(', ')}`) : null),
      h('div.actions.no-print', {},
        h('button.btn.primary', { onClick: () => { setPanel(panel); toast('Loaded into the lab'); location.hash = '#/lab'; } }, 'Open in the panel lab'),
        h('button.btn', { onClick: () => {
          download(`spotcheck-${gene.gene}-your-panel.csv`,
            ['hgvsc,hgvsp,clinvar,gold_stars', ...matched.map((v) => [v.c, v.p || '', v.sig, v.st].join(','))].join('\n'));
        } }, 'Export what was read')));
  }

  run();
  return {};
}
