// Tiny build-time axonometric renderer: boxes, polygons and lines -> painter-sorted SVG.
// Used for the hero's exploded drawing. Runs only at build time; ships as plain SVG.

export type V3 = [number, number, number];
export type V2 = [number, number];

export interface View {
  az: number; // radians, camera azimuth from +z toward +x
  el: number; // radians, camera elevation
  scale: number; // user units per foot
}

export function makeView(azDeg: number, elDeg: number, scale: number): View {
  return { az: (azDeg * Math.PI) / 180, el: (elDeg * Math.PI) / 180, scale };
}

export function project(v: View, p: V3): V2 {
  const { az, el, scale } = v;
  const [x, y, z] = p;
  const sx = x * Math.cos(az) - z * Math.sin(az);
  const sy = -x * Math.sin(el) * Math.sin(az) + y * Math.cos(el) - z * Math.sin(el) * Math.cos(az);
  return [sx * scale, -sy * scale];
}

export function depth(v: View, p: V3): number {
  const { az, el } = v;
  return p[0] * Math.cos(el) * Math.sin(az) + p[1] * Math.sin(el) + p[2] * Math.cos(el) * Math.cos(az);
}

export function facing(v: View, n: V3): boolean {
  return depth(v, n) > 1e-6;
}

export interface Prim {
  kind: 'poly' | 'line' | 'dots';
  pts: V3[];
  cls: string;
  d: number; // painter depth
  layer: number;
  extra?: string;
}

const avg = (pts: V3[]): V3 => {
  const s: V3 = [0, 0, 0];
  for (const p of pts) { s[0] += p[0]; s[1] += p[1]; s[2] += p[2]; }
  return [s[0] / pts.length, s[1] / pts.length, s[2] / pts.length];
};

/** Visible faces of an axis-aligned box, as polygons. */
export function box(v: View, a: V3, b: V3, cls: string, layer: number, bias = 0): Prim[] {
  const [x0, y0, z0] = a;
  const [x1, y1, z1] = b;
  const faces: { n: V3; pts: V3[]; side: string }[] = [
    { n: [0, 1, 0], pts: [[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], side: 'top' },
    { n: [0, -1, 0], pts: [[x0, y0, z0], [x0, y0, z1], [x1, y0, z1], [x1, y0, z0]], side: 'bot' },
    { n: [0, 0, 1], pts: [[x0, y0, z1], [x0, y1, z1], [x1, y1, z1], [x1, y0, z1]], side: 'fz' },
    { n: [0, 0, -1], pts: [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]], side: 'bz' },
    { n: [1, 0, 0], pts: [[x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0]], side: 'fx' },
    { n: [-1, 0, 0], pts: [[x0, y0, z0], [x0, y1, z0], [x0, y1, z1], [x0, y0, z1]], side: 'bx' },
  ];
  const c = avg([a, b]);
  const d = depth(v, c) + bias;
  return faces
    .filter((f) => facing(v, f.n))
    .map((f) => ({ kind: 'poly' as const, pts: f.pts, cls: `${cls} s-${f.side}`, d, layer }));
}

export function poly(v: View, pts: V3[], cls: string, layer: number, bias = 0): Prim {
  return { kind: 'poly', pts, cls, d: depth(v, avg(pts)) + bias, layer };
}

export function line(v: View, a: V3, b: V3, cls: string, layer: number, bias = 0): Prim {
  return { kind: 'line', pts: [a, b], cls, d: depth(v, avg([a, b])) + bias, layer };
}

const f = (n: number) => (Math.round(n * 10) / 10).toString();

export function render(v: View, prims: Prim[], ox: number, oy: number): string {
  const sorted = [...prims].sort((p, q) => p.layer - q.layer || p.d - q.d);
  let out = '';
  let layer = -1;
  for (const p of sorted) {
    if (p.layer !== layer) {
      if (layer !== -1) out += '</g>';
      out += `<g class="L L${p.layer}" style="--l:${p.layer}">`;
      layer = p.layer;
    }
    const pts = p.pts.map((q) => {
      const [x, y] = project(v, q);
      return [x + ox, y + oy] as V2;
    });
    if (p.kind === 'poly') {
      out += `<path class="${p.cls}" d="M${pts.map((q) => `${f(q[0])} ${f(q[1])}`).join('L')}Z"${p.extra ?? ''}/>`;
    } else {
      out += `<path class="${p.cls}" d="M${f(pts[0][0])} ${f(pts[0][1])}L${f(pts[1][0])} ${f(pts[1][1])}" pathLength="1"${p.extra ?? ''}/>`;
    }
  }
  if (layer !== -1) out += '</g>';
  return out;
}

export function bounds(v: View, pts: V3[]) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const p of pts) {
    const [x, y] = project(v, p);
    minX = Math.min(minX, x); maxX = Math.max(maxX, x);
    minY = Math.min(minY, y); maxY = Math.max(maxY, y);
  }
  return { minX, minY, maxX, maxY };
}
