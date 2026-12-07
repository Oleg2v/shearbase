// Procedural model of a two-story, slab-on-grade, Type V house: 32' x 24', studs at 16" o.c.
// Units: 1 = 1 foot. Origin at the back-left outside corner of the slab, y = top of slab.
// Each element is a box (optionally tilted about X for roof members) tagged with the stage it belongs to.

export type Kind =
  | 'soil' | 'concrete' | 'form' | 'steel' | 'hardware' | 'lumber' | 'pt'
  | 'sheath' | 'membrane' | 'prefab' | 'string' | 'joist';

export interface El {
  stage: number; // -1 = always present (site)
  kind: Kind;
  c: [number, number, number]; // center
  s: [number, number, number]; // size
  rx?: number; // tilt about X through the center, radians
  order: number; // build order within the stage (normalized later)
  until?: number; // removed during this stage (forms, string lines)
  edges?: boolean; // default true
}

export const STAGES = [
  { id: 'layout', title: 'Layout & excavation' },
  { id: 'steel', title: 'Forms & rebar' },
  { id: 'embeds', title: 'Embeds & anchor bolts' },
  { id: 'pour', title: 'Pour' },
  { id: 'holddowns', title: 'Sill plates & hold-downs' },
  { id: 'walls', title: 'Walls & shear walls' },
  { id: 'floor', title: 'Floor framing & upper walls' },
  { id: 'roof', title: 'Rafters & roof sheathing' },
] as const;

export const W = 32, D = 24;
const IN = 1 / 12;
const OC = 16 * IN;
const T = 5.5 * IN; // 2x6 wall
const T4 = 3.5 * IN; // 2x4 wall
const S = 1.5 * IN; // stud thickness
const GRADE = -0.5;
const FOOT_BOT = -2;

export const LEVELS = { grade: GRADE, footBottom: FOOT_BOT, plate1: 9, floorTop: 10.06, plate2: 18.06 };

const els: El[] = [];
const add = (e: Omit<El, 'order'> & { order?: number }) => els.push({ order: 0, ...e });
const boxMinMax = (stage: number, kind: Kind, a: number[], b: number[], extra: Partial<El> = {}) =>
  add({
    stage, kind,
    c: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2],
    s: [Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]), Math.abs(b[2] - a[2])],
    ...extra,
  });

// ——— Site (always present): soil plinth with the footing trench excavated ———
{
  const X0 = -7, X1 = W + 7, Z0 = -7, Z1 = D + 7, B = -4.5;
  boxMinMax(-1, 'soil', [X0, B, Z0], [X1, FOOT_BOT, Z1]);
  boxMinMax(-1, 'soil', [X0, FOOT_BOT, Z0], [0, GRADE, Z1]);
  boxMinMax(-1, 'soil', [W, FOOT_BOT, Z0], [X1, GRADE, Z1]);
  boxMinMax(-1, 'soil', [0, FOOT_BOT, Z0], [W, GRADE, 0]);
  boxMinMax(-1, 'soil', [0, FOOT_BOT, D], [W, GRADE, Z1]);
  boxMinMax(-1, 'soil', [1, FOOT_BOT, 1], [W - 1, GRADE, D - 1]);
}

// ——— 0. Layout: batter boards and string lines ———
{
  const o = 4, top = 1.6;
  const corners: [number, number, number, number][] = [[0, 0, -1, -1], [W, 0, 1, -1], [W, D, 1, 1], [0, D, -1, 1]];
  corners.forEach(([cx, cz, sx, sz], i) => {
    const bx = cx + sx * o, bz = cz + sz * o;
    for (const [px, pz] of [[bx, bz], [bx - sx * 6, bz], [bx, bz - sz * 6]]) {
      add({ stage: 0, kind: 'lumber', c: [px, (GRADE + top + 0.3) / 2 - 0.4, pz], s: [3.5 * IN, top + 0.3 - GRADE + 0.8, 1.5 * IN * 2], order: i * 3, until: 4 });
    }
    add({ stage: 0, kind: 'lumber', c: [bx - sx * 3, top - 0.24, bz + sz * 0.1], s: [6.2, 5.5 * IN, S], order: i * 3 + 1, until: 4 });
    add({ stage: 0, kind: 'lumber', c: [bx + sx * 0.1, top - 0.24, bz - sz * 3], s: [S, 5.5 * IN, 6.2], order: i * 3 + 1, until: 4 });
  });
  const str = 0.035;
  add({ stage: 0, kind: 'string', c: [W / 2, top, 0], s: [W + 2 * o, str, str], order: 20, until: 4, edges: false });
  add({ stage: 0, kind: 'string', c: [W / 2, top, D], s: [W + 2 * o, str, str], order: 21, until: 4, edges: false });
  add({ stage: 0, kind: 'string', c: [0, top, D / 2], s: [str, str, D + 2 * o], order: 22, until: 4, edges: false });
  add({ stage: 0, kind: 'string', c: [W, top, D / 2], s: [str, str, D + 2 * o], order: 23, until: 4, edges: false });
}

// ——— 1. Forms & rebar ———
{
  // vapor retarder under the slab
  add({ stage: 1, kind: 'membrane', c: [W / 2, GRADE + 0.012, D / 2], s: [W - 2, 0.024, D - 2], order: 0 });
  // edge forms (2x on edge) with stakes
  const fT = S, fy0 = GRADE, fy1 = 0.05;
  const runs: [number[], number[]][] = [
    [[-fT, fy0, -fT], [W + fT, fy1, 0]],
    [[-fT, fy0, D], [W + fT, fy1, D + fT]],
    [[-fT, fy0, 0], [0, fy1, D]],
    [[W, fy0, 0], [W + fT, fy1, D]],
  ];
  runs.forEach(([a, b], i) => boxMinMax(1, 'form', a, b, { order: 2 + i, until: 4 }));
  const stake = (x: number, z: number, o: number) =>
    add({ stage: 1, kind: 'form', c: [x, GRADE + 0.15, z], s: [1.5 * IN * 1.2, 1.3, 3.5 * IN], order: o, until: 4 });
  for (let x = 2; x < W; x += 4) { stake(x, -fT - 0.12, 6 + x / W); stake(x, D + fT + 0.12, 6 + x / W); }
  for (let z = 2; z < D; z += 4) { stake(-fT - 0.12, z, 6 + z / D); stake(W + fT + 0.12, z, 6 + z / D); }
  // footing bars: two bottom, two top, all the way around the trench
  const r = 0.055;
  for (const [y, inset] of [[FOOT_BOT + 0.3, 0.28], [FOOT_BOT + 0.3, 0.72], [-0.32, 0.28], [-0.32, 0.72]] as [number, number][]) {
    add({ stage: 1, kind: 'steel', c: [W / 2, y, inset], s: [W - 0.3, r, r], order: 8, edges: false });
    add({ stage: 1, kind: 'steel', c: [W / 2, y, D - inset], s: [W - 0.3, r, r], order: 8.2, edges: false });
    add({ stage: 1, kind: 'steel', c: [inset, y, D / 2], s: [r, r, D - 0.3], order: 8.4, edges: false });
    add({ stage: 1, kind: 'steel', c: [W - inset, y, D / 2], s: [r, r, D - 0.3], order: 8.6, edges: false });
  }
  // slab grid on chairs
  for (let z = 1.5; z < D - 1; z += 1.5) add({ stage: 1, kind: 'steel', c: [W / 2, -0.26, z], s: [W - 1.2, r * 0.8, r * 0.8], order: 10 + z / D, edges: false });
  for (let x = 1.5; x < W - 1; x += 1.5) add({ stage: 1, kind: 'steel', c: [x, -0.2, D / 2], s: [r * 0.8, r * 0.8, D - 1.2], order: 11 + x / W, edges: false });
}

// ——— 2. Embeds & anchor bolts ———
type P2 = [number, number];
const BOLTS: P2[] = [];
const HDS: P2[] = [];
{
  const along = (len: number, step = 4) => {
    const out = [1];
    for (let s = 1 + step; s < len - 1.5; s += step) out.push(s);
    out.push(len - 1);
    return out;
  };
  for (const x of along(W)) {
    BOLTS.push([x, T / 2]);
    if (x < 10.6 || x > 19.4) BOLTS.push([x, D - T / 2]);
  }
  for (const z of along(D).slice(1, -1)) { BOLTS.push([T / 2, z]); BOLTS.push([W - T / 2, z]); }
  BOLTS.forEach(([x, z], i) => add({ stage: 2, kind: 'steel', c: [x, -0.25, z], s: [0.06, 1.25, 0.06], order: i, edges: false }));
  HDS.push([0.55, T / 2], [W - 0.55, T / 2], [0.55, D - T / 2], [W - 0.55, D - T / 2], [10.35, D - T / 2], [T / 2, 8], [W - T / 2, 8], [W - T / 2, 16], [T / 2, 16]);
  HDS.forEach(([x, z], i) => add({ stage: 2, kind: 'hardware', c: [x, -0.4, z], s: [0.085, 2.4, 0.085], order: 100 + i, edges: false }));
  // strap-type hold-downs, cast in place
  for (const x of [4.2, 27.8]) add({ stage: 2, kind: 'hardware', c: [x, 0.6, -0.01], s: [0.25, 2.6, 0.02], order: 120 + x, edges: false });
  // prefabricated shear panel: anchor rods set by template before the pour
  for (const x of [19.85, 21.15]) add({ stage: 2, kind: 'hardware', c: [x, -0.45, D - T / 2], s: [0.09, 2.3, 0.09], order: 140, edges: false });
  add({ stage: 2, kind: 'hardware', c: [20.5, 0.42, D - T / 2], s: [1.8, 0.05, T * 0.9], order: 141 });
}

// ——— 3. Pour (monolithic slab with thickened edge) ———
{
  const o = { edges: false };
  boxMinMax(3, 'concrete', [0, FOOT_BOT, 0], [1, 0, D], o);
  boxMinMax(3, 'concrete', [W - 1, FOOT_BOT, 0], [W, 0, D], o);
  boxMinMax(3, 'concrete', [1, FOOT_BOT, 0], [W - 1, 0, 1], o);
  boxMinMax(3, 'concrete', [1, FOOT_BOT, D - 1], [W - 1, 0, D], o);
  boxMinMax(3, 'concrete', [1, GRADE, 1], [W - 1, 0, D - 1], o);
}
/** Outline of the monolithic pour, drawn as edges (stage 3). */
export const POUR_OUTLINE: [number, number, number][][] = [
  [[0, 0, 0], [W, 0, 0], [W, 0, D], [0, 0, D], [0, 0, 0]],
  [[0, GRADE, D], [W, GRADE, D], [W, GRADE, 0]],
  [[0, GRADE, D], [0, 0, D]], [[W, GRADE, D], [W, 0, D]], [[W, GRADE, 0], [W, 0, 0]], [[0, GRADE, 0], [0, GRADE, D]], [[0, GRADE, 0], [W, GRADE, 0]],
];

// ——— Framing helpers ———
type Opening = { a: number; b: number; sill: number; head: number };
interface Wall { axis: 'x' | 'z'; at: number; from: number; to: number; depth: number; open: Opening[]; sheath?: [number, number][]; outward: 1 | -1 }

function frameWall(stage: number, base: number, height: number, w: Wall, orderBase: number) {
  const { axis, at, depth } = w;
  const box = (s0: number, s1: number, y0: number, y1: number, kind: Kind, order: number, extra: Partial<El> = {}) => {
    const a = axis === 'x' ? [s0, base + y0, at] : [at, base + y0, s0];
    const b = axis === 'x' ? [s1, base + y1, at + depth] : [at + depth, base + y1, s1];
    boxMinMax(stage, kind, a, b, { order, ...extra });
  };
  const len = w.to - w.from;
  const ord = (s: number) => orderBase + (s - w.from) / Math.max(len, 1);
  const bottomKind: Kind = base < 1 ? 'pt' : 'lumber';
  // bottom plate (sill plates on the slab are placed in stage 4)
  if (base > 1) {
    let s0 = w.from;
    for (const o of w.open.filter((q) => q.sill === 0).sort((p, q) => p.a - q.a)) { box(s0, o.a, 0, S, bottomKind, ord(s0)); s0 = o.b; }
    box(s0, w.to, 0, S, bottomKind, ord(s0));
  }
  box(w.from, w.to, height - 2 * S, height, 'lumber', ord(w.to) + 0.02);
  // studs at 16" o.c., with openings framed: king + jack studs, header, cripples, rough sill
  const studs: number[] = [];
  for (let s = w.from; s <= w.to - S + 1e-6; s += OC) studs.push(s);
  if (w.to - S - studs[studs.length - 1] > 0.2) studs.push(w.to - S);
  for (const s of studs) {
    const o = w.open.find((q) => s + S > q.a - 0.01 && s < q.b + 0.01);
    if (!o) box(s, s + S, S, height - 2 * S, 'lumber', ord(s));
    else {
      if (o.sill > 0) box(s, s + S, S, o.sill - S, 'lumber', ord(s));
      if (o.head + 1 < height - 2 * S - 0.1) box(s, s + S, o.head + 1, height - 2 * S, 'lumber', ord(s));
    }
  }
  for (const o of w.open) {
    box(o.a - 2 * S, o.a - S, S, height - 2 * S, 'lumber', ord(o.a)); // king
    box(o.a - S, o.a, S, o.head, 'lumber', ord(o.a)); // jack
    box(o.b + S, o.b + 2 * S, S, height - 2 * S, 'lumber', ord(o.b)); // king
    box(o.b, o.b + S, S, o.head, 'lumber', ord(o.b)); // jack
    box(o.a - S, o.b + S, o.head, o.head + 1, 'lumber', ord((o.a + o.b) / 2) + 0.01); // header
    if (o.sill > 0) box(o.a, o.b, o.sill - S, o.sill, 'lumber', ord((o.a + o.b) / 2));
  }
  // shear wall sheathing on the exterior face (4' panels)
  for (const [a, b] of w.sheath ?? []) {
    for (let s = a; s < b - 0.01; s += 4) {
      const e = Math.min(s + 4, b);
      const t = 0.045;
      const off = w.outward > 0 ? depth : -t;
      const p0 = axis === 'x' ? [s, base + 0.02, at + off] : [at + off, base + 0.02, s];
      const p1 = axis === 'x' ? [e, base + height - 0.02, at + off + t] : [at + off + t, base + height - 0.02, e];
      boxMinMax(stage, 'sheath', p0, p1, { order: orderBase + 5 + s / 40 });
    }
  }
}

// ——— 4. Sill plates, washers, hold-down hardware ———
{
  const sill = (a: number[], b: number[], o: number) => boxMinMax(4, 'pt', a, b, { order: o });
  sill([0, 0, 0], [W, S, T], 0);
  sill([0, 0, T], [T, S, D - T], 1);
  sill([W - T, 0, T], [W, S, D - T], 1.5);
  sill([0, 0, D - T], [11, S, D], 2);
  sill([19, 0, D - T], [W, S, D], 2.5);
  sill([T, 0, 12 - T4 / 2], [20, S, 12 + T4 / 2], 3);
  BOLTS.forEach(([x, z], i) => {
    add({ stage: 4, kind: 'hardware', c: [x, S + 0.012, z], s: [0.25, 0.024, 0.25], order: 5 + i / BOLTS.length, edges: false });
    add({ stage: 4, kind: 'steel', c: [x, S + 0.06, z], s: [0.08, 0.07, 0.08], order: 5 + i / BOLTS.length, edges: false });
  });
  HDS.forEach(([x, z], i) => {
    const onX = z < 1 || z > D - 1;
    const off = x < 1 || (onX && x < 12) || (!onX && x < 1) ? 0.14 : -0.14;
    const c: [number, number, number] = onX ? [x + off, S + 0.6, z] : [x, S + 0.6, z + (z < D / 2 ? 0.14 : -0.14)];
    add({ stage: 4, kind: 'hardware', c, s: onX ? [0.16, 1.15, 0.26] : [0.26, 1.15, 0.16], order: 7 + i / HDS.length });
  });
}

// ——— 5. First-floor walls & shear walls ———
const lower: Wall[] = [
  { axis: 'x', at: 0, from: 0, to: W, depth: T, outward: -1, open: [{ a: 6, b: 10, sill: 3, head: 7 }, { a: 20, b: 26, sill: 3, head: 7 }], sheath: [[0, 4], [28, 32]] },
  { axis: 'z', at: 0, from: T, to: D - T, depth: T, outward: -1, open: [{ a: 9, b: 13, sill: 3, head: 7 }], sheath: [[T, 8], [16, D - T]] },
  { axis: 'z', at: W - T, from: T, to: D - T, depth: T, outward: 1, open: [{ a: 10, b: 14, sill: 3, head: 7 }], sheath: [[T, 8], [16, D - T]] },
  { axis: 'x', at: D - T, from: 0, to: W, depth: T, outward: 1, open: [{ a: 11, b: 19, sill: 0, head: 7 }, { a: 24, b: 28, sill: 3, head: 7 }], sheath: [[0, 8]] },
];
lower.forEach((w, i) => frameWall(5, S, 9 - S, w, i * 1.2));
// interior bearing line (2x4) and the prefabricated shear panel beside the wide opening
frameWall(5, S, 9 - S, { axis: 'x', at: 12 - T4 / 2, from: T, to: 20, depth: T4, outward: 1, open: [{ a: 8, b: 11, sill: 0, head: 6.8 }] }, 5);
add({ stage: 5, kind: 'prefab', c: [20.5, S + (9 - S - 2 * S) / 2, D - T / 2], s: [1.75, 9 - 3 * S, T * 0.92], order: 4.6 });

// ——— 6. Floor framing, subfloor, second-floor walls ———
{
  const y0 = 9, h = 11.875 * IN;
  boxMinMax(6, 'joist', [0, y0, 0], [W, y0 + h, 0.1], { order: 0 });
  boxMinMax(6, 'joist', [0, y0, D - 0.1], [W, y0 + h, D], { order: 0.1 });
  boxMinMax(6, 'joist', [0, y0, 0.1], [0.1, y0 + h, D - 0.1], { order: 0.2 });
  boxMinMax(6, 'joist', [W - 0.1, y0, 0.1], [W, y0 + h, D - 0.1], { order: 0.3 });
  for (let x = OC; x < W - 0.3; x += OC) {
    const o = 1 + x / W;
    boxMinMax(6, 'joist', [x - 0.1, y0, 0.1], [x + 0.1, y0 + 0.125, D - 0.1], { order: o });
    boxMinMax(6, 'joist', [x - 0.02, y0 + 0.125, 0.1], [x + 0.02, y0 + h - 0.125, D - 0.1], { order: o, edges: false });
    boxMinMax(6, 'joist', [x - 0.1, y0 + h - 0.125, 0.1], [x + 0.1, y0 + h, D - 0.1], { order: o });
  }
  const fy = y0 + h;
  for (let z = 0; z < D; z += 4) {
    const off = (z / 4) % 2 ? 4 : 0;
    for (let x = -off; x < W; x += 8) {
      const a = Math.max(0, x), b = Math.min(W, x + 8);
      if (b - a < 0.5) continue;
      boxMinMax(6, 'sheath', [a + 0.01, fy, z + 0.01], [b - 0.01, fy + 0.06, Math.min(D, z + 4) - 0.01], { order: 2.2 + z / D * 0.6 + a / W * 0.15 });
    }
  }
  const base = fy + 0.06;
  const upper: Wall[] = [
    { axis: 'x', at: 0, from: 0, to: W, depth: T, outward: -1, open: [{ a: 5, b: 9, sill: 3, head: 7 }, { a: 22, b: 26, sill: 3, head: 7 }], sheath: [[0, 4], [28, 32]] },
    { axis: 'z', at: 0, from: T, to: D - T, depth: T, outward: -1, open: [], sheath: [[T, 8], [16, D - T]] },
    { axis: 'z', at: W - T, from: T, to: D - T, depth: T, outward: 1, open: [{ a: 9, b: 15, sill: 3, head: 7 }], sheath: [[T, 8], [16, D - T]] },
    { axis: 'x', at: D - T, from: 0, to: W, depth: T, outward: 1, open: [{ a: 5, b: 9, sill: 3, head: 7 }, { a: 14, b: 18, sill: 3, head: 7 }, { a: 23, b: 27, sill: 3, head: 7 }], sheath: [[0, 4], [28, 32]] },
  ];
  upper.forEach((w, i) => frameWall(6, base, 8, w, 3 + i * 0.5));
  LEVELS.floorTop = base;
  LEVELS.plate2 = base + 8;
}

// ——— 7. Ridge, rafters, gable-end studs, roof sheathing ———
const ROOF = (() => {
  const pitch = 5 / 12, th = Math.atan(pitch), cos = Math.cos(th), sin = Math.sin(th);
  const depth = 9.25 * IN, over = 1.25;
  const plate = LEVELS.plate2;
  const seat = depth / cos;
  const topAt = (z: number) => plate + seat + (D / 2 - Math.abs(z - D / 2)) * pitch; // top of rafters
  return { pitch, th, cos, sin, depth, over, plate, seat, topAt };
})();
{
  const { th, cos, sin, depth, over, topAt, plate } = ROOF;
  const ridgeTop = topAt(D / 2) + 0.15;
  add({ stage: 7, kind: 'lumber', c: [W / 2, ridgeTop - 0.5, D / 2], s: [W + 1, 11.25 * IN, S], order: 0 });
  const run = D / 2 + over, L = run / cos;
  const xs: number[] = [];
  for (let x = S / 2; x <= W - S / 2 + 1e-6; x += 2) xs.push(x);
  if (W - S / 2 - xs[xs.length - 1] > 0.1) xs.push(W - S / 2);
  xs.forEach((x, i) => {
    for (const side of [-1, 1]) {
      // top edge runs from the ridge (z = D/2) out to the eave
      const zm = D / 2 + side * run / 2;
      const ym = topAt(D / 2) - (run / 2) * ROOF.pitch;
      const ny = cos, nz = side * sin; // outward normal of this slope
      add({ stage: 7, kind: 'lumber', c: [x, ym - ny * depth / 2, zm - nz * depth / 2], s: [S, depth, L], rx: side * th, order: 1 + i / xs.length + (side > 0 ? 0.02 : 0) });
    }
  });
  // gable-end studs, 16" o.c., up to the underside of the end rafters
  for (const gx of [0, W - S]) {
    for (let z = OC; z < D - 0.2; z += OC) {
      const top = topAt(z) - ROOF.seat - 0.05;
      if (top - plate < 0.3) continue;
      boxMinMax(7, 'lumber', [gx, plate, z - T / 2 + T / 2 - 0.0], [gx + S, top, z + 3.5 * IN], { order: 2.2 + z / D * 0.3 });
    }
  }
  // fascia
  for (const side of [-1, 1]) {
    const z = D / 2 + side * (run + 0.06);
    const yTop = topAt(D / 2) - run * ROOF.pitch;
    add({ stage: 7, kind: 'lumber', c: [W / 2, yTop - depth / 2, z], s: [W + 0.6, depth * 0.9, S], order: 2.6 });
  }
  // roof sheathing: 4x8 sheets, laid from the eave up, joints staggered
  const t = 0.05;
  for (const side of [-1, 1]) {
    const ny = cos, nz = side * sin;
    let row = 0;
    for (let u = 0; u < L - 0.05; u += 4, row++) {
      const u1 = Math.min(L, u + 4);
      const um = (u + u1) / 2; // distance up the slope from the eave
      const zm = D / 2 + side * (run - um * cos);
      const ym = topAt(D / 2) - run * ROOF.pitch + um * sin;
      const stagger = row % 2 ? 4 : 0;
      for (let x = -0.3 - stagger; x < W + 0.3; x += 8) {
        const a = Math.max(-0.3, x), b = Math.min(W + 0.3, x + 8);
        if (b - a < 0.5) continue;
        add({
          stage: 7, kind: 'sheath', c: [(a + b) / 2, ym + ny * t / 2, zm + nz * t / 2], s: [b - a - 0.02, t, u1 - u - 0.02], rx: side * th,
          order: 3 + row * 0.25 + (side > 0 ? 0.1 : 0) + a / W * 0.08,
        });
      }
    }
  }
}

// Normalize build order within each stage to [0, 1].
export function elements(): El[] {
  const byStage = new Map<number, El[]>();
  for (const e of els) {
    const list = byStage.get(e.stage) ?? [];
    list.push(e);
    byStage.set(e.stage, list);
  }
  for (const list of byStage.values()) {
    const sorted = [...list].sort((a, b) => a.order - b.order);
    const n = sorted.length;
    sorted.forEach((e, i) => { e.order = n > 1 ? i / (n - 1) : 0; });
  }
  return els;
}

export type CamKey = { az: number; el: number; t: [number, number, number]; r: number };
/** Camera framing per stage (key placed mid-stage), then the final pull-back. */
export const CAMERA: CamKey[] = [
  { az: 36, el: 32, t: [16, -1.6, 12], r: 30 },
  { az: 30, el: 35, t: [10, -1.2, 15], r: 19 },
  { az: 46, el: 31, t: [20, -0.8, 17], r: 17 },
  { az: 38, el: 32, t: [16, -1.4, 12], r: 27 },
  { az: 54, el: 27, t: [22, 0.4, 18], r: 14 },
  { az: 40, el: 25, t: [16, 3.6, 12], r: 25 },
  { az: 33, el: 27, t: [16, 7.6, 12], r: 28 },
  { az: 45, el: 28, t: [16, 10, 12], r: 30 },
  { az: 62, el: 22, t: [16, 9, 12], r: 33 },
];

export type Callout = { stage: number; p: [number, number, number]; text: string; side?: 'l' | 'r' };
export const CALLOUTS: Callout[] = [
  { stage: 0, p: [W / 2 + 4, 1.6, 0], text: 'String lines on batter boards' },
  { stage: 0, p: [W + 0.5, -1.25, 13], text: 'Footing trench' },
  { stage: 1, p: [0.72, -0.32, 9], text: 'Footing steel, per structural' },
  { stage: 1, p: [6, -0.26, 6], text: 'Slab reinforcing on chairs' },
  { stage: 1, p: [-0.06, -0.2, 20], text: 'Edge forms + stakes' },
  { stage: 2, p: [W - T / 2, 0.15, 16], text: 'Anchor bolts, spacing per plans' },
  { stage: 2, p: [10.35, 0.8, D - T / 2], text: 'Hold-down anchor' },
  { stage: 2, p: [20.5, 0.45, D - T / 2], text: 'Prefab panel template' },
  { stage: 3, p: [W - 0.2, -0.2, 4], text: 'Thickened slab edge' },
  { stage: 4, p: [26, S, D - T / 2], text: 'PT sill plate' },
  { stage: 4, p: [W - 0.55, 1.1, D - T / 2], text: 'Hold-down on anchor rod' },
  { stage: 5, p: [W, 6, 4], text: 'Shear wall: edge nailing per schedule' },
  { stage: 5, p: [20.5, 6.5, D], text: 'Prefab shear panel' },
  { stage: 5, p: [5, 8.9, D - T / 2], text: 'Studs 16" o.c.' },
  { stage: 6, p: [W, 9.5, 6], text: 'Rim + I-joists' },
  { stage: 6, p: [10, 10.06, 20], text: 'Subfloor sheathing' },
  { stage: 7, p: [W - 0.5, ROOF.topAt(D / 2) + 0.2, D / 2], text: 'Ridge + rafters' },
  { stage: 7, p: [8, ROOF.topAt(20) + 0.05, 20], text: 'Roof sheathing' },
];
export { ROOF };
