import { h, pct, popLabel, detectionChart, toast, download } from '../ui.js';
import { head, band, art } from '../paper.js';
import { loadGene } from '../data.js';
import { state, setPanel, note, savePanel, pinCompare } from '../state.js';
import { parsePanel, detection, buildPanel, outcomes, MAIN_POPS } from '../model.js';

const SAMPLE = `# Paste a variant list. One per line, or comma separated.
F508del
G542X
c.1652G>A
p.Trp1282*
7-117592219-A-G`;

export default async function yours({ root, panels, index, go }) {
  let gene = await loadGene(state.gene);
  // The page starts with a worked example rather than an empty box: a published
  // list, clearly labelled, that the visitor can type over.
  const example = () => {
    const p = (panels.presets[gene.gene] || []).slice(-1)[0];
    const legacy = Object.entries(panels.legacy[gene.gene] || {});
    if (!p) return SAMPLE;
    const names = p.variants.map((c) => legacy.find(([, v]) => v === c)?.[0] || c);
    return `# Example: ${p.name}. Select all and paste your own list over it.\n${names.join('\n')}`;
  };
  const opt = { ...state.opt, pops: state.opt.pops?.length ? state.opt.pops : MAIN_POPS };
  const area = h('textarea.code', { rows: '14', spellcheck: 'false', 'aria-label': 'Your variant list', oninput: () => read() });
  const out = h('div');

  function read() {
    const { matched, unmatched } = parsePanel(area.value, gene, panels.legacy[gene.gene] || {});
    if (!area.value.trim()) {
      out.replaceChildren(h('div.empty', {}, h('h3', {}, 'Nothing set yet'),
        h('p.meta', {}, 'Paste the list your laboratory, state programme or class uses. HGVS coding names, protein changes, gnomAD ids and legacy names such as F508del, 35delG or HbS are all read.'),
        h('div.btnrow', { style: { justifyContent: 'center', marginTop: '12px' } },
          h('button.btn', { type: 'button', onclick: () => { area.value = example(); read(); } }, 'Use an example list'))));
      return;
    }
    const panel = matched.map((v) => v.c);
    const d = detection(gene, panel, opt);
    const pops = opt.pops;
    const worst = pops.reduce((a, p) => ((d[p] ?? 0) < (d[a] ?? 1) ? p : a), pops[0]);
    const fair = buildPanel(gene, Math.max(1, panel.length), 'maximin', opt);
    const dFair = detection(gene, fair, opt);
    out.replaceChildren(
      h('div.stats', {},
        st(String(matched.length), `variants read in ${gene.gene}`),
        st(String(unmatched.length), 'lines not recognised', unmatched.length ? 'bad' : ''),
        st(pct(d[worst] ?? 0, 1), `found in ${popLabel(worst)} genomes`, 'bad'),
        st(pct(Math.min(...pops.map((p) => dFair[p] ?? 0)), 1), 'what the same number chosen for the floor would reach', 'good')),
      h('div', { style: { marginTop: '22px' } }, detectionChart(d, pops, { compare: dFair, compareName: 'same size, chosen for the floor' })),
      unmatched.length ? h('div.boxout.warn', { style: { marginTop: '18px' } },
        h('h3', {}, 'Not recognised'),
        h('p.meta', {}, unmatched.slice(0, 40).join(' · ')),
        h('p.meta', { style: { marginTop: '8px' } }, 'A line is skipped when it names a variant outside this gene, a variant ClinVar has not called pathogenic with a review star, or one with no gnomAD record. Deep intronic variants such as CFTR 3849+10kbC>T fall into the last case and would be scored as undetected.')) : null,
      matched.length ? h('div.btnrow', { style: { marginTop: '18px' } },
        h('button.btn.btn-red', { type: 'button', onclick: () => { setPanel(panel, gene.gene); note(`Read a pasted ${gene.gene} panel of ${panel.length}`, '#/lab'); toast('On the panel desk'); go('#/lab'); } }, 'Open on the panel desk'),
        h('button.btn', { type: 'button', onclick: () => {
          setPanel(panel, gene.gene);
          const e = savePanel(`Pasted ${gene.gene} ${panel.length}`, gene);
          pinCompare({ id: e.id, name: e.name, gene: gene.gene, code: e.code });
          toast('Saved and pinned');
        } }, 'Save and pin for comparison'),
        h('button.btn.btn-ghost', { type: 'button', onclick: () => download(`spotcheck-${gene.gene}-read.csv`,
          ['variant,protein,clinvar,' + opt.pops.map((p) => `af_${p}`).join(',')]
            .concat(matched.map((v) => [v.c, v.p || '', v.sig, ...opt.pops.map((p) => (v.af[p] ?? 0).toExponential(4))].join(','))).join('\n')) }, 'CSV')) : null);
  }

  root.append(h('div.page', {},
    head({ kicker: 'Your list, read and checked', title: 'Set your list in type.',
      stand: 'Paste the panel you actually use. It is parsed and scored inside this page: there is no server to send it to, and nothing is stored unless you save it.',
      aside: `Reading against ${gene.gene} — ${gene.disease}. Change the gene below to read a different list.` }),
    h('div.toolbar', {},
      h('label.field', {}, h('span', {}, 'Read against'),
        h('select', { onchange: async (e) => { gene = await loadGene(e.target.value); area.value = example(); read(); } },
          Object.keys(index.genes).map((g) => h('option', { value: g, selected: g === gene.gene ? true : null }, `${g} — ${index.genes[g].disease}`)))),
      h('button.btn.btn-ghost', { type: 'button', onclick: () => { area.value = ''; read(); } }, 'Clear')),
    h('div.workgrid', {},
      h('div', {}, out),
      h('aside', {},
        h('div.boxout', {}, h('h3', {}, 'Your list'), area,
          h('p.meta', { style: { marginTop: '8px' } }, 'Lines starting with # are ignored. Separators: new line, comma, semicolon or tab.')),
        h('figure', { style: { marginTop: '20px' } }, h('img.cut', { src: art('desk'), alt: '' }),
          h('figcaption', {}, 'Nothing typed here is uploaded. Close the tab and it is gone unless you pressed save.'))))));

  area.value = example();
  read();
}

function st(v, l, tone) { return h('div.stat', {}, h('div.stat-v', { 'data-tone': tone || null }, v), h('div.stat-l', {}, l)); }
