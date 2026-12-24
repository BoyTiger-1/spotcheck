import { h, pct, popLabel, popShort, lineChart, tableView, toast, download } from '../ui.js';
import { head, band, art } from '../paper.js';
import { loadGene } from '../data.js';
import { state, setPanel, note, savePanel, pinCompare } from '../state.js';
import { frontier, buildPanel, detection, costOfEquity, poolVariants, MAIN_POPS } from '../model.js';

export default async function design({ root, panels, index, go }) {
  const gene = await loadGene(state.gene);
  const opt = { ...state.opt, pops: state.opt.pops?.length ? state.opt.pops : MAIN_POPS };
  const pops = opt.pops;
  const maxK = Math.min(80, poolVariants(gene, opt).length);
  let k = Math.min(maxK, Math.max(4, state.panel.length || 23));
  let target = state.programme.floor || 0.8;

  const t0 = performance.now();
  const fFair = frontier(gene, maxK, 'maximin', opt);
  const fCommon = frontier(gene, maxK, 'frequency', opt);
  const ms = Math.round(performance.now() - t0);

  const readBox = h('div.stats');
  const costBox = h('div.stats');
  const chartBox = h('div');
  const listBox = h('div');

  const kAt = (f, i) => f[Math.min(f.length, Math.max(1, i)) - 1];

  function paintRead(at = k) {
    const a = kAt(fCommon, at), b = kAt(fFair, at);
    readBox.replaceChildren(
      stat(String(at), 'variants of budget'),
      stat(pct(a.min, 1), 'worst-served group, commonest-first', 'bad'),
      stat(pct(b.min, 1), 'worst-served group, chosen for the floor', 'good'),
      stat(`${(100 * (b.min - a.min)).toFixed(0)} pts`, 'what the choice is worth to that group'));
  }

  function paint() {
    const a = kAt(fCommon, k), b = kAt(fFair, k);
    readBox.replaceChildren(
      stat(String(k), 'variants of budget'),
      stat(pct(a.min, 1), 'worst-served group, commonest-first', 'bad'),
      stat(pct(b.min, 1), 'worst-served group, chosen for the floor', 'good'),
      stat(`${(100 * (b.min - a.min)).toFixed(0)} pts`, 'what the choice is worth to that group'));

    const cFair = costOfEquity(gene, target, 'maximin', opt, 120);
    const cCommon = costOfEquity(gene, target, 'frequency', opt, 120);
    costBox.replaceChildren(
      stat(cFair.reached ? String(cFair.k) : `>${cFair.k}`, `variants to get every group to ${pct(target, 0)}, choosing for the floor`, 'good'),
      stat(cCommon.reached ? String(cCommon.k) : `>${cCommon.k}`, `variants to do it commonest-first`, 'bad'),
      stat(cFair.reached && cCommon.reached ? `${cCommon.k - cFair.k}` : '—', 'extra variants the old habit costs'),
      stat(`${ms} ms`, `to compute both ${maxK}-variant frontiers in this page`));

    chartBox.replaceChildren(lineChart({
      series: [
        { name: 'Worst group · chosen for the floor', color: '#2f6f72', points: fFair.map((r) => ({ k: r.k, v: r.min })) },
        { name: 'Worst group · commonest first', color: '#c0392b', points: fCommon.map((r) => ({ k: r.k, v: r.min })) },
        { name: 'Average across groups · floor-first', color: 'rgba(29,32,48,.55)', dash: '4 4', points: fFair.map((r) => ({ k: r.k, v: r.mean })) },
        { name: 'Average across groups · commonest first', color: 'rgba(29,32,48,.3)', dash: '2 4', points: fCommon.map((r) => ({ k: r.k, v: r.mean })) }
      ],
      xLabel: 'variants on the panel', yLabel: 'share of that group’s disease alleles found',
      xMax: maxK, markers: [{ k, label: `${k}` }],
      onHover: (hk) => paintRead(hk || k)
    }));

    paintRead(k);
    const chosen = buildPanel(gene, k, 'maximin', opt);
    const common = buildPanel(gene, k, 'frequency', opt);
    const onlyFair = chosen.filter((c) => !common.includes(c));
    listBox.replaceChildren(
      h('p.meta', {}, `${onlyFair.length} of the ${k} variants differ between the two methods. These are the ones only the floor-first panel carries.`),
      h('div', {}, onlyFair.slice(0, 14).map((c) => {
        const v = gene.variants.find((x) => x.c === c);
        const best = pops.reduce((m, p) => ((v.af[p] ?? 0) > (v.af[m] ?? 0) ? p : m), pops[0]);
        return h('div.slat', {}, h('b', {}, c, h('span.meta', {}, v.p ? ` ${v.p}` : '')),
          h('span.meta', {}, `commonest in ${popLabel(best)} · ${(100 * (v.af[best] ?? 0)).toFixed(3)}%`));
      })));
  }

  const stat = (v, l, tone) => h('div.stat', {}, h('div.stat-v', { 'data-tone': tone || null }, v), h('div.stat-l', {}, l));

  const sizeInput = h('input', { type: 'range', min: '1', max: String(maxK), value: String(k), 'aria-label': 'Panel size',
    oninput: (e) => { k = Number(e.target.value); paint(); } });

  root.append(h('div.page', {},
    head({ kicker: `Build a fairer panel · ${gene.disease}`, title: 'Set the panel one variant at a time.',
      stand: 'Two rules for growing a panel. Commonest alleles first, which is how these lists actually grew. Or each variant chosen to lift whichever ancestry group is worst served. The gap between the curves is what the habit costs.',
      aside: `${poolVariants(gene, opt).length} candidate variants in ${gene.gene}. Both frontiers are recomputed here, not stored.` }),

    h('div.toolbar', {},
      h('label.field.grow', {}, h('span', {}, 'Panel size'), sizeInput),
      h('label.field', {}, h('span', {}, 'Floor to clear'),
        h('select', { onchange: (e) => { target = Number(e.target.value); paint(); } },
          [0.5, 0.6, 0.7, 0.8, 0.9].map((t) => h('option', { value: String(t), selected: Math.abs(t - target) < 1e-9 ? true : null }, pct(t, 0)))))),

    h('div.workgrid', {},
      h('div', {},
        h('figure', {}, chartBox, h('figcaption', {}, h('b', {}, 'Figure 2. '), 'Detection of the worst-served ancestry group as a panel grows, under the two rules. Drag across the chart to move the marker.')),
        h('div', { style: { marginTop: '20px' } }, readBox),
        band('The cost of equity', `How many variants each rule needs before every ancestry group clears ${pct(target, 0)}.`, costBox),
        band('What the floor-first panel carries that the other does not', '', listBox),
        band('The two panels, variant by variant', '',
          tableView(['#', 'Floor-first', 'Commonest-first'],
            Array.from({ length: k }, (_, i) => [String(i + 1), fFair[i]?.variant ?? '—', fCommon[i]?.variant ?? '—']),
            { caption: 'Show both lists' }))),

      h('aside', {},
        h('div.boxout', {},
          h('h3', {}, 'Take this panel with you'),
          h('p.meta', {}, `The ${k}-variant panel chosen for the floor, put on the desk so you can edit it.`),
          h('div.btnrow', { style: { marginTop: '12px' } },
            h('button.btn.btn-red', { type: 'button', onclick: () => {
              setPanel(buildPanel(gene, k, 'maximin', opt));
              note(`Adopted a ${k}-variant floor-first ${gene.gene} panel`, '#/lab');
              toast('On the panel desk'); go('#/lab');
            } }, 'Open on the panel desk'),
            h('button.btn', { type: 'button', onclick: () => {
              setPanel(buildPanel(gene, k, 'maximin', opt));
              const e = savePanel(`${gene.gene} floor-first ${k}`, gene);
              pinCompare({ id: e.id, name: e.name, gene: gene.gene, code: e.code });
              note(`Saved a ${k}-variant floor-first ${gene.gene} panel`, '#/archive');
              toast('Saved and pinned for comparison');
            } }, 'Save and pin'),
            h('button.btn.btn-ghost', { type: 'button', onclick: () => {
              const rows = ['k,floor_first,commonest_first,floor_first_worst,commonest_worst'];
              for (let i = 0; i < maxK; i++) rows.push([i + 1, fFair[i].variant, fCommon[i].variant, fFair[i].min.toFixed(4), fCommon[i].min.toFixed(4)].join(','));
              download(`spotcheck-${gene.gene}-frontier.csv`, rows.join('\n'));
            } }, 'CSV'))),
        h('figure', { style: { marginTop: '20px' } }, h('img.cut', { src: art('press'), alt: '' }),
          h('figcaption', {}, 'Composing by hand: every variant on a panel displaces another. The arithmetic says which swap is worth making.')),
        h('div.boxout', { style: { marginTop: '18px' } },
          h('h3', {}, 'What “equity-first” means here'),
          h('p.meta', {}, 'A greedy maximin search: at each step take the variant that leaves the lowest group highest, breaking ties by the sum of log detection rates, then by total detection. Two rounds of swap moves follow. It is a heuristic, not a proof of optimality, and maximin is only one definition of fairness — ',
            h('a.jump', { href: '#/method' }, 'the method page'), ' lists the others.'))))));

  paint();
}
