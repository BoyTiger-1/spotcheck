// The flight: one stork for a fixed number of babies a year. A stork that
// carries nothing is a baby whose screen comes back with nothing found.
import { h, num, popLabel } from './ui.js';
import { art } from './paper.js';

const STEPS = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000];
/** One stork should stand for a round number, and the flock should stay countable. */
export function perStorkFor(total, max = 64) {
  for (const s of STEPS) if (total / s <= max) return s;
  return Math.ceil(total / max);
}

export function flock({ rows, total, missed, cap = 88, unit = 'a year', bare = false, per: fixed }) {
  const per = fixed || perStorkFor(total, cap);
  const groups = rows
    .map((r) => {
      const n = Math.round(r.affected / per);
      // a stork flies empty only once half a child is really lost, so the
      // picture never overstates a group's loss
      const m = Math.min(n, r.missed >= 0.5 ? Math.max(1, Math.round(r.missed / per)) : 0);
      return { ...r, n, m };
    })
    .filter((r) => r.n > 0);
  const wrap = h(bare ? 'div.flock.bare' : 'div.flock', { role: 'img', style: { '--sky': `url(${new URL(art('sky'), location.href).href})` },
    'aria-label': `${num(total, 1)} babies ${unit} with this condition, ${num(missed, 1)} of them with a screen that finds nothing; one stork stands for ${per} ${per === 1 ? 'baby' : 'babies'}` });
  for (const g of groups) {
    const birds = h('div.flock-birds');
    for (let i = 0; i < g.n; i++) {
      const miss = i >= g.n - g.m;
      const bird = h('img.stork', { src: art(miss ? 'flyingempty' : 'flying'), alt: '' });
      birds.append(miss ? h('span.stork-wrap', { 'data-miss': '' }, bird) : h('span.stork-wrap', {}, bird));
    }
    wrap.append(h('div.flock-group', {},
      h('div.flock-label', {},
        h('p.flock-name', {}, popLabel(g.pop)),
        h('p.flock-count', {},
          g.missed >= 0.5 ? h('b', {}, `${num(g.missed, 1)} missed`)
            : g.missed > 0.02 ? h('b', {}, 'under half a baby missed')
            : h('b', {}, 'none missed'),
          g.missed >= 0.5 ? ` of ${num(g.affected, 1)}` : ` of ${num(g.affected, 1)}`)),
      birds));
  }
  const dropped = rows.length - groups.length;
  if (!groups.length) wrap.append(h('p.meta', { style: { padding: '18px' } }, 'Fewer than one baby in this cohort: set a larger number of births above to see the flight.'));
  return h('div', {}, wrap, h('p.flock-key', {},
    h('span', {}, h('img.stork.key', { src: art('flying'), alt: '' }), `carrying — the screen finds at least one variant`),
    h('span', {}, h('img.stork.key', { src: art('flyingempty'), alt: '' }), 'empty — the screen finds nothing'),
    h('span', {}, `one stork = ${per} ${per === 1 ? 'baby' : 'babies'} ${unit}`),
    dropped > 0 ? h('span', {}, `${dropped} ${dropped === 1 ? 'group has' : 'groups have'} fewer than ${per} expected ${unit}; they are in the table below`) : null));
}
