// The instrument that runs through every page of Spotcheck.
// The field of alleles, printed like a newspaper halftone. Each ring is one
// disease allele, placed in proportion to how often that allele really occurs in
// that ancestry group (gnomAD v4.1.0). A ring is struck in red ink when the
// current panel would find it.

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
    const narrow = (this.canvas.getBoundingClientRect().width || 0) < 560;
    if (!narrow) return this.pops;
    const priority = ['nfe', 'afr', 'amr', 'eas', 'sas', 'asj', 'fin', 'mid', 'ami', 'remaining'];
    const ordered = priority.filter((p) => this.pops.includes(p));
    return (ordered.length ? ordered : this.pops).slice(0, this.opts.narrowPops || 4);
  }

  build(per) {
    if (!this.gene) return;
    const pops = this.visiblePops();
    const n = per || (pops.length < this.pops.length ? Math.round(this.opts.perPop * 0.6) : this.opts.perPop);
    this.hidden = this.pops.length - pops.length;
    this.columns = pops.map((p) => ({ pop: p, alleles: alleleColumn(this.gene, p, n, this.opt) }));
    this.perPopNow = n;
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
    const narrowNow = r.width < 560;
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
    const top = labels ? 42 : 8;
    // spot size comes from the column width; the field then fills the frame with
    // as many rows as fit, so the picture is never a small block in a big box.
    const r = inner / (cols + (cols - 1) * gapRatio) / 2;
    const step = r * 2 * (1 + gapRatio);
    const rows = Math.max(3, Math.floor(Math.max(1, this.h - top - 6) / step));
    const want = rows * cols;
    if (want !== this.perPopNow) { this.build(want); }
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
    if (!this.geom || !this.columns.every((c) => c.points)) return;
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
      if (!c.points) continue; // a rebuild is in flight; the next frame draws it
      if (this.opts.labels) {
        const w = this.geom.blockW - this.geom.pad * 2;
        drawLabel(ctx, label(c.pop), c.x, w);
        ctx.strokeStyle = 'rgba(29,32,48,0.26)';
        ctx.beginPath(); ctx.moveTo(c.x, 30.5); ctx.lineTo(c.x + w, 30.5); ctx.stroke();
      }
      if (c !== this.columns[0]) {
        ctx.strokeStyle = 'rgba(29,32,48,0.1)';
        ctx.beginPath();
        ctx.moveTo(c.x - this.geom.pad, 6); ctx.lineTo(c.x - this.geom.pad, this.h - 4); ctx.stroke();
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

/** Ancestry group names are never cut short: they wrap, and shrink only as far as 10px. */
function drawLabel(ctx, name, x, w) {
  const words = name.split(' ');
  for (let size = 14; size >= 10; size -= 0.5) {
    ctx.font = `600 ${size}px "Newsreader Variable", Georgia, serif`;
    const lines = [];
    let line = '';
    for (const word of words) {
      const next = line ? `${line} ${word}` : word;
      if (line && ctx.measureText(next).width > w) { lines.push(line); line = word; } else line = next;
    }
    lines.push(line);
    const fits = lines.length <= 2 && lines.every((l) => ctx.measureText(l).width <= w);
    if (fits || size === 10) {
      ctx.fillStyle = 'rgba(29,32,48,0.82)';
      lines.slice(0, 2).forEach((l, i) => ctx.fillText(l, x, 12 + i * (size + 2)));
      return;
    }
  }
}

function drawSpot(ctx, x, y, r, lit, hover) {
  // Printed on paper: a found allele is struck in red ink, a missed one is a
  // bare ring the press never filled.
  if (lit > 0.02) {
    ctx.beginPath();
    ctx.arc(x, y, r * (hover ? 1.2 : 1) * (0.55 + 0.45 * lit), 0, Math.PI * 2);
    ctx.fillStyle = `rgba(192, 57, 43, ${0.5 + 0.45 * lit})`;
    ctx.fill();
    // ink bleed into the fibre
    ctx.strokeStyle = `rgba(163, 47, 34, ${0.3 * lit})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(x, y, r * 1.18, 0, Math.PI * 2); ctx.stroke();
  }
  if (lit < 0.98) {
    ctx.strokeStyle = `rgba(29, 32, 48, ${0.34 * (1 - lit)})`;
    ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.arc(x, y, r * 0.92, 0, Math.PI * 2); ctx.stroke();
  }
  if (hover) {
    ctx.strokeStyle = 'rgba(29,32,48,0.9)';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(x, y, r * 1.75, 0, Math.PI * 2); ctx.stroke();
  }
}
