// Turns flat tonal drawings into line engravings: lines swell where the tone is
// dark, bend with the form, and cross-hatch in the deepest shade. Runs in a page.
export async function engrave(scene, scale) {
  const [W, H] = [scene.w * scale, scene.h * scale].map(Math.round);
  const defs = [], grad = (t) => {
    if (typeof t === 'number') return grey(t);
    const id = 'g' + defs.length;
    const st = t.stops.map(([o, v]) => `<stop offset="${o}" stop-color="${grey(v)}"/>`).join('');
    defs.push(t.r ? `<radialGradient id="${id}" cx="${t.r[0]}" cy="${t.r[1]}" r="${t.r[2]}">${st}</radialGradient>`
      : `<linearGradient id="${id}" x1="${t.l[0]}" y1="${t.l[1]}" x2="${t.l[2]}" y2="${t.l[3]}">${st}</linearGradient>`);
    return `url(#${id})`;
  };
  const grey = (d) => { const v = Math.round(255 * (1 - d)); return `rgb(${v},${v},${v})`; };
  const raster = async (inner) => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="${scene.vb || `0 0 ${scene.w} ${scene.h}`}"><defs>${defs.join('')}</defs>${inner}</svg>`;
    const img = new Image();
    img.src = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
    await img.decode();
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0);
    return c;
  };
  const out = document.createElement('canvas'); out.width = W; out.height = H;
  const ox = out.getContext('2d');
  const ink = new Float32Array(W * H);
  for (const L of scene.layers) {
    const el = (s, fill, extra = '') => `<path d="${s.d}" fill="${s.line ? 'none' : fill}" ${s.line ? `stroke="${fill}" stroke-width="${s.line}" stroke-linecap="round" stroke-linejoin="round"` : ''} ${s.t ? `transform="${s.t}"` : ''} ${extra}/>`;
    const tone = await raster(L.shapes.map((s) => el(s, grad(s.tone))).join(''));
    const tint = await raster(L.shapes.filter((s) => s.color).map((s) => el(s, s.color)).join(''));
    const edge = L.outline === 0 ? null : await raster(L.shapes.filter((s) => s.o !== 0).map((s) => s.line
      ? `<path d="${s.d}" fill="none" stroke="#000" stroke-width="${s.line + 2 * (L.outline ?? 1.5)}" stroke-linecap="round" stroke-linejoin="round" ${s.t ? `transform="${s.t}"` : ''}/><path d="${s.d}" fill="none" stroke="#fff" stroke-width="${s.line}" stroke-linecap="round" stroke-linejoin="round" ${s.t ? `transform="${s.t}"` : ''}/>`
      : `<path d="${s.d}" fill="#fff" stroke="#000" stroke-width="${L.outline ?? 1.5}" stroke-linejoin="round" ${s.t ? `transform="${s.t}"` : ''}/>`).join(''));
    // a slightly blurred copy of the tone bends the lines around the form
    const bl = document.createElement('canvas'); bl.width = W; bl.height = H;
    const bx = bl.getContext('2d', { willReadFrequently: true });
    bx.filter = `blur(${(L.soft ?? 7) * scale}px)`; bx.drawImage(tone, 0, 0);
    const T = tone.getContext('2d').getImageData(0, 0, W, H).data;
    const B = bx.getImageData(0, 0, W, H).data;
    const E = edge ? edge.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, W, H).data : null;
    const a = (L.a ?? 0) * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a), P = (L.p ?? 3.4) * scale, K = (L.warp ?? 14) * scale, aa = 1.6 / P;
    // knock out what is behind, then lay the tint slightly off-register
    ox.globalCompositeOperation = 'destination-out'; ox.drawImage(tone, 0, 0);
    ox.globalCompositeOperation = 'source-over'; ox.drawImage(tint, 1.4 * scale * (scene.off ?? 1), 1 * scale * (scene.off ?? 1));
    for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) {
      const A = T[4 * i + 3] / 255;
      let v = 0;
      if (A > 0.02) {
        const d = 1 - T[4 * i] / 255 / 1;
        const b = (1 - B[4 * i] / 255) * (B[4 * i + 3] / 255);
        const wob = 0.6 * scale * Math.sin(x / (47 * scale) + y / (31 * scale));
        let ph = L.radial ? Math.atan2(y / scale - L.radial[1], x / scale - L.radial[0]) * L.radial[2]
          : L.rings ? Math.hypot(x / scale - L.rings[0], y / scale - L.rings[1]) / (P / scale)
          : (x * sa + y * ca + K * b + wob) / P;
        ph -= Math.floor(ph);
        const t = Math.abs(ph * 2 - 1);
        const cov = (dd, tt) => Math.max(0, Math.min(1, (dd - (1 - tt)) / aa / 2 + 0.5));
        if (d > 0.05) v = cov(d * 0.92, t);
        if (d > 0.55) { let q = (x * ca - y * sa * 0.6 + y * 0.45) / (P * 1.05); q -= Math.floor(q); v = Math.max(v, cov((d - 0.42) * 0.95, Math.abs(q * 2 - 1))); }
        if (d > 0.96) v = 1;
        ink[i] = ink[i] * (1 - A) + v * A;
      }
      if (E) { const e = (E[4 * i + 3] / 255) * (1 - E[4 * i] / 255); if (e > ink[i]) ink[i] = e; }
    }
  }
  const layer = document.createElement('canvas'); layer.width = W; layer.height = H;
  const lx = layer.getContext('2d'); const id = lx.createImageData(W, H);
  const [r, g, b] = scene.ink ?? [24, 28, 46];
  for (let i = 0; i < ink.length; i++) { id.data[4 * i] = r; id.data[4 * i + 1] = g; id.data[4 * i + 2] = b; id.data[4 * i + 3] = 255 * ink[i]; }
  lx.putImageData(id, 0, 0);
  ox.drawImage(layer, 0, 0);
  return out.toDataURL('image/webp', scene.q ?? 0.82);
}
