import { h, pct, popLabel, popShort, num, toast } from '../ui.js';
import { head, art } from '../paper.js';
import { loadGene } from '../data.js';
import { state, update, useGene, setPanel, setProgramme, note } from '../state.js';
import { detection, buildPanel, epidemiology, births, normaliseMix, outcomes, MAIN_POPS } from '../model.js';

const MIXES = [
  { id: 'us', name: 'United States, all births', note: 'Roughly the national birth mix, by the census groups nearest each ancestry group.',
    mix: { nfe: 50, afr: 14, amr: 25, eas: 4, sas: 3, asj: 2, mid: 1, fin: 1 } },
  { id: 'urban', name: 'A diverse city', note: 'A large coastal programme: no group near a majority.',
    mix: { nfe: 30, afr: 22, amr: 25, eas: 12, sas: 7, asj: 2, mid: 2, fin: 0 } },
  { id: 'euro', name: 'Mostly European ancestry', note: 'A rural or northern-European programme.',
    mix: { nfe: 82, afr: 4, amr: 7, eas: 2, sas: 2, asj: 2, mid: 1, fin: 0 } },
  { id: 'asia', name: 'Mostly Asian ancestry', note: 'A programme in East or South Asia, or a clinic serving one.',
    mix: { nfe: 6, afr: 2, amr: 4, eas: 48, sas: 36, asj: 0, mid: 4, fin: 0 } }
];

export default async function start({ root, panels, index, go }) {
  let gene = state.gene;
  let mixId = 'us';
  let mix = { ...state.mix };
  let birthsPerYear = state.programme.births || 50000;
  let budget = 23;
  let name = state.programme.name || '';
  let step = 0;

  const stepsBox = h('div.steps');
  const resultBox = h('div');

  function stepEls() {
    return [
      h('section.step', { hidden: step !== 0 ? true : null },
        h('p.step-n', {}, 'Question one'),
        h('h2.hed.hed-m', {}, 'Which condition does your programme screen for?'),
        h('p.standfirst', {}, 'Eight recessive diseases are bundled, each with its real variant frequencies.'),
        h('div.choices', {}, Object.keys(index.genes).map((g) => {
          const m = index.genes[g];
          const carrier = 2 * m.pool.nfe * (1 - m.pool.nfe);
          return h('button.choice', { type: 'button', 'aria-pressed': g === gene ? 'true' : 'false',
            onclick: () => { gene = g; useGene(g); redraw(); } },
            h('b', {}, m.disease),
            h('p.meta', {}, `${g} · ${m.counts.in_gnomad} modelled alleles · about 1 carrier in ${Math.round(1 / carrier)} European-ancestry genomes`));
        })),
        h('div.btnrow', { style: { marginTop: '18px' } }, h('button.btn.btn-red.btn-lg', { type: 'button', onclick: () => { step = 1; redraw(); } }, 'Next: whose babies?'))),

      h('section.step', { hidden: step !== 1 ? true : null },
        h('p.step-n', {}, 'Question two'),
        h('h2.hed.hed-m', {}, 'Whose babies do you screen?'),
        h('p.standfirst', {}, 'Pick the nearest starting point, then adjust. These are genetic ancestry groups, not races, and no individual “is” one of them — they are only a way of weighting the arithmetic.'),
        h('div.choices', {}, MIXES.map((m) => h('button.choice', { type: 'button', 'aria-pressed': mixId === m.id ? 'true' : 'false',
          onclick: () => { mixId = m.id; mix = { ...m.mix }; redraw(); } }, h('b', {}, m.name), h('p.meta', {}, m.note)))),
        h('div.mixgrid', { style: { marginTop: '20px' } }, MAIN_POPS.map((p) => h('div.mixrow', {},
          h('label', { for: `mix-${p}` }, popLabel(p)),
          h('input', { id: `mix-${p}`, type: 'number', min: '0', max: '100', value: String(Math.round(mix[p] ?? 0)),
            oninput: (e) => { mix[p] = Number(e.target.value) || 0; mixId = 'custom'; } })))),
        h('label.field', { style: { marginTop: '18px', maxWidth: '280px' } }, h('span', {}, 'Births screened each year'),
          h('input', { type: 'number', min: '100', step: '100', value: String(birthsPerYear), oninput: (e) => { birthsPerYear = Math.max(0, Number(e.target.value) || 0); } })),
        h('div.btnrow', { style: { marginTop: '18px' } },
          h('button.btn', { type: 'button', onclick: () => { step = 0; redraw(); } }, 'Back'),
          h('button.btn.btn-red.btn-lg', { type: 'button', onclick: () => { step = 2; redraw(); } }, 'Next: the budget'))),

      h('section.step', { hidden: step !== 2 ? true : null },
        h('p.step-n', {}, 'Question three'),
        h('h2.hed.hed-m', {}, 'How many variants can the panel carry?'),
        h('p.standfirst', {}, 'Published panels are a good starting budget: the US cystic fibrosis minimum panel has carried 23 variants since 2001.'),
        h('label.field', { style: { marginTop: '14px' } }, h('span', {}, 'Panel size'),
          h('input', { type: 'range', min: '1', max: '80', value: String(budget), oninput: (e) => { budget = Number(e.target.value); redraw(true); } })),
        h('p.meta', {}, h('b', {}, String(budget)), ' variants'),
        h('label.field', { style: { marginTop: '14px', maxWidth: '420px' } }, h('span', {}, 'Name this programme (optional, stays in this browser)'),
          h('input', { type: 'text', placeholder: 'e.g. State newborn screening review', value: name, oninput: (e) => { name = e.target.value; } })),
        resultBox,
        h('div.btnrow', { style: { marginTop: '18px' } },
          h('button.btn', { type: 'button', onclick: () => { step = 1; redraw(); } }, 'Back'),
          h('button.btn.btn-red.btn-lg', { type: 'button', onclick: finish }, 'Set up my edition')))
    ];
  }

  async function preview() {
    const g = await loadGene(gene);
    const opt = { ...state.opt, pops: MAIN_POPS };
    const w = normaliseMix(mix);
    const published = (panels.presets[gene] || [])[panels.presets[gene]?.length - 1 || 0];
    const chosen = published ? published.variants.filter((c) => g.variants.some((v) => v.c === c)).slice(0, budget) : buildPanel(g, budget, 'frequency', opt);
    const fair = buildPanel(g, budget, 'maximin', opt);
    const bNow = births(g, chosen, w, opt);
    const bFair = births(g, fair, w, opt);
    const scale = birthsPerYear / 1e5;
    resultBox.replaceChildren(h('div.boxout', { style: { marginTop: '18px' } },
      h('h3', {}, 'What this means before you start'),
      h('div.stats', {},
        stat(num(bNow.per100k * scale, 1), `babies born with ${g.disease.toLowerCase()} in your births each year`),
        stat(num(bNow.missed100k * scale, 1), `of them a ${budget}-variant panel of the usual kind finds nothing for`, 'bad'),
        stat(num(bFair.missed100k * scale, 1), `missed if the same ${budget} variants are chosen to lift the worst-served group`, 'good')),
      h('p.meta', { style: { marginTop: '10px' } }, 'Rates from gnomAD v4.1.0 under Hardy–Weinberg inside each group, weighted by the mix you set. A missed screen here means no variant seen at all.')));
  }

  function stat(v, l, tone) { return h('div.stat', {}, h('div.stat-v', { 'data-tone': tone || null }, v), h('div.stat-l', {}, l)); }

  function redraw(onlyPreview) {
    if (!onlyPreview) stepsBox.replaceChildren(...stepEls());
    if (step === 2) preview();
  }

  function finish() {
    update({ mix: { ...mix } });
    useGene(gene);
    setProgramme({ name, kind: mixId, births: birthsPerYear, floor: 0.8, setUp: true, budget });
    loadGene(gene).then((g) => {
      const published = (panels.presets[gene] || []).slice(-1)[0];
      const chosen = published ? published.variants.filter((c) => g.variants.some((v) => v.c === c))
        : buildPanel(g, budget, 'frequency', { ...state.opt, pops: MAIN_POPS });
      setPanel(chosen, gene);
      note(`Set up ${name || 'a programme'}: ${gene}, ${budget} variants`, '#/edition');
      toast('Your edition is set');
      go('#/edition');
    });
  }

  root.append(h('div.page', {},
    head({ kicker: 'Three questions, about 30 seconds', title: 'Three questions, then the paper is about you.',
      stand: 'Nothing here is personal data and nothing is uploaded. The answers stay in this browser and set what every other section shows.',
      cut: 'desk' }),
    h('div.workgrid', {},
      stepsBox,
      h('aside', {},
        h('div.boxout', {},
          h('h3', {}, 'Already know your way around?'),
          h('p.meta', {}, 'Skip straight to a section. You can come back and set this up at any time.'),
          h('div.btnrow', { style: { marginTop: '10px' } },
            h('a.btn', { href: '#/lab' }, 'Panel desk'),
            h('a.btn', { href: '#/design' }, 'Build a fairer panel'),
            h('a.btn', { href: '#/yours' }, 'Paste my own list'))),
        h('figure', { style: { marginTop: '20px' } }, h('img.cut', { src: art('storkone'), alt: '' }),
          h('figcaption', {}, 'Spotcheck is a research and teaching tool. It does not diagnose anyone and is not medical advice.'))))));

  redraw();
}
