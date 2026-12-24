import { h, inText, pct, popShort, popLabel, num } from '../ui.js';
import { art, jump, CAVEAT } from '../paper.js';
import { loadGene } from '../data.js';
import { SpotField } from '../spots.js';
import { state, useGene, note } from '../state.js';
import { detection, buildPanel, births, normaliseMix, MAIN_POPS, poolVariants, nextBest } from '../model.js';
import { Flight, lanes, skyKey, tenWords } from '../sky.js';

const GENE_ORDER = ['CFTR', 'HBB', 'PAH', 'GJB2', 'ACADM', 'GALT', 'ATP7B', 'BTD'];

export default async function front({ root, panels, index }) {
  const opt = () => ({ ...state.opt, pops: state.opt.pops?.length ? state.opt.pops : MAIN_POPS });
  let gene = await loadGene(state.gene);
  let mode, presetId, size, group;
  let added = [];                       // variants the visitor adds in the sky
  const perYear = state.programme.births || 50000;

  const presets = () => panels.presets[gene.gene] || [];
  const presetOf = (id) => presets().find((p) => p.id === id);
  /** Start from the published list where one exists, else the commonest 23. */
  function restart() {
    const p = presets().slice(-1)[0];
    presetId = p?.id || null;
    mode = p ? 'published' : 'common';
    size = p?.variants.length || 23;
    added = [];
    const d = detection(gene, basePanel(), opt());
    group = opt().pops.reduce((a, x) => ((d[x] ?? 0) < (d[a] ?? 0) ? x : a), opt().pops[0]);
  }

  const panelFor = (m) => (m === 'published' ? (presetOf(presetId)?.variants || []).filter((c) => gene.variants.some((v) => v.c === c))
    : m === 'own' ? state.panel
    : buildPanel(gene, size, m === 'common' ? 'frequency' : 'maximin', opt()));
  const basePanel = () => panelFor(mode);
  const usual = () => (presetId ? 'published' : 'common');
  const variants = (n) => `${n} variant${n === 1 ? '' : 's'}`;
  const panelName = () => (mode === 'published' ? `the published panel, ${presetOf(presetId).name}`
    : mode === 'common' ? `the ${variants(size)} that are commonest overall`
    : mode === 'own' ? 'your own panel'
    : `${variants(size)} chosen for everyone`) + (added.length ? `, plus ${added.length}` : '');

  // ---- the sky ------------------------------------------------------------
  const flight = new Flight();
  const strip = lanes((p) => { group = p; paint(); });
  const deckN = h('b.deck-n');
  const deckL = h('p.deck-l');
  const deckNote = h('p.deck-note.hero-babies');
  const addBtn = h('button.btn.btn-ink', { type: 'button', onclick: () => {
    added = [...added, addBtn.dataset.v];
    paint();
    note(`Added ${addBtn.dataset.v} to ${panelName()} in ${gene.gene}`, '#/');
  } });
  const dropBtn = h('button.btn', { type: 'button', onclick: () => { added = added.slice(0, -1); paint(); } }, 'Take it off');
  const swapA = h('button', { type: 'button', onclick: () => setMode(usual()) });
  const swapB = h('button', { type: 'button', onclick: () => setMode('equity') }, 'Same number, chosen for everyone');
  const pause = h('button.pause', { type: 'button', 'aria-pressed': 'false', onclick: () => {
    const still = hero.classList.toggle('still');
    pause.setAttribute('aria-pressed', String(still));
    pause.textContent = still ? 'Play motion' : 'Pause motion';
  } }, 'Pause motion');

  function setMode(next) {
    mode = next;
    added = [];
    paint();
    note(`Looked at ${gene.gene} with ${panelName()}`, '#/');
  }

  function paint() {
    const o = opt();
    const panel = [...new Set([...basePanel(), ...added])];
    const d = detection(gene, panel, o);
    flight.set(group, d[group] ?? 0, gene.disease);
    strip.set(o.pops, d, group);
    deckN.replaceChildren(tenWords(d[group] ?? 0), h('small', {}, ' in 10'));
    deckL.replaceChildren(
      `babies born with ${inText(gene.disease)} in the `, h('b', {}, popLabel(group)),
      ' group get a screen that finds nothing, using ', h('b', {}, panelName()), '.');

    // the same panels, read as a birth cohort, so the trade-off stays in view
    const w = normaliseMix(state.mix);
    const decade = (x) => x * (perYear / 1e5) * 10;
    const b = births(gene, panel, w, o);
    const was = decade(births(gene, panelFor(usual()), w, o).missed100k);
    const fair = decade(births(gene, panelFor('equity'), w, o).missed100k);
    deckNote.replaceChildren(
      `At ${num(perYear)} births a year, about ${num(decade(b.per100k), 0)} babies have it over ten years, and `,
      h('b', {}, `${num(decade(b.missed100k), 1)} of them`), ' would be missed. ',
      fair > was + 0.05
        ? `Fairer is not free: chosen for everyone, the same number of variants misses ${num(fair, 1)} in total, against ${num(was, 1)}.`
        : `Chosen for everyone, the same number of variants misses ${num(fair, 1)} in total, against ${num(was, 1)}.`,
      ` Groups are gnomAD genetic ancestry groups, not races. ${CAVEAT}`);

    swapA.textContent = presetId ? `Published panel, ${presetOf(presetId).name}` : `Commonest ${size}`;
    swapA.setAttribute('aria-pressed', String(mode === usual()));
    swapB.setAttribute('aria-pressed', String(mode === 'equity'));
    const nb = nextBest(gene, panel, { ...o, pops: [group] }, 1).rows[0];
    addBtn.disabled = !nb || !(nb.gainWorst > 0);
    addBtn.dataset.v = nb?.v.c || '';
    addBtn.textContent = addBtn.disabled ? 'Nothing left to add here' : `Add a variant for ${popShort(group)} babies`;
    dropBtn.hidden = !added.length;
    buildModes();
    paintInstrument(panel, d);
  }

  // ---- the instrument below ----------------------------------------------
  const canvas = h('canvas.spotfield', { 'aria-label': 'Field of disease alleles by ancestry group' });
  const readout = h('div.picture-read');
  const caption = h('figcaption', {});
  const figures = h('div.figures');
  const controlNote = h('p.meta');
  const hoverLine = h('p.meta.hoverline', {}, 'Hover any ring to name the variant.');
  let field = null;

  function paintInstrument(panel, d) {
    field?.setPanel(panel);
    const rows = opt().pops.map((p) => ({ p, v: d[p] ?? 0 })).sort((a, b) => b.v - a.v);
    const best = rows[0], worst = rows[rows.length - 1];
    const fig = (r, tone) => h('div.bigfig', {}, h('b', { 'data-tone': tone }, pct(r.v, 1)), h('span', {}, `of disease variants found, ${popLabel(r.p)}`));
    figures.replaceChildren(fig(best, 'good'), fig(worst, 'bad'));
    readout.replaceChildren(
      h('table.read-table', {},
        h('caption', {}, 'Share of disease alleles this panel can see'),
        h('tbody', {}, rows.map((r) => h('tr', { 'data-worst': r.p === worst.p ? '' : null },
          h('td', {}, popShort(r.p)),
          h('td.num', {}, pct(r.v, 1)),
          h('td', {}, h('span.minibar', { style: { '--v': `${Math.round(100 * r.v)}%` } })))))),
      h('p.meta', {}, `${panel.length} variants scored, of ${poolVariants(gene, opt()).length} modelled in ${gene.gene}`));
    caption.replaceChildren(
      h('b', {}, `${gene.disease}. `),
      'One ring per disease allele, as often as it occurs in that group (gnomAD v4.1.0). Red: this panel finds it.');
  }

  const geneRow = h('div.genebar', {}, GENE_ORDER.map((g) => {
    const meta = index.genes[g];
    return h('button', { type: 'button', 'aria-pressed': g === gene.gene ? 'true' : 'false', onclick: async () => {
      gene = await loadGene(g);
      useGene(g);
      restart();
      sizeInput.value = size;
      geneRow.querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-pressed', GENE_ORDER[i] === g ? 'true' : 'false'));
      field.setData(gene, opt().pops, opt());
      paint();
      note(`Looked at ${gene.gene} with ${panelName()}`, '#/');
    } }, h('b', {}, meta.short), h('span', {}, meta.disease));
  }));

  const modeRow = h('div.pick');
  const sizeOut = h('b');
  const sizeInput = h('input', { type: 'range', min: '1', max: '80', value: '23', 'aria-label': 'Panel size',
    oninput: (e) => { size = Number(e.target.value); if (mode !== 'common') mode = 'equity'; added = []; paint(); } });
  function buildModes() {
    const opts = [
      ...presets().map((p) => [p.name, mode === 'published' && presetId === p.id, () => { presetId = p.id; size = p.variants.length; sizeInput.value = size; setMode('published'); }]),
      ['Chosen for everyone', mode === 'equity', () => setMode('equity')],
      ['Commonest first', mode === 'common', () => setMode('common')],
      ...(state.panel.length ? [[`My panel (${state.panel.length})`, mode === 'own', () => setMode('own')]] : [])
    ];
    // update in place, so a keyboard user keeps their focus
    if (modeRow.children.length !== opts.length || [...modeRow.children].some((b, i) => b.textContent !== opts[i][0])) {
      modeRow.replaceChildren(...opts.map(([t]) => h('button', { type: 'button' }, t)));
    }
    opts.forEach(([, on, fn], i) => { const b = modeRow.children[i]; b.setAttribute('aria-pressed', String(on)); b.onclick = fn; });
    sizeOut.textContent = String(size);
    controlNote.textContent = mode === 'published' ? presetOf(presetId)?.detail || ''
      : mode === 'own' ? 'The panel you are working on.' : 'Built here, from the same public frequencies.';
  }

  // ---- page ---------------------------------------------------------------
  const hero = h('section.hero', {},
    h('h1.hed', {}, 'Who does your screen miss?'),
    flight.el,
    pause,
    strip.el,
    h('div.deck', {},
      h('div.deck-fig', { 'aria-live': 'polite' }, deckN, deckL),
      h('div.deck-act', {}, h('div.swap', { role: 'group', 'aria-label': 'Which panel to fly' }, swapA, swapB), addBtn, dropBtn),
      skyKey(), deckNote));

  root.append(h('div.front', {}, hero,
    h('section.lead', {}, h('div.wrap', {},
      h('div.lead-top', {},
        h('h2.hed.hed-l', {}, 'A panel only finds what is on its list.'),
        h('p.standfirst', {}, 'Pick a condition, then a panel. The rings turn red where the panel can see.')),
      geneRow,
      h('div.lead-grid', {},
        h('figure.lead-fig', {},
          h('div.spotwrap', {}, canvas, h('div.spot-tip', { id: 'spot-tip', hidden: true })),
          caption, hoverLine, figures),
        h('aside.lead-right', {},
          h('h3.hed.hed-s', {}, 'The panel'),
          modeRow,
          h('label.field', {}, h('span', {}, 'Panel size: ', sizeOut, ' variants'), sizeInput),
          controlNote, readout)))),

    resume(),

    h('section.inside', {}, h('div.wrap', {},
      h('h2.hed.hed-l', {}, 'Take it to the people who decide.'),
      h('div.teasers', {},
        teaser('start', 'Set up my programme', 'Condition, babies, budget.', 'desk'),
        teaser('lab', 'Pick the variants', 'Add and drop, group by group.', 'loupe'),
        teaser('design', 'Build a fairer panel', 'And see what fairness costs.', 'press'),
        teaser('births', 'Count the babies', 'For your own birth mix.', 'fly1'),
        teaser('compare', 'Compare two panels', 'The same babies, twice.', 'volumes'),
        teaser('edition', 'Print and hand over', 'A briefing and a letter.', 'storkone')))),

    h('section.editorial', {}, h('div.wrap', {},
      h('h2.hed.hed-l', {}, 'A negative result is not the same news for everyone.'),
      h('div.ed-cols.prose', {},
        h('p', {}, 'A panel lists the variants that were common in the people who had been sequenced when it was written. For cystic fibrosis in the United States, that was 2001.'),
        h('p', {}, 'In a registry study of 46,729 people with cystic fibrosis, detection of at least one variant was 95.3% in White non-Hispanic patients and 56.2% in Asian patients. Spotcheck predicts those sixteen published figures from allele frequencies alone, with a mean error of 5.4 points.'),
        h('p', {}, jump('How the maths works, and its limits', '#/method')))))));

  // ---- wire up ------------------------------------------------------------
  const tip = root.querySelector('#spot-tip');
  field = new SpotField(canvas, {
    perPop: 128, cols: 8, labels: true, narrowPops: 4,
    onHover: (hit) => {
      if (!hit) { tip.hidden = true; hoverLine.textContent = 'Hover any ring to name the variant.'; return; }
      tip.hidden = false;
      tip.style.left = `${hit.x}px`;
      tip.style.top = `${hit.y}px`;
      tip.textContent = `${hit.allele.c}${hit.allele.p ? ` · ${hit.allele.p}` : ''}`;
      hoverLine.replaceChildren(
        h('b', {}, hit.found ? 'Found: ' : 'Missed: '),
        `${hit.allele.c}${hit.allele.p ? ` (${hit.allele.p})` : ''} in ${popLabel(hit.pop)} genomes.`);
    }
  });
  restart();
  sizeInput.value = size;
  field.setData(gene, opt().pops, opt());
  paint();
  const onResize = () => field.resize();
  addEventListener('resize', onResize);
  requestAnimationFrame(onResize);
  return () => { removeEventListener('resize', onResize); field.destroy(); };
}

/** A returning visitor gets a line telling them where they stopped. */
function resume() {
  if (!state.programme.setUp && !state.panel.length) return null;
  const j = state.journal[0];
  return h('section.resume', {}, h('div.wrap', {},
    h('p', {}, h('b', {}, `${state.programme.name || 'Your work'}: `),
      `${state.gene}, ${state.panel.length} variants`,
      state.programme.setUp ? `, ${num(state.programme.births || 0)} births a year.` : '.'),
    h('div.btnrow', {},
      h('a.btn', { href: j?.where && j.where !== '#/' ? j.where : '#/lab' }, 'Pick up where I left off'),
      h('a.btn', { href: '#/archive' }, 'My saved work'))));
}

function teaser(id, title, text, cut) {
  return h('a.teaser', { href: `#/${id}` },
    h('img', { src: art(cut), alt: '' }),
    h('h3.hed.hed-s', {}, title),
    h('p.meta', {}, text));
}
