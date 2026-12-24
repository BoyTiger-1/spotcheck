import { h, inText, pct, popLabel, popShort, detectionChart, num } from '../ui.js';
import { head, band, art } from '../paper.js';
import { flock, perStorkFor } from '../flock.js';
import { ledeFlight } from '../sky.js';
import { loadGene } from '../data.js';
import { state, pinCompare, unpinCompare, note } from '../state.js';
import { decodePanel, detection, outcomes, buildPanel, births, normaliseMix, MAIN_POPS } from '../model.js';

export default async function compare({ root, panels, index }) {
  const gene = await loadGene(state.gene);
  const opt = { ...state.opt, pops: state.opt.pops?.length ? state.opt.pops : MAIN_POPS };
  const pops = opt.pops;

  const options = () => {
    const list = [];
    for (const p of panels.presets[gene.gene] || []) list.push({ id: `pub:${p.id}`, name: p.name, panel: p.variants.filter((c) => gene.variants.some((v) => v.c === c)) });
    list.push({ id: 'now', name: `The panel on your desk (${state.panel.length})`, panel: state.panel });
    for (const k of [10, 23, 40]) list.push({ id: `fair:${k}`, name: `${k} chosen for everyone`, panel: buildPanel(gene, k, 'maximin', opt) });
    for (const k of [10, 23, 40]) list.push({ id: `com:${k}`, name: `${k} commonest first`, panel: buildPanel(gene, k, 'frequency', opt) });
    for (const s of state.saved.filter((s) => s.gene === gene.gene)) list.push({ id: `saved:${s.id}`, name: `Saved — ${s.name}`, panel: decodePanel(s.code, gene) });
    return list.filter((o) => o.panel.length);
  };
  const opts = options();
  let left = opts.filter((o) => o.id.startsWith('pub:')).pop()?.id || opts[0]?.id;
  let right = opts.find((o) => o.id === 'fair:23')?.id || opts[opts.length - 1]?.id;
  const out = h('div');
  const skies = [ledeFlight(), ledeFlight()];

  const panelOf = (id) => opts.find((o) => o.id === id) || opts[0];

  function paint() {
    const A = panelOf(left), B = panelOf(right);
    if (!A || !B) { out.replaceChildren(h('div.empty', {}, h('h3', {}, 'Nothing to compare yet'), h('p.meta', {}, 'Build or save a panel first.'))); return; }
    const dA = detection(gene, A.panel, opt), dB = detection(gene, B.panel, opt);
    const w = normaliseMix(state.mix);
    const bA = births(gene, A.panel, w, opt), bB = births(gene, B.panel, w, opt);
    const scale = (state.programme.births || 50000) / 1e5;
    const worstA = Math.min(...pops.map((p) => dA[p] ?? 0)), worstB = Math.min(...pops.map((p) => dB[p] ?? 0));
    const rows = pops.map((p) => ({ p, a: dA[p] ?? 0, b: dB[p] ?? 0 })).sort((x, y) => (y.b - y.a) - (x.b - x.a));
    // the same ten babies, in the group the left-hand panel serves worst
    const low = pops.reduce((m, p) => ((dA[p] ?? 0) < (dA[m] ?? 0) ? p : m), pops[0]);
    [[A, dA], [B, dB]].forEach(([P, d], i) => skies[i].set(low, d[low] ?? 0, gene.disease, `${popLabel(low)}, ${P.name}`));
    // both flights are drawn to one scale, so the two pictures can be compared
    const per = perStorkFor(Math.max(bA.per100k, bB.per100k) * scale * 10, 40);

    out.replaceChildren(
      h('div.cmp', {},
        side(A, dA, worstA, bA, scale, 'Left', per),
        side(B, dB, worstB, bB, scale, 'Right', per)),
      band('Group by group', 'Positive means the right-hand panel finds more of that group’s disease alleles.',
        h('div.scroller', {}, h('table', {},
          h('thead', {}, h('tr', {}, h('th', {}, 'Ancestry group'), h('th.num', {}, A.name), h('th.num', {}, B.name), h('th.num', {}, 'Difference'))),
          h('tbody', {}, rows.map((r) => h('tr', {},
            h('td', {}, popLabel(r.p)),
            h('td.num', {}, pct(r.a, 1)),
            h('td.num', {}, pct(r.b, 1)),
            h('td.num', { style: { color: r.b >= r.a ? 'var(--teal)' : 'var(--red-ink)' } }, `${r.b >= r.a ? '+' : ''}${(100 * (r.b - r.a)).toFixed(1)} pts`))))))),
      band('What changes on the list', '',
        h('div.cols2', {},
          h('div', {}, h('p.kicker', {}, 'Only on the left'), h('p.meta', {}, A.panel.filter((c) => !B.panel.includes(c)).join(', ') || 'nothing')),
          h('div.vrule', {}, h('p.kicker', {}, 'Only on the right'), h('p.meta', {}, B.panel.filter((c) => !A.panel.includes(c)).join(', ') || 'nothing')))));
    note(`Compared ${A.name} with ${B.name}`, '#/compare');
  }

  function side(P, d, worst, b, scale, which, per) {
    const worstPop = pops.reduce((a, p) => ((d[p] ?? 0) < (d[a] ?? 1) ? p : a), pops[0]);
    return h('div', {},
      h('p.kicker', {}, `${which} · ${P.panel.length} variant${P.panel.length === 1 ? '' : 's'}`),
      h('h3.hed.hed-s', {}, P.name),
      h('div.stats', { style: { marginTop: '12px' } },
        h('div.stat', {}, h('div.stat-v', { 'data-tone': 'bad' }, pct(worst, 1)), h('div.stat-l', {}, `worst-served group (${popShort(worstPop)})`)),
        h('div.stat', {}, h('div.stat-v', { 'data-tone': 'bad' }, num(b.missed100k * scale * 10, 1)), h('div.stat-l', {}, 'babies missed over ten years'))),
      h('figure', { style: { marginTop: '14px' } },
        flock({
          rows: b.rows.filter((r) => r.weight > 0).sort((x, y) => y.affected - x.affected)
            .map((r) => ({ pop: r.pop, affected: r.affected * scale * 10, missed: r.missed * scale * 10 })),
          total: b.per100k * scale * 10, missed: b.missed100k * scale * 10, unit: 'over ten years', per
        }),
        h('figcaption', {}, `Babies expected over ten years at ${num((state.programme.births || 50000))} births a year; a stork flying empty is a screen that finds nothing.`)),
      h('div', { style: { marginTop: '16px' } }, detectionChart(d, pops, { height: 22 })));
  }

  const picker = (value, onchange, label) => h('label.field', {}, h('span', {}, label),
    h('select', { onchange: (e) => onchange(e.target.value) }, opts.map((o) => h('option', { value: o.id, selected: o.id === value ? true : null }, o.name))));

  root.append(h('div.page', {},
    head({ title: 'Two panels, the same babies.', stand: `Put the ${inText(gene.disease)} list you use beside the one the data suggests.`, picture: h('div.twoskies', {}, skies.map((x) => x.el)) }),
    h('div.toolbar', {},
      picker(left, (v) => { left = v; paint(); }, 'Left-hand panel'),
      picker(right, (v) => { right = v; paint(); }, 'Right-hand panel'),
      h('button.btn.btn-ghost.no-print', { type: 'button', onclick: () => window.print() }, 'Print')),
    out));
  paint();
}
