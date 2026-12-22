import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  pool, detection, outcomes, epidemiology, births, buildPanel, frontier, costOfEquity,
  nextBest, normaliseMix, parsePanel, encodePanel, decodePanel, inPool, MAIN_POPS
} from '../src/model.js';

const load = (g) => JSON.parse(readFileSync(new URL(`../public/data/${g}.json`, import.meta.url)));
const CFTR = load('CFTR');
const HBB = load('HBB');
const panels = JSON.parse(readFileSync(new URL('../public/data/panels.json', import.meta.url)));
const acmg23 = panels.presets.CFTR.find((p) => p.id === 'acmg23').variants;
const OPT = { vvcc: false, minStars: 1, pops: MAIN_POPS };

// --- toy gene, so the arithmetic can be checked by hand ---------------------
const toy = {
  gene: 'TOY',
  variants: [
    { c: 'c.1A>T', p: null, st: 3, fl: null, af: { nfe: 0.01, afr: 0.001 } },
    { c: 'c.2A>T', p: null, st: 3, fl: null, af: { nfe: 0.004, afr: 0.002 } },
    { c: 'c.3A>T', p: null, st: 3, fl: null, af: { nfe: 0.001, afr: 0.007 } },
    { c: 'c.4A>T', p: null, st: 0, fl: null, af: { nfe: 0.05, afr: 0.05 } },
    { c: 'c.5A>T', p: null, st: 3, fl: 'tract', af: { nfe: 0.3, afr: 0.3 } }
  ]
};
const TOY_OPT = { vvcc: false, minStars: 1, pops: ['nfe', 'afr'] };

test('pool excludes tract variants and low-confidence classifications', () => {
  const q = pool(toy, TOY_OPT);
  assert.ok(Math.abs(q.nfe - 0.015) < 1e-12);
  assert.ok(Math.abs(q.afr - 0.010) < 1e-12);
  assert.equal(inPool(toy.variants[3], TOY_OPT), false); // 0 gold stars
  assert.equal(inPool(toy.variants[4], TOY_OPT), false); // tract variant
});

test('detection is the share of the group allele pool the panel sees', () => {
  const d = detection(toy, ['c.1A>T'], TOY_OPT);
  assert.ok(Math.abs(d.nfe - 0.01 / 0.015) < 1e-12);
  assert.ok(Math.abs(d.afr - 0.001 / 0.010) < 1e-12);
  const all = detection(toy, toy.variants.map((v) => v.c), TOY_OPT);
  assert.ok(Math.abs(all.nfe - 1) < 1e-12 && Math.abs(all.afr - 1) < 1e-12);
  const none = detection(toy, [], TOY_OPT);
  assert.equal(none.nfe, 0);
});

test('a panel of excluded variants detects nothing', () => {
  const d = detection(toy, ['c.5A>T', 'c.4A>T'], TOY_OPT);
  assert.equal(d.nfe, 0);
  assert.equal(d.afr, 0);
});

test('outcomes follow two independent alleles', () => {
  const o = outcomes(0.5);
  assert.ok(Math.abs(o.both - 0.25) < 1e-12);
  assert.ok(Math.abs(o.atLeastOne - 0.75) < 1e-12);
  assert.ok(Math.abs(o.none - 0.25) < 1e-12);
  assert.ok(Math.abs(o.atLeastOne + o.none - 1) < 1e-12);
  assert.equal(outcomes(1).both, 1);
  assert.equal(outcomes(0).atLeastOne, 0);
});

test('maximin beats frequency-first for the worst-served group at equal size', () => {
  const freq = detection(toy, buildPanel(toy, 1, 'frequency', TOY_OPT), TOY_OPT);
  const fair = detection(toy, buildPanel(toy, 1, 'maximin', TOY_OPT), TOY_OPT);
  assert.ok(Math.min(fair.nfe, fair.afr) > Math.min(freq.nfe, freq.afr));
  // frequency-first picks the globally commonest allele
  assert.deepEqual(buildPanel(toy, 1, 'frequency', TOY_OPT), ['c.1A>T']);
  // maximin picks the allele that lifts the worse-served group furthest:
  // c.2A>T gives min(0.267, 0.200) = 0.200, beating c.1A>T (0.100) and c.3A>T (0.067)
  assert.deepEqual(buildPanel(toy, 1, 'maximin', TOY_OPT), ['c.2A>T']);
});

test('frontier is monotone and ends at full detection', () => {
  const f = frontier(toy, 3, 'maximin', TOY_OPT);
  assert.equal(f.length, 3);
  for (let i = 1; i < f.length; i++) {
    assert.ok(f[i].min >= f[i - 1].min - 1e-12);
    assert.ok(f[i].mean >= f[i - 1].mean - 1e-12);
  }
  assert.ok(Math.abs(f[2].min - 1) < 1e-9);
});

// --- real data -------------------------------------------------------------
test('gnomAD-derived carrier frequencies land near published textbook values', () => {
  const epi = epidemiology(CFTR, OPT);
  // CF carrier frequency in European ancestry is classically about 1 in 25.
  assert.ok(epi.nfe.carrier > 0.03 && epi.nfe.carrier < 0.05, `nfe ${epi.nfe.carrier}`);
  // Sickle trait is common in African ancestry and rare in European ancestry.
  const hbb = epidemiology(HBB, OPT);
  assert.ok(hbb.afr.carrier > 0.08, `afr ${hbb.afr.carrier}`);
  assert.ok(hbb.nfe.carrier < 0.01, `nfe ${hbb.nfe.carrier}`);
});

test('ACMG-23 reproduces the registry detection gap between ancestry groups', () => {
  const d = detection(CFTR, acmg23, OPT);
  const one = (p) => outcomes(d[p]).atLeastOne;
  // McGarry 2023 (CF Foundation Patient Registry): 95.3% White non-Hispanic,
  // 73.4% Black, 81.0% Hispanic for at least one variant.
  assert.ok(Math.abs(one('nfe') - 0.953) < 0.06, `nfe ${one('nfe')}`);
  assert.ok(Math.abs(one('afr') - 0.734) < 0.08, `afr ${one('afr')}`);
  assert.ok(Math.abs(one('amr') - 0.810) < 0.08, `amr ${one('amr')}`);
  assert.ok(one('nfe') - one('afr') > 0.1); // the gap itself is reproduced
});

test('an equity-first panel of the same size closes most of the CFTR gap', () => {
  const fair = buildPanel(CFTR, acmg23.length, 'maximin', OPT);
  const a = detection(CFTR, acmg23, OPT);
  const b = detection(CFTR, fair, OPT);
  const worst = (d) => Math.min(...MAIN_POPS.map((p) => d[p]));
  assert.equal(fair.length, acmg23.length);
  assert.ok(worst(b) > worst(a), `${worst(b)} vs ${worst(a)}`);
});

test('cost of equity is a real, reachable panel size', () => {
  const c = costOfEquity(CFTR, 0.8, 'maximin', OPT, 120);
  assert.ok(c.k > 0 && c.k <= 120);
  if (c.reached) {
    const d = detection(CFTR, buildPanel(CFTR, c.k, 'maximin', OPT), OPT);
    assert.ok(Math.min(...MAIN_POPS.map((p) => d[p])) >= 0.8 - 1e-9);
  }
});

test('births arithmetic is consistent', () => {
  const mix = normaliseMix({ nfe: 50, afr: 25, amr: 25 });
  assert.ok(Math.abs(Object.values(mix).reduce((a, b) => a + b, 0) - 1) < 1e-12);
  const b = births(CFTR, acmg23, mix, OPT);
  assert.ok(b.per100k > 0);
  assert.ok(b.missed100k >= 0 && b.missed100k < b.per100k);
  const none = births(CFTR, [], mix, OPT);
  assert.ok(Math.abs(none.missed100k - none.per100k) < 1e-9);
});

test('next best variant helps the worst-served group', () => {
  const nb = nextBest(CFTR, ['c.1521_1523del'], OPT, 5);
  assert.ok(MAIN_POPS.includes(nb.worst));
  assert.ok(nb.rows.length === 5);
  assert.ok(nb.rows[0].gainWorst >= nb.rows[4].gainWorst);
});

test('panel parsing accepts HGVSc, protein, gnomAD id and legacy CF names', () => {
  const { matched, unmatched } = parsePanel(
    'F508del, c.1624G>T\np.Gly551Asp\n7-117642566-G-A\nnot-a-variant',
    CFTR, panels.legacy.CFTR
  );
  assert.deepEqual(matched.map((v) => v.c).sort(), ['c.1521_1523del', 'c.1624G>T', 'c.1652G>A', 'c.3846G>A'].sort());
  assert.deepEqual(unmatched, ['not-a-variant']);
});

test('share links round-trip', () => {
  const code = encodePanel(CFTR, acmg23.filter((c) => CFTR.variants.some((v) => v.c === c)));
  const back = decodePanel(code, CFTR);
  assert.equal(back.length, acmg23.length - 1); // the deep-intronic variant is not in gnomAD
  assert.deepEqual(decodePanel('HBB:1.2', CFTR), []);
});

test('every preset variant exists in its gene file, except documented absences', () => {
  for (const [g, list] of Object.entries(panels.presets)) {
    const gene = load(g);
    const have = new Set(gene.variants.map((v) => v.c));
    for (const p of list) {
      for (const c of p.variants) {
        if (c === 'c.3717+12191C>T') continue; // deep intronic, absent from gnomAD exome+genome P/LP set
        assert.ok(have.has(c), `${g} ${p.id} ${c}`);
      }
    }
  }
});
