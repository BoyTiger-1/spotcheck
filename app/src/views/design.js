import { h, pct, popShort, popLabel, lineChart, tableView, stat, toast } from '../ui.js';
import { loadGene } from '../data.js';
import { SpotField } from '../spots.js';
import { frontier, detection, buildPanel, costOfEquity, poolVariants, outcomes } from '../model.js';
import { state, update, setPanel } from '../state.js';

export default async function design({ root, params, index, panels }) {
  if (params.get('g') && index.genes[params.get('g')]) update({ gene: params.get('g') }, { quiet: true });
  let gene = await loadGene(state.gene);
  let k = Math.max(5, Math.min(60, state.panel.length || 23));
  let kmax = 80;

  const strip = h('canvas.strip', { 'aria-hidden': 'true' });
  const field = new SpotField(strip, { perPop: 40, cols: 10, labels: true });
  const chartBox = h('div.chartbox');
  const sideBox = h('div');
  const tailBox = h('div');

  const geneSel = h('select', { 'aria-label': 'Gene',
    onChange: async (e) => { update({ gene: e.target.value }, { quiet: true }); gene = await loadGene(e.target.value); field.setData(gene, state.opt.pops, state.opt); draw(); } },
    Object.values(index.genes).map((g) => h('option', { value: g.gene, selected: g.gene === gene.gene }, `${g.gene} — ${g.disease}`)));

  const kInput = h('input', { type: 'range', min: '1', max: String(kmax), value: String(k), 'aria-label': 'Panel size',
    onInput: (e) => { k = Number(e.target.value); draw(); } });

  root.append(h('div.page', {},
    h('div.toolhead', {},
      h('h1', {}, 'Two ways to grow a panel'),
      h('p.lead', {}, 'Add variants one at a time, either commonest-first or choosing each variant to lift the worst-served ancestry group. ',
        'Both curves are computed in your browser from the same gnomAD allele counts.')),
    h('div.designbar.no-print', {},
      h('label.hero-slider', {}, h('span.meta', {}, 'Gene'), geneSel),
      h('label.hero-slider', {}, h('span.meta', {}, 'Panel size'), kInput),
      sideBox),
    chartBox, strip,
    h('p.meta.strip-legend', {},
      h('span', {}, h('i.dot.found'), 'found by the equity-first panel at this size'),
      h('span', {}, h('i.dot.missed'), 'missed')),
    tailBox));

  field.setData(gene, state.opt.pops, state.opt);

  function draw() {
    const opt = state.opt;
    const pops = opt.pops;
    const n = poolVariants(gene, opt).length;
    kmax = Math.min(80, n);
    kInput.max = String(kmax);
    k = Math.min(k, kmax);
    const fFreq = frontier(gene, kmax, 'frequency', opt);
    const fFair = frontier(gene, kmax, 'maximin', opt);
    const panelFair = fFair.slice(0, k).map((r) => r.variant);
    const panelFreq = fFreq.slice(0, k).map((r) => r.variant);
    const dFair = detection(gene, panelFair, opt);
    const dFreq = detection(gene, panelFreq, opt);
    const worstFair = pops.reduce((a, p) => (dFair[p] < dFair[a] ? p : a), pops[0]);
    const worstFreq = pops.reduce((a, p) => (dFreq[p] < dFreq[a] ? p : a), pops[0]);
    field.setPanel(panelFair);

    const hoverLine = h('p.meta', { style: { minHeight: '1.4em' } },
      `At ${k} variants: worst-served group ${pct(fFair[k - 1].min)} equity-first, ${pct(fFreq[k - 1].min)} commonest-first.`);
    const chart = lineChart({
      xLabel: 'variants on the panel', yLabel: 'allele detection in the worst-served group',
      xMax: kmax, yMax: 1, markers: [{ k, label: `${k} variants` }],
      series: [
        { name: 'equity-first (worst)', color: '#f2b544', points: fFair.map((r) => ({ k: r.k, v: r.min })) },
        { name: 'commonest (worst)', color: '#e2553d', points: fFreq.map((r) => ({ k: r.k, v: r.min })) },
        { name: 'commonest (best)', color: 'rgba(233,238,242,0.45)', dash: '4 4', points: fFreq.map((r) => ({ k: r.k, v: r.max })) }
      ],
      onHover: (kk) => {
        if (!kk) return;
        hoverLine.textContent = `${kk} variants — equity-first worst group ${pct(fFair[kk - 1].min)}, commonest-first worst group ${pct(fFreq[kk - 1].min)}, commonest-first best group ${pct(fFreq[kk - 1].max)}.`;
      }
    });
    chartBox.replaceChildren(
      h('h2.sub', {}, 'The floor each method reaches'),
      chart,
      h('p.meta.faint', {}, 'horizontal axis: variants on the panel. vertical axis: share of a group\u2019s disease alleles the panel sees.'),
      hoverLine,
      tableView(['Panel size', 'Equity-first, worst group', 'Commonest-first, worst group', 'Commonest-first, best group', 'Gap, commonest-first'],
        fFair.filter((r) => r.k % 5 === 0 || r.k === 1).map((r) => {
          const q = fFreq[r.k - 1];
          return [r.k, pct(r.min, 1), pct(q.min, 1), pct(q.max, 1), `${(100 * q.gap).toFixed(0)} pts`];
        }), { caption: 'Show the curve as numbers' }));

    const eq = costOfEquity(gene, 0.8, 'maximin', state.opt, Math.min(200, n));
    const eqFreq = costOfEquity(gene, 0.8, 'frequency', state.opt, Math.min(200, n));
    sideBox.replaceChildren(h('div.designstats', {},
      h('div', {}, h('b', {}, pct(fFair[k - 1].min)), h('span', {}, `floor at ${k} variants, equity-first`)),
      h('div', {}, h('b', { class: 'bad' }, pct(fFreq[k - 1].min)), h('span', {}, `floor at ${k} variants, commonest-first`))));

    tailBox.replaceChildren(
      h('div.block', {},
        h('h2', {}, 'What it costs to put a floor under everyone'),
        h('div.stats4', {},
          stat(eq.reached ? `${eq.k}` : `>${eq.k}`, 'variants before every group reaches 80% allele detection, equity-first'),
          stat(eqFreq.reached ? `${eqFreq.k}` : `>${eqFreq.k}`, 'the same floor, commonest-first', { tone: 'bad' }),
          stat(pct(dFair[worstFair]), `worst group now (${popShort(worstFair)}), equity-first`),
          stat(pct(outcomes(dFair[worstFair]).atLeastOne), 'chance of seeing at least one allele in an affected newborn there'))),
      h('div.block', {},
        h('h2', {}, `What the two panels of ${k} disagree about`),
        diffTable(panelFreq, panelFair, gene, state.opt)),
      h('div.block', {},
        h('h2', {}, 'Group by group at this size'),
        h('div.cols2', {},
          h('div', {}, h('p.meta.barhead', {}, `Commonest ${k} · worst group ${popShort(worstFreq)}`), barList(dFreq, pops)),
          h('div', {}, h('p.meta.barhead', {}, `Equity-first ${k} · worst group ${popShort(worstFair)}`), barList(dFair, pops, dFreq)))),
      h('div.actions.no-print', {},
        h('button.btn.primary', { onClick: () => { setPanel(panelFair); toast(`${k}-variant equity-first panel loaded`); location.hash = '#/lab'; } },
          `Open the equity-first ${k} in the lab`),
        h('button.btn', { onClick: () => { setPanel(panelFreq); toast(`${k}-variant commonest-first panel loaded`); location.hash = '#/lab'; } },
          `Open the commonest ${k}`),
        h('a.btn', { href: '#/births' }, 'See it as missed newborns →')));
  }

  function barList(d, pops, compare) {
    const rows = pops.map((p) => ({ p, v: d[p], c: compare ? compare[p] : null }));
    const worst = rows.reduce((a, b) => (b.v < a.v ? b : a), rows[0]);
    return h('div.detbars', {}, rows.map((r) => h('div.detrow', { 'data-worst': r.p === worst.p ? '' : null },
      h('div.detrow-label', { title: popLabel(r.p) }, popShort(r.p)),
      h('div.detbar', { style: { '--v': `${Math.max(0, Math.min(1, r.v)) * 100}%` } },
        h('div.detbar-fill'),
        r.c != null ? h('div.detbar-mark', { style: { left: `${Math.max(0, Math.min(1, r.c)) * 100}%` }, title: `commonest-first: ${pct(r.c)}` }) : null),
      h('div.detrow-val', {}, pct(r.v)))));
  }

  function diffTable(freqPanel, fairPanel, gene, opt) {
    const a = new Set(freqPanel), b = new Set(fairPanel);
    const byC = new Map(poolVariants(gene, opt).map((v) => [v.c, v]));
    const onlyFair = [...b].filter((c) => !a.has(c));
    const onlyFreq = [...a].filter((c) => !b.has(c));
    const row = (c, where) => {
      const v = byC.get(c);
      if (!v) return null;
      const best = opt.pops.reduce((x, p) => ((v.af[p] ?? 0) > (v.af[x] ?? 0) ? p : x), opt.pops[0]);
      return [v.p || v.c, v.c, where, popShort(best), (v.af[best] ?? 0).toExponential(1)];
    };
    const rows = [...onlyFair.map((c) => row(c, 'equity-first only')), ...onlyFreq.map((c) => row(c, 'commonest-first only'))].filter(Boolean);
    if (!rows.length) return h('p.lead', {}, 'At this size the two methods choose the same variants.');
    return h('div', {},
      h('p.lead', {}, `${onlyFair.length} variants are on the equity-first panel and not the commonest-first one. `,
        'The “commonest allele group” column is where each variant is most frequent — that is why the two lists differ.'),
      h('table', {}, h('thead', {}, h('tr', {}, h('th', {}, 'Variant'), h('th', {}, 'HGVS'), h('th', {}, 'On'), h('th', {}, 'Commonest in'), h('th.num', {}, 'Allele freq. there'))),
        h('tbody', {}, rows.map((r) => h('tr', {}, h('td', {}, r[0]), h('td.vcode', {}, r[1]), h('td.dim', {}, r[2]), h('td', {}, r[3]), h('td.num', {}, r[4]))))));
  }

  draw();
  const ro = new ResizeObserver(() => field.resize());
  ro.observe(strip);
  return { destroy() { ro.disconnect(); field.destroy(); } };
}
