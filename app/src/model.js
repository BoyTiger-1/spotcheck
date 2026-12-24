// Spotcheck — panel detection model.
// Pure functions, no DOM, no dependencies. Shared by the UI and by the unit tests.

export const POPS = [
  { id: 'afr', label: 'African / African-American', short: 'African' },
  { id: 'amr', label: 'Admixed American', short: 'Admixed American' },
  { id: 'asj', label: 'Ashkenazi Jewish', short: 'Ashkenazi' },
  { id: 'eas', label: 'East Asian', short: 'East Asian' },
  { id: 'fin', label: 'European (Finnish)', short: 'Finnish' },
  { id: 'mid', label: 'Middle Eastern', short: 'Middle Eastern' },
  { id: 'nfe', label: 'European (non-Finnish)', short: 'European' },
  { id: 'sas', label: 'South Asian', short: 'South Asian' },
  { id: 'ami', label: 'Amish', short: 'Amish' },
  { id: 'remaining', label: 'Remaining', short: 'Remaining' }
];

// Groups small enough in gnomAD that panel arithmetic on them is noise, or not a
// population anyone designs a screening panel around. Off by default, selectable.
export const MINOR_POPS = ['ami', 'remaining'];
export const MAIN_POPS = POPS.filter((p) => !MINOR_POPS.includes(p.id)).map((p) => p.id);

export const DEFAULT_OPTIONS = { vvcc: false, minStars: 1, pops: MAIN_POPS };

/** Is this variant counted in the disease allele pool under these options? */
export function inPool(v, opt = DEFAULT_OPTIONS) {
  if (v.fl === 'tract') return false; // never a disease allele on its own
  if (v.fl === 'vvcc' && !opt.vvcc) return false;
  if ((v.st ?? 0) < (opt.minStars ?? 0)) return false;
  return true;
}

/** Variants of a gene that make up the modelled disease allele pool. */
export function poolVariants(gene, opt = DEFAULT_OPTIONS) {
  return gene.variants.filter((v) => inPool(v, opt));
}

/**
 * Summed pathogenic allele frequency per ancestry group: q_p.
 * Under Hardy-Weinberg this is the per-allele chance of drawing a disease allele.
 */
export function pool(gene, opt = DEFAULT_OPTIONS) {
  const out = {};
  const vs = poolVariants(gene, opt);
  for (const p of opt.pops ?? MAIN_POPS) {
    let s = 0;
    for (const v of vs) s += v.af[p] ?? 0;
    out[p] = s;
  }
  return out;
}

/**
 * Allele detection d_p: of all disease alleles carried by group p, the share the
 * panel can see. Panel is a Set/array of HGVSc strings.
 */
export function detection(gene, panel, opt = DEFAULT_OPTIONS) {
  const set = panel instanceof Set ? panel : new Set(panel);
  const q = pool(gene, opt);
  const out = {};
  const vs = poolVariants(gene, opt).filter((v) => set.has(v.c));
  for (const p of opt.pops ?? MAIN_POPS) {
    let s = 0;
    for (const v of vs) s += v.af[p] ?? 0;
    out[p] = q[p] > 0 ? s / q[p] : 0;
  }
  return out;
}

/**
 * What a detection rate means for a newborn who actually has the condition.
 * Two independent disease alleles (one per parent), random mating inside the group.
 */
export function outcomes(d) {
  return { carrier: d, atLeastOne: 1 - (1 - d) * (1 - d), both: d * d, none: (1 - d) * (1 - d) };
}

/** Carrier frequency 2q(1-q) and affected birth rate q^2 for each group. */
export function epidemiology(gene, opt = DEFAULT_OPTIONS) {
  const q = pool(gene, opt);
  const out = {};
  for (const p of Object.keys(q)) {
    out[p] = { q: q[p], carrier: 2 * q[p] * (1 - q[p]), affected: q[p] * q[p] };
  }
  return out;
}

/**
 * Expected affected births per 100,000 and how many a panel would miss entirely
 * (zero alleles seen), for a user-supplied ancestry mix (weights summing to 1).
 */
export function births(gene, panel, mix, opt = DEFAULT_OPTIONS) {
  const epi = epidemiology(gene, opt);
  const d = detection(gene, panel, opt);
  let affected = 0, missed = 0, oneOnly = 0;
  const rows = [];
  for (const p of Object.keys(epi)) {
    const w = mix[p] ?? 0;
    const a = epi[p].affected * w;
    const o = outcomes(d[p] ?? 0);
    affected += a;
    missed += a * o.none;
    oneOnly += a * (o.atLeastOne - o.both);
    rows.push({ pop: p, weight: w, affected: a * 1e5, missed: a * o.none * 1e5, d: d[p] ?? 0 });
  }
  return { per100k: affected * 1e5, missed100k: missed * 1e5, oneOnly100k: oneOnly * 1e5, rows };
}

const EPS = 1e-9;

function scoreOf(d, pops, objective, weights) {
  if (objective === 'frequency') {
    let s = 0;
    for (const p of pops) s += (weights?.[p] ?? 1) * d[p];
    return s;
  }
  if (objective === 'fair') {
    // proportional fairness (Nash welfare): sum of logs lifts the worst group
    let s = 0;
    for (const p of pops) s += Math.log(EPS + d[p]);
    return s;
  }
  let m = Infinity;
  for (const p of pops) m = Math.min(m, d[p]);
  return m;
}

/**
 * Build a panel of k variants.
 *   'frequency' — the way panels have historically grown: commonest alleles first,
 *                 pooled across everyone (optionally weighted by a population mix).
 *   'maximin'   — maximise the detection rate of the worst-served ancestry group,
 *                 breaking ties by proportional fairness, then by total detection.
 *   'fair'      — maximise proportional fairness (Nash welfare) across groups.
 * Greedy over a submodular-shaped objective, then bounded local swaps for maximin.
 */
export function buildPanel(gene, k, objective = 'maximin', opt = DEFAULT_OPTIONS, weights = null) {
  const pops = opt.pops ?? MAIN_POPS;
  const vs = poolVariants(gene, opt);
  const q = pool(gene, opt);
  const chosen = [];
  const num = Object.fromEntries(pops.map((p) => [p, 0]));
  const used = new Set();
  const dOf = (extra) => {
    const d = {};
    for (const p of pops) d[p] = q[p] > 0 ? (num[p] + (extra ? extra.af[p] ?? 0 : 0)) / q[p] : 0;
    return d;
  };
  const target = Math.min(k, vs.length);
  for (let i = 0; i < target; i++) {
    let best = null, bestKey = null;
    for (const v of vs) {
      if (used.has(v.c)) continue;
      const d = dOf(v);
      const key = [scoreOf(d, pops, objective, weights), scoreOf(d, pops, 'fair'), scoreOf(d, pops, 'frequency', weights)];
      if (!bestKey || key[0] > bestKey[0] + 1e-12 ||
         (Math.abs(key[0] - bestKey[0]) <= 1e-12 && (key[1] > bestKey[1] + 1e-12 ||
         (Math.abs(key[1] - bestKey[1]) <= 1e-12 && key[2] > bestKey[2])))) { best = v; bestKey = key; }
    }
    if (!best) break;
    used.add(best.c);
    chosen.push(best.c);
    for (const p of pops) num[p] += best.af[p] ?? 0;
  }
  if (objective === 'maximin' || objective === 'fair') localSwap(chosen, used, vs, q, pops, objective, num, weights);
  return chosen;
}

function localSwap(chosen, used, vs, q, pops, objective, num, weights, rounds = 2) {
  const score = () => {
    const d = {};
    for (const p of pops) d[p] = q[p] > 0 ? num[p] / q[p] : 0;
    return [scoreOf(d, pops, objective, weights), scoreOf(d, pops, 'fair')];
  };
  const better = (a, b) => a[0] > b[0] + 1e-12 || (Math.abs(a[0] - b[0]) <= 1e-12 && a[1] > b[1] + 1e-12);
  for (let r = 0; r < rounds; r++) {
    let improved = false;
    for (let i = 0; i < chosen.length; i++) {
      const outV = vs.find((v) => v.c === chosen[i]);
      if (!outV) continue;
      const base = score();
      for (const p of pops) num[p] -= outV.af[p] ?? 0;
      let bestIn = null, bestScore = base;
      for (const v of vs) {
        if (used.has(v.c)) continue;
        for (const p of pops) num[p] += v.af[p] ?? 0;
        const s = score();
        if (better(s, bestScore)) { bestScore = s; bestIn = v; }
        for (const p of pops) num[p] -= v.af[p] ?? 0;
      }
      if (bestIn) {
        used.delete(outV.c); used.add(bestIn.c); chosen[i] = bestIn.c;
        for (const p of pops) num[p] += bestIn.af[p] ?? 0;
        improved = true;
      } else {
        for (const p of pops) num[p] += outV.af[p] ?? 0;
      }
    }
    if (!improved) break;
  }
}

/** Detection as a function of panel size, for two ways of growing a panel. */
export function frontier(gene, kmax, objective, opt = DEFAULT_OPTIONS, weights = null) {
  const pops = opt.pops ?? MAIN_POPS;
  const panel = buildPanel(gene, kmax, objective, opt, weights);
  const q = pool(gene, opt);
  const byC = new Map(poolVariants(gene, opt).map((v) => [v.c, v]));
  const num = Object.fromEntries(pops.map((p) => [p, 0]));
  const out = [];
  panel.forEach((c, i) => {
    const v = byC.get(c);
    for (const p of pops) num[p] += v.af[p] ?? 0;
    const d = {};
    for (const p of pops) d[p] = q[p] > 0 ? num[p] / q[p] : 0;
    let min = Infinity, max = -Infinity, sum = 0;
    for (const p of pops) { min = Math.min(min, d[p]); max = Math.max(max, d[p]); sum += d[p]; }
    out.push({ k: i + 1, variant: c, d, min, max, mean: sum / pops.length, gap: max - min });
  });
  return out;
}

/** Smallest panel this method can find that gets every group to `target` allele detection. */
export function costOfEquity(gene, target, objective = 'maximin', opt = DEFAULT_OPTIONS, kmax = 120) {
  const f = frontier(gene, Math.min(kmax, poolVariants(gene, opt).length), objective, opt);
  const hit = f.find((r) => r.min >= target);
  return hit ? { k: hit.k, reached: true, min: hit.min } : { k: f.length, reached: false, min: f.length ? f[f.length - 1].min : 0 };
}

/** Rank variants by how much they would add to the worst-served group right now. */
export function nextBest(gene, panel, opt = DEFAULT_OPTIONS, n = 8) {
  const pops = opt.pops ?? MAIN_POPS;
  const set = panel instanceof Set ? panel : new Set(panel);
  const q = pool(gene, opt);
  const d = detection(gene, set, opt);
  let worst = pops[0];
  for (const p of pops) if (d[p] < d[worst]) worst = p;
  const rows = poolVariants(gene, opt)
    .filter((v) => !set.has(v.c))
    .map((v) => ({ v, gainWorst: q[worst] > 0 ? (v.af[worst] ?? 0) / q[worst] : 0,
      gainAll: pops.reduce((s, p) => s + (q[p] > 0 ? (v.af[p] ?? 0) / q[p] : 0), 0) / pops.length }))
    .sort((a, b) => b.gainWorst - a.gainWorst || b.gainAll - a.gainAll)
    .slice(0, n);
  return { worst, rows };
}

/** Normalise a free-text ancestry mix (percentages) to weights that sum to 1. */
export function normaliseMix(mix) {
  const total = Object.values(mix).reduce((s, x) => s + (Number(x) || 0), 0);
  if (!total) return Object.fromEntries(Object.keys(mix).map((k) => [k, 0]));
  return Object.fromEntries(Object.entries(mix).map(([k, v]) => [k, (Number(v) || 0) / total]));
}

/**
 * Read a user's own panel. Accepts HGVSc (c.1521_1523del), gnomAD ids
 * (7-117559590-ATCT-A), protein changes (p.Phe508del) and legacy CF names
 * (F508del, G542X). Everything happens in the browser; nothing is uploaded.
 */
export function parsePanel(text, gene, legacy = {}) {
  const byC = new Map(), byV = new Map(), byP = new Map();
  for (const v of gene.variants) {
    byC.set(v.c.toLowerCase(), v);
    byV.set(v.v.toLowerCase(), v);
    if (v.p) byP.set(v.p.toLowerCase(), v);
  }
  const legacyMap = new Map(Object.entries(legacy).map(([k, c]) => [k.toLowerCase(), c]));
  const matched = [], unmatched = [];
  const seen = new Set();
  const body = String(text).split('\n').filter((l) => !/^\s*#/.test(l)).join('\n');
  for (let tok of body.split(/[\n,;\t]+/)) {
    tok = tok.trim().replace(/^["']|["']$/g, '');
    if (!tok || /^(variant|hgvs|name|panel|#)/i.test(tok)) continue;
    const k = tok.toLowerCase().replace(/\s+/g, '');
    let v = byC.get(k) || byV.get(k) || byP.get(k);
    if (!v && legacyMap.has(k)) v = byC.get(String(legacyMap.get(k)).toLowerCase());
    if (!v && /^p\./.test(k)) v = byP.get(k.replace('ter', '*'));
    if (v) { if (!seen.has(v.c)) { seen.add(v.c); matched.push(v); } }
    else unmatched.push(tok);
  }
  return { matched, unmatched };
}

/** Compact share string for a panel: gene + variant indices into the gene file. */
export function encodePanel(gene, panel) {
  const idx = new Map(gene.variants.map((v, i) => [v.c, i]));
  const ids = [...panel].map((c) => idx.get(c)).filter((i) => i != null).sort((a, b) => a - b);
  return `${gene.gene}:${ids.join('.')}`;
}

export function decodePanel(str, gene) {
  const [g, list] = String(str).split(':');
  if (g !== gene.gene || !list) return [];
  return list.split('.').map((i) => gene.variants[Number(i)]).filter(Boolean).map((v) => v.c);
}
