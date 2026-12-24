// A whole birth cohort in the air: one stork for a fixed number of babies, one
// lane per ancestry group. A stork with no bundle is a screen that finds nothing.
import { h, num, popLabel } from './ui.js';
import { bird, skyKey } from './sky.js';

const STEPS = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000];
/** One stork should stand for a round number, and the flock should stay countable. */
export function perStorkFor(total, max = 64) {
  for (const s of STEPS) if (total / s <= max) return s;
  return Math.ceil(total / max);
}

export function flock({ rows, total, missed, cap = 60, unit = 'a year', per: fixed }) {
  const per = fixed || perStorkFor(total, cap);
  const groups = rows
    .map((r) => {
      const n = Math.round(r.affected / per);
      // a stork flies empty only once half a child is really missed, so the
      // picture never overstates a group's loss
      const m = Math.min(n, r.missed >= 0.5 ? Math.max(1, Math.round(r.missed / per)) : 0);
      return { ...r, n, m };
    })
    .filter((r) => r.n > 0);
  const wrap = h('div.flock', { role: 'img',
    'aria-label': `${num(total, 1)} babies ${unit} with this condition, ${num(missed, 1)} of them with a screen that finds nothing; one stork stands for ${per} ${per === 1 ? 'baby' : 'babies'}` });
  for (const g of groups) {
    const birds = h('div.flock-birds');
    for (let i = 0; i < g.n; i++) {
      const b = bird(i < g.n - g.m);
      b.classList.add('stork');
      if (i >= g.n - g.m) b.dataset.miss = '';
      birds.append(b);
    }
    wrap.append(h('div.flock-group', {},
      h('div.flock-label', {},
        h('p.flock-name', {}, popLabel(g.pop)),
        h('p.flock-count', {},
          h('b', {}, g.missed >= 0.5 ? `${num(g.missed, 1)} missed` : g.missed > 0.02 ? 'under half a baby missed' : 'none missed'),
          ` of ${num(g.affected, 1)}`)),
      birds));
  }
  const dropped = rows.length - groups.length;
  if (!groups.length) wrap.append(h('p.meta', { style: { padding: '18px' } }, 'Fewer than one baby in this cohort: set a larger number of births above to see the flight.'));
  return h('div', {}, wrap,
    skyKey(`One stork: ${per} ${per === 1 ? 'baby' : 'babies'} ${unit}`),
    dropped > 0 ? h('p.meta', { style: { marginTop: '4px' } }, `${dropped} ${dropped === 1 ? 'group has' : 'groups have'} fewer than ${per} expected ${unit}; every group is in the table.`) : null);
}
