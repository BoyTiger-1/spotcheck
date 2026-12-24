import { h, pct, popLabel, popShort, num, download, toast, detectionChart } from '../ui.js';
import { head, band, art, DATELINE } from '../paper.js';
import { loadGene } from '../data.js';
import { state, note, setProgramme } from '../state.js';
import { detection, outcomes, buildPanel, births, normaliseMix, nextBest, MAIN_POPS } from '../model.js';

export default async function edition({ root, panels, index }) {
  const gene = await loadGene(state.gene);
  const opt = { ...state.opt, pops: state.opt.pops?.length ? state.opt.pops : MAIN_POPS };
  const pops = opt.pops;
  const panel = state.panel.length ? state.panel : (panels.presets[gene.gene]?.slice(-1)[0]?.variants || []).filter((c) => gene.variants.some((v) => v.c === c));
  const size = Math.max(1, panel.length);
  const fair = buildPanel(gene, size, 'maximin', opt);
  const d = detection(gene, panel, opt), dFair = detection(gene, fair, opt);
  const worstPop = pops.reduce((a, p) => ((d[p] ?? 0) < (d[a] ?? 1) ? p : a), pops[0]);
  const w = normaliseMix(state.mix);
  const perYear = state.programme.births || 50000;
  const scale = perYear / 1e5;
  const bNow = births(gene, panel, w, opt), bFair = births(gene, fair, w, opt);
  const nb = nextBest(gene, panel, opt, 5);
  const who = state.programme.name || 'This programme';
  const missNow = bNow.missed100k * scale, missFair = bFair.missed100k * scale;
  // Raising the floor is not free: it can trade missed babies in a large group for
  // missed babies in a small one. Both numbers are shown rather than the flattering one.
  const missIn = (b, pop) => (b.rows.find((r) => r.pop === pop)?.missed ?? 0) * scale;
  const worstNow = missIn(bNow, worstPop), worstFair = missIn(bFair, worstPop);
  const diff = missNow - missFair;
  const fine = (x) => num(x, x < 1 ? 2 : 1);

  const letter = `${DATELINE}

Subject: the ancestry blind spot in our ${gene.disease.toLowerCase()} screening panel

Our second-tier panel for ${gene.disease.toLowerCase()} carries ${size} variants. Measured against population allele frequencies from gnomAD v4.1.0, together with ClinVar classifications, that panel can see ${pct(d[pops.reduce((a, p) => ((d[p] ?? 0) > (d[a] ?? 0) ? p : a), pops[0])] ?? 0, 1)} of the disease-causing alleles carried in the best-served ancestry group and ${pct(d[worstPop] ?? 0, 1)} of those carried in ${popLabel(worstPop).toLowerCase()} genomes.

Across the birth mix we screen (${num(perYear)} births a year), that works out at about ${num(bNow.per100k * scale, 1)} affected babies a year — roughly ${num(bNow.per100k * scale * 10, 0)} over ten years — of whom about ${num(missNow * 10, 1)} would have a screen in which no variant is seen at all.

A panel of the same size, chosen from the same public data to lift whichever ancestry group is worst served, reaches ${pct(Math.min(...pops.map((p) => dFair[p] ?? 0)), 1)} in that group. Over the same ten years it would leave about ${num(missFair * 10, 1)} babies undetected in total, and about ${fine(worstFair * 10)} rather than ${fine(worstNow * 10)} in ${popLabel(worstPop).toLowerCase()}-ancestry babies.${diff >= 0 ? '' : ' Note that this trades detection in the largest group for detection in the worst-served one: the total can rise while the gap narrows, and which to minimise is a policy decision.'}

The five variants that would most improve the worst-served group now are ${nb.rows.slice(0, 5).map((r) => r.v.c).join(', ')}.

This is a desk calculation from public population data. It uses no patient data and is not a clinical recommendation; before anything changes it would need laboratory validation, cost and assay-design review, and the limits set out in the method section of this analysis.

Prepared with Spotcheck (gnomAD v4.1.0, ClinVar 2026-10-11).`;

  root.append(h('div.page', {},
    head({ kicker: 'A briefing and a letter', title: 'One page to hand to someone else.',
      stand: 'Everything you have set, written out as a briefing you can print, plus a letter you can send. Numbers come from the same arithmetic as the rest of the paper.',
      aside: `Built from: ${gene.gene} · ${size}-variant panel · ${num(perYear)} births a year · mix set on the babies page.` }),

    h('div.toolbar.no-print', {},
      h('label.field.grow', {}, h('span', {}, 'Programme name on the briefing'),
        h('input', { type: 'text', value: state.programme.name || '', placeholder: 'State newborn screening review',
          oninput: (e) => { setProgramme({ name: e.target.value }); document.querySelectorAll('[data-prog]').forEach((n) => { n.textContent = e.target.value || 'This programme'; }); } })),
      h('button.btn.btn-red', { type: 'button', onclick: () => window.print() }, 'Print the briefing'),
      h('button.btn', { type: 'button', onclick: async () => {
        try { await navigator.clipboard.writeText(letter); toast('Letter copied'); } catch { toast('Select the letter and copy it'); }
      } }, 'Copy the letter'),
      h('button.btn.btn-ghost', { type: 'button', onclick: () => download(`spotcheck-briefing-${gene.gene}.txt`, letter, 'text/plain') }, 'Download .txt')),

    h('article.sheetpage', {},
      h('p.kicker', {}, `Briefing · ${DATELINE}`),
      h('h2.hed.hed-l', {}, gene.disease, ': what our panel can see.'),
      h('p.standfirst', { style: { marginTop: '.4rem' } }, h('span', { 'data-prog': '' }, who),
        ` screens about ${num(perYear)} births a year with a ${size}-variant second-tier panel.`),
      h('hr.rule-thick', { style: { margin: '16px 0' } }),
      h('div.stats', {},
        stat(pct(d[worstPop] ?? 0, 1), `of disease alleles found in ${popLabel(worstPop).toLowerCase()} genomes — the worst-served group`, 'bad'),
        stat(pct(Math.min(...pops.map((p) => dFair[p] ?? 0)), 1), `what ${size} variants chosen for the floor would reach there`, 'good'),
        stat(num(missNow * 10, missNow * 10 < 10 ? 1 : 0), 'babies over ten years whose screen finds nothing', 'bad'),
        stat(num(Math.abs(diff) * 10, Math.abs(diff) * 10 < 10 ? 1 : 0), diff >= 0
          ? 'fewer of them if the same budget is chosen for the floor'
          : 'more of them if the same budget is chosen for the floor — see the trade-off below',
          diff >= 0 ? 'good' : 'bad')),
      h('div.cols2', { style: { marginTop: '26px' } },
        h('div', {},
          h('h3.hed.hed-s', {}, 'Detection by ancestry group'),
          detectionChart(d, pops, { compare: dFair, compareName: 'same size, chosen for the floor' })),
        h('div.vrule', {},
          h('h3.hed.hed-s', {}, 'First five variants to add'),
          h('ol.prose', { style: { paddingLeft: '1.2em' } }, nb.rows.slice(0, 5).map((r) => h('li', {},
            h('b', {}, r.v.c), r.v.p ? ` (${r.v.p})` : '', ` — +${(100 * r.gainWorst).toFixed(1)} points for ${popLabel(nb.worst).toLowerCase()} genomes`))),
          h('p.meta', { style: { marginTop: '10px' } }, 'Ranked by what each adds to the group currently worst served.'))),
      h('div.boxout', { style: { marginTop: '24px' } },
        h('h3', {}, 'The trade-off, stated plainly'),
        h('p.prose', { style: { marginBottom: 0 } },
          `Over ten years this panel leaves about ${fine(missNow * 10)} babies with a screen that finds nothing, `,
          `of whom about ${fine(worstNow * 10)} are ${popLabel(worstPop).toLowerCase()}-ancestry babies — a small count only because that group is a small share of these births. `,
          `The same ${size} variants chosen to lift the floor leave about ${fine(missFair * 10)} undetected in total, `,
          `and about ${fine(worstFair * 10)} in that group. `,
          diff >= 0
            ? 'Here the fairer panel is better on both counts.'
            : 'Here it is not free: it finds more of the worst-served group and fewer of the largest one, so the total can rise while the gap between groups falls. Which of those a programme should minimise is a policy choice, not an arithmetic one.')),

      h('div.boxout.warn', { style: { marginTop: '18px' } },
        h('h3', {}, 'What this page is not'),
        h('p.meta', {}, 'A desk calculation from population allele frequencies. It uses no patient data, says nothing about any individual, and is not medical advice or a clinical recommendation. ',
          'gnomAD is a population reference rather than a disease cohort; unclassified variants are invisible to it; and real screening involves far more than a variant list. ',
          'The method and its limits are set out in full in the method section.')),
      h('p.meta', { style: { marginTop: '18px' } }, `Source: Spotcheck, gnomAD v4.1.0 joint allele counts and ClinVar 2026-10-11. Panel: ${panel.join(', ') || '—'}.`)),

    band('The letter', 'Plain text, ready to paste into mail.',
      h('div.workgrid', {},
        h('pre.letter', {}, letter),
        h('aside', {},
          h('figure', {}, h('img.cut', { src: art('desk'), alt: '' }),
            h('figcaption', {}, 'Nothing is sent from this page. Copying the letter puts it on your clipboard; that is as far as it goes.')),
          h('p.meta', { style: { marginTop: '14px' } }, 'Change the numbers by editing the panel on the ',
            h('a.jump', { href: '#/lab' }, 'panel desk'), ' or the births mix in the ', h('a.jump', { href: '#/births' }, 'babies page'), '.')))))); 

  note('Produced a briefing', '#/edition');
  function stat(v, l, tone) { return h('div.stat', {}, h('div.stat-v', { 'data-tone': tone || null }, v), h('div.stat-l', {}, l)); }
}
