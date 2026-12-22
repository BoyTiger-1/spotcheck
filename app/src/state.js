import { MAIN_POPS, decodePanel, encodePanel } from './model.js';

const KEY = 'spotcheck.v1';

const defaults = () => ({
  gene: 'CFTR',
  panel: [],
  opt: { vvcc: false, minStars: 1, pops: [...MAIN_POPS] },
  mix: { nfe: 50, afr: 14, amr: 19, eas: 6, sas: 6, asj: 2, mid: 2, fin: 1 },
  saved: []
});

function load() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || '{}');
    const d = defaults();
    return { ...d, ...raw, opt: { ...d.opt, ...(raw.opt || {}) }, mix: { ...d.mix, ...(raw.mix || {}) } };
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
    localStorage.setItem(KEY, JSON.stringify({ gene: state.gene, panel: state.panel, opt: state.opt, mix: state.mix, saved: state.saved }));
  } catch { /* private mode: the app still works, it just will not remember */ }
}

export function setPanel(list) { update({ panel: [...new Set(list)] }); }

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
