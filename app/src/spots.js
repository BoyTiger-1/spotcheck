// The instrument that runs through every page of Spotcheck.
// A field of dried blood spots. Each spot is one disease allele, placed in
// proportion to how often that allele really occurs in that ancestry group
// (gnomAD v4.1.0). A spot is lit when the current panel would find it.

import { POPS, poolVariants } from './model.js';

const label = (id) => POPS.find((p) => p.id === id)?.short ?? id;

/** Deterministic quantile sample: spot i of n gets the variant at quantile (i+0.5)/n. */
function alleleColumn(gene, pop, n, opt) {
  const vs = poolVariants(gene, opt)
    .map((v) => ({ c: v.c, p: v.p, af: v.af[pop] ?? 0 }))
    .filter((v) => v.af > 0)
    .sort((a, b) => b.af - a.af);
  const total = vs.reduce((s, v) => s + v.af, 0);
  const out = [];
  if (!total) return out;
  let cum = 0, j = 0;
  for (let i = 0; i < n; i++) {
    const u = ((i + 0.5) / n) * total;
    while (j < vs.length - 1 && cum + vs[j].af < u) { cum += vs[j].af; j++; }
    out.push(vs[j]);
  }
  return out;
}

export class SpotField {
  constructor(canvas, opts = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.opts = Object.assign({ perPop: 96, cols: 8, gapRatio: 0.52, labels: true, crop: 0 }, opts);
    this.panel = new Set();
    this.hover = null;
    this.t0 = performance.now();
    this.columns = [];
    this._onMove = (e) => this.pointer(e);
    this._onLeave = () => { this.hover = null; this.opts.onHover?.(null); this.draw(); };
    canvas.addEventListener('pointermove', this._onMove);
    canvas.addEventListener('pointerleave', this._onLeave);
  }

  destroy() {
    this.canvas.removeEventListener('pointermove', this._onMove);
    this.canvas.removeEventListener('pointerleave', this._onLeave);
    cancelAnimationFrame(this._raf);
  }

  setData(gene, pops, opt) {
    this.gene = gene;
    this.pops = pops;
    this.opt = opt;
    this.build();
    this.resize();
  }

  /** On a phone, eight columns of spots are unreadable: show the first few. */
  visiblePops() {
    const narrow = (this.canvas.getBoundingClientRect().width || 0) < 760;
    if (!narrow) return this.pops;
    const priority = ['nfe', 'afr', 'amr', 'eas', 'sas', 'asj', 'fin', 'mid', 'ami', 'remaining'];
    const ordered = priority.filter((p) => this.pops.includes(p));
    return (ordered.length ? ordered : this.pops).slice(0, this.opts.narrowPops || 4);
  }

  build() {
    if (!this.gene) return;
    const pops = this.visiblePops();
    const per = pops.length < this.pops.length ? Math.round(this.opts.perPop * 0.6) : this.opts.perPop;
    this.hidden = this.pops.length - pops.length;
    this.columns = pops.map((p) => ({ pop: p, alleles: alleleColumn(this.gene, p, per, this.opt) }));
    this.perPopNow = per;
  }

  setPanel(panel, animate = true) {
    const next = panel instanceof Set ? panel : new Set(panel);
    if (animate && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      this.prev = this.panel;
      this.t0 = performance.now();
      this.panel = next;
      this.animate();
    } else {
      this.panel = next;
      this.draw();
    }
  }

  animate() {
    cancelAnimationFrame(this._raf);
    const step = () => {
      const t = Math.min(1, (performance.now() - this.t0) / 620);
      this.draw(t);
      if (t < 1) this._raf = requestAnimationFrame(step);
    };
    this._raf = requestAnimationFrame(step);
  }

  resize() {
    const r = this.canvas.getBoundingClientRect();
    const narrowNow = r.width < 760;
    if (this._narrow !== narrowNow) { this._narrow = narrowNow; this.build(); }
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.w = r.width; this.h = r.height;
    this.canvas.width = Math.round(r.width * dpr);
    this.canvas.height = Math.round(r.height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.layout();
    this.draw();
  }

  layout() {
    const n = this.columns.length;
    if (!n || !this.w) return;
    const { gapRatio, labels, crop } = this.opts;
    const cols = this.columns.length < this.pops.length ? Math.max(4, Math.round(this.opts.cols * 0.7)) : this.opts.cols;
    const blockW = (this.w + crop * 2) / n;
    const pad = blockW * 0.06;
    const inner = blockW - pad * 2;
    const rows = Math.ceil((this.perPopNow || this.opts.perPop) / cols);
    const top = labels ? 34 : 8;
    // fit to the shorter of the two axes so no half-row is ever clipped
    const rW = inner / (cols + (cols - 1) * gapRatio) / 2;
    const rH = Math.max(1, (this.h - top - 6)) / (rows * 2 * (1 + gapRatio));
    const r = Math.min(rW, rH);
    const step = r * 2 * (1 + gapRatio);
    const gridH = rows * step;
    const offsetY = Math.max(top, top + (this.h - top - gridH) * 0.5);
    this.geom = { blockW, pad, r, step, rows, offsetY, crop };
    for (let i = 0; i < n; i++) {
      const c = this.columns[i];
      c.x = i * blockW + pad - crop;
      const indent = Math.max(0, (inner - (cols * step - step + r * 2)) / 2);
      c.points = c.alleles.map((a, k) => ({
        a,
        x: c.x + indent + r + (k % cols) * step,
        y: offsetY + r + Math.floor(k / cols) * step
      }));
    }
  }

  pointer(e) {
    if (!this.geom) return;
    const r = this.canvas.getBoundingClientRect();
    const x = e.clientX - r.left, y = e.clientY - r.top;
    let best = null, bd = this.geom.r * 2.2;
    for (const c of this.columns) {
      for (const p of c.points) {
        const d = Math.hypot(p.x - x, p.y - y);
        if (d < bd) { bd = d; best = { pop: c.pop, allele: p.a, x: p.x, y: p.y }; }
      }
    }
    const changed = best?.allele?.c !== this.hover?.allele?.c || best?.pop !== this.hover?.pop;
    this.hover = best;
    if (changed) { this.opts.onHover?.(best && { ...best, found: this.panel.has(best.allele.c) }); this.draw(); }
  }

  draw(t = 1) {
    const ctx = this.ctx;
    if (!ctx || !this.geom) return;
    const { r } = this.geom;
    ctx.clearRect(0, 0, this.w, this.h);
    const ease = 1 - Math.pow(1 - t, 3);
    for (const c of this.columns) {
      if (this.opts.labels) {
        ctx.font = '400 10.5px ui-sans-serif, system-ui, sans-serif';
        ctx.fillStyle = 'rgba(233,238,242,0.5)';
        ctx.fillText(label(c.pop).toUpperCase(), c.x, 16);
        ctx.strokeStyle = 'rgba(233,238,242,0.09)';
        ctx.beginPath(); ctx.moveTo(c.x, 23); ctx.lineTo(c.x + this.geom.blockW - this.geom.pad * 2, 23); ctx.stroke();
      }
      for (const p of c.points) {
        const found = this.panel.has(p.a.c);
        const was = this.prev ? this.prev.has(p.a.c) : found;
        const k = was === found ? 1 : ease;
        const isHover = this.hover && this.hover.allele.c === p.a.c && this.hover.pop === c.pop;
        drawSpot(ctx, p.x, p.y, r, found ? k : 1 - k, isHover);
      }
    }
  }
}

function drawSpot(ctx, x, y, r, lit, hover) {
  // unlit: dried blood. lit: the panel can see this allele.
  const g = ctx.createRadialGradient(x - r * 0.25, y - r * 0.3, r * 0.1, x, y, r);
  if (lit > 0.02) {
    g.addColorStop(0, `rgba(255, 214, 128, ${0.95 * lit})`);
    g.addColorStop(0.65, `rgba(242, 181, 68, ${0.92 * lit})`);
    g.addColorStop(1, `rgba(176, 112, 24, ${0.8 * lit})`);
  } else {
    g.addColorStop(0, 'rgba(96, 30, 22, 0.95)');
    g.addColorStop(0.7, 'rgba(66, 20, 16, 0.95)');
    g.addColorStop(1, 'rgba(40, 14, 12, 0.95)');
  }
  ctx.beginPath();
  ctx.arc(x, y, r * (hover ? 1.18 : 1), 0, Math.PI * 2);
  ctx.fillStyle = g;
  ctx.fill();
  if (lit > 0.02) {
    ctx.strokeStyle = `rgba(242, 181, 68, ${0.25 * lit})`;
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(x, y, r * 1.45, 0, Math.PI * 2); ctx.stroke();
  } else {
    ctx.strokeStyle = 'rgba(226, 85, 61, 0.22)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(x, y, r * 1.02, 0, Math.PI * 2); ctx.stroke();
  }
  if (hover) {
    ctx.strokeStyle = 'rgba(233,238,242,0.9)';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(x, y, r * 1.7, 0, Math.PI * 2); ctx.stroke();
  }
}
