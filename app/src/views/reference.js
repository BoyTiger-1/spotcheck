import { h, pct, popShort, popLabel, tableView, stat, num } from '../ui.js';
import { loadGene, loadAll } from '../data.js';
import { POPS, MAIN_POPS, poolVariants } from '../model.js';
import { state } from '../state.js';

export default async function reference({ root, index }) {
  const genes = Object.keys(index.genes);
  const all = await loadAll(genes);
  const an = index.genes[genes[0]].an_mean;
  const pops = POPS.map((p) => p.id).filter((p) => an[p]);
  const totalAn = pops.reduce((s, p) => s + an[p], 0);
  const biggest = pops.reduce((a, p) => (an[p] > an[a] ? p : a), pops[0]);
  const smallest = pops.filter((p) => !['ami', 'remaining', 'mid'].includes(p)).reduce((a, p) => (an[p] < an[a] ? p : a), 'afr');

  const vusRows = Object.values(all).map((g) => {
    const c = g.counts;
    return { g, plp: c.plp, vus: c.vus, total: c.clinvar_total, ratio: c.vus / Math.max(1, c.plp) };
  }).sort((a, b) => b.ratio - a.ratio);

  root.append(h('div.page', {},
    h('div.toolhead.split', {},
      h('h1', {}, 'Why the gap exists'),
      h('div.headfig', {}, h('b', {}, pct(an[biggest] / totalAn)),
        h('span', {}, `of the reference data behind every panel is ${popLabel(biggest)} genomes`))),
    h('p.lead.headlead', {}, 'A panel can only hold variants somebody has already seen and classified. ',
      'Both halves of that sentence depend on who has been sequenced, and the imbalance below is the reason a 2001 panel still shapes who gets diagnosed in 2026.'),

    h('div.block', {},
      h('h2', {}, 'Who is in the reference data'),
      h('p.lead', {}, 'Chromosomes sequenced in gnomAD v4.1.0, averaged over the variant records in these eight genes. ',
        'One dot is 20,000 chromosomes, about 10,000 people.'),
      h('div.anmatrix', {}, pops.map((p) => {
        const dots = Math.max(1, Math.round(an[p] / 20000));
        return h('div.anrow', {},
          h('span', { title: popLabel(p) }, popShort(p)),
          h('div.dots', {}, Array.from({ length: Math.min(dots, 70) }, (_, i) => h('i', { class: i < dots ? 'full' : '' }))),
          h('em', {}, `${num(Math.round(an[p] / 2))} people`));
      })),
      h('p.lead', { style: { marginTop: '1.5rem' } },
        `${popLabel(biggest)} genomes make up ${pct(an[biggest] / totalAn)} of the reference data. `,
        `${popLabel(smallest)} genomes make up ${pct(an[smallest] / totalAn)}. `,
        'A variant that is rare everywhere needs a large sample before anyone sees it twice, which is the first reason panels are uneven.'),
      tableView(['Ancestry group', 'Chromosomes', 'People (approx.)', 'Share of the database'],
        pops.map((p) => [popLabel(p), num(an[p]), num(Math.round(an[p] / 2)), pct(an[p] / totalAn, 1)]))),

    h('div.block', {},
      h('h2', {}, 'Where the uncertainty piles up'),
      h('p.lead', {}, 'ClinVar records for these genes, counted by what they say. ',
        'A variant of uncertain significance cannot responsibly go on a screening panel, so every one of them is a variant the panel cannot use.'),
      h('table', {}, h('thead', {}, h('tr', {}, h('th', {}, 'Gene'), h('th', {}, 'Condition'),
        h('th.num', {}, 'Pathogenic / likely'), h('th.num', {}, 'Uncertain significance'), h('th.num', {}, 'Uncertain per pathogenic'),
        h('th.num', {}, 'Pathogenic and seen in gnomAD'))),
        h('tbody', {}, vusRows.map((r) => h('tr', {},
          h('td', {}, r.g.gene), h('td.dim', {}, r.g.disease),
          h('td.num', {}, num(r.plp)), h('td.num', {}, num(r.vus)),
          h('td.num', {}, r.ratio.toFixed(1)),
          h('td.num', {}, num(r.g.counts.in_gnomad)))))),
      h('p.meta.faint', {}, 'ClinVar release 2026-10-11. A pathogenic variant with no gnomAD record is one nobody has observed in a population sample; ',
        'it can still be found by sequencing, but it cannot be put on a frequency-ranked panel.')),

    h('div.block', {},
      h('h2', {}, 'Four things that are easy to mix up'),
      h('div.cols2', {},
        h('div.prose', {},
          h('h3', {}, 'Ancestry groups are not races'),
          h('p', {}, 'gnomAD groups are genetic ancestry groups inferred from the genomes themselves. ',
            'They do not map onto census categories, and a person is not “a” group. ',
            'This tool uses them because allele frequencies differ between them, not because they describe people.'),
          h('h3', {}, 'Admixture breaks the arithmetic'),
          h('p', {}, 'Many people carry ancestry from several groups. ',
            'Treating a population as one group, as every published panel analysis does, understates how varied real allele pools are.')),
        h('div.prose', {},
          h('h3', {}, 'A carrier frequency is not a risk'),
          h('p', {}, 'The numbers here describe populations. They say nothing about any individual, and nothing here should be used to make a decision about a pregnancy or a diagnosis.'),
          h('h3', {}, 'Sequencing changes the question'),
          h('p', {}, 'Several programmes now sequence the whole gene after one variant is found. ',
            'That removes much of this gap, and brings a new one: more variants of uncertain significance, which also fall unevenly.')))),

    h('div.block', {},
      h('h2', {}, 'Pathogenic variants these eight genes have, by where they are commonest'),
      h('p.lead', {}, 'For each gene, the number of pathogenic variants whose highest allele frequency is in that ancestry group. ',
        'A panel built from frequency in one group simply cannot reach the others.'),
      heatTable(all, MAIN_POPS))));

  function heatTable(all, pops) {
    const counts = {};
    for (const [g, gene] of Object.entries(all)) {
      counts[g] = Object.fromEntries(pops.map((p) => [p, 0]));
      for (const v of poolVariants(gene, { vvcc: false, minStars: 1, pops })) {
        const top = pops.reduce((a, p) => ((v.af[p] ?? 0) > (v.af[a] ?? 0) ? p : a), pops[0]);
        if ((v.af[top] ?? 0) > 0) counts[g][top]++;
      }
    }
    const max = Math.max(...Object.values(counts).flatMap((r) => Object.values(r)));
    return h('div', {}, h('table.heat', {},
      h('thead', {}, h('tr', {}, h('th', {}, 'Gene'), pops.map((p) => h('th.num', { title: popLabel(p) }, popShort(p))))),
      h('tbody', {}, Object.entries(counts).map(([g, row]) => h('tr', {},
        h('td', {}, g),
        pops.map((p) => h('td.num.heatcell', { style: { background: `rgba(242,181,68,${(row[p] / max) * 0.8})` } },
          row[p] || '')))))));
  }

  return {};
}
