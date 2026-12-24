import { h, pct, popLabel, popShort, lineChart, tableView, toast, download } from '../ui.js';
import { head, band, art } from '../paper.js';
import { ledeFlight } from '../sky.js';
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
  const sky = ledeFlight();

  const kAt = (f, i) => f[Math.min(f.length, Math.max(1, i)) - 1];

  function paintRead(at = k) {
    const a = kAt(fCommon, at), b = kAt(fFair, at);
    readBox.replaceChildren(
      stat(String(at), 'variants of budget'),
      stat(pct(a.min, 1), 'worst-served group, commonest-first', 'bad'),
      stat(pct(b.min, 1), 'worst-served group, chosen for everyone', 'good'),
      stat(`${(100 * (b.min - a.min)).toFixed(0)} pts`, 'what the choice is worth to that group'));
  }

  function paint() {
    const a = kAt(fCommon, k), b = kAt(fFair, k);
    readBox.replaceChildren(
      stat(String(k), 'variants of budget'),
      stat(pct(a.min, 1), 'worst-served group, commonest-first', 'bad'),
      stat(pct(b.min, 1), 'worst-served group, chosen for everyone', 'good'),
      stat(`${(100 * (b.min - a.min)).toFixed(0)} pts`, 'what the choice is worth to that group'));

    const cFair = costOfEquity(gene, target, 'maximin', opt, 120);
    const cCommon = costOfEquity(gene, target, 'frequency', opt, 120);
    costBox.replaceChildren(
      stat(cFair.reached ? String(cFair.k) : `>${cFair.k}`, `variants to get every group to ${pct(target, 0)}, choosing for everyone`, 'good'),
      stat(cCommon.reached ? String(cCommon.k) : `>${cCommon.k}`, `variants to do it commonest-first`, 'bad'),
      stat(cFair.reached && cCommon.reached ? `${cCommon.k - cFair.k}` : '—', 'extra variants the old habit costs'),
      stat(`${ms} ms`, `to compute both ${maxK}-variant frontiers in this page`));

    chartBox.replaceChildren(lineChart({
      series: [
        { name: 'Worst group · chosen for everyone', color: '#0b7356', points: fFair.map((r) => ({ k: r.k, v: r.min })) },
        { name: 'Worst group · commonest first', color: '#e2382a', points: fCommon.map((r) => ({ k: r.k, v: r.min })) },
        { name: 'Average across groups · chosen for everyone', color: 'rgba(16,28,58,.55)', dash: '4 4', points: fFair.map((r) => ({ k: r.k, v: r.mean })) },
        { name: 'Average across groups · commonest first', color: 'rgba(16,28,58,.3)', dash: '2 4', points: fCommon.map((r) => ({ k: r.k, v: r.mean })) }
      ],
      xLabel: 'variants on the panel', yLabel: 'share of that group’s disease alleles found',
      xMax: maxK, markers: [{ k, label: `${k}` }],
      onHover: (hk) => paintRead(hk || k)
    }));

    paintRead(k);
    const chosen = buildPanel(gene, k, 'maximin', opt);
    const common = buildPanel(gene, k, 'frequency', opt);
    const dc = detection(gene, chosen, opt);
    const low = pops.reduce((m, p) => ((dc[p] ?? 0) < (dc[m] ?? 0) ? p : m), pops[0]);
    sky.set(low, dc[low] ?? 0, gene.disease);
    const onlyFair = chosen.filter((c) => !common.includes(c));
    listBox.replaceChildren(
      h('p.meta', {}, `${onlyFair.length} of the ${k} variants differ between the two methods. These are the ones only the fairer panel carries.`),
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
    head({ title: 'Build a fairer panel.', stand: 'Same number of variants, chosen to lift the group that is worst served. Drag the size and watch.', picture: sky.el }),

    h('div.toolbar', {},
      h('label.field.grow', {}, h('span', {}, 'Panel size'), sizeInput),
      h('label.field', {}, h('span', {}, 'Every group should reach'),
        h('select', { onchange: (e) => { target = Number(e.target.value); paint(); } },
          [0.5, 0.6, 0.7, 0.8, 0.9].map((t) => h('option', { value: String(t), selected: Math.abs(t - target) < 1e-9 ? true : null }, pct(t, 0)))))),

    h('div.workgrid', {},
      h('div', {},
        h('figure', {}, chartBox, h('figcaption', {}, h('b', {}, ''), 'Detection of the worst-served ancestry group as a panel grows, under the two rules. Drag across the chart to move the marker.')),
        h('div', { style: { marginTop: '20px' } }, readBox),
        band('What fairness costs', `How many variants each rule needs before every ancestry group clears ${pct(target, 0)}.`, costBox),
        band('What the fairer panel carries that the other does not', '', listBox),
        band('The two panels, variant by variant', '',
          tableView(['#', 'Chosen for everyone', 'Commonest first'],
            Array.from({ length: k }, (_, i) => [String(i + 1), fFair[i]?.variant ?? '—', fCommon[i]?.variant ?? '—']),
            { caption: 'Show both lists' }))),

      h('aside', {},
        h('div.boxout', {},
          h('h3', {}, 'Take this panel with you'),
          h('p.meta', {}, `The ${k}-variant panel chosen for everyone, put on the desk so you can edit it.`),
          h('div.btnrow', { style: { marginTop: '12px' } },
            h('button.btn.btn-red', { type: 'button', onclick: () => {
              setPanel(buildPanel(gene, k, 'maximin', opt));
              note(`Adopted a ${k}-variant fairer ${gene.gene} panel`, '#/lab');
              toast('On the panel desk'); go('#/lab');
            } }, 'Open on the panel desk'),
            h('button.btn', { type: 'button', onclick: () => {
              setPanel(buildPanel(gene, k, 'maximin', opt));
              const e = savePanel(`${gene.gene} fairer ${k}`, gene);
              pinCompare({ id: e.id, name: e.name, gene: gene.gene, code: e.code });
              note(`Saved a ${k}-variant fairer ${gene.gene} panel`, '#/archive');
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
          h('h3', {}, 'What “fairer” means here'),
          h('p.meta', {}, 'A greedy maximin search: at each step take the variant that leaves the lowest group highest, breaking ties by the sum of log detection rates, then by total detection. Two rounds of swap moves follow. It is a heuristic, not a proof of optimality, and maximin is only one definition of fairness — ',
            h('a.jump', { href: '#/method' }, 'the method page'), ' lists the others.'))))));

  paint();
}
