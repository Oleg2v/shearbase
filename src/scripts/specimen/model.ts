// Direction C: a cut-away corner of a two-story, slab-on-grade wood-framed building, from the footing
// trench to the roof sheathing. Units: 1 = 1 foot. Origin: outside corner of the building at top of slab.
// The back wall runs along +x (z = 0..T), the side wall along +z (x = 0..T); the block is cut at x = LX
// and z = LZ, so the camera (from +x +z) looks into the corner and at both cut faces.
//
// Every part carries the build stage that adds it (0..7, the eight stages of the sequence; -1 = ground),
// an optional stage that removes it (forms, batter boards) and the layer it rides on when the
// specimen is exploded (0 = ground .. 8 = roof).

export type Mat =
  | 'soil' | 'concrete' | 'membrane' | 'rebar' | 'chair' | 'form' | 'steel'
  | 'lumber' | 'pt' | 'lvl' | 'osb' | 'string';
export type Shape = 'box' | 'rod';
type V3 = [number, number, number];

export interface Part {
  st: number;
  lay: number;
  m: Mat;
  sh: Shape;
  c: V3;
  s: V3; // box: size; rod: [diameter, length, diameter] with the length along local y
  r?: V3; // euler xyz, radians
  until?: number;
}

export const IN = 1 / 12;
export const LX = 8, LZ = 6;
const T = 5.5 * IN; // 2x6 wall
const S = 1.5 * IN; // lumber thickness
const GR = -0.5; // finished grade outside
const FB = -2; // bottom of thickened edge
const SB = -3.2; // bottom of the specimen
const F = 1.5; // width of the thickened edge
const SLAB = 4 * IN;
const SX0 = -2.2, SZ0 = -2.2; // ground block reaches past the building line
const STUD = 7.72; // 92 5/8"
const P1 = S + STUD + 2 * S; // top of the first-floor top plates
const JOIST = 11.875 * IN;
const SUB = 0.75 * IN;
const F2 = P1 + JOIST + SUB; // top of the second-floor subfloor
const P2 = F2 + S + STUD + 2 * S; // top of the second-floor top plates
const PITCH = Math.atan(4 / 12);
const RAFTER = 7.25 * IN;
const SHEATH = 0.04;

/** Explode offsets per layer, feet. Gaps clear the embeds and straps that reach into the next layer. */
export const LAYER_LIFT = [0, 2.8, 4.8, 8.4, 9.4, 11.2, 13.2, 15.2, 17.4];
export const LAYERS = 9;

export const parts: Part[] = [];
const box = (st: number, lay: number, m: Mat, a: number[], b: number[], extra: Partial<Part> = {}) =>
  parts.push({
    st, lay, m, sh: 'box',
    c: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2],
    s: [Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]), Math.abs(b[2] - a[2])],
    ...extra,
  });
/** A round bar from point a to point b along one axis. */
const rod = (st: number, lay: number, m: Mat, d: number, a: V3, b: V3, extra: Partial<Part> = {}) => {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
  const len = Math.hypot(dx, dy, dz);
  const r: V3 = Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > Math.abs(dz) ? [0, 0, Math.PI / 2]
    : Math.abs(dz) > Math.abs(dy) ? [Math.PI / 2, 0, 0] : [0, 0, 0];
  parts.push({ st, lay, m, sh: 'rod', c: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], s: [d, len, d], r, ...extra });
};

// ——— Ground, with the L-shaped footing trench already cut (stage 1 digs it; the ground is shaped for it) ———
box(-1, 0, 'soil', [SX0, SB, SZ0], [LX, FB, LZ]);
box(-1, 0, 'soil', [SX0, FB, SZ0], [LX, GR, 0]);
box(-1, 0, 'soil', [SX0, FB, 0], [0, GR, LZ]);
box(-1, 0, 'soil', [F, FB, F], [LX, -SLAB - 0.03, LZ]);

// ——— 0 · Layout: a corner batter board and the two string lines that cross over the corner ———
{
  const y0 = GR - 0.5, y1 = GR + 1.5, bz = -1.85, bx = -1.85;
  for (const [x, z] of [[bx, bz], [1.0, bz], [bx, 1.0]]) box(0, 0, 'form', [x - 0.06, y0, z - 0.15], [x + 0.06, y1, z + 0.15], { until: 3 });
  box(0, 0, 'form', [bx - 0.1, GR + 1.05, bz + 0.15], [1.1, GR + 1.42, bz + 0.21], { until: 3 });
  box(0, 0, 'form', [bx + 0.06, GR + 1.05, bz - 0.1], [bx + 0.12, GR + 1.42, 1.1], { until: 3 });
  const ys = GR + 1.43;
  box(0, 0, 'string', [bx, ys, -0.006], [LX, ys + 0.012, 0.006], { until: 3 });
  box(0, 0, 'string', [-0.006, ys, bz], [0.006, ys + 0.012, LZ], { until: 3 });
}

// ——— 1 · Forms, vapor retarder, footing steel and slab reinforcing on chairs ———
{
  const fy0 = -0.62, fy1 = 0.02;
  box(1, 1, 'form', [-S, fy0, -S], [LX, fy1, 0], { until: 4 });
  box(1, 1, 'form', [-S, fy0, 0], [0, fy1, LZ], { until: 4 });
  for (const x of [1, 3.5, 6.5]) box(1, 1, 'form', [x - 0.06, -1.1, -0.45], [x + 0.06, 0.06, -S], { until: 4 });
  for (const z of [1.2, 4]) box(1, 1, 'form', [-0.45, -1.1, z - 0.06], [-S, 0.06, z + 0.06], { until: 4 });

  box(1, 1, 'membrane', [F, -SLAB - 0.028, F], [LX, -SLAB - 0.004, LZ]);

  const d5 = 0.062, d4 = 0.05;
  for (const y of [-1.72, -0.58]) {
    for (const o of [0.3, 1.2]) {
      rod(1, 1, 'rebar', d5, [0.15, y, o], [LX, y, o]);
      rod(1, 1, 'rebar', d5, [o, y + d5, 0.15], [o, y + d5, LZ]);
    }
  }
  for (const z of [0.67, 2, 3.33, 4.67]) rod(1, 1, 'rebar', d4, [0.2, -0.2, z], [LX, -0.2, z]);
  for (const x of [0.67, 2, 3.33, 4.67, 6, 7.33]) rod(1, 1, 'rebar', d4, [x, -0.15, 0.2], [x, -0.15, LZ]);
  for (const [x, z] of [[2, 2], [4.67, 2], [7.33, 2], [3.33, 3.33], [6, 4.67], [2, 4.67]])
    box(1, 1, 'chair', [x - 0.04, -SLAB - 0.004, z - 0.04], [x + 0.04, -0.225, z + 0.04]);
}

// ——— 2 · Embeds: anchor bolts on the sill lines, hold-down anchor rods at the corner posts, a strap hold-down ———
const BOLTS: V3[] = [[2.1, 0, T / 2], [6.0, 0, T / 2], [T / 2, 0, 2.05], [T / 2, 0, 4.65]];
const HD: V3[] = [[3 * S + 0.11, 0, T / 2], [T / 2, 0, T + 2 * S + 0.11]];
{
  for (const [x, , z] of BOLTS) rod(2, 2, 'steel', 0.06, [x, -0.6, z], [x, 0.24, z]);
  for (const [x, , z] of HD) {
    rod(2, 2, 'steel', 0.078, [x, -1.55, z], [x, 0.56, z]);
    box(2, 2, 'steel', [x - 0.1, -1.6, z - 0.1], [x + 0.1, -1.55, z + 0.1]);
  }
  box(2, 2, 'steel', [T, -1.0, 4 - 0.055], [T + 0.012, 1.4, 4 + 0.055]);
}

// ——— 3 · Pour: thickened edges and slab ———
box(3, 3, 'concrete', [0, FB, 0], [LX, 0, F]);
box(3, 3, 'concrete', [0, FB, F], [F, 0, LZ]);
box(3, 3, 'concrete', [F, -SLAB, F], [LX, 0, LZ]);

// ——— 4 · PT sill plates, plate washers and nuts, hold-down hardware on the anchor rods ———
{
  box(4, 4, 'pt', [0, 0, 0], [LX, S, T]);
  box(4, 4, 'pt', [0, 0, T], [T, S, LZ]);
  for (const [x, , z] of BOLTS) {
    box(4, 4, 'steel', [x - 0.125, S, z - 0.125], [x + 0.125, S + 0.02, z + 0.125]);
    box(4, 4, 'steel', [x - 0.045, S + 0.02, z - 0.045], [x + 0.045, S + 0.09, z + 0.045]);
  }
  // HDU-style brackets against the end posts, seated on the rods
  box(4, 4, 'steel', [3 * S, 0.3, 0.07], [3 * S + 0.21, 1.25, T - 0.07]);
  box(4, 4, 'steel', [0.07, 0.3, T + 2 * S], [T - 0.07, 1.25, T + 2 * S + 0.21]);
}

/** One story of the two walls: plates, studs at 16" o.c., the corner and the hold-down end posts. */
function story(st: number, lay: number, y0: number, withWindow: boolean, bottomPlate: boolean) {
  const yb = y0 + (bottomPlate ? S : 0); // bottom of studs
  const yt = yb + STUD; // top of studs
  if (bottomPlate) {
    box(st, lay, 'lumber', [0, y0, 0], [LX, yb, T]);
    box(st, lay, 'lumber', [0, y0, T], [T, yb, LZ]);
  }
  for (const k of [0, 1]) {
    box(st, lay, 'lumber', [0, yt + k * S, 0], [LX, yt + (k + 1) * S, T]);
    box(st, lay, 'lumber', [0, yt + k * S, T], [T, yt + (k + 1) * S, LZ]);
  }
  const stud = (x0: number, x1: number, z0: number, z1: number, a = yb, b = yt) => box(st, lay, 'lumber', [x0, a, z0], [x1, b, z1]);
  // back wall: corner stud, double end post, studs on layout
  stud(0, S, 0, T);
  stud(S, 2 * S, 0, T);
  stud(2 * S, 3 * S, 0, T);
  const RO0 = 2.667 + S / 2 + S, RO1 = 5.333 - S / 2 - S, HB = 6.6, HT = HB + 9.25 * IN, SILL = 3.0;
  for (const x of [1.333, 2.667, 4.0, 5.333, 6.667]) {
    if (withWindow && x === 4.0) {
      stud(x - S / 2, x + S / 2, 0, T, yb, SILL); // cripple under the sill
      stud(x - S / 2, x + S / 2, 0, T, HT, yt); // cripple over the header
      continue;
    }
    stud(x - S / 2, x + S / 2, 0, T);
  }
  if (withWindow) {
    stud(RO0 - S, RO0, 0, T, yb, HB); // jack studs
    stud(RO1, RO1 + S, 0, T, yb, HB);
    box(st, lay, 'lvl', [RO0 - S, HB, 0], [RO1 + S, HT, T]); // header
    box(st, lay, 'lumber', [RO0, SILL, 0], [RO1, SILL + S, T]); // rough sill
  }
  // side wall: double end post next to the corner, studs on layout
  stud(0, T, T, T + S);
  stud(0, T, T + S, T + 2 * S);
  for (const z of [1.333, 2.667, 4.0, 5.333]) stud(0, T, z - S / 2, z + S / 2);
  return { RO0, RO1, HB, SILL };
}

/** Shear wall sheathing on the outside faces, 4' panels, with the window cut out of the back wall. */
function sheathing(st: number, lay: number, y0: number, y1: number, win?: { RO0: number; RO1: number; HB: number; SILL: number }) {
  const z0 = -0.036, gap = 0.012;
  const back = (a: number, b: number, ya = y0, yb = y1) => box(st, lay, 'osb', [a, ya, z0], [b, yb, 0]);
  if (win) {
    back(z0, win.RO0);
    back(win.RO1, LX);
    back(win.RO0, 4 - gap / 2, y0, win.SILL);
    back(4 + gap / 2, win.RO1, y0, win.SILL);
    back(win.RO0, 4 - gap / 2, win.HB, y1);
    back(4 + gap / 2, win.RO1, win.HB, y1);
  } else {
    back(z0, 4 - gap / 2);
    back(4 + gap / 2, LX);
  }
  box(st, lay, 'osb', [z0, y0, z0], [0, y1, 4 - gap / 2]);
  box(st, lay, 'osb', [z0, y0, 4 + gap / 2], [0, y1, LZ]);
}

// ——— 5 · First-floor walls and shear walls ———
{
  const win = story(5, 5, S, true, false); // the PT sill is the bottom plate on a slab
  sheathing(5, 5, 0, P1, win);
}

// ——— 6 · Floor framing (rim, I-joists, subfloor), then the second-floor walls on the same lines ———
{
  const RIM = 1.125 * IN;
  box(6, 6, 'osb', [0, P1, 0], [LX, P1 + JOIST, RIM]);
  box(6, 6, 'osb', [0, P1, RIM], [RIM, P1 + JOIST, LZ]);
  for (const z of [1.333, 2.667, 4.0, 5.333]) {
    const w = 2.5 * IN / 2, fl = S;
    box(6, 6, 'lvl', [RIM, P1, z - w], [LX, P1 + fl, z + w]);
    box(6, 6, 'osb', [RIM, P1 + fl, z - 0.018], [LX, P1 + JOIST - fl, z + 0.018]);
    box(6, 6, 'lvl', [RIM, P1 + JOIST - fl, z - w], [LX, P1 + JOIST, z + w]);
  }
  const top = P1 + JOIST;
  box(6, 6, 'osb', [0, top, 0], [3.994, F2, LZ]);
  box(6, 6, 'osb', [4.006, top, 0], [LX, F2, 1.333 + 0.1]);

  story(6, 7, F2, false, true);
  sheathing(6, 7, P1 + 0.02, P2);
}

// ——— 7 · Gable-end studs, rafters at 16" o.c. bearing on the side wall, roof sheathing ———
{
  const tan = Math.tan(PITCH), cos = Math.cos(PITCH), sin = Math.sin(PITCH);
  const under = (x: number) => P2 + (x - T) * tan; // underside of the rafters
  for (const x of [1.333, 2.667, 4.0, 5.333, 6.667]) {
    const h = under(x - S / 2) - P2;
    if (h > 0.15) box(7, 8, 'lumber', [x - S / 2, P2, 0], [x + S / 2, P2 + h, T]);
  }
  const xa = -1.0, xb = LX;
  const run = (xa + xb) / 2;
  const L = (xb - xa) / cos;
  const cx = run - (RAFTER / 2) * sin, cy = under(run) + (RAFTER / 2) * cos;
  for (const z of [T / 2, 1.333, 2.667, 4.0, 5.333])
    parts.push({ st: 7, lay: 8, m: 'lumber', sh: 'box', c: [cx, cy, z], s: [L, RAFTER, S], r: [0, 0, PITCH] });
  // two sheets across the back half of the roof, the front rafters left open
  const sheet = (x0: number, x1: number, z0: number, z1: number) => {
    const m = (x0 + x1) / 2, off = RAFTER + SHEATH / 2;
    parts.push({
      st: 7, lay: 8, m: 'osb', sh: 'box',
      c: [m - off * sin, under(m) + off * cos, (z0 + z1) / 2],
      s: [(x1 - x0) / cos, SHEATH, z1 - z0], r: [0, 0, PITCH],
    });
  };
  sheet(xa, 3.49, -0.1, 3.995);
  sheet(3.51, xb, -0.1, 3.995);
}

/** Where each layer's callout points, in specimen coordinates (before lift). */
export const ANCHORS: V3[] = [
  [LX, -2.4, -1.2],
  [LX - 0.05, -1.72, 0.3],
  [6.0, 0.2, T / 2],
  [LX, -1.0, 0.5],
  [LX - 0.15, S / 2, T / 2],
  [LX - 0.05, 4.2, -0.02],
  [LX - 0.05, P1 + JOIST / 2, 0.02],
  [LX - 0.05, F2 + 4.2, -0.02],
  [LX - 0.3, P2 + (LX - 0.3 - T) * Math.tan(PITCH) + RAFTER, 2.0],
];

export const BOUNDS = { yMin: SB, yMax: P2 + (LX - T) * Math.tan(PITCH) + RAFTER / Math.cos(PITCH) + SHEATH };
/** Turntable pivot: the middle of the footprint. */
export const PIVOT: V3 = [(SX0 + LX) / 2 + 0.6, 0, (SZ0 + LZ) / 2 + 0.6];

/** Visible at the end of stage k (0..7)? */
export const visibleAt = (p: Part, k: number) => p.st <= k && (p.until === undefined || k < p.until);
