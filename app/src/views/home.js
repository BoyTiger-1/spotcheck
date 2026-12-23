import { h, pct, popShort, detectionChart, stat, tableView } from '../ui.js';
import { loadGene, loadAll } from '../data.js';
import { SpotField } from '../spots.js';
import { detection, buildPanel, outcomes, costOfEquity, MAIN_POPS, epidemiology } from '../model.js';
import { state, setPanel, useGene } from '../state.js';

const OPT = { vvcc: false, minStars: 1, pops: MAIN_POPS };
const worstOf = (d) => MAIN_POPS.reduce((a, p) => (d[p] < d[a] ? p : a), MAIN_POPS[0]);

export default async function home({ root, index, panels }) {
  const gene = await loadGene('CFTR');
  const acmg = panels.presets.CFTR.find((p) => p.id === 'acmg23');
  const dAcmg = detection(gene, acmg.variants, OPT);
  const fair23 = buildPanel(gene, 23, 'maximin', OPT);
  const dFair = detection(gene, fair23, OPT);
  const worst = worstOf(dAcmg);
  const everything = gene.variants.filter((v) => v.fl !== 'tract' && v.st >= 1).map((v) => v.c);

  const hero = h('section.hero');
  const canvas = h('canvas.hero-canvas', { 'aria-hidden': 'true' });
  const readout = h('div.hero-readout', { role: 'status' });
  const presets = [
    { id: 'acmg23', name: 'ACMG-23, the panel US labs used', list: acmg.variants },
    { id: 'fair23', name: 'The same 23, chosen for everyone', list: fair23 },
    { id: 'all', name: 'Every known variant', list: everything }
  ];
  let active = 'acmg23';
  let size = 23;

  const field = new SpotField(canvas, {
    perPop: 96, cols: 8, crop: 0,
    onHover: (hit) => {
      if (!hit) { hoverLine.textContent = defaultHover; hoverLine.classList.remove('lit'); return; }
      hoverLine.textContent = `${hit.allele.p || hit.allele.c} · ${popShort(hit.pop)} · ${hit.found ? 'this panel finds it' : 'this panel misses it'}`;
      hoverLine.classList.toggle('lit', hit.found);
    }
  });
  const defaultHover = 'Each spot is one disease-causing allele, placed in proportion to how often it really occurs in that group. Point at one.';
  const narrowNote = () => (field.hidden > 0 ? ` ${field.hidden} more ancestry groups are in the panel lab.` : '');
  const hoverLine = h('p.meta.hero-hover', {}, defaultHover);

  field.setData(gene, MAIN_POPS, OPT);

  function paint(list, label) {
    field.setPanel(list);
    const d = detection(gene, list, OPT);
    const w = worstOf(d);
    const best = MAIN_POPS.reduce((a, p) => (d[p] > d[a] ? p : a), MAIN_POPS[0]);
    readout.replaceChildren(
      h('div.hero-figs', {},
        h('div.hero-fig', {}, h('b', {}, pct(d[best])), h('span', {}, `of disease alleles found in ${popShort(best)} genomes`)),
        h('div.hero-fig.bad', {}, h('b', {}, pct(d[w])), h('span', {}, `found in ${popShort(w)} genomes`))),
      h('p.meta', {}, `${label} · ${list.length} variants · CFTR · gnomAD v4.1.0`));
  }

  const btns = presets.map((p) =>
    h('button.btn.sm', { type: 'button', 'aria-pressed': p.id === active ? 'true' : 'false',
      onClick: () => { active = p.id; size = p.list.length; sizeInput.value = Math.min(60, p.list.length); btns.forEach((b, i) => b.setAttribute('aria-pressed', presets[i].id === active ? 'true' : 'false')); paint(p.list, p.name); } },
      p.name));

  const sizeInput = h('input', { type: 'range', min: '1', max: '60', value: '23', 'aria-label': 'Panel size, built for everyone',
    onInput: (e) => {
      size = Number(e.target.value);
      active = 'slider';
      btns.forEach((b) => b.setAttribute('aria-pressed', 'false'));
      paint(buildPanel(gene, size, 'maximin', OPT), 'Built for everyone');
    } });

  hero.append(canvas,
    h('div.hero-text', {},
      h('p.meta.hero-eyebrow', {}, 'CFTR \u00b7 458 pathogenic variants \u00b7 gnomAD v4.1.0'),
      h('h1.display', {}, 'Every panel has a blind spot.'),
      h('p.lead.hero-lead', {}, 'Newborn and carrier screening test a fixed list of variants, drawn up where the data was. ',
        'Every spot below is one real disease-causing allele. Lit ones are what this panel finds.')),
    h('div.hero-panel', {},
      h('div.hero-btns', {}, btns),
      h('label.hero-slider', {}, h('span.meta', {}, 'size a fair panel'), sizeInput),
      readout, hoverLine));
  root.append(hero);
  paint(acmg.variants, acmg.name);

  const ro = new ResizeObserver(() => field.resize());
  ro.observe(canvas);

  // ---- scene 2: same budget, different choice -----------------------------
  const gained = MAIN_POPS.map((p) => ({ p, gain: dFair[p] - dAcmg[p] })).sort((a, b) => b.gain - a.gain);
  root.append(h('section.scene', {},
    h('div.scene-head', {},
      h('h2.title', {}, 'Same 23 variants of budget. Chosen from the same public data.'),
      h('p.lead', {}, 'ACMG-23 was assembled in 2001 from the cohorts that had been sequenced. ',
        'Choosing 23 variants from gnomAD v4.1 to lift the worst-served group instead moves ',
        h('b', {}, `${(100 * gained[0].gain).toFixed(0)} points`), ' to ', popShort(gained[0].p),
        ' genomes and costs European genomes ', h('b', {}, `${(100 * (dAcmg.nfe - dFair.nfe)).toFixed(0)} points`), '.')),
    h('div.scene-bars', {},
      h('div', {}, h('p.meta.barhead', {}, 'ACMG-23 (2004 list)'), detectionChart(dAcmg, MAIN_POPS)),
      h('div', {}, h('p.meta.barhead', {}, 'Equity-first 23 (this tool)'), detectionChart(dFair, MAIN_POPS, { compare: dAcmg, compareName: 'ACMG-23' }))),
    tableView(['Ancestry group', 'ACMG-23', 'Equity-first 23', 'Change'],
      MAIN_POPS.map((p) => [popShort(p), pct(dAcmg[p]), pct(dFair[p]), `${dFair[p] >= dAcmg[p] ? '+' : ''}${(100 * (dFair[p] - dAcmg[p])).toFixed(0)} pts`]),
      { caption: 'Show the detection numbers' })));

  // ---- scene 3: what it costs to be fair ----------------------------------
  const eq80 = costOfEquity(gene, 0.8, 'maximin', OPT, 150);
  const eqFreq = costOfEquity(gene, 0.8, 'frequency', OPT, 150);
  const oneAcmg = outcomes(dAcmg[worst]).atLeastOne;
  root.append(h('section.scene.scene-tight', {},
    h('div.stats4', {},
      stat(`${eq80.k}`, 'variants needed before every ancestry group reaches 80% allele detection', { sub: 'equity-first ordering' }),
      stat(`${eqFreq.k}`, 'variants to reach the same floor if you add the commonest alleles first', { sub: 'frequency-first ordering' }),
      stat(pct(oneAcmg), `chance ACMG-23 sees at least one allele in an affected ${popShort(worst)} newborn`, { tone: 'bad' }),
      stat(pct(outcomes(dAcmg.nfe).atLeastOne), 'the same chance in an affected European newborn')),
    h('p.lead.scene-note', {}, 'A screen that finds no variant is usually reported as negative. ',
      'That is how a panel turns into a missed diagnosis, and it is the gap this tool measures.')));

  // ---- scene 4: it is not only CF -----------------------------------------
  const others = await loadAll(['HBB', 'PAH', 'GJB2', 'ACADM', 'GALT', 'ATP7B', 'BTD']);
  const rows = Object.values(others).map((g) => {
    const d = detection(g, buildPanel(g, 10, 'frequency', OPT), OPT);
    const f = detection(g, buildPanel(g, 10, 'maximin', OPT), OPT);
    const w = worstOf(d);
    const epi = epidemiology(g, OPT);
    const topCarrier = MAIN_POPS.reduce((a, p) => (epi[p].carrier > epi[a].carrier ? p : a), MAIN_POPS[0]);
    return { g, d, f, w, topCarrier, carrier: epi[topCarrier].carrier };
  });
  root.append(h('section.scene', {},
    h('h2.title', {}, 'Every gene has its own blind spot.'),
    h('p.lead', {}, 'Ten commonest variants per gene, picked by overall frequency, against ten picked to lift the worst-served group. ',
      'Both drawn from the same public data.'),
    h('div.genegrid', {}, rows.map((r) => h('a.genecard', { href: `#/lab?g=${r.g.gene}` },
      h('p.meta', {}, r.g.gene, ' · ', r.g.disease),
      h('p.genecard-fig', {}, pct(r.d[r.w]), h('i', {}, '→'), h('b', {}, pct(r.f[r.w]))),
      h('p.meta.dim', {}, `worst-served group: ${popShort(r.w)}`),
      h('p.meta.faint', {}, `most affected carriers: ${popShort(r.topCarrier)}, ${(100 * r.carrier).toFixed(1)}%`)))),
    tableView(['Gene', 'Worst-served group', 'Commonest ten', 'Equity-first ten'],
      rows.map((r) => [`${r.g.gene} — ${r.g.disease}`, popShort(r.w), pct(r.d[r.w]), pct(r.f[r.w])]),
      { caption: 'Show the numbers for all eight genes' })));

  // ---- what you can do ----------------------------------------------------
  root.append(h('section.scene.scene-do', {},
    h('h2.title', {}, 'Open the instrument'),
    h('div.dolist', {},
      doItem('#/lab', 'Panel lab', 'Load a published panel, add and drop variants, and watch every ancestry group move. Eight genes, 1,847 pathogenic variants.'),
      doItem('#/design', 'Build a panel', 'Grow a panel one variant at a time by two rules and compare the curves. The frontier is computed live in your browser.'),
      doItem('#/births', 'Births', 'Set the ancestry mix of the babies you screen and get the number of affected newborns a panel would miss per 100,000 births.'),
      doItem('#/check', 'Your panel', 'Paste your own variant list — HGVS, gnomAD ids or legacy names like F508del. It is read in the browser and never uploaded.'),
      doItem('#/reference', 'Reference data', 'Why the gap exists: who is actually in the reference databases, and where uncertain classifications pile up.'),
      doItem('#/method', 'Method and limits', 'The arithmetic, the validation against a published registry study, and what this tool cannot tell you.'))));

  function doItem(href, title, text) {
    return h('a.doitem', { href }, h('h3.sub', {}, title), h('p', {}, text), h('span.meta', {}, 'open →'));
  }

  useGene('CFTR');
  if (!state.panel.length) setPanel(acmg.variants);

  return { destroy() { ro.disconnect(); field.destroy(); } };
}
