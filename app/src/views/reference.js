import { h, s, pct, num, popLabel, popShort, tableView } from '../ui.js';
import { head, band, art } from '../paper.js';
import { state } from '../state.js';
import { MAIN_POPS } from '../model.js';

export default async function reference({ root, panels, index }) {
  const genes = Object.keys(index.genes);
  const an = {};
  for (const p of MAIN_POPS) an[p] = genes.reduce((s2, g) => s2 + (index.genes[g].an_mean[p] ?? 0), 0) / genes.length;
  const total = Object.values(an).reduce((a, b) => a + b, 0);
  const rows = MAIN_POPS.map((p) => ({ p, an: an[p], share: an[p] / total })).sort((a, b) => b.an - a.an);

  const vus = genes.map((g) => ({ g, ...index.genes[g].counts, disease: index.genes[g].disease }))
    .sort((a, b) => b.vus / (b.plp + b.vus) - a.vus / (a.plp + a.vus));

  root.append(h('div.page', {},
    head({ kicker: 'Genes, variants and sources', title: 'Why the gap is there in the first place.',
      stand: 'A panel can only carry variants somebody has seen and somebody has classified. Both of those steps have been uneven, and the unevenness is measurable in the same two files this tool runs on.',
      aside: 'Counts below are from the bundled gnomAD v4.1.0 and ClinVar 2026-10-11 extracts for the eight genes.' }),

    h('div.workgrid', {},
      h('div', {},
        h('figure', {},
          chromosomeBar(rows, total),
          h('figcaption', {}, h('b', {}, 'Figure 4. '), 'Chromosomes sampled in gnomAD v4.1.0, averaged over the eight bundled genes. The reference database behind every frequency-ranked panel is itself not evenly drawn.')),
        h('div.scroller', { style: { marginTop: '18px' } }, h('table', {},
          h('thead', {}, h('tr', {}, h('th', {}, 'Ancestry group'), h('th.num', {}, 'Chromosomes sampled'), h('th.num', {}, 'Share of the database'))),
          h('tbody', {}, rows.map((r) => h('tr', {},
            h('td', {}, popLabel(r.p)), h('td.num', {}, num(r.an)), h('td.num', {}, pct(r.share, 1))))))),

        band('Where uncertainty piles up', 'A variant of uncertain significance is one nobody can act on. It is also invisible to this tool, and to any panel built by frequency.',
          h('div.scroller', {}, h('table', {},
            h('thead', {}, h('tr', {}, h('th', {}, 'Gene'), h('th', {}, 'Condition'), h('th.num', {}, 'Pathogenic / likely'), h('th.num', {}, 'Uncertain'), h('th.num', {}, 'Uncertain share'), h('th.num', {}, 'Modelled here'))),
            h('tbody', {}, vus.map((v) => h('tr', {},
              h('td', {}, v.g), h('td', {}, v.disease), h('td.num', {}, num(v.plp)), h('td.num', {}, num(v.vus)),
              h('td.num', {}, pct(v.vus / (v.vus + v.plp), 0)), h('td.num', {}, num(v.in_gnomad))))))),
          h('p.meta', { style: { marginTop: '10px' } },
            'Modelled here is the count of pathogenic or likely pathogenic records with at least one review star that also have a gnomAD observation. The rest have never been seen in a population sample, so no frequency arithmetic can reach them.')),

        band('The honest version of the caveat', '',
          h('div.ed-cols.prose', {},
            h('p.drop', {}, 'Genetic ancestry groups are not races. They are clusters inferred from genomes, and gnomAD assigns whole samples to them by similarity to reference panels. A person is not a cluster, and a mixed-ancestry family is not represented by any single column in this paper.'),
            h('p', {}, 'The registry study this tool is validated against reports US census race and ethnicity instead. Lining the two up is a modelling choice, and the disagreement is informative: the category “Asian, non-Hispanic” is predicted well by South Asian ancestry and badly by East Asian ancestry, because one label covers allele pools that barely overlap.'),
            h('p', {}, 'Under-classification compounds the under-sampling. If a pathogenic variant has never been classified in ClinVar, it is invisible to a frequency-ranked panel and invisible here — and that under-counting falls hardest on exactly the groups this tool is about. Every detection rate below the European figure is, if anything, optimistic.'),
            h('p', {}, h('a.jump', { href: '#/method' }, 'The full list of limits'), ' sits in the method section.')))),

      h('aside', {},
        h('div.boxout', {},
          h('h3', {}, 'The two files'),
          h('p.meta', {}, 'gnomAD v4.1.0 joint exome and genome allele counts for eight genes, taken through the public gnomAD GraphQL API in December 2026, joined to the ClinVar classifications the same API serves. 908 KB of derived JSON ships with this page; there is no live API call.')),
        h('figure', { style: { marginTop: '20px' } }, h('img.cut', { src: art('volumes'), alt: '' }),
          h('figcaption', {}, 'ClinVar is a public archive of submitted interpretations, not a verdict. Review stars record how much agreement a classification has behind it; this tool uses one star as its floor.'))))));
}

/** The database as one bar: the European block is the finding. */
function chromosomeBar(rows, total) {
  const W = 1000, barY = 34, barH = 140, labelY = barY + barH + 46, H = labelY + 16;
  const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'chart', role: 'img',
    'aria-label': `Share of sampled chromosomes by ancestry group: ${rows.map((r) => `${popShort(r.p)} ${(100 * r.share).toFixed(1)}%`).join(', ')}` });
  const seg = [];
  let x = 0;
  rows.forEach((r, i) => {
    const w = Math.max(1.5, r.share * W);
    seg.push({ r, x, w, i });
    x += w;
  });
  const smalls = seg.filter((g) => g.w <= 96);
  const slot = W / Math.max(1, smalls.length);
  smalls.forEach((g, j) => {
    const sx = (j + 0.5) * slot;
    svg.append(s('path', { d: `M${g.x + g.w / 2},${barY + barH} L${g.x + g.w / 2},${barY + barH + 16} L${sx},${labelY - 22} L${sx},${labelY - 13}`,
      fill: 'none', stroke: 'rgba(29,32,48,.35)' }));
    svg.append(s('text', { x: sx, y: labelY, 'text-anchor': 'middle', class: 'axis strong' }, popShort(g.r.p)));
    svg.append(s('text', { x: sx, y: labelY + 15, 'text-anchor': 'middle', class: 'axis' }, `${(100 * g.r.share).toFixed(1)}%`));
  });
  seg.forEach((g) => {
    svg.append(s('rect', { x: g.x, y: barY, width: Math.max(0.8, g.w - 1.5), height: barH,
      fill: g.i === 0 ? '#1d2030' : g.i % 2 ? 'rgba(29,32,48,.55)' : 'rgba(192,57,43,.78)' }));
    if (g.w > 96) {
      svg.append(s('text', { x: g.x + 14, y: barY + 40, class: 'axis strong', style: 'fill:#f1e9db' }, popShort(g.r.p)));
      svg.append(s('text', { x: g.x + 14, y: barY + 62, class: 'axis', style: 'fill:rgba(241,233,219,.82)' }, `${(100 * g.r.share).toFixed(1)}% of the database`));
    }
  });
  svg.append(s('text', { x: 0, y: 18, class: 'axis strong' }, `${Math.round(total).toLocaleString('en-US')} chromosomes, averaged over the eight bundled genes`));
  return svg;
}
