import { h, pct, popLabel, popShort, num, tableView, download, toast } from '../ui.js';
import { head, band, art } from '../paper.js';
import { loadGene } from '../data.js';
import { state, update, note, setProgramme, setPanel } from '../state.js';
import { births, normaliseMix, detection, buildPanel, epidemiology, outcomes, MAIN_POPS } from '../model.js';

const PRESETS = [
  ['United States, all births', { nfe: 50, afr: 14, amr: 25, eas: 4, sas: 3, asj: 2, mid: 1, fin: 1 }],
  ['A diverse city', { nfe: 30, afr: 22, amr: 25, eas: 12, sas: 7, asj: 2, mid: 2, fin: 0 }],
  ['Mostly European ancestry', { nfe: 82, afr: 4, amr: 7, eas: 2, sas: 2, asj: 2, mid: 1, fin: 0 }],
  ['Mostly Asian ancestry', { nfe: 6, afr: 2, amr: 4, eas: 48, sas: 36, asj: 0, mid: 4, fin: 0 }]
];

export default async function birthsView({ root, panels, index }) {
  const gene = await loadGene(state.gene);
  const opt = { ...state.opt, pops: state.opt.pops?.length ? state.opt.pops : MAIN_POPS };
  // Arriving here first, with nothing on the desk, should still show real arithmetic.
  let usingDefault = false;
  if (!state.panel.length) {
    const start = (panels.presets[gene.gene] || []).slice(-1)[0];
    if (start) {
      setPanel(start.variants.filter((c) => gene.variants.some((v) => v.c === c)), gene.gene);
      usingDefault = start.name;
    }
  }
  let perYear = state.programme.births || 50000;
  const mixBox = h('div.mixgrid');
  const out = h('div');

  function paint() {
    const w = normaliseMix(state.mix);
    const panel = state.panel;
    const fair = buildPanel(gene, Math.max(1, panel.length || 23), 'maximin', opt);
    const bNow = births(gene, panel, w, opt);
    const bFair = births(gene, fair, w, opt);
    const scale = perYear / 1e5;
    const rows = bNow.rows.filter((r) => r.weight > 0).sort((a, b) => b.affected - a.affected);

    out.replaceChildren(
      usingDefault ? h('p.meta', { style: { marginBottom: '12px' } },
        `Nothing was on the panel desk, so this page is using ${usingDefault}. `,
        h('a.jump', { href: '#/lab' }, 'Change the panel')) : null,
      h('div.stats', {},
        stat(num(bNow.per100k, 1), 'affected births per 100,000 in this mix'),
        stat(num(bNow.per100k * scale, 1), `babies a year with ${gene.disease.toLowerCase()} in ${num(perYear)} births`),
        stat(num(bNow.missed100k * scale * 10, 1), 'missed entirely over ten years by this panel', 'bad'),
        stat(num(bFair.missed100k * scale * 10, 1), `missed by ${panel.length || 23} variants chosen for the floor`,
          bFair.missed100k <= bNow.missed100k ? 'good' : 'bad')),
      h('p.meta', { style: { marginTop: '10px' } },
        bFair.missed100k <= bNow.missed100k
          ? 'In this mix the floor-first panel misses fewer babies in total as well as fewer in the worst-served group.'
          : 'In this mix the floor-first panel misses more babies in total, because it trades detection in the largest group for detection in the smallest. The gap between groups narrows; the total rises. That trade is a policy choice, and the table below shows where it falls.'),

      h('figure', { style: { marginTop: '24px' } }, babyField(rows, scale, bNow),
        h('figcaption', {}, h('b', {}, 'Figure 3. '), `Every ring is one baby expected each year in ${num(perYear)} births. Filled rings are the ones this panel would find at least one variant in; empty rings are screens that come back with nothing.`)),

      h('div.scroller', { style: { marginTop: '20px' } }, h('table', {},
        h('thead', {}, h('tr', {}, h('th', {}, 'Ancestry group'), h('th.num', {}, 'Share of births'),
          h('th.num', {}, 'Affected per year'), h('th.num', {}, 'Panel detection'), h('th.num', {}, 'Screens finding nothing'))),
        h('tbody', {}, rows.map((r) => h('tr', {},
          h('td', {}, popLabel(r.pop)),
          h('td.num', {}, pct(r.weight, 1)),
          h('td.num', {}, num(r.affected * scale, 2)),
          h('td.num', {}, pct(r.d, 1)),
          h('td.num', {}, num(r.missed * scale, 2))))))),

      h('p.meta', { style: { marginTop: '12px' } },
        'Rates are q² within each ancestry group under Hardy–Weinberg, weighted by the mix above. ',
        'A missed screen is one where the panel sees neither of the baby’s two disease alleles; in a real programme such a baby is usually reported as a negative screen.'));
    note(`Set a births mix for ${gene.gene}`, '#/births');
  }

  function babyField(rows, scale, b) {
    const total = Math.min(240, Math.max(12, Math.round(b.per100k * scale)));
    const missRate = b.per100k ? b.missed100k / b.per100k : 0;
    const missed = Math.round(total * missRate);
    const wrap = h('div.babyfield', { role: 'img',
      'aria-label': `${total} babies, ${missed} of them with a screen that finds nothing` });
    for (let i = 0; i < total; i++) wrap.append(h('span.baby', { 'data-miss': i >= total - missed ? '' : null }));
    return h('div', {}, wrap, h('p.meta.strip-legend', {},
      h('span', {}, h('i.dot.found'), 'at least one variant seen'),
      h('span', {}, h('i.dot.missed'), 'nothing seen')));
  }

  const stat = (v, l, tone) => h('div.stat', {}, h('div.stat-v', { 'data-tone': tone || null }, v), h('div.stat-l', {}, l));

  function buildMix() {
    mixBox.replaceChildren(...MAIN_POPS.map((p) => h('div.mixrow', {},
      h('label', { for: `b-${p}` }, popLabel(p)),
      h('input', { id: `b-${p}`, type: 'number', min: '0', max: '100', value: String(Math.round(state.mix[p] ?? 0)),
        oninput: (e) => { update({ mix: { ...state.mix, [p]: Number(e.target.value) || 0 } }, { quiet: true }); paint(); } }))));
  }

  root.append(h('div.page', {},
    head({ kicker: 'The births column', title: 'Percentages, counted as babies.',
      stand: 'A detection rate is hard to argue with because it is abstract. Set the ancestry mix of the babies your programme screens and the same arithmetic comes out as children a year.',
      cut: 'flying' }),

    h('div.toolbar', {},
      h('div.field.grow', {}, h('span', {}, 'Start from'),
        h('div.btnrow', {}, PRESETS.map(([n, m]) => h('button.btn', { type: 'button', onclick: () => { update({ mix: { ...m } }); buildMix(); paint(); } }, n)))),
      h('label.field', {}, h('span', {}, 'Births a year'),
        h('input', { type: 'number', min: '0', step: '1000', value: String(perYear),
          oninput: (e) => { perYear = Math.max(0, Number(e.target.value) || 0); setProgramme({ births: perYear }); paint(); } })),
      h('button.btn.btn-ghost.no-print', { type: 'button', onclick: () => window.print() }, 'Print this page')),

    h('div.workgrid', {},
      h('div', {}, out),
      h('aside', {},
        h('div.boxout', {}, h('h3', {}, 'The mix you screen'), h('p.meta', { style: { marginBottom: '10px' } }, 'Percentages; they are normalised for you.'), mixBox),
        h('div.boxout', { style: { marginTop: '18px' } },
          h('h3', {}, 'Careful here'),
          h('p.meta', {}, 'These are genetic ancestry groups from gnomAD, not census races, and a mixed-ancestry baby does not belong to one column. ',
            'The two-allele arithmetic assumes both parents draw from the same pool, which is exactly wrong for admixed families. Treat the counts as the scale of the problem, not as a forecast for any clinic.')),
        h('p.meta', { style: { marginTop: '16px' } }, 'Next: ', h('a.jump', { href: '#/edition' }, 'put this in a one-page briefing'), '.')))));

  buildMix();
  paint();
}
