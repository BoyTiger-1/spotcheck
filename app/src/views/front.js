import { h, pct, popShort, popLabel } from '../ui.js';
import { art, jump } from '../paper.js';
import { loadGene } from '../data.js';
import { SpotField } from '../spots.js';
import { state, setPanel, useGene, note } from '../state.js';
import { detection, buildPanel, outcomes, births, normaliseMix, MAIN_POPS, poolVariants } from '../model.js';
import { flock } from '../flock.js';
import { num } from '../ui.js';

const GENE_ORDER = ['CFTR', 'HBB', 'PAH', 'GJB2', 'ACADM', 'GALT', 'ATP7B', 'BTD'];

export default async function front({ root, panels, index }) {
  const opt = () => ({ ...state.opt, pops: state.opt.pops?.length ? state.opt.pops : MAIN_POPS });
  let gene = await loadGene(state.gene);
  let mode = state.panel.length ? 'own' : 'published';
  let size = Math.max(4, state.panel.length || 23);

  const canvas = h('canvas.spotfield', { 'aria-label': 'Field of disease alleles by ancestry group' });
  const readout = h('div.picture-read');
  const caption = h('figcaption', {});
  const figures = h('div.figures');
  const verdict = h('p.verdict');
  const controlNote = h('p.meta');
  const flight = h('div.hero-flight');
  const babyLine = h('p.hero-babies');
  const flightCap = h('p.hero-cap');
  let field = null;
  const perYear = state.programme.births || 50000;

  const presets = () => panels.presets[gene.gene] || [];
  const presetOf = (id) => presets().find((p) => p.id === id);
  let presetId = presets().slice(-1)[0]?.id || null;

  function currentPanel() {
    if (mode === 'published') return (presetOf(presetId)?.variants || []).filter((c) => gene.variants.some((v) => v.c === c));
    if (mode === 'equity') return buildPanel(gene, size, 'maximin', opt());
    if (mode === 'common') return buildPanel(gene, size, 'frequency', opt());
    return state.panel;
  }

  function paint() {
    const panel = currentPanel();
    const d = detection(gene, panel, opt());
    const pops = opt().pops;
    const rows = pops.map((p) => ({ p, v: d[p] ?? 0 })).sort((a, b) => b.v - a.v);
    const best = rows[0], worst = rows[rows.length - 1];
    field?.setPanel(panel);

    figures.replaceChildren(
      bigFig(pct(best.v, 1), `of disease alleles found in ${popLabel(best.p)} genomes`, 'good'),
      h('div.figures-vs', {}, 'against'),
      bigFig(pct(worst.v, 1), `found in ${popLabel(worst.p)} genomes`, 'bad'));

    // Babies first: the same panel, counted as children in a real birth cohort.
    const w = normaliseMix(state.mix);
    const b = births(gene, panel, w, opt());
    const scale = perYear / 1e5;
    const decade = (x) => x * scale * 10;
    const bRows = b.rows.filter((r) => r.weight > 0).sort((a, b2) => b2.affected - a.affected);
    babyLine.replaceChildren(
      h('b', {}, `${num(decade(b.per100k), 0)} babies`),
      ` will be born with ${gene.disease.toLowerCase()} in the next ten years in a programme of ${num(perYear)} births a year — and `,
      h('b.bad', {}, `${num(decade(b.missed100k), 1)} of them`),
      ' will have a screen that finds nothing.');
    flight.replaceChildren(flock({
      rows: bRows.map((r) => ({ pop: r.pop, affected: decade(r.affected), missed: decade(r.missed) })),
      total: decade(b.per100k), missed: decade(b.missed100k), unit: 'over ten years', bare: true, cap: 56
    }));
    flightCap.replaceChildren(
      h('b', {}, 'The flight. '),
      `One stork for the babies expected over ten years in each ancestry group, under ${panelName()}. A stork flying empty is a baby whose screen comes back with nothing found.`);
    reprint();

    const o = outcomes(worst.v);
    verdict.replaceChildren(
      h('b', {}, `${pct(1 - o.atLeastOne, 0)} `),
      `of ${popLabel(worst.p)} newborns who actually have ${gene.disease.toLowerCase()} would have this panel find nothing at all. `,
      h('span.meta', {}, `For ${popLabel(best.p)} genomes it is ${pct(1 - outcomes(best.v).atLeastOne, 0)}.`));

    readout.replaceChildren(
      h('p.kicker', {}, 'Today’s figures'),
      h('table.read-table', {},
        h('tbody', {}, rows.map((r) => h('tr', { 'data-worst': r.p === worst.p ? '' : null },
          h('td', {}, popShort(r.p)),
          h('td.num', {}, pct(r.v, 1)),
          h('td', {}, h('span.minibar', { style: { '--v': `${Math.round(100 * r.v)}%` } })))))),
      h('p.meta', {}, `${panel.length} variants on the panel · ${poolVariants(gene, opt()).length} modelled disease alleles in ${gene.gene}`));

    caption.replaceChildren(
      h('b', {}, `Figure 1. ${gene.disease}. `),
      `Each ring is one disease-causing allele, placed in proportion to how often it really occurs in that ancestry group (gnomAD v4.1.0). A ring struck in red is one this panel would find.`);
    note(`Looked at ${gene.gene} with ${panelName()}`, '#/');
  }

  const panelName = () => (mode === 'published' ? presetOf(presetId)?.name || 'a published panel'
    : mode === 'equity' ? `${size} variants chosen for the worst-served group`
    : mode === 'common' ? `${size} commonest variants` : 'your own panel');

  /** The page visibly re-prints when the panel changes. */
  function reprint() {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    for (const el of [flight, figures]) {
      const box = el.closest?.('.reprintable') || el;
      box.classList.remove('reprinting');
      void box.offsetWidth;
      box.classList.add('reprinting');
    }
  }

  function bigFig(v, label, tone) {
    return h('div.bigfig', {}, h('b', { 'data-tone': tone }, v), h('span', {}, label));
  }

  // ---- controls -----------------------------------------------------------
  const geneRow = h('div.genebar', {}, GENE_ORDER.map((g) => {
    const meta = index.genes[g];
    return h('button', { type: 'button', 'aria-pressed': g === gene.gene ? 'true' : 'false', onclick: async () => {
      gene = await loadGene(g);
      useGene(g);
      presetId = presets().slice(-1)[0]?.id || null;
      mode = presets().length ? 'published' : 'equity';
      geneRow.querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-pressed', GENE_ORDER[i] === g ? 'true' : 'false'));
      buildModes();
      field.setData(gene, opt().pops, opt());
      paint();
    } }, h('b', {}, meta.short), h('span', {}, meta.disease));
  }));

  const modeRow = h('div.pick');
  function buildModes() {
    const btns = [];
    for (const p of presets()) {
      btns.push(h('button', { type: 'button', 'aria-pressed': mode === 'published' && presetId === p.id ? 'true' : 'false', title: p.detail,
        onclick: () => { mode = 'published'; presetId = p.id; size = currentPanel().length || size; sizeInput.value = size; sizeOut.textContent = size; buildModes(); paint(); } }, p.name));
    }
    btns.push(h('button', { type: 'button', 'aria-pressed': mode === 'equity' ? 'true' : 'false',
      onclick: () => { mode = 'equity'; buildModes(); paint(); } }, 'The same number, chosen for everyone'));
    btns.push(h('button', { type: 'button', 'aria-pressed': mode === 'common' ? 'true' : 'false',
      onclick: () => { mode = 'common'; buildModes(); paint(); } }, 'Commonest first'));
    if (state.panel.length) btns.push(h('button', { type: 'button', 'aria-pressed': mode === 'own' ? 'true' : 'false',
      onclick: () => { mode = 'own'; buildModes(); paint(); } }, `Your panel (${state.panel.length})`));
    modeRow.replaceChildren(...btns);
    controlNote.textContent = mode === 'published'
      ? presetOf(presetId)?.detail || ''
      : mode === 'own' ? 'The panel you are working on in the panel desk.'
      : 'Chosen in this page from the same public allele frequencies, in about a tenth of a second.';
  }

  const sizeOut = h('b', {}, String(size));
  const sizeInput = h('input', { type: 'range', min: '1', max: '80', value: String(size), 'aria-label': 'Panel size',
    oninput: (e) => {
      size = Number(e.target.value);
      sizeOut.textContent = size;
      if (mode === 'published') { mode = 'equity'; buildModes(); }
      paint();
    } });

  const hoverLine = h('p.meta.hoverline', {}, 'Hover any ring to name the allele it stands for.');

  // ---- page ---------------------------------------------------------------
  root.append(h('div.front', {},
    h('section.hero', { style: { '--sky': `url(${new URL(art('sky'), location.href).href})` } },
      h('div.hero-plate', {},
        h('p.kicker', {}, `Special edition · ${gene.disease}`),
        h('h1.hed.hed-xl', {}, 'Every panel has a blind spot.'),
        h('p.standfirst', {}, 'Screening tests a fixed list of DNA variants. The lists were drawn up where the data was, and the data was mostly European. This paper counts who that leaves out — babies first, percentages second.'),
        babyLine,
        h('div.btnrow', { style: { marginTop: '14px' } },
          h('a.btn.btn-red.btn-lg', { href: '#/start' }, 'Set up my programme'),
          h('a.btn.btn-lg', { href: '#/births' }, 'Count the babies')),
        h('p.meta', { style: { marginTop: '10px' } }, 'Or go straight to ', jump('the panel desk', '#/lab'), '.')),
      h('figure.hero-fig.reprintable', {}, h('p.stamp.hero-stamp', {}, 'Re-printed when you change the panel'), flight, flightCap)),
    h('div.lead', {},
      h('div.lead-left', {},
        h('p.kicker', {}, 'The instrument'),
        h('h2.hed.hed-m', {}, 'What this list can actually see.'),
        h('p.standfirst', {}, 'Every ring on the right is one disease-causing allele, placed as often as it really occurs in that ancestry group. Change the panel and the page re-prints.'),
        h('div.lead-figs.reprintable', {}, figures),
        verdict,
        h('p.byline', {}, 'Computed in your browser from gnomAD v4.1.0 and ClinVar · nothing is uploaded')),
      h('figure.lead-fig', {},
        h('div.spotwrap', {}, canvas, h('div.spot-tip', { id: 'spot-tip', hidden: true })),
        caption, hoverLine),
      h('aside.lead-right', {},
        readout,
        h('div.boxout', { style: { marginTop: '16px' } },
          h('h3', {}, 'Change the edition'),
          h('p.meta', { style: { marginBottom: '8px' } }, 'Pick a disease, then a panel.'),
          modeRow,
          h('label.field', { style: { marginTop: '12px' } },
            h('span', {}, 'Panel size'), sizeInput),
          h('p.meta', {}, 'Budget: ', sizeOut, ' variants'),
          controlNote),
        h('img.cut.aside-cut', { src: art('chimney'), alt: '' }),
        h('p.cap', {}, 'A stork on the chimney: in most of the United States every newborn is screened within a week of birth. What that screen can see depends on this arithmetic.'))),

    resume(),

    h('div.genebar-wrap', {}, h('p.kicker', {}, 'Choose the disease'), geneRow),

    h('section.inside', {},
      h('div.band-head', {}, h('h2.hed.hed-m', {}, 'Inside this edition'), h('p.meta', {}, 'Eleven sections. Everything works offline, nothing needs an account.')),
      h('div.teasers', {},
        teaser('start', 'Set up my programme', 'Three questions — your disease, your babies, your budget — and the whole paper is about your programme.', 'desk'),
        teaser('lab', 'Pick the variants', 'Load a published panel, add and drop variants, watch every ancestry group move. Export, save, share.', 'loupe'),
        teaser('design', 'Build a fairer panel', 'Grow a panel one variant at a time by two rules and read what the habit costs.', 'press'),
        teaser('births', 'Babies missed each year', 'Turn percentages into children: affected births a year, and how many a panel misses.', 'flying'),
        teaser('compare', 'Compare two panels', 'Pin two panels and print the difference, group by group.', 'volumes'),
        teaser('edition', 'Print and hand over', 'A one-page briefing and a letter to the programme director, ready to print.', 'desk'))),

    h('section.editorial', {},
      h('hr.rule-thick'),
      h('div.ed-grid', {},
        h('div', {}, h('p.kicker', {}, 'Comment'), h('h2.hed.hed-l', {}, 'A negative result is not the same news for everyone.')),
        h('div.ed-cols.prose', {},
          h('p.drop', {}, 'A screening panel is not a list of the variants that cause a disease. It is a list of the variants that were common in the people who had been sequenced when the list was written. For cystic fibrosis in the United States, that list was drawn up in 2001.'),
          h('p', {}, 'The consequence is arithmetic, and the arithmetic is public. Add up the frequencies of every variant a panel carries, divide by the frequency of every disease-causing variant in that ancestry group, and you have the share of the disease the panel can see there. Do it for each group and the gap appears.'),
          h('p', {}, 'An independent registry study of 46,729 people with cystic fibrosis found detection of at least one variant at 95.3% in White non-Hispanic patients and 56.2% in Asian patients. This tool predicts those sixteen published figures from allele frequencies alone, with a mean error of 5.4 points. It never sees anyone’s genome.'),
          h('p', {}, 'The second half of the problem is the interesting one. If panel size is a budget, which variants should be on it? Choosing the commonest alleles is one answer. Choosing to lift whoever is worst served is another, and it is computable — in this page, while you watch.'),
          h('p', {}, h('a.jump', { href: '#/method' }, 'Continued in Method & limits', h('span', {}, ' →'))))))));

  // ---- instrument ---------------------------------------------------------
  const tip = root.querySelector('#spot-tip');
  field = new SpotField(canvas, {
    perPop: 128, cols: 8, labels: true, narrowPops: 4,
    onHover: (hit) => {
      if (!hit) { tip.hidden = true; hoverLine.textContent = 'Hover any ring to name the allele it stands for.'; return; }
      tip.hidden = false;
      tip.style.left = `${hit.x}px`;
      tip.style.top = `${hit.y}px`;
      tip.textContent = `${hit.allele.c}${hit.allele.p ? ` · ${hit.allele.p}` : ''}`;
      hoverLine.replaceChildren(
        h('b', {}, hit.found ? 'Found: ' : 'Missed: '),
        `${hit.allele.c}${hit.allele.p ? ` (${hit.allele.p})` : ''} in ${popLabel(hit.pop).toLowerCase()} genomes.`);
    }
  });
  field.setData(gene, opt().pops, opt());
  buildModes();
  paint();
  const onResize = () => field.resize();
  addEventListener('resize', onResize);
  requestAnimationFrame(onResize);
  return () => { removeEventListener('resize', onResize); field.destroy(); };
}

/** A returning visitor gets a line telling them where they stopped. */
function resume() {
  const j = state.journal[0];
  if (!j && !state.programme.setUp) return null;
  const when = j ? new Date(j.when) : null;
  const sameDay = when && new Date().toDateString() === when.toDateString();
  return h('section.resume', {},
    h('p.kicker', {}, 'Where you left off'),
    h('div.resume-row', {},
      h('p', {},
        state.programme.setUp
          ? `${state.programme.name || 'Your programme'}: ${state.gene}, ${state.panel.length} variants on the desk, ${Number(state.programme.births || 0).toLocaleString('en-US')} births a year. `
          : `${state.panel.length} variants on the desk in ${state.gene}. `,
        j ? h('span.meta', {}, `Last: ${j.what.toLowerCase()}${sameDay ? ' today' : when ? ` on ${when.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}` : ''}.`) : null),
      h('div.btnrow', {},
        h('a.btn', { href: j?.where || '#/lab' }, 'Pick it up'),
        h('a.btn.btn-ghost', { href: '#/edition' }, 'Print and hand over'),
        h('a.btn.btn-ghost', { href: '#/archive' }, 'My saved work'))));
}

function teaser(id, title, text, cut) {
  return h('a.teaser', { href: `#/${id}` },
    h('img.cut', { src: art(cut), alt: '' }),
    h('h3.hed.hed-s', {}, title),
    h('p.meta', {}, text));
}
