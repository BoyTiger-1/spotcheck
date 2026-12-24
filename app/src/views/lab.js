import { h, pct, popLabel, popShort, detectionChart, tableView, toast, download, num } from '../ui.js';
import { head, band, art } from '../paper.js';
import { loadGene } from '../data.js';
import { SpotField } from '../spots.js';
import { state, setPanel, togglePanelVariant, useGene, savePanel, note, update, shareURL, applyShared, pinCompare } from '../state.js';
import { detection, outcomes, buildPanel, nextBest, poolVariants, pool, MAIN_POPS, encodePanel } from '../model.js';

const MODES = [['allele', 'Alleles found'], ['newborn', 'Affected newborn, ≥1 variant'], ['both', 'Both variants seen']];

export default async function lab({ root, panels, index, params }) {
  const gname = params.get('g') || state.gene;
  if (gname !== state.gene) useGene(gname);
  let gene = await loadGene(state.gene);
  if (params.get('p')) { if (applyShared(params, gene)) toast('Panel loaded from a shared link'); }
  const opt = () => ({ ...state.opt, pops: state.opt.pops?.length ? state.opt.pops : MAIN_POPS });
  let mode = 'allele';
  const history = [];
  const undoBtn = h('button.btn.btn-ghost', { type: 'button', disabled: true, title: 'Undo the last change (⌘Z)',
    onclick: () => undo() }, 'Undo');
  const remember = () => { history.push([...state.panel]); if (history.length > 40) history.shift(); undoBtn.disabled = false; };
  const undo = () => {
    const prev = history.pop();
    if (!prev) return;
    setPanel(prev);
    undoBtn.disabled = !history.length;
    toast('Undone');
    paint();
  };
  const onKey = (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !/^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName || '')) {
      e.preventDefault();
      undo();
    }
  };
  let search = '';
  let sortBy = 'worst';

  const canvas = h('canvas.spotfield', { style: { height: '300px' } });
  const chartBox = h('div');
  const statsBox = h('div.stats');
  const listBox = h('div.varlist');
  const nextBox = h('div');
  const panelBox = h('div');
  let field = null;

  const preset = (p) => {
    remember();
    setPanel(p.variants.filter((c) => gene.variants.some((v) => v.c === c)));
    note(`Loaded ${p.name} in ${gene.gene}`, '#/lab');
    paint();
  };

  function paint() {
    const panel = state.panel;
    const d = detection(gene, panel, opt());
    const pops = opt().pops;
    const same = buildPanel(gene, Math.max(1, panel.length), 'maximin', opt());
    const dSame = detection(gene, same, opt());
    const worstPop = pops.reduce((a, p) => ((d[p] ?? 0) < (d[a] ?? 1) ? p : a), pops[0]);
    const worst = d[worstPop] ?? 0;
    const o = outcomes(worst);

    chartBox.replaceChildren(detectionChart(d, pops, { mode, compare: dSame, compareName: 'A fair panel of the same size', height: 26 }),
      h('p.meta', {}, h('i.detbar-mark', { style: { position: 'relative', display: 'inline-block', width: '2px', height: '11px', background: 'var(--gold)', marginRight: '6px' } }),
        `Gold mark: what ${panel.length || 0} variants chosen for the worst-served group would reach in that same group.`));

    statsBox.replaceChildren(
      statEl(String(panel.length), 'variants on this panel'),
      statEl(pct(worst, 1), `found in ${popLabel(worstPop).toLowerCase()} genomes — the worst-served group`, 'bad'),
      statEl(pct(o.atLeastOne, 0), 'chance this panel sees ≥1 variant in an affected newborn there'),
      statEl(pct(Math.min(...pops.map((p) => dSame[p] ?? 0)), 1), 'what the same budget could reach there', 'good'));

    const nb = nextBest(gene, panel, opt(), 6);
    nextBox.replaceChildren(
      h('p.meta', {}, `Worst served right now: ${popLabel(nb.worst)}. These six variants would lift that group most.`),
      ...nb.rows.map(({ v, gainWorst }) => h('button.varrow', { type: 'button', 'data-on': panel.includes(v.c) ? '' : null,
        onclick: () => { remember(); togglePanelVariant(v.c); note(`Added ${v.c} to the ${gene.gene} panel`, '#/lab'); paint(); } },
        h('span.tick', {}, panel.includes(v.c) ? '✓' : ''),
        h('span.name', {}, v.c, h('span.sub', {}, v.p || v.cons || '')),
        h('span.freq', {}, `+${(100 * gainWorst).toFixed(1)} pts`),
        h('span.freq', {}, v.sig?.startsWith('Path') ? 'P' : 'LP'))));

    const varRows = poolVariants(gene, opt())
      .map((v) => ({ v, af: pops.reduce((s, p) => s + (v.af[p] ?? 0), 0) / pops.length, worstAf: v.af[worstPop] ?? 0 }))
      .filter(({ v }) => !search || `${v.c} ${v.p || ''} ${v.v}`.toLowerCase().includes(search.toLowerCase()))
      .sort((a, b) => (sortBy === 'worst' ? b.worstAf - a.worstAf : sortBy === 'panel' ? (panel.includes(b.v.c) ? 1 : 0) - (panel.includes(a.v.c) ? 1 : 0) || b.af - a.af : b.af - a.af))
      .slice(0, 160);
    listBox.replaceChildren(...varRows.map(({ v, af, worstAf }) => h('button.varrow', { type: 'button', 'data-on': panel.includes(v.c) ? '' : null,
      'aria-pressed': panel.includes(v.c) ? 'true' : 'false',
      onclick: () => { remember(); togglePanelVariant(v.c); paint(); } },
      h('span.tick', {}, panel.includes(v.c) ? '✓' : ''),
      h('span.name', {}, v.c, h('span.sub', {}, [v.p, v.sig, v.fl === 'vvcc' ? 'varying consequence' : null].filter(Boolean).join(' · '))),
      h('span.freq', {}, af ? `${(100 * af).toFixed(3)}%` : '—'),
      h('span.freq', {}, worstAf ? `${(100 * worstAf).toFixed(3)}%` : '—'))));

    panelBox.replaceChildren(panel.length
      ? h('div', {}, panel.map((c) => {
        const v = gene.variants.find((x) => x.c === c);
        return h('div.slat', {}, h('b', {}, c, v?.p ? h('span.meta', {}, ` ${v.p}`) : null),
          h('button.btn.btn-ghost', { type: 'button', style: { fontSize: '10px', padding: '.3em .5em' }, onclick: () => { remember(); togglePanelVariant(c); paint(); } }, 'Drop'));
      }))
      : h('div.empty', {}, h('h3', {}, 'No variants yet'), h('p.meta', {}, 'Load a published panel above, or click rows in the table to add them.')));

    field?.setPanel(panel);
  }

  const statEl = (v, l, tone) => h('div.stat', {}, h('div.stat-v', { 'data-tone': tone || null }, v), h('div.stat-l', {}, l));

  if (!state.panel.length) {
    const start = (panels.presets[gene.gene] || []).slice(-1)[0];
    if (start) setPanel(start.variants.filter((c) => gene.variants.some((v) => v.c === c)));
  }

  const presetButtons = (panels.presets[gene.gene] || []).map((p) =>
    h('button.btn', { type: 'button', title: p.detail, onclick: () => preset(p) }, p.name));

  root.append(h('div.page', {},
    head({ kicker: `Pick the variants · ${gene.disease}`, title: 'Work the panel, variant by variant.',
      stand: 'Everything on this page recomputes as you click. The gold mark on each bar shows what the same number of variants could reach in that group if they had been chosen to lift the floor.',
      aside: `${poolVariants(gene, opt()).length} modelled disease alleles in ${gene.gene} · ${index.genes[gene.gene].counts.plp} pathogenic ClinVar records, ${index.genes[gene.gene].counts.in_gnomad} of them seen in gnomAD` }),

    h('div.toolbar', {},
      h('label.field', {}, h('span', {}, 'Gene'), h('select', { onchange: (e) => {
        useGene(e.target.value);
        const next = `#/lab?g=${e.target.value}&keep=1`;
        if (location.hash === next) dispatchEvent(new HashChangeEvent('hashchange'));
        else location.hash = next;
      } }, Object.keys(index.genes).map((g) => h('option', { value: g, selected: g === gene.gene ? true : null }, `${g} — ${index.genes[g].disease}`)))),
      h('div.field.grow', {}, h('span', {}, 'Published panels'), h('div.btnrow', {}, presetButtons.length ? presetButtons : h('p.meta', {}, 'No published list for this gene; build one below.'))),
      h('div.field', {}, h('span', {}, 'Read the bars as'),
        h('div.pick', {}, MODES.map(([id, label]) => h('button', { type: 'button', 'aria-pressed': mode === id ? 'true' : 'false',
          onclick: (e) => { mode = id; e.target.closest('.pick').querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-pressed', MODES[i][0] === id ? 'true' : 'false')); paint(); } }, label))))),

    h('div.workgrid', {},
      h('div', {},
        h('figure', {}, h('div.spotwrap', {}, canvas),
          h('figcaption', {}, h('b', {}, 'The field. '), 'One ring per disease allele, by ancestry group. Red rings are the ones this panel finds.')),
        h('div', { style: { marginTop: '18px' } }, chartBox),
        h('div.stats', { style: { marginTop: '22px' } }, statsBox),
        band('What to add next', 'Ranked by how much each variant lifts the group that is currently worst served.', nextBox),
        band('Every modelled variant', 'Click a row to put it on the panel or take it off.',
          h('div.toolbar', { style: { borderBottomWidth: '1px', marginBottom: '10px' } },
            h('label.field.grow', {}, h('span', {}, 'Search'), h('input', { type: 'text', placeholder: 'c.1521_1523del, p.Phe508del, F508del…', oninput: (e) => { search = e.target.value; paint(); } })),
            h('label.field', {}, h('span', {}, 'Sort by'), h('select', { onchange: (e) => { sortBy = e.target.value; paint(); } },
              h('option', { value: 'worst' }, 'Frequency in the worst-served group'),
              h('option', { value: 'mean' }, 'Mean frequency across groups'),
              h('option', { value: 'panel' }, 'On the panel first')))),
          h('div.varrow', { style: { pointerEvents: 'none', borderBottom: '1px solid var(--rule)' } },
            h('span', {}), h('span.meta', {}, 'Variant'), h('span.meta', { style: { textAlign: 'right' } }, 'Mean AF'), h('span.meta', { style: { textAlign: 'right' } }, 'Worst group')),
          listBox)),

      h('aside', {},
        h('div.boxout', {},
          h('h3', {}, 'This panel'),
          panelBox,
          h('div.btnrow', { style: { marginTop: '14px' } },
            h('button.btn.btn-solid', { type: 'button', onclick: () => {
              const name = prompt('Name this panel', `${gene.gene} ${state.panel.length} variants`);
              if (!name) return;
              const e = savePanel(name, gene); note(`Saved “${name}”`, '#/archive'); toast('Saved to My saved work'); pinCompare({ id: e.id, name, gene: gene.gene, code: e.code });
            } }, 'Save'),
            h('button.btn', { type: 'button', onclick: async () => {
              try { await navigator.clipboard.writeText(shareURL(gene)); toast('Share link copied'); }
              catch { prompt('Copy this link', shareURL(gene)); }
            } }, 'Share link'),
            h('button.btn', { type: 'button', onclick: () => {
              const d = detection(gene, state.panel, opt());
              const rows = [['gene', 'variant', 'protein', 'clinvar', ...opt().pops.map((p) => `af_${p}`)].join(',')];
              for (const c of state.panel) {
                const v = gene.variants.find((x) => x.c === c);
                if (v) rows.push([gene.gene, v.c, v.p || '', v.sig, ...opt().pops.map((p) => (v.af[p] ?? 0).toExponential(4))].join(','));
              }
              rows.push('', ['detection', ...opt().pops].join(','), ['share_of_pool', ...opt().pops.map((p) => (d[p] ?? 0).toFixed(4))].join(','));
              download(`spotcheck-${gene.gene}-${state.panel.length}.csv`, rows.join('\n'));
            } }, 'CSV'),
            undoBtn,
            h('button.btn.btn-ghost', { type: 'button', onclick: () => { remember(); setPanel([]); paint(); } }, 'Clear')),
          h('p.meta', { style: { marginTop: '10px' } }, 'Saved in this browser only. Nothing leaves the page.')),

        h('div.boxout', { style: { marginTop: '18px' } },
          h('h3', {}, 'Modelling switches'),
          h('label.check', {}, h('input', { type: 'checkbox', checked: state.opt.vvcc ? true : null,
            onchange: (e) => { update({ opt: { ...state.opt, vvcc: e.target.checked } }); field.setData(gene, opt().pops, opt()); paint(); } }),
            h('span', {}, 'Count variants of varying clinical consequence (R117H, GJB2 V37I and similar). Off by default: including them roughly triples the European CF carrier frequency.')),
          h('label.check', { style: { marginTop: '10px' } }, h('input', { type: 'checkbox', checked: state.opt.minStars === 0 ? true : null,
            onchange: (e) => { update({ opt: { ...state.opt, minStars: e.target.checked ? 0 : 1 } }); field.setData(gene, opt().pops, opt()); paint(); } }),
            h('span', {}, 'Include ClinVar records with no review star.'))),

        h('figure', { style: { marginTop: '20px' } },
          h('img.cut', { src: art('loupe'), alt: '' }),
          h('figcaption', {}, 'A panel is a reading list. What is not on it is not read.')),

        h('p.meta', { style: { marginTop: '16px' } },
          'Next: ', h('a.jump', { href: '#/design' }, 'grow a panel from nothing'), ' or ',
          h('a.jump', { href: '#/births' }, 'turn this into births'), '.')))));

  field = new SpotField(canvas, { perPop: 72, cols: 9, labels: true, narrowPops: 4 });
  field.setData(gene, opt().pops, opt());
  paint();
  const onResize = () => field.resize();
  addEventListener('resize', onResize);
  addEventListener('keydown', onKey);
  requestAnimationFrame(onResize);
  return () => { removeEventListener('resize', onResize); removeEventListener('keydown', onKey); field.destroy(); };
}
