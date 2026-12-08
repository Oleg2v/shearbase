// Line drawings for the scope cards, one per layer, lettered like a drawing set. Dimensions are named, not
// numbered (W, D, E, S, O.C.): the plans set them on every project. Each drawing marks its key member with
// `a` (accent), colored by trade on the card. viewBox 0 0 240 160 for all.

const f = (n: number) => +n.toFixed(1);
const dimH = (x0: number, x1: number, y: number, label: string) =>
  `<g class="dim"><path d="M${x0} ${y}H${x1}M${x0} ${y - 5}v10M${x1} ${y - 5}v10M${x0 - 3} ${y + 3}l6 -6M${x1 - 3} ${y + 3}l6 -6"/><text x="${f((x0 + x1) / 2)}" y="${y - 6}" text-anchor="middle">${label}</text></g>`;
const dimV = (x: number, y0: number, y1: number, label: string, side: 'l' | 'r' = 'r') =>
  `<g class="dim"><path d="M${x} ${y0}V${y1}M${x - 5} ${y0}h10M${x - 5} ${y1}h10M${x - 3} ${y0 + 3}l6 -6M${x - 3} ${y1 + 3}l6 -6"/><text x="${side === 'r' ? x + 7 : x - 7}" y="${f((y0 + y1) / 2 + 3)}" text-anchor="${side === 'r' ? 'start' : 'end'}">${label}</text></g>`;
const dots = (pts: [number, number][], r = 1.6, cls = 'af') => pts.map(([x, y]) => `<circle class="${cls}" cx="${f(x)}" cy="${f(y)}" r="${r}"/>`).join('');
const range = (a: number, b: number, s: number) => { const o: number[] = []; for (let x = a; x <= b + 1e-6; x += s) o.push(x); return o; };
const rects = (xs: number[], w: number, y0: number, y1: number, cls = 'w o') => `<path class="${cls}" d="${xs.map((x) => `M${f(x)} ${y0}h${w}V${y1}h${-w}Z`).join('')}"/>`;
const svg = (body: string) => `<svg viewBox="0 0 240 160" aria-hidden="true">${body}</svg>`;

const trench = svg(
  `<path class="hs" d="M10 68H92V126H148V68H230V150H10Z"/>` +
  `<path class="o" d="M10 68H92V126H148V68H230"/>` +
  `<path class="o" d="M26 30V80M42 30V80M198 30V80M214 30V80"/>` +
  `<path class="w o" d="M20 36h28v6H20ZM192 36h28v6h-28Z"/>` +
  `<path class="a" d="M34 39H206"/>` +
  `<path class="d" d="M92 39V68M148 39V68"/>` +
  dimH(92, 148, 141, 'W') + dimV(164, 68, 126, 'D'),
);

const rebar = svg(
  `<path class="hs" d="M10 72H40V128H96V88H230V150H10Z"/>` +
  `<path class="o" d="M10 72H40V128H96V88H230"/>` +
  `<path class="w o" d="M34 52h6v40h-6Z"/><path class="o" d="M28 46V104"/>` +
  `<path class="d" d="M40 62H230"/><text class="tx" x="228" y="57" text-anchor="end">T.O. SLAB</text>` +
  `<path class="a2" d="M96 85.5H230" stroke-dasharray="4 3"/>` +
  `<rect class="t" x="47" y="75" width="42" height="48" rx="3"/>` +
  dots([[53, 118], [83, 118], [53, 80], [83, 80]], 3) +
  range(112, 220, 18).map((x) => `<path class="t" d="M${x - 4} 85L${x} 77.5L${x + 4} 85"/>`).join('') +
  dots(range(112, 220, 18).map((x) => [x, 75] as [number, number]), 2.4) +
  dimH(112, 130, 40, 'S'),
);

const anchors = svg(
  `<path class="hs" d="M10 126H230V150H10Z"/><path class="o" d="M10 126H230"/>` +
  `<path class="w o" d="M30 50h8v76h-8ZM202 50h8v76h-8Z"/><path class="o" d="M24 44V138M216 44V138"/>` +
  `<path class="d" d="M38 62H202"/><text class="tx" x="44" y="57">T.O. CONC.</text>` +
  `<path class="o w" d="M64 30h112v6H64Z"/>` +
  `<path class="a" d="M96 24V108q0 9 9 9h7"/><path class="o" d="M90 26h12v4H90Z"/>` +
  `<path class="a" d="M150 18V118"/><path class="o" d="M141 118h18v6h-18ZM145 24h10v4h-10Z"/>` +
  dimV(122, 62, 116, 'E'),
);

const pour = svg(
  `<path class="hs" d="M10 60H28V124H100L118 80H230V150H10Z"/>` +
  `<path class="hc o" d="M28 60H214V80H118L100 124H28Z"/>` +
  `<path class="t" d="M214 56l-4 6 8 4-4 6 4 6-4 6"/>` +
  `<path class="a2" d="M118 83.5H214" stroke-dasharray="4 3"/>` +
  dots([[42, 112], [86, 112]], 3) + dots(range(134, 206, 18).map((x) => [x, 70] as [number, number]), 2) +
  `<path class="a" d="M60 30V100q0 7 7 7h5"/><path class="o" d="M55 34h10v4H55Z"/>` +
  dimV(18, 60, 124, 'D', 'l') + dimV(226, 60, 80, 'T'),
);

const sill = svg(
  `<path class="hc" d="M10 104H230V150H10Z"/><path class="o" d="M10 104H230"/>` +
  `<path class="w o" d="M14 92H226V104H14Z"/><path class="t" d="M22 98H96M126 97H160"/>` +
  rects([30, 80, 130], 10, 20, 92) +
  `<path class="w o" d="M184 20h22v72h-22Z"/><path class="t" d="M195 20V92"/>` +
  `<path class="a" d="M168 44h16v48h-16Z"/>` + dots([[176, 54], [176, 66], [176, 78]], 1.8) +
  `<path class="a" d="M176 92V136"/>` +
  `<path class="a" d="M60 82V130M110 82V130"/><path class="o" d="M52 88h16v4H52ZM102 88h16v4h-16ZM56 84h8v4h-8ZM106 84h8v4h-8Z"/>`,
);

const walls = (() => {
  const T = 30, B = 138; // under the top plates, over the bottom plate
  const edge: [number, number][] = [];
  for (let y = 24; y <= 144; y += 6) edge.push([13, y], [97, y]);
  for (let x = 19; x <= 91; x += 6) edge.push([x, 21], [x, 141]);
  for (let y = 27; y <= 141; y += 12) edge.push([43, y], [73, y]); // field nailing
  return svg(
    `<path class="w o" d="M10 18H230V24H10ZM10 24H230V30H10ZM10 138H230V144H10Z"/>` +
    rects([10, 40, 70], 6, T, B) +
    rects([100, 210], 6, T, B) + rects([106, 204], 6, 50, B) +
    `<path class="w o" d="M112 30h92v20h-92ZM112 96h92v6h-92Z"/>` + rects([140, 170], 6, 102, B) +
    `<path class="sh" d="M10 18H100V144H10Z"/>` + dots(edge, 1.25) +
    dimH(13, 43, 9, '16" O.C.'),
  );
})();

const floor = (() => {
  const xs = [54, 104, 154, 204];
  return svg(
    rects([30, 90, 150, 210], 8, 128, 152) +
    `<path class="w o" d="M10 116H230V122H10ZM10 122H230V128H10Z"/>` +
    `<path class="w o" d="M10 68h7v48h-7Z"/>` +
    xs.map((x) => `<path class="w o" d="M${x - 9} 68h18v7h-18ZM${x - 9} 109h18v7h-18Z"/><path class="osb o" d="M${x - 1.6} 75h3.2v34h-3.2Z"/>`).join('') +
    `<path class="a3" d="M10 60H230V68H10Z"/>` +
    dimH(54, 104, 44, 'O.C.'),
  );
})();

const upper = (() => {
  const xs = [30, 80, 130, 180];
  const nails: [number, number][] = [];
  for (let y = 36; y <= 54; y += 6) nails.push([136, y]);
  for (let y = 116; y <= 128; y += 6) nails.push([136, y]);
  return svg(
    rects(xs, 8, 112, 152) + `<path class="w o" d="M10 100H230V106H10ZM10 106H230V112H10Z"/>` +
    `<path class="w o" d="M10 76H230V100H10Z"/><path class="t" d="M18 88H90M120 87H210"/>` +
    `<path class="a3" d="M10 70H230V76H10Z"/>` +
    `<path class="w o" d="M10 62H230V70H10Z"/>` + rects(xs, 8, 14, 62) +
    `<path class="d" d="${xs.map((x) => `M${x + 4} 8V156`).join('')}"/>` +
    `<path class="a sp" d="M138 30V132"/>` + dots(nails, 1.2, 'nl') +
    `<text class="tx" x="226" y="22" text-anchor="end">LEVEL 2</text><text class="tx" x="226" y="124" text-anchor="end">LEVEL 1</text>`,
  );
})();

const roof = (() => {
  const L = 24, R = 216, P = 108, run = (R - L) / 2, rise = run / 3, X = (L + R) / 2;
  const under = (x: number) => (x <= X ? P - (x - L) / 3 : P - (R - x) / 3);
  const studs = [44, 66, 88, 152, 174, 196];
  return svg(
    rects([40, 90, 140, 190], 8, 116, 152) +
    `<path class="w o" d="M${L} ${P}H${R}V${P + 8}H${L}Z"/>` +
    studs.map((x) => `<path class="w o" d="M${x - 3} ${P}V${f(under(x - 3) + (x < X ? -1 : 1) * 0)}h6V${P}Z"/>`).join('') +
    `<path class="o" d="M12 ${f(P + 4)}L${X} ${f(P - rise)}L228 ${f(P + 4)}"/>` +
    `<path class="o" d="M12 ${f(P - 4)}L${X} ${f(P - rise - 8)}L228 ${f(P - 4)}"/>` +
    `<path class="w o" d="M${X - 3} ${f(P - rise - 14)}h6v${f(rise - 4)}h-6Z"/>` +
    `<path class="a3l" d="M10 ${f(P - 9)}L${X} ${f(P - rise - 13)}L230 ${f(P - 9)}"/>` +
    `<path class="t" d="M190 34h28M218 34v-9.3M190 34l28-9.3"/><text class="tx" x="204" y="44" text-anchor="middle">12</text><text class="tx" x="224" y="32">4</text>`,
  );
})();

const prequal = svg(
  `<path class="pg" d="M70 34h96v118H70Z"/><path class="pg" d="M60 24h96v118H60Z"/>` +
  `<path class="pg" d="M50 14h96v118H50Z"/>` +
  `<path class="t" d="M60 30h52M60 38h76M60 46h64M60 62h76M60 70h70M60 78h76M60 86h40"/>` +
  `<path class="o" d="M50 108h96M98 108v24"/><path class="t" d="M56 116h34M56 122h24M104 116h34M104 122h20"/>` +
  `<circle class="a" cx="128" cy="64" r="12"/><path class="a" d="M122 64l4 4 8-9"/>`,
);

export const SCOPE_CARDS = [
  { k: 'A', t: 'Footing trench', d: 'Dug to the width and depth on the structural drawings.', trade: 'c', chip: 'Layout', art: trench },
  { k: 'B', t: 'Rebar & vapor retarder', d: 'Footing steel and slab reinforcing on chairs, over the vapor retarder.', trade: 'c', chip: 'Inspected', art: rebar },
  { k: 'C', t: 'Anchor bolts & hold-down anchors', d: 'Set in the forms before the pour, where the plans call them out.', trade: 'c', chip: 'Inspected', art: anchors },
  { k: 'D', t: 'Footing & slab', d: 'Thickened edge and slab, poured around inspected steel and embeds.', trade: 'c', chip: 'Pour', art: pour },
  { k: 'E', t: 'Sill plates & hold-downs', d: 'Pressure-treated sills over the anchor bolts, hold-downs on their rods.', trade: 'f', chip: 'Frame', art: sill },
  { k: 'F', t: 'Walls & shear walls', d: 'Studs at 16 inches on center, openings headed, sheathing edge-nailed.', trade: 'f', chip: 'Inspected', art: walls },
  { k: 'G', t: 'Floor framing', d: 'Rim board, I-joists and subfloor sheathing.', trade: 'f', chip: 'Frame', art: floor },
  { k: 'H', t: 'Upper walls', d: 'Second-floor walls on the same lines, hold-downs carried up where the plans call for them.', trade: 'f', chip: 'Frame', art: upper },
  { k: 'I', t: 'Rafters & roof sheathing', d: 'Rafters, gable-end framing and the roof sheathing over them.', trade: 'f', chip: 'Inspected', art: roof },
] as const;
export const PREQUAL_ART = prequal;
