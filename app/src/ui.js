// Small DOM helpers and the chart pieces. Everything draws in SVG so it stays
// crisp in print and readable by keyboard.
import { POPS, outcomes } from './model.js';

export function h(tag, attrs = {}, ...kids) {
  const [name, ...cls] = tag.split('.');
  const el = document.createElement(name || 'div');
  if (cls.length) el.className = cls.join(' ');
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className += ' ' + v;
    else if (k === 'html') el.innerHTML = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'style' && typeof v === 'object') {
      for (const [sk, sv] of Object.entries(v)) sk.startsWith('--') ? el.style.setProperty(sk, sv) : (el.style[sk] = sv);
    }
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat(3)) {
    if (kid == null || kid === false) continue;
    el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  }
  return el;
}

const NS = 'http://www.w3.org/2000/svg';
export function s(tag, attrs = {}, ...kids) {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2).toLowerCase(), v);
    else el.setAttribute(k, v);
  }
  for (const kid of kids.flat(3)) {
    if (kid == null || kid === false) continue;
    el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  }
  return el;
}

export const pct = (x, dp = 0) => `${(100 * x).toFixed(dp)}%`;
export const popLabel = (id) => POPS.find((p) => p.id === id)?.label ?? id;
export const popShort = (id) => POPS.find((p) => p.id === id)?.short ?? id;
export const num = (x, dp = 0) => x.toLocaleString('en-US', { maximumFractionDigits: dp, minimumFractionDigits: dp });

export function toast(msg) {
  const t = h('div.toast', { role: 'status' }, msg);
  document.body.append(t);
  setTimeout(() => t.remove(), 2600);
}

export function download(name, text, type = 'text/csv') {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = h('a', { href: url, download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * The core read-out: one row per ancestry group, bar = share of that group's
 * disease alleles the panel can see, with the worst group called out.
 */
export function detectionChart(d, pops, { mode = 'allele', compare = null, compareName = '', height = 30 } = {}) {
  const value = (x) => (mode === 'newborn' ? outcomes(x).atLeastOne : mode === 'both' ? outcomes(x).both : x);
  const rows = pops.map((p) => ({ p, v: value(d[p] ?? 0), c: compare ? value(compare[p] ?? 0) : null }));
  const worst = rows.reduce((a, b) => (b.v < a.v ? b : a), rows[0]);
  const best = rows.reduce((a, b) => (b.v > a.v ? b : a), rows[0]);
  const wrap = h('div.detbars');
  for (const r of rows) {
    const bar = h('div.detbar', { style: { '--v': `${Math.max(0, Math.min(1, r.v)) * 100}%`, height: `${height}px` } },
      h('div.detbar-fill'),
      r.c != null ? h('div.detbar-mark', { style: { left: `${Math.max(0, Math.min(1, r.c)) * 100}%` }, title: `${compareName}: ${pct(r.c)}` }) : null
    );
    wrap.append(h('div.detrow', { 'data-worst': r.p === worst.p && rows.length > 1 ? '' : null },
      h('div.detrow-label', {}, popShort(r.p)),
      bar,
      h('div.detrow-val', {}, pct(r.v))
    ));
  }
  wrap.append(h('p.meta.detgap', {},
    `worst-served ${popShort(worst.p)} ${pct(worst.v)} · best-served ${popShort(best.p)} ${pct(best.v)} · gap ${(100 * (best.v - worst.v)).toFixed(0)} points`));
  return wrap;
}

/** Line chart with crosshair, used for the panel-size frontier. */
export function lineChart({ series, xLabel, yLabel, width = 900, height = 340, xMax, yMax = 1, onHover, markers = [] }) {
  // On a phone there is no room for labels beside the lines: go taller and use a legend.
  const compact = (window.innerWidth || 1440) < 820;
  if (compact) { width = 480; height = 440; }
  const m = compact ? { l: 42, r: 16, t: 18, b: 32 } : { l: 48, r: 168, t: 18, b: 34 };
  const W = width, H = height;
  const x = (k) => m.l + ((k - 1) / Math.max(1, xMax - 1)) * (W - m.l - m.r);
  const y = (v) => H - m.b - (v / yMax) * (H - m.t - m.b);
  const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'chart', role: 'img', 'aria-label': `${yLabel} against ${xLabel}` });
  for (let i = 0; i <= 5; i++) {
    const v = (yMax * i) / 5;
    svg.append(s('line', { x1: m.l, x2: W - m.r, y1: y(v), y2: y(v), stroke: 'rgba(233,238,242,0.08)' }));
    svg.append(s('text', { x: m.l - 8, y: y(v) + 4, 'text-anchor': 'end', class: 'axis' }, `${Math.round(v * 100)}%`));
  }
  const ticks = xMax <= 25 ? 5 : 6;
  for (let i = 0; i <= ticks; i++) {
    const k = Math.max(1, Math.round((xMax * i) / ticks));
    svg.append(s('text', { x: x(k), y: H - 10, 'text-anchor': 'middle', class: 'axis' }, k));
  }
  for (const mk of markers) {
    svg.append(s('line', { x1: x(mk.k), x2: x(mk.k), y1: m.t, y2: H - m.b, stroke: 'rgba(233,238,242,0.3)', 'stroke-dasharray': '3 4' }));
    svg.append(s('text', { x: x(mk.k) + 6, y: H - m.b - 8, class: 'axis' }, mk.label));
  }
  // series labels sit outside the plot, pushed apart so they never overlap
  const ends = series.map((se, i) => ({ i, y: y(se.points[se.points.length - 1]?.v ?? 0) })).sort((a, b) => a.y - b.y);
  for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 17) ends[i].y = ends[i - 1].y + 17;
  series.forEach((se, i) => {
    const dStr = se.points.map((p, j) => `${j ? 'L' : 'M'}${x(p.k).toFixed(1)},${y(p.v).toFixed(1)}`).join(' ');
    svg.append(s('path', { d: dStr, fill: 'none', stroke: se.color, 'stroke-width': 2, 'stroke-dasharray': se.dash || null }));
    const last = se.points[se.points.length - 1];
    const ly = ends.find((e) => e.i === i).y;
    if (last && !compact) {
      svg.append(s('line', { x1: x(last.k), y1: y(last.v), x2: W - m.r + 8, y2: ly - 4, stroke: se.color, 'stroke-width': 1, opacity: 0.5 }));
      svg.append(s('text', { x: W - m.r + 12, y: ly, class: 'axis strong', fill: se.color }, se.name));
    }
  });
  const cross = s('line', { y1: m.t, y2: H - m.b, stroke: 'rgba(233,238,242,0.45)', visibility: 'hidden' });
  svg.append(cross);
  svg.addEventListener('pointermove', (e) => {
    const r = svg.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    const k = Math.round(1 + ((px - m.l) / (W - m.l - m.r)) * (xMax - 1));
    if (k < 1 || k > xMax) return;
    cross.setAttribute('x1', x(k)); cross.setAttribute('x2', x(k)); cross.setAttribute('visibility', 'visible');
    onHover?.(k);
  });
  svg.addEventListener('pointerleave', () => { cross.setAttribute('visibility', 'hidden'); onHover?.(null); });
  if (!compact) return svg;
  return h('div', {}, svg,
    h('p.meta.strip-legend', {}, series.map((se) =>
      h('span', {}, h('i.dot', { style: { background: se.color } }), se.name))));
}

/** Toggleable table so every chart has a numbers view. */
export function tableView(headers, rows, { caption } = {}) {
  const wrap = h('details.tableview', {}, h('summary', {}, caption || 'Show the numbers'));
  const t = h('table', {}, h('thead', {}, h('tr', {}, headers.map((x, i) => h(i ? 'th.num' : 'th', {}, x)))),
    h('tbody', {}, rows.map((r) => h('tr', {}, r.map((c, i) => h(i ? 'td.num' : 'td', {}, c))))));
  wrap.append(t);
  return wrap;
}

export function stat(value, label, { tone = '', sub = '' } = {}) {
  return h('div.stat', {}, h('div.stat-v', { 'data-tone': tone || null }, value), h('div.stat-l', {}, label), sub ? h('div.stat-s.meta', {}, sub) : null);
}
