const BASE = import.meta.env.BASE_URL || '/';
const cache = new Map();

async function get(path) {
  if (!cache.has(path)) {
    cache.set(path, fetch(`${BASE}data/${path}`).then((r) => {
      if (!r.ok) throw new Error(`Could not load ${path} (${r.status})`);
      return r.json();
    }));
  }
  return cache.get(path);
}

export const loadIndex = () => get('index.json');
export const loadPanels = () => get('panels.json');
export const loadGene = (g) => get(`${g}.json`);

export async function loadAll(genes) {
  return Object.fromEntries(await Promise.all(genes.map(async (g) => [g, await loadGene(g)])));
}
