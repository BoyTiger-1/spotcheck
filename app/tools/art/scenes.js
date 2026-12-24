import { flyer, parcel } from './storks.js';
// The drawings, as tones and inks. Everything here is original line art.
const RED = '#d8402f', YEL = '#f2b632', TEAL = '#4fa3a5', SKY = '#8cc4cf', WHITE = '#fbfaf4', INK = '#20243a', ROSE = '#e98f7d', GRN = '#6fa06a';
let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647); const R = (a, b) => a + (b - a) * rnd();
const T = (x, y, s = 1, sx = 1, r = 0) => `translate(${x} ${y}) rotate(${r}) scale(${s * sx} ${s})`;
const circ = (x, y, r) => `M${x - r},${y}a${r},${r} 0 1 0 ${2 * r},0a${r},${r} 0 1 0 ${-2 * r},0Z`;
const rect = (x, y, w, h) => `M${x},${y}h${w}v${h}h${-w}Z`;
const V = (a, b) => ({ l: [0, 0, 0, 1], stops: [[0, a], [1, b]] });
const Hz = (a, b, c) => ({ l: [0, 0, 1, 0], stops: c == null ? [[0, a], [1, b]] : [[0, a], [0.5, b], [1, c]] });

/** Standing stork, feet at 0,0, facing right, about 310 tall. */
export function stork(t, { legs = true, one = false } = {}) {
  const L = [];
  if (legs) L.push({ a: 0, p: 3, outline: 1.6, shapes: [
    { d: one ? 'M-14,-140L-22,-92L14,-70' : 'M-20,-140L-26,-74L-20,-2M-20,-2L4,0M-20,-2L-34,1', line: 5.5, tone: 0.18, color: RED, t },
    { d: 'M6,-140L8,-72L4,-2M4,-2L30,0M4,-2L-10,1', line: 5.5, tone: 0.1, color: RED, t }] });
  L.push({ a: 25, p: 3.3, warp: 26, outline: 2, shapes: [
    { d: 'M-88,-152C-70,-205 0,-232 50,-206C68,-196 66,-172 50,-154C28,-128 -22,-122 -52,-136C-66,-140 -92,-142 -104,-140Z', tone: { l: [0.6, 0, 0.35, 1], stops: [[0, 0], [0.5, 0.06], [1, 0.62]] }, color: WHITE, t },
    { d: 'M14,-208C44,-226 34,-256 40,-284C46,-310 78,-316 92,-298C100,-286 92,-274 80,-270C68,-262 72,-240 70,-212C68,-190 60,-172 42,-160C24,-170 10,-190 14,-208Z', tone: { l: [0, 0, 1, 0], stops: [[0, 0.5], [0.45, 0.04], [1, 0.02]] }, color: WHITE, t }] });
  L.push({ a: -28, p: 3, warp: 20, outline: 1.6, shapes: [
    { d: 'M24,-196C-20,-212 -66,-190 -92,-160C-60,-150 -10,-144 14,-160C28,-170 32,-184 24,-196Z', tone: { l: [0.5, 0, 0.3, 1], stops: [[0, 0.02], [0.7, 0.22], [1, 0.5]] }, color: WHITE, t },
    { d: 'M-6,-158C-40,-152 -86,-140 -134,-112C-112,-114 -100,-116 -92,-116C-104,-108 -112,-102 -118,-96C-80,-102 -26,-122 2,-146Z', tone: 0.86, color: INK, t },
    { d: 'M-20,-168C-54,-166 -92,-156 -122,-136C-84,-140 -44,-146 -14,-156Z', tone: 0.78, color: INK, t }] });
  L.push({ a: 0, p: 3, outline: 1.6, shapes: [
    { d: 'M88,-302L176,-272L90,-278C84,-284 84,-296 88,-302Z', tone: { l: [0, 0, 0, 1], stops: [[0, 0], [1, 0.4]] }, color: RED, t },
    { d: 'M92,-288L168,-273', line: 0.8, tone: 1, t, o: 0 },
    { d: circ(77, -293, 4.6), tone: 1, color: INK, t }, { d: circ(78.4, -294.4, 1.3), tone: 0, color: WHITE, t, o: 0 }] });
  return L;
}
export function bundle(t) {
  return [{ a: 35, p: 3, warp: 30, outline: 2, shapes: [
    { d: 'M0,0C-10,14 -40,30 -44,62C-46,96 -20,112 4,112C32,112 52,92 48,60C44,30 12,14 0,0Z', tone: { r: [0.35, 0.45, 0.75], stops: [[0, 0], [0.55, 0.08], [1, 0.62]] }, color: WHITE, t },
    { d: 'M0,4C-14,-4 -26,-8 -30,-20C-16,-22 -4,-12 0,0C6,-14 18,-24 32,-20C26,-6 14,-2 0,4Z', tone: 0.18, color: WHITE, t }] },
  { a: 0, p: 3, outline: 0, shapes: [
    { d: 'M-4,12C-10,34 -26,46 -30,70M4,12C10,36 28,44 34,72M0,14C-2,40 4,60 0,92', line: 1.4, tone: 1, t }] }];
}
/** Flying stork carrying a bundle, travelling right; beak tip near 250,-8. */
export function flying(t, withBundle = true) {
  const L = [
    { a: 0, p: 3, outline: 1.6, shapes: [{ d: 'M-110,16L-232,40M-108,24L-222,54', line: 5.5, tone: 0.12, color: RED, t }] },
    { a: 60, p: 3.2, warp: 18, outline: 2, shapes: [ // far wing
      { d: 'M20,-10C30,-90 74,-170 150,-212C146,-160 118,-70 64,0Z', tone: { l: [0, 1, 1, 0], stops: [[0, 0.45], [0.55, 0.25], [1, 0.3]] }, color: WHITE, t },
      { d: 'M150,-212C172,-222 190,-226 204,-224C196,-206 186,-196 180,-190C188,-190 194,-190 198,-188C186,-172 176,-164 168,-158C176,-158 182,-156 184,-154C168,-134 150,-122 136,-116C146,-150 150,-184 150,-212Z', tone: 0.8, color: INK, t }] },
    { a: 12, p: 3.3, warp: 24, outline: 2, shapes: [
      { d: 'M-140,22C-110,-14 -40,-34 40,-26C96,-22 130,-16 168,-24C190,-30 212,-22 210,-8C208,4 190,8 172,4C140,2 112,26 60,38C0,52 -70,44 -140,22Z', tone: { l: [0, 0, 0, 1], stops: [[0, 0], [0.45, 0.08], [1, 0.66]] }, color: WHITE, t }] },
    { a: -50, p: 3.2, warp: 22, outline: 2, shapes: [ // near wing
      { d: 'M50,-12C20,-84 -34,-150 -112,-190C-120,-140 -98,-60 -40,6C-6,20 40,10 50,-12Z', tone: { l: [0.8, 1, 0.1, 0], stops: [[0, 0.5], [0.4, 0.05], [1, 0.2]] }, color: WHITE, t },
      { d: 'M-112,-190C-142,-206 -170,-212 -194,-210C-186,-196 -178,-188 -170,-182C-182,-182 -194,-180 -202,-176C-188,-160 -176,-152 -164,-148C-176,-146 -186,-142 -192,-138C-176,-122 -160,-116 -146,-114C-156,-110 -164,-106 -168,-100C-140,-84 -106,-66 -76,-40C-104,-94 -114,-146 -112,-190Z', tone: 0.84, color: INK, t }] },
    { a: 0, p: 3, outline: 1.6, shapes: [
      { d: 'M204,-22L292,2L206,0C212,-6 210,-16 204,-22Z', tone: V(0, 0.4), color: RED, t },
      { d: circ(194, -14, 4.2), tone: 1, color: INK, t }] }];
  return withBundle ? L.concat(bundle(`${t} translate(276 0) scale(.92)`)) : L;
}
function cloud(x, y, w, k = 1) {
  let d = `M${x},${y}`; const n = Math.max(3, Math.round(w / 46)); const step = w / n;
  for (let i = 0; i < n; i++) { const r = step * R(0.55, 0.8) * (1 + Math.sin(((i + 0.5) / n) * Math.PI) * 0.7) * k; d += `a${step / 2},${r} 0 0 1 ${step},${R(-2, 2)}`; }
  return d + `L${x + w},${y + 8}Q${x + w / 2},${y + 18} ${x},${y}Z`;
}
const cloudL = (list) => ({ a: 0, p: 3.6, warp: 30, soft: 10, outline: 1.6, shapes: list.map((c) => ({ d: cloud(...c), tone: V(0, 0.36), color: WHITE })) });

function house(x, base, w, h, { roof = RED, wall = WHITE, chimney = true } = {}) {
  const pk = h * R(0.36, 0.55), y = base - h, out = [];
  if (chimney) out.push({ a: 90, p: 3, warp: 0, shapes: [{ d: rect(x + w * 0.68, y - pk * 0.92, w * 0.13, pk), tone: Hz(0.15, 0.7), color: ROSE }, { d: rect(x + w * 0.66, y - pk * 0.98, w * 0.17, 6), tone: 0.3, color: ROSE }] });
  out.push({ a: 0, p: 3.3, warp: 0, outline: 1.6, shapes: [{ d: rect(x, y, w, h + 60), tone: Hz(0.04, 0.42), color: wall }] });
  out.push({ a: 68, p: 3.2, warp: 0, outline: 1.8, shapes: [{ d: `M${x - 8},${y + 4}L${x + w / 2},${y - pk}L${x + w + 8},${y + 4}Z`, tone: Hz(0.24, 0.66), color: roof }] });
  const win = [], sh = []; const cols = Math.max(1, Math.floor(w / 42)), rows = Math.max(1, Math.floor(h / 58));
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const wx = x + (w / cols) * (c + 0.5) - 8, wy = y + 18 + r * 56;
    win.push({ d: `M${wx},${wy + 26}V${wy + 6}a8,8 0 0 1 16,0V${wy + 26}Z`, tone: rnd() < 0.4 ? 0.05 : 0.86, color: rnd() < 0.45 ? YEL : TEAL });
    sh.push({ d: `M${wx + 8},${wy - 2}V${wy + 26}M${wx},${wy + 12}h16`, line: 1.2, tone: 0, color: WHITE, o: 0 });
  }
  out.push({ a: 45, p: 3, warp: 0, outline: 1.6, shapes: win }, { outline: 0, shapes: sh });
  return out;
}
function town(w, base, { roofs = [RED, TEAL, ROSE, YEL], hmin = 60, hmax = 170, smin = 78, smax = 140 } = {}) {
  const L = []; let x = -20, i = 0;
  while (x < w) { const ww = R(smin, smax); L.push(...house(x, base, ww, R(hmin, hmax), { roof: roofs[i++ % roofs.length], wall: rnd() < 0.3 ? '#f3d9a8' : WHITE })); x += ww + R(-2, 8); }
  return L;
}
const sky = (w, h, a, b, c) => ({ a: 0, p: 4, warp: 0, outline: 0, shapes: [{ d: rect(0, 0, w, h), tone: V(a, b), color: c }] });
const sun = (x, y, r, w, h, color = YEL) => [
  { radial: [x, y, 34], p: 7, outline: 0, shapes: [{ d: rect(0, 0, w, h), tone: { r: [x / w, y / h, 0.8], stops: [[0, 0.42], [0.5, 0.26], [1, 0.12]] }, color: SKY }] },
  { rings: [x, y], p: 4.2, outline: 2, shapes: [{ d: circ(x, y, r), tone: { r: [0.5, 0.5, 0.5], stops: [[0, 0.02], [0.7, 0.16], [1, 0.4]] }, color }] }];
const nest = (t) => [{ a: 14, p: 2.8, warp: 40, soft: 4, outline: 1.6, shapes: [{ d: 'M-74,-26C-40,-38 40,-38 76,-28C66,2 34,10 0,10C-36,10 -66,0 -74,-26Z', tone: V(0.35, 0.86), color: '#c79048', t }] },
  { outline: 0, shapes: [{ d: 'M-90,-14L20,-30M-70,-32L84,-8M-60,0L90,-26M-84,-28L-20,6M40,8L82,-34M-30,-36L60,4', line: 2, tone: 1, t }] }];
const hill = (d, c, t = 0.3, a = -6) => ({ a, p: 4, warp: 30, soft: 16, outline: 1.8, shapes: [{ d, tone: { l: [0, 0, 0.3, 1], stops: [[0, t * 0.4], [1, t * 1.8]] }, color: c }] });
const reeds = (xs, base, hh) => ({ outline: 0, shapes: xs.flatMap((x) => { const h = R(hh * 0.5, hh), l = R(-16, 16); return [{ d: `M${x},${base}Q${x},${base - h * 0.6} ${x + l},${base - h}`, line: 2.4, tone: 1 }, ...(rnd() < 0.4 ? [{ d: `M${x + l},${base - h}l${l / 9},-24`, line: 7, tone: 1 }] : [])]; }) });

export const scenes = {
  fly0: () => flyer(0), fly1: () => flyer(1), fly2: () => flyer(2), fly3: () => flyer(3), parcel,
  // Front page: morning over the town, with room in the sky for the washing line of cards.
  town: () => { seed = 11; return { w: 1600, h: 760, layers: [
    ...sun(1120, 300, 150, 1600, 760),
    cloudL([[-40, 150, 330, 1.1], [420, 88, 230, 0.9], [1290, 170, 360, 1.1], [820, 210, 190, 0.7]]),
    hill('M-10,560C200,470 380,520 560,500C800,470 1000,560 1200,505C1380,460 1500,500 1610,480V770H-10Z', GRN, 0.34),
    ...town(1600, 700, { hmin: 40, hmax: 110, smin: 60, smax: 100 }),
    ...town(1600, 800, { hmin: 70, hmax: 170, smin: 90, smax: 150, roofs: [TEAL, RED, YEL, RED, ROSE] })] }; },
  stork: () => ({ w: 340, h: 340, layers: stork(T(148, 334)) }),
  storkone: () => ({ w: 340, h: 340, layers: stork(T(148, 334), { one: true }) }),
  flying: () => ({ w: 580, h: 380, layers: flying(T(246, 236)) }),
  flyingempty: () => ({ w: 580, h: 380, layers: flying(T(246, 236), false) }),
  bundle: () => ({ w: 120, h: 150, layers: bundle(T(58, 28)) }),
  chimney: () => ({ w: 250, h: 620, vb: '100 30 250 620', layers: [
    { a: 90, p: 3.4, warp: 0, outline: 2, shapes: [{ d: rect(120, 372, 170, 280), tone: Hz(0.1, 0.2, 0.72), color: ROSE }] },
    { outline: 0, shapes: Array.from({ length: 11 }, (_, r) => ({ d: `M120,${396 + r * 24}h170` + Array.from({ length: 4 }, (_, c) => `M${132 + c * 44 + (r % 2) * 20},${396 + r * 24}v24`).join(''), line: 1.3, tone: 1 })) },
    { a: 0, p: 3.2, warp: 0, outline: 2, shapes: [{ d: rect(102, 350, 206, 26), tone: Hz(0.1, 0.6), color: ROSE }] },
    ...stork(T(196, 330), { one: true }), ...nest('translate(204 344) scale(1.2)')] }),
  marsh: () => { seed = 23; return { w: 1600, h: 700, layers: [
    ...sun(330, 330, 130, 1600, 700, RED).map((l, i) => (i ? l : { ...l, shapes: l.shapes.map((s) => ({ ...s, color: '#f7cf6b' })) })),
    cloudL([[620, 130, 260, 0.9], [1180, 90, 340, 1], [-60, 90, 200, 0.8]]),
    hill('M-10,470C260,410 520,450 760,430C1040,405 1300,460 1610,420V710H-10Z', GRN, 0.3)] }; },
  water: () => ({ w: 1600, h: 260, layers: [{ a: 0, p: 5, warp: 34, soft: 5, outline: 0, shapes: [
    { d: rect(0, 0, 1600, 260), tone: V(0.34, 0.8), color: TEAL }, ...Array.from({ length: 60 }, (_, i) => { const x = R(-40, 1580), y = R(6, 240), w = R(40, 170); return { d: `M${x},${y}q${w / 2},${-5 - y / 40} ${w},0q${-w / 2},${5 + y / 60} ${-w},0Z`, tone: 0.03, color: SKY }; })] }] }),
  sky: () => { seed = 41; return { w: 1600, h: 800, q: 0.7, layers: [
    ...sun(1330, 190, 110, 1600, 800),
    cloudL([[-60, 300, 420, 1.1], [1000, 420, 520, 1.1], [420, 150, 240, 0.8], [560, 560, 380, 0.9], [60, 620, 300, 0.8]]),
    ...town(1600, 830, { hmin: 40, hmax: 100, smin: 60, smax: 110 })] }; },
  // The iron hand press that sits in the composing room.
  press: () => { const c = TEAL; return { w: 620, h: 640, layers: [
    { a: 90, p: 3.2, warp: 0, outline: 2.2, shapes: [
      { d: 'M150,110C150,70 180,56 210,56H410C440,56 470,70 470,110V150H410V500H470L500,610H410L390,540H230L210,610H120L150,500H210V150H150Z', tone: Hz(0.45, 0.12, 0.7), color: c }] },
    { a: 0, p: 3, warp: 20, outline: 2, shapes: [
      { d: 'M190,56C200,16 260,30 310,4C360,30 420,16 430,56Z', tone: V(0.1, 0.6), color: YEL }, { d: circ(310, 40, 13), tone: 0.1, color: RED }] },
    { a: 0, p: 3, warp: 0, outline: 2, shapes: [{ d: rect(286, 100, 48, 130), tone: Hz(0.7, 0.05, 0.8), color: YEL }, ...[112, 134, 156, 178, 200].map((y) => ({ d: `M284,${y + 12}l52,-14v9l-52,14Z`, tone: 0.6, color: YEL }))] },
    { a: 90, p: 3, warp: 0, outline: 2, shapes: [{ d: rect(196, 230, 228, 46), tone: Hz(0.6, 0.15, 0.75), color: INK }, { d: 'M334,176L560,128L566,146L334,204Z', tone: V(0.1, 0.6), color: c }, { d: circ(572, 134, 22), tone: { r: [0.35, 0.3, 0.8], stops: [[0, 0], [1, 0.8]] }, color: RED }] },
    { a: 0, p: 3, warp: 0, outline: 2, shapes: [{ d: 'M214,300L420,300L420,314L214,314Z', tone: 0.04, color: WHITE }, { d: rect(40, 326, 540, 30), tone: Hz(0.2, 0.1, 0.7), color: c }, { d: rect(196, 312, 240, 16), tone: 0.72, color: INK }, { d: 'M60,356h36v240h-36ZM526,356h36v240h-36Z', tone: Hz(0.2, 0.7), color: c }, { d: 'M30,596h96v18h-96ZM496,596h96v18h-96Z', tone: 0.6, color: c }] },
    { rings: [310, 430], p: 3, outline: 2, shapes: [{ d: circ(310, 430, 62), tone: { r: [0.35, 0.3, 0.9], stops: [[0, 0.02], [1, 0.7]] }, color: YEL }, { d: circ(310, 430, 40), tone: 0.1, color: c }] },
    { outline: 0, shapes: [{ d: 'M310,368V492M248,430H372M266,386L354,474M354,386L266,474', line: 7, tone: 1 }, { d: circ(310, 430, 12), tone: 1 }] }] }; },
  // Inkwell, quill and an envelope for the letters desk.
  desk: () => ({ w: 640, h: 420, layers: [
    { a: 12, p: 3.2, warp: 10, outline: 2, shapes: [{ d: 'M40,250L330,206L372,370L78,412Z', tone: { l: [0, 0, 1, 1], stops: [[0, 0], [1, 0.3]] }, color: WHITE }] },
    { a: 12, p: 3.2, warp: 0, outline: 1.8, shapes: [{ d: 'M40,250L218,318L330,206Z', tone: V(0.05, 0.4), color: WHITE }, { d: circ(216, 306, 24), tone: { r: [0.4, 0.35, 0.7], stops: [[0, 0.1], [1, 0.75]] }, color: RED }] },
    { a: 0, p: 3, warp: 26, outline: 2.2, shapes: [{ d: 'M420,280C400,300 392,330 396,372C398,392 420,398 480,398C540,398 562,392 564,372C568,330 560,300 540,280Z', tone: Hz(0.5, 0.12, 0.9), color: TEAL }, { d: rect(436, 252, 88, 30), tone: Hz(0.3, 0.05, 0.7), color: TEAL }, { d: 'M428,240h104v14h-104Z', tone: Hz(0.2, 0.8), color: YEL }] },
    { a: 62, p: 2.8, warp: 26, outline: 1.8, shapes: [{ d: 'M476,250C470,180 440,110 330,20C330,60 344,84 352,96C340,92 334,90 330,90C340,130 372,160 384,168C378,170 372,170 368,168C400,210 440,220 466,250Z', tone: { l: [0, 1, 1, 0], stops: [[0, 0.02], [1, 0.5]] }, color: RED }] },
    { outline: 0, shapes: [{ d: 'M480,262C470,190 440,120 336,26', line: 3, tone: 1 }] }] }),
  // Loupe over a card, for the proof desk.
  loupe: () => ({ w: 640, h: 480, layers: [
    { a: 8, p: 3.4, warp: 0, outline: 2, shapes: [{ d: 'M60,90L430,40L480,390L110,440Z', tone: { l: [0, 0, 1, 1], stops: [[0, 0], [1, 0.22]] }, color: WHITE }] },
    { rings: [280, 230], p: 3, outline: 1.6, shapes: Array.from({ length: 16 }, (_, i) => { const u = (i % 4) * 84 + 118, v = Math.floor(i / 4) * 78 + 120; return { d: circ(u + v * 0.14, v + 26 - u * 0.135 + 20, 24), tone: [0, 3, 4, 7, 9, 14].includes(i) ? 0.04 : 0.55, color: [0, 3, 4, 7, 9, 14].includes(i) ? undefined : RED }; }) },
    { a: 40, p: 3, warp: 0, outline: 2.2, shapes: [{ d: 'M470,316L612,440L590,466L446,344Z', tone: { l: [0, 1, 1, 0], stops: [[0, 0.8], [1, 0.1]] }, color: YEL }] },
    { rings: [370, 230], p: 3, outline: 2.4, shapes: [{ d: circ(370, 230, 136), tone: 0.5, color: YEL }] },
    { a: 0, p: 5, warp: 0, outline: 2, shapes: [{ d: circ(370, 230, 116), tone: { r: [0.35, 0.3, 0.8], stops: [[0, 0], [1, 0.2]] }, color: SKY }] },
    { rings: [360, 226], p: 4.6, outline: 2.2, shapes: [{ d: circ(330, 196, 44), tone: 0.55, color: RED }, { d: circ(424, 200, 42), tone: 0.03, color: WHITE }, { d: circ(334, 290, 42), tone: 0.03, color: WHITE }, { d: circ(420, 292, 40), tone: 0.55, color: RED }] }] }),
  // Night edition, for the diary.
  night: () => { seed = 77; const st = Array.from({ length: 70 }, () => { const x = R(0, 1600), y = R(0, 330), r = R(1.4, 4.4); return { d: `M${x},${y - r * 2}L${x + r * 0.5},${y - r * 0.5}L${x + r * 2},${y}L${x + r * 0.5},${y + r * 0.5}L${x},${y + r * 2}L${x - r * 0.5},${y + r * 0.5}L${x - r * 2},${y}L${x - r * 0.5},${y - r * 0.5}Z`, tone: 0, color: YEL }; });
    return { w: 1600, h: 560, layers: [
      { a: 0, p: 4, warp: 0, outline: 0, shapes: [{ d: rect(0, 0, 1600, 560), tone: V(0.74, 0.3), color: '#3f6f9c' }] }, { outline: 0, shapes: st },
      { rings: [1240, 170], p: 4, outline: 2, shapes: [{ d: circ(1240, 170, 104), tone: { r: [0.38, 0.36, 0.72], stops: [[0, 0], [0.6, 0.08], [1, 0.6]] }, color: '#fbe7a6' }, { d: circ(1206, 146, 17), tone: 0.25, color: '#efd287' }, { d: circ(1270, 208, 24), tone: 0.25, color: '#efd287' }, { d: circ(1280, 130, 11), tone: 0.25, color: '#efd287' }] },
      cloudL([[1010, 260, 300, 0.7], [160, 190, 340, 0.8]]).shapes.length ? { ...cloudL([[1040, 270, 300, 0.7], [160, 190, 340, 0.8]]) } : null,
      ...town(1600, 600, { hmin: 50, hmax: 140, smin: 70, smax: 130, roofs: [INK, TEAL, RED] })].filter(Boolean) }; },
  // Bound back issues.
  volumes: () => { seed = 5; const L = []; let y = 420; for (const [c, h, x, w] of [[RED, 62, 40, 520], [TEAL, 54, 66, 480], [YEL, 66, 30, 510], [INK, 48, 80, 470], [ROSE, 58, 52, 490]]) { y -= h; L.push({ a: 90, p: 3.2, warp: 0, outline: 2.2, shapes: [{ d: `M${x + 14},${y}H${x + w}V${y + h}H${x + 14}Q${x - 10},${y + h / 2} ${x + 14},${y}Z`, tone: Hz(0.55, 0.12, 0.45), color: c }] }, { a: 0, p: 3, warp: 0, outline: 1.4, shapes: [{ d: rect(x + w * 0.62, y + 6, w * 0.38 + 4, h - 12), tone: 0.34, color: WHITE }, { d: rect(x + 70, y + 8, 10, h - 16), tone: 0.05, color: YEL }, { d: rect(x + 200, y + 8, 10, h - 16), tone: 0.05, color: YEL }] }); } 
    return { w: 600, h: 560, layers: [...L, ...stork('translate(250 126) scale(.38)', {})].concat([]) }; }
};
