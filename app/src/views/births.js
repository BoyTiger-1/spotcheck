import { h, pct, popLabel, popShort, num, tableView, download, toast } from '../ui.js';
import { head, band, art } from '../paper.js';
import { flock } from '../flock.js';
import { loadGene } from '../data.js';
import { state, update, note, setProgramme, setPanel } from '../state.js';
import { births, normaliseMix, detection, buildPanel, epidemiology, outcomes, poolVariants, MAIN_POPS } from '../model.js';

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

    const perDecade = (x) => x * scale * 10;
    const yoursWorse = bFair.missed100k <= bNow.missed100k;

    out.replaceChildren(
      usingDefault ? h('p.meta', { style: { marginBottom: '12px' } },
        `Nothing was on the panel desk, so this page is using ${usingDefault}. `,
        h('a.jump', { href: '#/lab' }, 'Change the panel')) : null,

      h('p.kicker', {}, `${num(perYear)} births a year · ${gene.disease}`),
      h('h2.hed.hed-m', { style: { margin: '2px 0 10px' } },
        `${num(bNow.per100k * scale, 1)} babies a year are born with it. `,
        h('span', { style: { color: 'var(--red-ink)' } }, `${num(bNow.missed100k * scale, 1)} of them get a screen that finds nothing.`)),

      h('div.versus.reprintable', { id: 'versus' },
        h('div.versus-side', { 'data-tone': 'bad' },
          h('div.versus-v', {}, num(perDecade(bNow.missed100k), 1)),
          h('p.versus-u', {}, 'babies missed over ten years', h('br'), 'by the panel on your desk'),
          h('p.versus-l', {}, `${panelLabel()} · worst-served group ${pct(worstOf(bNow), 1)}`)),
        h('div.versus-mid', {}, 'against'),
        h('div.versus-side', { 'data-tone': yoursWorse ? 'bad' : 'good' },
          h('div.versus-v', {}, num(perDecade(bFair.missed100k), 1)),
          h('p.versus-u', {}, 'babies missed over ten years', h('br'), 'by the same number of variants chosen for the floor'),
          h('p.versus-l', {}, `${panel.length || 23} variants · worst-served group ${pct(worstOf(bFair), 1)}`))),

      h('p.meta', { style: { marginTop: '10px' } },
        yoursWorse
          ? `In this mix the floor-first panel misses ${num(Math.abs(perDecade(bNow.missed100k - bFair.missed100k)), 1)} fewer babies over ten years as well as fewer in the worst-served group.`
          : `In this mix the floor-first panel misses ${num(Math.abs(perDecade(bFair.missed100k - bNow.missed100k)), 1)} more babies over ten years, because it trades detection in the largest group for detection in the smallest. The gap between groups narrows; the total rises. That trade is a policy choice, and the flight below shows where it falls.`),

      h('figure.reprintable', { id: 'flight', style: { marginTop: '24px' } },
        flock({
          rows: rows.map((r) => ({ pop: r.pop, affected: perDecade(r.affected), missed: perDecade(r.missed) })),
          total: perDecade(bNow.per100k), missed: perDecade(bNow.missed100k), unit: 'over ten years'
        }),
        h('figcaption', {}, h('b', {}, 'Figure 3. The flight. '),
          `Every stork carries the babies expected over ten years at ${num(perYear)} births a year in this ancestry mix. A stork flying empty is a baby whose screen comes back with nothing found — not a diagnosis, a missed chance to look.`)),

      h('div.stats', { style: { marginTop: '26px' } },
        stat(num(bNow.per100k, 1), 'affected births per 100,000 in this mix'),
        stat(pct(bNow.missed100k / (bNow.per100k || 1), 1), 'of those babies screened with nothing found', 'bad'),
        stat(num(poolSize, 0), `modelled disease alleles in ${gene.gene}`)),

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
    reprint();
    note(`Set a births mix for ${gene.gene}`, '#/births');
  }

  const panelLabel = () => (usingDefault ? usingDefault : `${state.panel.length} variants on your desk`);
  const worstOf = (b) => Math.min(...b.rows.filter((r) => r.weight > 0).map((r) => r.d));
  const poolSize = poolVariants(gene, opt).length;

  /** The paper visibly re-prints when the figures change. */
  function reprint() {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    for (const id of ['versus', 'flight']) {
      const el = document.getElementById(id);
      if (!el) continue;
      el.classList.remove('reprinting');
      void el.offsetWidth;
      el.classList.add('reprinting');
    }
  }

  const stat = (v, l, tone) => h('div.stat', {}, h('div.stat-v', { 'data-tone': tone || null }, v), h('div.stat-l', {}, l));

  function buildMix() {
    mixBox.replaceChildren(...MAIN_POPS.map((p) => h('div.mixrow', {},
      h('label', { for: `b-${p}` }, popLabel(p)),
      h('input', { id: `b-${p}`, type: 'number', min: '0', max: '100', value: String(Math.round(state.mix[p] ?? 0)),
        oninput: (e) => { update({ mix: { ...state.mix, [p]: Number(e.target.value) || 0 } }, { quiet: true }); paint(); } }))));
  }

  root.append(h('div.page', {},
    head({ kicker: `${gene.disease} · your birth cohort`, title: 'Percentages, counted as babies.',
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
