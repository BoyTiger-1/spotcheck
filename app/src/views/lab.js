import { h, pct, popShort, popLabel, detectionChart, tableView, toast, download, num } from '../ui.js';
import { loadGene } from '../data.js';
import { SpotField } from '../spots.js';
import {
  detection, pool, poolVariants, outcomes, buildPanel, nextBest, epidemiology, MAIN_POPS, POPS
} from '../model.js';
import { state, update, useGene, setPanel, togglePanelVariant, savePanel, shareURL, applyShared } from '../state.js';

const consequence = (c) => (c || '').replace(/_variant$/, '').replace(/_/g, ' ');

export default async function lab({ root, params, index, panels }) {
  if (params.get('g') && index.genes[params.get('g')]) useGene(params.get('g'));
  let gene = await loadGene(state.gene);
  let shared = applyShared(params, gene);
  if (!state.panel.length || (!shared && !poolVariants(gene, state.opt).some((v) => state.panel.includes(v.c)))) {
    const preset = panels.presets[gene.gene]?.[panels.presets[gene.gene].length - 1];
    setPanel(preset ? preset.variants : buildPanel(gene, 10, 'frequency', state.opt));
  }

  let mode = 'allele';
  let sort = { key: 'af', dir: -1 };
  let filter = '';
  let showAll = false;
  let compare = null;
  let compareName = '';

  const strip = h('canvas.strip', { 'aria-hidden': 'true' });
  const field = new SpotField(strip, { perPop: 40, cols: 10, labels: true, onHover: null });
  const right = h('div.labmain');
  const rail = h('div.rail');
  root.append(h('div.page', {},
    h('div.toolhead', {},
      h('h1', {}, 'Panel lab'),
      h('p.lead', {}, 'Pick a gene, load a panel, then add or drop variants. ',
        'Every number is recomputed from gnomAD v4.1.0 allele counts as you click.')),
    h('div.workspace', {}, rail, right)));

  function geneBtns() {
    return h('div.rail-list', { role: 'group', 'aria-label': 'Gene' },
      Object.values(index.genes).map((g) =>
        h('button', { type: 'button', 'aria-pressed': g.gene === gene.gene ? 'true' : 'false',
          onClick: async () => {
            useGene(g.gene);
            gene = await loadGene(g.gene);
            if (!state.panel.length) {
              const preset = panels.presets[g.gene]?.slice(-1)[0];
              setPanel(preset ? preset.variants : buildPanel(gene, 10, 'frequency', state.opt));
            }
            compare = null;
            field.setData(gene, state.opt.pops, state.opt);
            renderRail(); renderAll();
          } }, g.gene, h('small', {}, g.disease))));
  }

  function renderRail() {
    const presets = panels.presets[gene.gene] || [];
    rail.replaceChildren(
      h('section.rail-group', {}, h('h2', {}, 'Gene'), geneBtns()),
      h('section.rail-group', {}, h('h2', {}, 'Start from'),
        h('div.rail-list', {},
          presets.map((p) => h('button', { type: 'button', title: p.detail,
            onClick: () => { setPanel(p.variants); compare = detection(gene, p.variants, state.opt); compareName = p.name; renderAll(); } },
            p.name, h('small', {}, `${p.variants.length} variants · published`))),
          [10, 23, 50].map((k) => h('button', { type: 'button',
            onClick: () => { setPanel(buildPanel(gene, k, 'frequency', state.opt)); renderAll(); } },
            `Commonest ${k}`, h('small', {}, 'frequency-first, computed'))),
          [10, 23, 50].map((k) => h('button', { type: 'button',
            onClick: () => { setPanel(buildPanel(gene, k, 'maximin', state.opt)); renderAll(); } },
            `Equity-first ${k}`, h('small', {}, 'lifts the worst-served group'))),
          h('button', { type: 'button', onClick: () => { setPanel([]); renderAll(); } }, 'Empty panel', h('small', {}, 'start from nothing')))),
      h('section.rail-group', {}, h('h2', {}, 'What counts as a disease allele'),
        h('label.check', {}, h('input', { type: 'checkbox', checked: state.opt.vvcc,
          onChange: (e) => { state.opt.vvcc = e.target.checked; update({ opt: state.opt }); renderAll(); } }),
          h('span', {}, 'Include variants of varying clinical consequence')),
        h('label.check', {}, h('input', { type: 'checkbox', checked: state.opt.minStars >= 2,
          onChange: (e) => { state.opt.minStars = e.target.checked ? 2 : 1; update({ opt: state.opt }); renderAll(); } }),
          h('span', {}, 'Only ClinVar two-star and better')),
        h('p.meta.faint', {}, 'Tract-length variants are never counted as disease alleles on their own.')),
      h('section.rail-group', {}, h('h2', {}, 'Ancestry groups shown'),
        POPS.map((p) => h('label.check', {}, h('input', { type: 'checkbox', checked: state.opt.pops.includes(p.id),
          onChange: (e) => {
            const set = new Set(state.opt.pops);
            e.target.checked ? set.add(p.id) : set.delete(p.id);
            if (!set.size) { set.add(p.id); e.target.checked = true; }
            state.opt.pops = POPS.map((x) => x.id).filter((x) => set.has(x));
            update({ opt: state.opt });
            field.setData(gene, state.opt.pops, state.opt);
            renderAll();
          } }), h('span', {}, p.label)))));
  }

  function renderAll() {
    const opt = state.opt;
    const pops = opt.pops;
    const d = detection(gene, state.panel, opt);
    const q = pool(gene, opt);
    const epi = epidemiology(gene, opt);
    const worst = pops.reduce((a, p) => (d[p] < d[a] ? p : a), pops[0]);
    const best = pops.reduce((a, p) => (d[p] > d[a] ? p : a), pops[0]);
    const inPanel = new Set(state.panel.filter((c) => poolVariants(gene, opt).some((v) => v.c === c)));
    field.setPanel(inPanel);

    const modeBtn = (id, label) => h('button.btn.sm', { type: 'button', 'aria-pressed': mode === id ? 'true' : 'false',
      onClick: () => { mode = id; renderAll(); } }, label);

    const o = outcomes(d[worst]);
    const says = {
      allele: `of the disease alleles carried by ${popLabel(worst)} genomes are on this panel. In ${popShort(best)} genomes it is ${pct(d[best])}.`,
      newborn: `chance this panel sees at least one variant in an affected ${popShort(worst)} newborn — the result most programmes act on. In ${popShort(best)} newborns it is ${pct(outcomes(d[best]).atLeastOne)}.`,
      both: `chance both alleles are found in an affected ${popShort(worst)} newborn, which is what gives a genetic diagnosis straight from the screen.`
    };
    const figure = mode === 'allele' ? d[worst] : mode === 'newborn' ? o.atLeastOne : o.both;

    right.replaceChildren(
      h('div.answer', {},
        h('p.meta', {}, `${gene.gene} · ${gene.disease} · ${inPanel.size} of ${poolVariants(gene, opt).length} pathogenic variants on the panel`),
        h('div.answer-fig', {}, h('span', { class: figure < 0.5 ? 'bad' : 'lit' }, pct(figure))),
        h('p.answer-say', {}, says[mode]),
        h('div.hero-btns.no-print', {}, modeBtn('allele', 'Allele detection'), modeBtn('newborn', 'Affected newborn, ≥1 variant'), modeBtn('both', 'Affected newborn, both'))),
      strip,
      h('p.meta.strip-legend', {},
        h('span', {}, h('i.dot.found'), 'found by this panel'),
        h('span', {}, h('i.dot.missed'), 'missed'),
        h('span.faint', {}, `each spot is 1/40 of a group's disease alleles`)),
      h('div.block', {},
        h('h2', {}, mode === 'allele' ? 'Detection by ancestry group' : 'By ancestry group'),
        detectionChart(d, pops, { mode, compare, compareName }),
        compare ? h('p.meta.faint', {}, `the thin line marks ${compareName}`) : null,
        tableView(['Ancestry group', 'Allele detection', 'Affected newborn, ≥1', 'Both alleles', 'Carrier frequency', 'Affected births per 100,000'],
          pops.map((p) => [popLabel(p), pct(d[p], 1), pct(outcomes(d[p]).atLeastOne, 1), pct(outcomes(d[p]).both, 1),
            `1 in ${Math.round(1 / Math.max(epi[p].carrier, 1e-9))}`, (1e5 * epi[p].affected).toFixed(1)]))),
      variantBlock(gene, opt, d, q, worst, inPanel),
      suggestBlock(gene, opt, worst),
      h('div.actions.no-print', {},
        h('button.btn.primary', { onClick: () => {
          const name = prompt('Name this panel', `${gene.gene} ${inPanel.size}-variant`);
          if (name) { savePanel(name, gene); toast('Saved on this device'); }
        } }, 'Save panel'),
        h('button.btn', { onClick: async () => {
          const url = shareURL(gene);
          try { await navigator.clipboard.writeText(url); toast('Link copied'); }
          catch { prompt('Copy this link', url); }
        } }, 'Copy share link'),
        h('button.btn', { onClick: () => exportCSV(gene, opt, d, inPanel) }, 'Export CSV'),
        h('a.btn', { href: '#/design' }, 'Build a better panel →')));
  }

  function variantBlock(gene, opt, d, q, worst, inPanel) {
    const vs = poolVariants(gene, opt);
    const globalAF = (v) => MAIN_POPS.reduce((s, p) => s + (v.af[p] ?? 0), 0) / MAIN_POPS.length;
    let rows = vs.map((v) => ({ v, on: inPanel.has(v.c), af: globalAF(v),
      share: q[worst] ? (v.af[worst] ?? 0) / q[worst] : 0 }));
    if (filter) {
      const f = filter.toLowerCase();
      rows = rows.filter((r) => (r.v.c + ' ' + (r.v.p || '') + ' ' + r.v.v).toLowerCase().includes(f));
    }
    const key = sort.key;
    rows.sort((a, b) => {
      const va = key === 'name' ? (a.v.p || a.v.c) : key === 'on' ? (a.on ? 1 : 0) : key === 'share' ? a.share : key === 'stars' ? a.v.st : a.af;
      const vb = key === 'name' ? (b.v.p || b.v.c) : key === 'on' ? (b.on ? 1 : 0) : key === 'share' ? b.share : key === 'stars' ? b.v.st : b.af;
      return (va < vb ? -1 : va > vb ? 1 : 0) * sort.dir;
    });
    const shown = showAll ? rows : rows.slice(0, 60);
    const th = (label, k, cls = '') => h(`th${cls}`, { onClick: () => { sort = { key: k, dir: sort.key === k ? -sort.dir : -1 }; renderAll(); },
      'aria-sort': sort.key === k ? (sort.dir === 1 ? 'ascending' : 'descending') : 'none', tabindex: '0',
      onKeydown: (e) => { if (e.key === 'Enter') { sort = { key: k, dir: sort.key === k ? -sort.dir : -1 }; renderAll(); } } }, label);
    return h('div.block', {},
      h('h2', {}, 'The variants'),
      h('p.lead', {}, 'Click a row to put a variant on the panel or take it off. ',
        `“Share in ${popShort(worst)}” is how much of that group's disease allele pool one variant accounts for.`),
      h('div.hero-btns.no-print', { style: { margin: '1rem 0 0' } },
        h('input', { type: 'text', value: filter, placeholder: 'Find a variant…', 'aria-label': 'Find a variant',
          onInput: (e) => { filter = e.target.value; renderAll(); } }),
        h('button.btn.sm', { onClick: () => { showAll = !showAll; renderAll(); } }, showAll ? 'Show fewer' : `Show all ${rows.length}`)),
      h('div.vtable', {}, h('table', {},
        h('thead', {}, h('tr', {}, h('th', {}, ''), th('Variant', 'name'), h('th', {}, 'HGVS'), h('th', {}, 'Effect'),
          th('ClinVar', 'stars', '.num'), th(`Share in ${popShort(worst)}`, 'share', '.num'), th('Mean allele freq.', 'af', '.num'))),
        h('tbody', {}, shown.map((r) => h('tr', { 'data-on': r.on ? '1' : '0',
          onClick: () => { togglePanelVariant(r.v.c); renderAll(); } },
          h('td', {}, h('button', { type: 'button', 'aria-label': `${r.on ? 'Remove' : 'Add'} ${r.v.p || r.v.c}`, tabindex: '0' }, r.on ? '✓' : '+')),
          h('td', {}, r.v.p || r.v.c, r.v.fl ? ' ' : null, r.v.fl ? h('span.tag', { title: r.v.note || '' }, r.v.fl) : null),
          h('td.vcode', {}, r.v.c),
          h('td.dim', {}, consequence(r.v.cons)),
          h('td.num', {}, '★'.repeat(r.v.st || 0) || '—'),
          h('td.num', {}, pct(r.share, 1)),
          h('td.num', {}, r.af < 1e-5 ? r.af.toExponential(1) : r.af.toFixed(5)))))),
      !showAll && rows.length > 60 ? h('p.meta.faint', {}, `60 of ${rows.length} shown, ordered by ${key}`) : null));
  }

  function suggestBlock(gene, opt, worst) {
    const nb = nextBest(gene, state.panel, opt, 6);
    return h('div.block', {},
      h('h2', {}, `What to add next for ${popShort(nb.worst)} genomes`),
      h('p.lead', {}, 'The six variants that would move the worst-served group furthest right now. ',
        'Adding one re-ranks the rest, because the worst-served group changes.'),
      h('table', {}, h('thead', {}, h('tr', {}, h('th', {}, 'Variant'), h('th', {}, 'HGVS'),
        h('th.num', {}, `Gain for ${popShort(nb.worst)}`), h('th.num', {}, 'Mean gain, all groups'), h('th', {}, ''))),
        h('tbody', {}, nb.rows.map(({ v, gainWorst, gainAll }) => h('tr', {},
          h('td', {}, v.p || v.c), h('td.vcode', {}, v.c),
          h('td.num', {}, `+${(100 * gainWorst).toFixed(1)} pts`),
          h('td.num.dim', {}, `+${(100 * gainAll).toFixed(1)} pts`),
          h('td.num', {}, h('button.btn.sm.no-print', { onClick: () => { togglePanelVariant(v.c); renderAll(); } }, 'Add')))))));
  }

  function exportCSV(gene, opt, d, inPanel) {
    const q = pool(gene, opt);
    const head = ['gene', 'hgvsc', 'hgvsp', 'gnomad_variant_id', 'clinvar_significance', 'gold_stars', 'on_panel',
      ...opt.pops.map((p) => `af_${p}`), ...opt.pops.map((p) => `share_of_pool_${p}`)];
    const lines = [head.join(',')];
    for (const v of poolVariants(gene, opt)) {
      lines.push([gene.gene, v.c, v.p || '', v.v, v.sig, v.st, inPanel.has(v.c) ? 1 : 0,
        ...opt.pops.map((p) => (v.af[p] ?? 0).toExponential(4)),
        ...opt.pops.map((p) => (q[p] ? (v.af[p] ?? 0) / q[p] : 0).toFixed(5))].join(','));
    }
    lines.push('');
    lines.push(`# panel detection by ancestry group (${new Date().toISOString().slice(0, 10)})`);
    lines.push(['# group', 'allele_detection', 'affected_newborn_at_least_one', 'affected_newborn_both'].join(','));
    for (const p of opt.pops) lines.push(['#', p, d[p].toFixed(4), outcomes(d[p]).atLeastOne.toFixed(4), outcomes(d[p]).both.toFixed(4)].join(','));
    lines.push('# source: gnomAD v4.1.0 joint allele counts, ClinVar 2026-10-11, computed in-browser by Spotcheck');
    download(`spotcheck-${gene.gene}-${inPanel.size}-variants.csv`, lines.join('\n'));
    toast(`${num(poolVariants(gene, opt).length)} variants exported`);
  }

  field.setData(gene, state.opt.pops, state.opt);
  renderRail();
  renderAll();
  const ro = new ResizeObserver(() => field.resize());
  ro.observe(strip);
  return { destroy() { ro.disconnect(); field.destroy(); } };
}
