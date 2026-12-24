import { MAIN_POPS, decodePanel, encodePanel } from './model.js';

const KEY = 'spotcheck.v1';

const defaults = () => ({
  gene: 'CFTR',
  panels: {},
  panel: [],
  opt: { vvcc: false, minStars: 1, pops: [...MAIN_POPS] },
  mix: { nfe: 50, afr: 14, amr: 19, eas: 6, sas: 6, asj: 2, mid: 2, fin: 1 },
  saved: [],
  // who is using this: filled in by the three questions, shown on the edition
  programme: { name: '', kind: '', births: 50000, floor: 0.8, setUp: false },
  journal: [],
  compare: []
});

function load() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || '{}');
    const d = defaults();
    const st = { ...d, ...raw, opt: { ...d.opt, ...(raw.opt || {}) }, mix: { ...d.mix, ...(raw.mix || {}) },
      panels: { ...(raw.panels || {}) }, programme: { ...d.programme, ...(raw.programme || {}) },
      journal: Array.isArray(raw.journal) ? raw.journal : [], compare: Array.isArray(raw.compare) ? raw.compare : [] };
    st.panel = st.panels[st.gene] || st.panel || [];
    return st;
  } catch { return defaults(); }
}

export const state = load();
const subs = new Set();

export function subscribe(fn) { subs.add(fn); return () => subs.delete(fn); }

export function update(patch, { persist = true, quiet = false } = {}) {
  Object.assign(state, patch);
  if (persist) save();
  if (!quiet) subs.forEach((fn) => fn(state));
}

export function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify({ gene: state.gene, panel: state.panel, panels: state.panels,
      opt: state.opt, mix: state.mix, saved: state.saved, programme: state.programme,
      journal: state.journal.slice(0, 60), compare: state.compare }));
  } catch { /* private mode: the app still works, it just will not remember */ }
}

/** Panels are kept per gene, so switching gene and back keeps your work. */
export function setPanel(list, gene = state.gene) {
  const panel = [...new Set(list)];
  state.panels[gene] = panel;
  update({ panel: gene === state.gene ? panel : state.panel, panels: state.panels });
}

export function panelFor(gene) { return state.panels[gene] || []; }

export function useGene(gene) {
  state.gene = gene;
  update({ gene, panel: state.panels[gene] || [] });
}

export function togglePanelVariant(c) {
  const s = new Set(state.panel);
  s.has(c) ? s.delete(c) : s.add(c);
  setPanel([...s]);
}

export function savePanel(name, gene) {
  const entry = {
    id: Math.random().toString(36).slice(2, 9),
    name, gene: gene.gene, size: state.panel.length,
    code: encodePanel(gene, state.panel), when: new Date().toISOString(), opt: { ...state.opt }
  };
  update({ saved: [entry, ...state.saved].slice(0, 40) });
  return entry;
}

/** A short record of what was done, so a returning user can pick the thread up. */
export function note(what, where = '') {
  const last = state.journal[0];
  if (last && last.what === what && Date.now() - new Date(last.when).getTime() < 60000) return;
  update({ journal: [{ what, where, when: new Date().toISOString() }, ...state.journal].slice(0, 60) }, { quiet: true });
}

export function setProgramme(patch) { update({ programme: { ...state.programme, ...patch } }); }

export function renameSaved(id, name) {
  update({ saved: state.saved.map((s) => (s.id === id ? { ...s, name } : s)) });
}

/** Up to two panels pinned for the side-by-side page. */
export function pinCompare(entry) {
  const list = [entry, ...state.compare.filter((c) => c.id !== entry.id)].slice(0, 2);
  update({ compare: list });
  return list;
}
export function unpinCompare(id) { update({ compare: state.compare.filter((c) => c.id !== id) }); }

export function deleteSaved(id) { update({ saved: state.saved.filter((s) => s.id !== id) }); }

export function shareURL(gene) {
  const u = new URL(location.href);
  u.hash = `#/lab?g=${gene.gene}&p=${encodeURIComponent(encodePanel(gene, state.panel))}&v=${state.opt.vvcc ? 1 : 0}`;
  return u.toString();
}

export function applyShared(params, gene) {
  if (params.get('v')) state.opt.vvcc = params.get('v') === '1';
  const p = params.get('p');
  if (p) {
    const list = decodePanel(p, gene);
    if (list.length) { update({ panel: list }, { quiet: true }); return true; }
  }
  return false;
}
