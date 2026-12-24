import { h, pct, popShort, popLabel, stat, tableView } from '../ui.js';
import { head, band, art } from '../paper.js';
import { loadGene } from '../data.js';
import { detection, outcomes, epidemiology, MAIN_POPS } from '../model.js';

// Observed detection rates in fully genotyped people with CF, CF Foundation
// Patient Registry 2020, as published in McGarry ME, Ren CL, Wu R, Farrell PM,
// McColley SA. Pediatr Pulmonol 2023;58:465-474, Tables 1 and 2.
const OBSERVED = {
  'F508del alone': { nfe: [0.875, 0.470], afr: [0.537, 0.142], amr: [0.661, 0.244], sas: [0.419, 0.171] },
  'ACMG-23': { nfe: [0.953, 0.719], afr: [0.734, 0.316], amr: [0.810, 0.437], sas: [0.562, 0.253] }
};
const REGISTRY_LABEL = { nfe: 'White, non-Hispanic', afr: 'Black / African American', amr: 'Hispanic', sas: 'Asian, non-Hispanic' };

export default async function method({ root, panels }) {
  const gene = await loadGene('CFTR');
  const OPT = { vvcc: false, minStars: 1, pops: MAIN_POPS };
  const acmg = panels.presets.CFTR.find((p) => p.id === 'acmg23').variants;
  const f508 = ['c.1521_1523del'];
  const rows = [];
  for (const [name, panel] of [['F508del alone', f508], ['ACMG-23', acmg]]) {
    const d = detection(gene, panel, OPT);
    for (const [pop, [o1, o2]] of Object.entries(OBSERVED[name])) {
      const o = outcomes(d[pop]);
      rows.push({ name, pop, p1: o.atLeastOne, o1, p2: o.both, o2 });
    }
  }
  const errs = rows.flatMap((r) => [Math.abs(r.p1 - r.o1), Math.abs(r.p2 - r.o2)]);
  const mae = errs.reduce((a, b) => a + b, 0) / errs.length;
  const within = errs.filter((e) => e <= 0.1).length;
  const epi = epidemiology(gene, OPT);

  root.append(h('div.page', {},
    head({ title: 'How the maths works.', stand: 'Two public datasets, about forty lines of arithmetic, a check against real patients, and the limits.', cut: 'press' }),

    h('section.band', {},
      h('h2.hed.hed-m', {}, 'The arithmetic'),
      h('div.cols2', {},
        h('div.prose', {},
          h('p', {}, 'For an ancestry group ', h('i', {}, 'p'), ', add the allele frequencies of every variant in the gene that ClinVar calls pathogenic or likely pathogenic with at least one review star:'),
          h('pre.formula', {}, 'q(p)  =  Σ over pathogenic variants v of AF(v, p)'),
          h('p', {}, 'That is the chance a chromosome drawn from that group carries a disease allele. ',
            'The carrier frequency is 2q(1−q) and the affected birth rate is q², both under Hardy–Weinberg within the group.'),
          h('p', {}, 'A panel sees a share of that pool:'),
          h('pre.formula', {}, 'd(p)  =  Σ over panel variants of AF(v, p)  /  q(p)'),
          h('p', {}, 'An affected newborn has two disease alleles, one from each parent. If they are independent draws from the same pool:'),
          h('pre.formula', {}, 'P(at least one seen) = 1 − (1 − d)²\nP(both seen)         = d²')),
        h('div.prose', {},
          h('h3.hed.hed-s', {}, 'Choosing a panel'),
          h('p', {}, 'Commonest-first adds the variant with the highest mean frequency across groups — the way panels have historically grown.'),
          h('p', {}, 'Equity-first is a greedy maximin search: at each step it adds the variant that leaves the worst-served group highest, ',
            'breaking ties by the sum of log detection rates (proportional fairness), then by total detection. ',
            'Two rounds of swap improvement follow, each testing every panel member against every variant not on the panel.'),
          h('p', {}, 'Both run in the browser in well under a second for CFTR’s 449 modelled variants (about 0.1 s for both 80-variant frontiers), so the curves you see are recomputed from scratch, not stored.'),
          h('h3.hed.hed-s', {}, 'What is excluded'),
          h('p', {}, 'Tract-length variants such as the CFTR poly-T 5T allele and the adjacent TG tract are never counted as disease alleles on their own. ',
            'Variants of varying clinical consequence are excluded by default and can be switched on. Those decisions change the totals, which is why the switch is visible.')))),

    h('section.band', {},
      h('h2.hed.hed-m', {}, 'Does it agree with reality?'),
      h('p.standfirst', {}, 'The model never sees patient data. An independent study genotyped 46,729 people with cystic fibrosis in the ',
        'CF Foundation Patient Registry and reported what each panel detected, by race and ethnicity. ',
        'Spotcheck predicts those numbers from population allele frequencies alone.'),
      h('div.stats', {},
        stat(`${(100 * mae).toFixed(1)} pts`, 'mean absolute error across 16 published figures'),
        stat(`${within}/16`, 'predictions within 10 points of the registry'),
        stat('46,729', 'people with CF in the study being predicted', { sub: 'McGarry et al. 2023' }),
        stat(`1 in ${Math.round(1 / epi.nfe.carrier)}`, 'CF carrier frequency this model gives for European ancestry', { sub: 'textbook value is about 1 in 25' })),
      dumbbell(rows),
      tableView(['Panel', 'Registry group', 'Ancestry group used', 'Predicted ≥1', 'Observed ≥1', 'Predicted both', 'Observed both'],
        rows.map((r) => [r.name, REGISTRY_LABEL[r.pop], popLabel(r.pop), pct(r.p1, 1), pct(r.o1, 1), pct(r.p2, 1), pct(r.o2, 1)]),
        { caption: 'Show all sixteen comparisons' }),
      h('div.prose', { style: { marginTop: '1.5rem' } },
        h('h3.hed.hed-s', {}, 'What the disagreements show'),
        h('p', {}, 'The registry category “Asian, non-Hispanic” is predicted well by the South Asian ancestry group ',
          `(${pct(rows.find((r) => r.name === 'ACMG-23' && r.pop === 'sas').p1, 0)} against an observed ${pct(OBSERVED['ACMG-23'].sas[0], 0)}) `,
          'and badly by the East Asian group, where the model gives about 11%. ',
          'One census label covers ancestries whose CFTR allele pools barely overlap. That is the clearest demonstration in this tool that race and genetic ancestry are different things.'),
        h('p', {}, 'Predictions for European ancestry run a little high. ',
          'A registry only contains people who were diagnosed, and people whose variants are not on any panel are harder to diagnose, ',
          'so the published detection rates are, if anything, optimistic; the authors say so themselves.'))),

    h('section.band', {},
      h('h2.hed.hed-m', {}, 'Limits'),
      h('div.cols2', {},
        h('ol.refs.prose', {},
          h('li', {}, h('b', {}, 'Population frequencies are not patient frequencies.'), ' gnomAD is a population reference, not a disease cohort. ',
            'Severe alleles are slightly depleted in it, and a few disease cohorts are included in the exomes, which inflates some frequencies.'),
          h('li', {}, h('b', {}, 'Random mating within a group.'), ' The two-allele arithmetic assumes both parents draw from the same pool. ',
            'For admixed families and for communities with high consanguinity this is wrong, in different directions.'),
          h('li', {}, h('b', {}, 'ClinVar is the referee.'), ' If a variant is pathogenic but not yet classified, it is invisible here. ',
            'That under-counting falls hardest on exactly the groups this tool is about.'),
          h('li', {}, h('b', {}, 'Deep intronic and structural variants are mostly absent.'), ' The CFTR variant 3849+10kbC>T, on the ACMG-23 panel, has no gnomAD record in this dataset and is scored as undetected.')),
        h('ol.refs.prose', { start: '5' },
          h('li', {}, h('b', {}, 'Real screening is more than a panel.'), ' Immunoreactive trypsinogen cut-offs, sweat chloride, reflex sequencing and repeat testing all change the final sensitivity of a programme.'),
          h('li', {}, h('b', {}, 'A detection rate is not a diagnosis.'), ' Nothing here applies to an individual person, and nothing here is medical advice.'),
          h('li', {}, h('b', {}, 'Equity has more than one definition.'), ' Maximin is one choice. Raising the floor can cost the best-served group a few points, ',
            'and a programme might reasonably weight by how many babies of each ancestry it actually screens — which is what the births page does.'),
          h('li', {}, h('b', {}, 'Eight genes.'), ' The method is general, but only these eight are bundled.')))),

    h('section.band', {},
      h('h2.hed.hed-m', {}, 'Data and licences'),
      h('ul.refs', {},
        h('li', {}, h('b', {}, 'gnomAD v4.1.0'), ' joint exome and genome allele counts for eight genes, retrieved through the public gnomAD GraphQL API in December 2026. ',
          'gnomAD data are released for free use with no restrictions on re-use; the summary counts used here are redistributed in ', h('code', {}, 'app/public/data'), '.'),
        h('li', {}, h('b', {}, 'ClinVar'), ', release 2026-10-11, as served by the same API: clinical significance, review status and HGVS names. ',
          'ClinVar is produced by the US National Center for Biotechnology Information and is in the public domain.'),
        h('li', {}, h('b', {}, 'Published panel compositions'), ' are variant lists quoted from the open-access papers cited below, not datasets.')),
      h('h3', { style: { marginTop: '2rem' } }, 'References'),
      h('ol.refs', {},
        h('li', {}, 'McGarry ME, Ren CL, Wu R, Farrell PM, McColley SA. Detection of disease-causing CFTR variants in state newborn screening programs. ',
          h('i', {}, 'Pediatric Pulmonology'), ' 2023;58(2):465–474. ',
          h('a', { href: 'https://doi.org/10.1002/ppul.26209', target: '_blank', rel: 'noopener' }, 'doi:10.1002/ppul.26209')),
        h('li', {}, 'Chen S, Francioli LC, Goodrich JK, et al. A genomic mutational constraint map using variation in 76,156 human genomes (gnomAD). ',
          h('i', {}, 'Nature'), ' 2024;625:92–100. ',
          h('a', { href: 'https://doi.org/10.1038/s41586-023-06045-0', target: '_blank', rel: 'noopener' }, 'doi:10.1038/s41586-023-06045-0')),
        h('li', {}, 'Landrum MJ, Lee JM, Benson M, et al. ClinVar: improving access to variant interpretations and supporting evidence. ',
          h('i', {}, 'Nucleic Acids Research'), ' 2018;46(D1):D1062–D1067. ',
          h('a', { href: 'https://doi.org/10.1093/nar/gkx1153', target: '_blank', rel: 'noopener' }, 'doi:10.1093/nar/gkx1153')),
        h('li', {}, 'Watson MS, Cutting GR, Desnick RJ, et al. Cystic fibrosis population carrier screening: 2004 revision of American College of Medical Genetics mutation panel. ',
          h('i', {}, 'Genetics in Medicine'), ' 2004;6(5):387–391. ',
          h('a', { href: 'https://doi.org/10.1097/01.GIM.0000139506.11694.7C', target: '_blank', rel: 'noopener' }, 'doi:10.1097/01.GIM.0000139506.11694.7C')),
        h('li', {}, 'Deignan JL, Astbury C, Cutting GR, et al. CFTR variant testing: a technical standard of the American College of Medical Genetics and Genomics. ',
          h('i', {}, 'Genetics in Medicine'), ' 2023;25(8):100867. ',
          h('a', { href: 'https://doi.org/10.1016/j.gim.2023.100867', target: '_blank', rel: 'noopener' }, 'doi:10.1016/j.gim.2023.100867')),
        h('li', {}, 'Sosnay PR, Siklosi KR, Van Goor F, et al. Defining the disease liability of variants in the cystic fibrosis transmembrane conductance regulator gene (CFTR2). ',
          h('i', {}, 'Nature Genetics'), ' 2013;45:1160–1167. ',
          h('a', { href: 'https://doi.org/10.1038/ng.2745', target: '_blank', rel: 'noopener' }, 'doi:10.1038/ng.2745')),
        h('li', {}, 'Guo MH, Gregg AR. Estimating yields of prenatal carrier screening and implications for design of expanded carrier screening panels. ',
          h('i', {}, 'Genetics in Medicine'), ' 2020;22(11):1773–1781. ',
          h('a', { href: 'https://doi.org/10.1038/s41436-020-0876-4', target: '_blank', rel: 'noopener' }, 'doi:10.1038/s41436-020-0876-4')),
        h('li', {}, 'Kraft SA, Duenas D, Wilfond BS, Goddard KAB. The evolving landscape of expanded carrier screening: challenges and opportunities. ',
          h('i', {}, 'Genetics in Medicine'), ' 2019;21(4):790–797. ',
          h('a', { href: 'https://doi.org/10.1038/s41436-018-0273-4', target: '_blank', rel: 'noopener' }, 'doi:10.1038/s41436-018-0273-4'))))));

  // The validation is the strongest thing on this page, so it leads it.
  const page = root.querySelector('.page');
  const bands = page.querySelectorAll('section.band');
  if (bands.length > 1) page.insertBefore(bands[1], bands[0]);

  function dumbbell(rows) {
    // on a phone each label sits above its own line, so nothing is shrunk
    const phone = window.innerWidth < 760, step = phone ? 54 : 36;
    const W = phone ? 350 : 1000, m = phone ? { l: 14, r: 56, t: 42, b: 8 } : { l: 260, r: 70, t: 28, b: 20 };
    const H = m.t + 32 + rows.length * step;
    const x = (v) => m.l + v * (W - m.l - m.r);
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.setAttribute('class', 'chart');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', 'Predicted against observed detection of at least one variant, for sixteen published figures');
    const el = (tag, attrs, text) => {
      const n = document.createElementNS('http://www.w3.org/2000/svg', tag);
      for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
      if (text != null) n.textContent = text;
      svg.append(n);
      return n;
    };
    for (let i = 0; i <= 5; i++) {
      const v = i / 5;
      el('line', { x1: x(v), x2: x(v), y1: 24, y2: H - m.b, stroke: 'rgba(16,28,58,0.14)' });
      el('text', { x: x(v), y: 16, 'text-anchor': 'middle', class: 'axis' }, `${Math.round(v * 100)}%`);
    }
    rows.forEach((r, i) => {
      const y = m.t + 14 + i * step;
      el('text', { x: 0, y: phone ? y - 14 : y + 4, class: 'axis strong' }, `${r.name} · ${REGISTRY_LABEL[r.pop]}`);
      el('line', { x1: x(Math.min(r.p1, r.o1)), x2: x(Math.max(r.p1, r.o1)), y1: y, y2: y, stroke: 'rgba(16,28,58,0.35)', 'stroke-width': 2 });
      el('circle', { cx: x(r.o1), cy: y, r: 5.5, fill: '#101c3a' });
      el('circle', { cx: x(r.p1), cy: y, r: 5.5, fill: '#e2382a' });
      el('text', { x: W - m.r + 8, y: y + 4, class: 'axis' }, `${(100 * Math.abs(r.p1 - r.o1)).toFixed(0)} pts`);
    });
    return h('div', {}, svg, h('p.meta.strip-legend', {},
      h('span', {}, h('i.dot.found'), 'Spotcheck prediction from allele frequencies'),
      h('span', {}, h('i.dot', { style: { background: '#101c3a' } }), 'observed in the CF Foundation registry'),
      h('span.faint', {}, 'detection of at least one variant in people with CF')));
  }

}
