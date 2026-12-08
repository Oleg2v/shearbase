// A typical wall section through the corner the site is about: thickened-edge slab, sill on anchor bolts,
// two stories of 2x6 framing on an I-joist floor, a 4:12 rafter. Drawn to scale in feet, lettered like a
// drawing set. Elevations come from the same members as the 3D model (92 5/8" studs, 1 1/2" plates,
// 11 7/8" I-joists, 3/4" subfloor), so the numbers on the instrument are the drawing's own.
// Illustration only: the structural set governs every real project.

export const S = 24; // px per foot
const X0 = -4.3, X1 = 8.2, Y0 = -2.7, Y1 = 21.3;
export const VIEW = { w: Math.round((X1 - X0) * S), h: Math.round((Y1 - Y0) * S) };
export const px = (x: number) => +((x - X0) * S).toFixed(2);
export const py = (y: number) => +((Y1 - y) * S).toFixed(2);

const IN = 1 / 12;
const T = 5.5 * IN;                // 2x6 wall
const PL = 1.5 * IN;               // plate
const STUD = 92.625 * IN;
const TOP1 = PL + STUD + 2 * PL;   // 8'-1 1/8"
const JOIST = 11.875 * IN;
const SUB = 0.75 * IN;
const F2 = TOP1 + JOIST + SUB;     // 9'-1 3/4"
const TOP2 = F2 + PL + STUD + 2 * PL; // 17'-2 7/8"
const SLAB = 4 * IN;
const FB = -2;                     // bottom of footing
const FW = 1.5;                    // footing width at the bottom
const HAUNCH = 2.5;
const GRADE = -0.5;
const XR = X1 - 0.2;               // interior cut line
export const PITCH = Math.atan(4 / 12);
const RAFTER = 7.25 * IN / Math.cos(PITCH);
const TAIL = -1.6;

const rect = (x0: number, y0: number, x1: number, y1: number) =>
  `M${px(x0)} ${py(y0)}H${px(x1)}V${py(y1)}H${px(x0)}Z`;
const poly = (pts: [number, number][]) => 'M' + pts.map(([x, y]) => `${px(x)} ${py(y)}`).join('L') + 'Z';
const line = (x0: number, y0: number, x1: number, y1: number) => `M${px(x0)} ${py(y0)}L${px(x1)} ${py(y1)}`;
/** lumber cut in section: the outline and its cross */
const cut = (x0: number, y0: number, x1: number, y1: number) =>
  rect(x0, y0, x1, y1) + line(x0, y0, x1, y1) + line(x0, y1, x1, y0);
const yb = (x: number) => TOP2 + (x - T) / 3; // underside of rafter

export interface Part { k: string; fill?: string; d: string; cls: string }

/** Drawing, in layers. `k` ties a part to an instrument stop; `cls` picks its line weight and fill. */
export const PARTS: Part[] = [
  // ground: hatch outside the concrete, grade line
  { k: 'ground', cls: 'soil', d: poly([[X0 + 1.2, GRADE], [0, GRADE], [0, FB], [FW, FB], [HAUNCH, -SLAB], [XR, -SLAB], [XR, Y0 + 0.15], [X0 + 1.2, Y0 + 0.15]]) },
  { k: 'ground', cls: 'grade', d: line(X0 + 1.2, GRADE, 0, GRADE) },
  // concrete: footing and slab as one pour
  { k: 'footing', cls: 'conc', d: poly([[0, 0], [0, FB], [FW, FB], [HAUNCH, -SLAB], [HAUNCH, 0]]) },
  { k: 'slab', cls: 'conc', d: rect(HAUNCH, -SLAB, XR, 0) },
  { k: 'pour', cls: 'edge', d: `M${px(XR)} ${py(0)}H${px(0)}V${py(FB)}H${px(FW)}L${px(HAUNCH)} ${py(-SLAB)}H${px(XR)}` },
  { k: 'slab', cls: 'vapor', d: `M${px(XR)} ${py(-SLAB - 0.05)}H${px(HAUNCH + 0.05)}L${px(FW + 0.04)} ${py(FB - 0.05)}` },
  // steel
  { k: 'footing', cls: 'bar', d: [0.35, 1.15].map((x) => circ(x, FB + 0.3)).join('') + circ(0.35, -0.55) + circ(1.15, -0.55) },
  { k: 'slab', cls: 'bar', d: [3.3, 4.6, 5.9, 7.2].map((x) => circ(x, -SLAB / 2, 1.6)).join('') },
  // anchor bolt with its plate washer and nut
  { k: 'sill', cls: 'bolt', d: `M${px(T / 2)} ${py(PL + 0.16)}V${py(-0.62)}Q${px(T / 2)} ${py(-0.72)} ${px(T / 2 + 0.12)} ${py(-0.7)}` + rect(T / 2 - 0.12, PL, T / 2 + 0.12, PL + 0.05) },
  { k: 'sill', cls: 'wood', d: cut(0, 0, T, PL) },
  // first floor wall
  { k: 'wall1', cls: 'stud', d: rect(0, PL, T, PL + STUD) },
  { k: 'wall1', cls: 'wood', d: cut(0, PL + STUD, T, PL + STUD + PL) + cut(0, TOP1 - PL, T, TOP1) },
  { k: 'wall1', cls: 'sheath', d: line(-0.05, 0.02, -0.05, F2) },
  { k: 'wall1', cls: 'gyp', d: line(T + 0.05, PL, T + 0.05, TOP1) },
  // floor: rim, I-joist in elevation, subfloor
  { k: 'floor', cls: 'wood', d: rect(0, TOP1, 0.1, TOP1 + JOIST) },
  { k: 'floor', cls: 'web', d: rect(0.1, TOP1 + PL * 0.9, XR, TOP1 + JOIST - PL * 0.9) },
  { k: 'floor', cls: 'wood', d: rect(0.1, TOP1, XR, TOP1 + PL * 0.9) + rect(0.1, TOP1 + JOIST - PL * 0.9, XR, TOP1 + JOIST) },
  { k: 'floor', cls: 'wood', d: rect(0, TOP1 + JOIST, XR, F2) },
  // second floor wall
  { k: 'wall2', cls: 'wood', d: cut(0, F2, T, F2 + PL) },
  { k: 'wall2', cls: 'stud', d: rect(0, F2 + PL, T, F2 + PL + STUD) },
  { k: 'wall2', cls: 'wood', d: cut(0, TOP2 - 2 * PL, T, TOP2 - PL) + cut(0, TOP2 - PL, T, TOP2) },
  { k: 'wall2', cls: 'sheath', d: line(-0.05, F2, -0.05, TOP2) },
  { k: 'wall2', cls: 'gyp', d: line(T + 0.05, F2 + PL, T + 0.05, TOP2) },
  // rafter with its birdsmouth on the top plate, sheathing on top
  {
    k: 'roof', cls: 'wood',
    d: `M${px(TAIL)} ${py(yb(TAIL))}L${px(0)} ${py(yb(0))}V${py(TOP2)}H${px(T)}L${px(XR)} ${py(yb(XR))}V${py(yb(XR) + RAFTER)}L${px(TAIL)} ${py(yb(TAIL) + RAFTER)}Z`,
  },
  { k: 'roof', cls: 'sheath', d: line(TAIL - 0.02, yb(TAIL) + RAFTER + 0.06, XR, yb(XR) + RAFTER + 0.06) },
  // cut lines: where the drawing stops
  { k: 'ground', cls: 'cutline', d: line(XR, Y0 + 0.15, XR, yb(XR) + RAFTER + 0.4) },
];

function circ(x: number, y: number, r = 2.2) {
  const cx = px(x), cy = py(y);
  return `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;
}

/** The instrument's stops, bottom to top. `y` is the elevation the beam goes to; the roof tilts it. */
export const STOPS = [
  { k: 'footing', short: 'Footing', name: 'Footing', trade: 'Concrete', tag: 'B.O. footing', y: FB, sign: '−', ft: '2', inch: '0' },
  { k: 'slab', short: 'Slab', name: 'Slab on grade', trade: 'Concrete', tag: 'T.O. slab', y: 0, sign: '±', ft: '0', inch: '0' },
  { k: 'sill', short: 'Sill', name: 'Sill plate', trade: 'Framing', tag: 'T.O. sill', y: PL, sign: '+', ft: '0', inch: '1', frac: '1/2' },
  { k: 'wall1', short: 'Walls', name: 'First-floor walls', trade: 'Framing', tag: 'T.O. plate', y: TOP1, sign: '+', ft: '8', inch: '1', frac: '1/8' },
  { k: 'floor', short: 'Floor', name: 'Floor framing', trade: 'Framing', tag: 'T.O. subfloor', y: F2, sign: '+', ft: '9', inch: '1', frac: '3/4' },
  { k: 'wall2', short: 'Upper walls', name: 'Second-floor walls', trade: 'Framing', tag: 'T.O. plate', y: TOP2, sign: '+', ft: '17', inch: '2', frac: '7/8' },
  { k: 'roof', short: 'Roof', name: 'Rafters', trade: 'Framing', tag: 'Roof pitch', y: TOP2, pitch: '4:12' },
] as const;

/** Leveling rod: ticks every 6", numbers every 2'. */
export const ROD = { x0: px(-3.65), x1: px(-3.25), top: py(Y1 - 0.4), bottom: py(Y0 + 0.2) };
export const RODTICKS = (() => {
  const out: { y: number; major: boolean; n?: string }[] = [];
  for (let f = -2.5; f <= 20.5 + 1e-6; f += 0.5) {
    const major = Math.abs(f - Math.round(f)) < 1e-6;
    out.push({ y: py(f), major, n: major && Math.round(f) % 2 === 0 ? String(Math.round(f)).replace('-', '−') : undefined });
  }
  return out;
})();
export const BEAM = { x0: ROD.x1 + 4, x1: VIEW.w, pivotX: px(T), pivotY: py(TOP2) };
