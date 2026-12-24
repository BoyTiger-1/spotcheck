// The storks: one bird, drawn feather by feather, in several wing positions.
// A bird never has a bundle in its own drawing; the bundle is a separate print,
// so the page can put it on or leave it off according to the figures.
const INK = '#141b38', WHITE = '#ffffff', RED = '#f0452c', YEL = '#ffd02e', SHADE = '#c9d6ee';
const rad = (a) => (a * Math.PI) / 180;
const lerp = (a, b, t) => a + (b - a) * t;
const P = (p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`;
const bez = (a, b, c, t) => [0, 1].map((i) => (1 - t) ** 2 * a[i] + 2 * (1 - t) * t * b[i] + t * t * c[i]);
const circ = (x, y, r) => `M${x - r},${y}a${r},${r} 0 1 0 ${2 * r},0a${r},${r} 0 1 0 ${-2 * r},0Z`;

/** One feather: from its root q, pointing at angle a, with a rounded tip. */
function feather(q, a, len, w) {
  const u = [Math.cos(a), Math.sin(a)], n = [-u[1], u[0]];
  const at = (l, s) => [q[0] + u[0] * l + n[0] * s, q[1] + u[1] * l + n[1] * s];
  return `M${P(at(0, -w * 0.3))}C${P(at(len * 0.4, -w * 0.62))} ${P(at(len * 0.86, -w * 0.6))} ${P(at(len, 0))}C${P(at(len * 0.9, w * 0.5))} ${P(at(len * 0.4, w * 0.55))} ${P(at(0, w * 0.3))}Z`;
}

/**
 * A wing. root = [back, front] on the body, wrist and tip in page units.
 * Feathers fan from pointing at the tail (inner wing) to pointing along the wing (outer).
 */
function wing(root, wrist, tip, { chord = 118, far = false } = {}) {
  const [back, front] = root;
  const lead = (t) => bez(front, wrist, tip, t);
  const out = Math.atan2(tip[1] - wrist[1], tip[0] - wrist[0]);
  let trail = rad(168);
  // turn the short way round from the trailing direction to the wing tip
  let d = out - trail; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
  const dark = [], shafts = [], N = 15;
  for (let i = 0; i < N; i++) {
    const t = i / (N - 1), s = lerp(0.06, 1, t), e = t ** 1.7;
    const base = lead(s), a = trail + d * e;
    const start = lerp(0, 1, t);
    const q = [lerp(lerp(back[0], front[0], 0.35), base[0], 0.35 + 0.65 * s), lerp(lerp(back[1], front[1], 0.35), base[1], 0.35 + 0.65 * s)];
    const len = chord * (1.02 + 0.42 * Math.sin(start * Math.PI * 0.72)) * (t > 0.92 ? 0.94 : 1);
    dark.push({ d: feather(q, a, len, 25 - 5 * t), tone: far ? 0.7 : 0.62, color: INK });
    const u = [Math.cos(a), Math.sin(a)];
    shafts.push({ d: `M${P([q[0] + u[0] * len * 0.5, q[1] + u[1] * len * 0.5])}L${P([q[0] + u[0] * len * 0.93, q[1] + u[1] * len * 0.93])}`, line: 1.5, tone: 0, color: '#7f8dc0', o: 0 });
  }
  // coverts: three overlapping rows of white feathers, longest underneath
  const rows = [0.62, 0.42, 0.24].map((k, r) => {
    const M = 11 - r;
    return Array.from({ length: M }, (_, i) => {
      const t = i / (M - 1), s = lerp(0.03, 0.9, t), a = trail + d * t ** 1.7;
      const b = lead(s);
      const q = [lerp(lerp(back[0], front[0], 0.6), b[0], 0.3 + 0.7 * s), lerp(lerp(back[1], front[1], 0.6), b[1], 0.3 + 0.7 * s)];
      return { d: feather(q, a, chord * k * lerp(1.15, 0.86, t), 31 - r * 3), tone: { l: [0, 0, 1, 1], stops: [[0, far ? 0.16 : 0.02], [1, far ? 0.34 : 0.2]] }, color: far ? SHADE : WHITE };
    });
  });
  const cap = []; for (let i = 0; i <= 10; i++) cap.push(lead(i / 10 * 0.95));
  const inner = cap.map((p, i) => { const t = i / 10, a = trail + d * t ** 1.7, w = lerp(38, 9, t); return [p[0] + Math.cos(a) * w, p[1] + Math.sin(a) * w]; }).reverse();
  const edge = { d: `M${cap.map(P).join('L')}L${inner.map(P).join('L')}Z`, tone: far ? 0.2 : 0.02, color: far ? SHADE : WHITE };
  return [{ a: 20, p: 5, warp: 4, outline: 2, shapes: dark }, { outline: 0, shapes: shafts },
    ...rows.map((shapes) => ({ a: 35, p: 6, warp: 6, outline: 2, shapes })), { a: 0, p: 6, outline: 2, shapes: [edge] }];
}

// near wing [wrist, tip], far wing [wrist, tip]
const POSES = [
  [[[392, 118], [262, 26]], [[500, 122], [520, 20]]],   // top of the beat
  [[[372, 160], [176, 92]], [[494, 158], [470, 62]]],   // coming down
  [[[356, 206], [120, 196]], [[474, 186], [390, 128]]], // level
  [[[372, 318], [196, 432]], [[470, 300], [420, 392]]]  // bottom of the beat
];

export const BEAK = [688, 262];
export function flyer(i) {
  const [near, far] = POSES[i];
  return { w: 760, h: 690, vb: '-30 -90 760 690', off: 0.6, ink: [16, 22, 48], q: 0.86, layers: [
    ...wing([[352, 252], [452, 238]], far[0], far[1], { far: true, chord: 104 }),
    { a: 0, p: 5, outline: 2.2, shapes: [
      { d: 'M250,284C190,288 120,300 44,322', line: 9, tone: 0.1, color: RED }, { d: 'M250,276C196,276 130,284 66,300', line: 9, tone: 0.3, color: RED },
      { d: 'M46,322l-26,12M46,322l-28,1M68,300l-26,7', line: 5, tone: 0.1, color: RED }] },
    // tail, then body, neck and head in one line
    { a: 10, p: 6, outline: 2.2, shapes: [262, 272, 283].map((y, k) => ({ d: `M300,${y}C250,${y - 14} 200,${y - 6} 162,${y + 2 + k * 5}C200,${y + 16} 250,${y + 18} 300,${y + 12}Z`, tone: 0.12, color: WHITE })) },
    { a: 8, p: 6.4, warp: 22, outline: 2.6, shapes: [
      { d: 'M230,268C286,226 396,214 462,232C512,242 540,232 566,220C590,208 616,214 622,232C626,250 608,262 586,262C552,262 520,276 486,296C430,324 310,322 230,268Z', tone: { l: [0, 0, 0.1, 1], stops: [[0, 0], [0.55, 0.03], [1, 0.42]] }, color: WHITE }] },
    ...wing([[318, 268], [444, 246]], near[0], near[1]),
    { a: 0, p: 5, outline: 2.2, shapes: [
      { d: 'M616,222L700,258L612,250C620,242 622,232 616,222Z', tone: { l: [0, 0, 0, 1], stops: [[0, 0], [1, 0.36]] }, color: RED },
      { d: circ(601, 230, 6), tone: 1, color: INK }, { d: circ(603, 228, 2), tone: 0, color: WHITE, o: 0 }] }] };
}

/** The bundle, hung from the knot at the top of the frame. Bright, so it is what the eye counts. */
export const parcel = () => ({ w: 200, h: 240, off: 0.6, ink: [16, 22, 48], q: 0.88, layers: [
  { a: 30, p: 6, warp: 30, outline: 3.4, shapes: [
    { d: 'M100,34C82,62 26,92 20,148C16,202 58,228 100,228C142,228 184,202 180,148C174,92 118,62 100,34Z', tone: { r: [0.38, 0.5, 0.72], stops: [[0, 0], [0.55, 0.03], [1, 0.4]] }, color: YEL },
    { d: 'M100,42C74,30 52,30 38,8C64,0 88,14 100,34C112,12 138,0 162,8C150,30 126,30 100,42Z', tone: 0.06, color: YEL }] },
  { outline: 0, shapes: [{ d: 'M92,56C84,92 54,112 44,148M108,56C116,96 148,112 156,152M100,60C96,104 106,132 100,176', line: 4, tone: 1, color: INK }] }] });
