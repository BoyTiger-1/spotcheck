// The sky: storks in formation. A stork with a bundle is a baby whose screen
// finds at least one variant; a stork without one is a screen that finds
// nothing. It never means a baby lost, and the key on every page says so.
import { h, inText, popLabel, popShort } from './ui.js';
import { art } from './paper.js';

// Absolute URLs: a relative url() inside a custom property would resolve
// against the built stylesheet's folder and 404 in a sub-folder build.
const abs = (name) => `url("${new URL(art(name), location.href).href}")`;
export function installArt() {
  const s = document.documentElement.style;
  ['fly0', 'fly1', 'fly2', 'fly3'].forEach((n, i) => s.setProperty(`--w${i}`, abs(n)));
  s.setProperty('--parcel', abs('parcel'));
}
installArt();

/** The chance that a baby who has the disease gets a screen that finds nothing. */
export const blind = (d) => (1 - d) * (1 - d);
/** Out of ten affected babies in one group, how many screens find nothing. */
export const emptyOfTen = (d) => Math.round(10 * blind(d));
/** The same figure as words, never rounding a real gap down to nothing. */
export const tenWords = (d) => {
  const x = 10 * blind(d);
  return x >= 0.5 ? String(Math.round(x)) : x >= 0.05 ? '<1' : '0';
};

export const bird = (carries, style) => h('span.bird', { 'data-carry': carries ? '' : null, style },
  h('i.parcel'), h('i.gap'));

// two staggered rows on a wide sky, four short ones on a phone
const WIDE = [[1, 6], [18.4, 0], [35.8, 5], [53.2, 1], [70.6, 6], [10, 43], [27.4, 38], [44.8, 43], [62.2, 39], [79.6, 43]];
const TALL = [[1, 2], [34, 0], [66, 3], [17, 25], [50, 27], [1, 50], [34, 48], [66, 51], [17, 74], [50, 75]];

/** Ten storks for one ancestry group. set() changes who carries, in flight. */
export class Flight {
  constructor({ small = false } = {}) {
    this.birds = WIDE.map(([x, y], k) => {
      const b = bird(true, { '--x': x, '--y': y, '--mx': TALL[k][0], '--my': TALL[k][1],
        '--f': `${-((k * 0.37) % 1.3).toFixed(2)}s`, '--b': `${-(k * 1.3).toFixed(1)}s`, '--t': `${(0.07 * k).toFixed(2)}s` });
      b.classList.add('flying');
      return b;
    });
    this.el = h(small ? 'div.flight.small' : 'div.flight', { role: 'img' }, this.birds);
  }

  set(pop, d, disease = 'the condition') {
    const empty = emptyOfTen(d);
    this.birds.forEach((b, k) => b.toggleAttribute('data-carry', k < 10 - empty));
    if (this.pop && this.pop !== pop) {
      this.el.classList.remove('arrive');
      void this.el.offsetWidth;
      this.el.classList.add('arrive');
    }
    this.pop = pop;
    this.el.setAttribute('aria-label',
      `Ten storks for ten babies born with ${inText(disease)} in the ${popLabel(pop)} group. ${tenWords(d)} of the ten fly without a bundle: their screen finds nothing.`);
  }
}

/** A smaller flight for the coloured opening of a page, with its own caption. */
export function ledeFlight() {
  const f = new Flight({ small: true });
  const cap = h('p.flight-cap', {});
  return {
    el: h('div.lede-flight', {}, f.el, cap),
    set(pop, d, disease, line) {
      f.set(pop, d, disease);
      cap.replaceChildren(h('b', {}, `${tenWords(d)} in 10`), line ? ` screens find nothing: ${line}.` : ` screens find nothing in the worst-served group, ${popLabel(pop)}.`);
    }
  };
}

/** One small lane per group: a count, ten small storks, and a way to look closer. */
export function lanes(onPick) {
  const el = h('div.lanes', { role: 'group', 'aria-label': 'Ancestry groups: choose whose flight to look at' });
  const map = new Map();
  return { el, set(pops, d, current) {
    for (const p of pops) {
      if (!map.has(p)) {
        const n = h('b.lane-n');
        const birds = Array.from({ length: 10 }, () => bird(true));
        const b = h('button.lane', { type: 'button', onclick: () => onPick(p) },
          h('span.lane-name', {}, popShort(p)), h('span.lane-count', {}, n, ' in 10'), h('span.lane-birds', { 'aria-hidden': 'true' }, birds));
        map.set(p, { b, n, birds });
        el.append(b);
      }
      const l = map.get(p), empty = emptyOfTen(d[p] ?? 0);
      l.n.textContent = tenWords(d[p] ?? 0);
      l.birds.forEach((x, k) => x.toggleAttribute('data-carry', k < 10 - empty));
      l.b.setAttribute('aria-pressed', String(p === current));
      l.b.setAttribute('aria-label', `${popLabel(p)}: ${tenWords(d[p] ?? 0)} in 10 screens find nothing`);
    }
  } };
}

export const skyKey = (scale) => h('p.sky-key', {},
  h('span', {}, bird(true), 'With a bundle: the screen finds a variant'),
  h('span', {}, bird(false), 'No bundle: the screen finds nothing. It does not mean a baby lost'),
  scale ? h('span', {}, scale) : null);
