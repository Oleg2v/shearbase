// Direction C page wiring: the specimen follows the hero slot, turns slowly, leans toward the pointer,
// then settles into the anatomy slot and comes apart with the scroll. Callouts track their layers.
import Lenis from 'lenis';
import { createSpecimen, type Region, type Pose } from './render';

declare global {
  interface Window { __scPoster?: (w: number, h: number, pose: Partial<Pose>) => string }
}

const clamp = (x: number, a = 0, b = 1) => Math.min(Math.max(x, a), b);
const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const mix = (a: Region, b: Region, t: number): Region => ({ cx: lerp(a.cx, b.cx, t), cy: lerp(a.cy, b.cy, t), fx: lerp(a.fx, b.fx, t), fy: lerp(a.fy, b.fy, t) });

export const HERO_POSE = { spin: 0, el: 0.32 };
export const ANAT_POSE = { spin: -0.32, el: 0.26 };

function poster() {
  const c = document.createElement('canvas');
  c.style.cssText = 'position:fixed;left:0;top:0;width:10px;height:10px;z-index:999';
  document.body.append(c);
  const sp = createSpecimen(c, { dpr: 1, preserve: true, shadow: 4096 });
  window.__scPoster = (w, h, pose) => {
    c.style.width = `${w}px`;
    c.style.height = `${h}px`;
    sp.resize(w, h, 1);
    sp.setPose({ spin: 0, el: HERO_POSE.el, explode: 0, stage: 7, region: { cx: 0, cy: 0, fx: 1, fy: 1 }, ...pose });
    sp.render();
    return c.toDataURL('image/png');
  };
}

export function start(root: HTMLElement) {
  if (/[?&]poster\b/.test(location.search)) return poster();

  const canvas = root.querySelector<HTMLCanvasElement>('.show__canvas')!;
  const heroSlot = root.querySelector<HTMLElement>('.hero__slot')!;
  const aSlot = root.querySelector<HTMLElement>('.show__aslot')!;
  const anat = root.querySelector<HTMLElement>('.anat')!;
  const labLayer = root.querySelector<HTMLElement>('.show__labels')!;
  const labs = [...root.querySelectorAll<HTMLElement>('.lab')];
  const wide = () => innerWidth >= 1100;

  let sp: ReturnType<typeof createSpecimen>;
  try {
    sp = createSpecimen(canvas, { dpr: Math.min(devicePixelRatio, wide() ? 2 : 1.75), shadow: wide() ? 2048 : 1024 });
  } catch {
    document.documentElement.dataset.story = 'static';
    return;
  }

  // smooth wheel scrolling on desktop pointers
  if (matchMedia('(pointer: fine)').matches) {
    const lenis = new Lenis({ lerp: 0.11, wheelMultiplier: 0.9 });
    const raf = (t: number) => { lenis.raf(t); requestAnimationFrame(raf); };
    requestAnimationFrame(raf);
  }

  const regionOf = (el: HTMLElement): Region => {
    const c = canvas.getBoundingClientRect(), r = el.getBoundingClientRect();
    return {
      cx: ((r.left + r.width / 2 - c.left) / c.width) * 2 - 1,
      cy: 1 - ((r.top + r.height / 2 - c.top) / c.height) * 2,
      fx: r.width / c.width,
      fy: r.height / c.height,
    };
  };

  // pointer lean (desktop)
  let px = 0, py = 0, tx = 0, ty = 0;
  addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    tx = (e.clientX / innerWidth) * 2 - 1;
    ty = (e.clientY / innerHeight) * 2 - 1;
  }, { passive: true });

  let visible = true;
  new IntersectionObserver(([en]) => { visible = en.isIntersecting; if (visible) loop(); }, { rootMargin: '100px' }).observe(root);
  new ResizeObserver(() => sp.resize()).observe(canvas);

  const t0 = performance.now();
  let k = -1; // eased scroll progress
  let running = false, live = false;

  function frame(now: number) {
    const vh = innerHeight;
    const at = anat.getBoundingClientRect().top;
    const target = clamp((0.85 * vh - at) / (1.1 * vh));
    k = k < 0 ? target : k + (target - k) * 0.14;
    const move = smooth(0, 0.55, k);
    const explode = smooth(0.28, 1, k);

    px += (tx - px) * 0.05;
    py += (ty - py) * 0.05;
    const t = (now - t0) / 1000;
    const sway = 0.3 * Math.sin((t * Math.PI * 2) / 18) * (1 - move);
    const lean = wide() ? px * 0.08 * (1 - move * 0.5) : 0;
    const region = mix(regionOf(heroSlot), regionOf(aSlot), move);

    sp.setPose({
      spin: lerp(HERO_POSE.spin, ANAT_POSE.spin, move) + sway + lean,
      el: lerp(HERO_POSE.el, ANAT_POSE.el, move) + (wide() ? py * 0.03 : 0),
      explode,
      stage: 7,
      region,
    });
    sp.render();

    // callouts
    const o = smooth(0.82, 1, explode);
    labLayer.style.setProperty('--lab-o', o.toFixed(3));
    if (o > 0) placeLabels();

    if (!live) { live = true; root.classList.add('is-live'); }
  }

  function placeLabels() {
    const pts = labs.map((_, i) => sp.anchor(i));
    if (!wide()) {
      labs.forEach((el, i) => { el.style.setProperty('--ax', `${pts[i][0]}px`); el.style.setProperty('--ay', `${pts[i][1]}px`); });
      return;
    }
    const slot = aSlot.getBoundingClientRect();
    const col = slot.right + 36;
    // names in a column beside the model, each near its layer, never closer than one name apart:
    // relax neighbours apart, then keep the column inside the slot
    const gap = 56, top = slot.top + 12, bottom = slot.bottom - 12;
    const order = pts.map((_, i) => i).sort((a, b) => pts[a][1] - pts[b][1]);
    const ys = pts.map((p) => p[1]);
    for (let it = 0; it < 60; it++) {
      for (let n = 1; n < order.length; n++) {
        const a = order[n - 1], b = order[n], d = ys[b] - ys[a];
        if (d < gap) { const push = (gap - d) / 2; ys[a] -= push; ys[b] += push; }
      }
      const lo = ys[order[0]], hi = ys[order[order.length - 1]];
      if (lo < top) order.forEach((i) => (ys[i] += top - lo));
      else if (hi > bottom) order.forEach((i) => (ys[i] -= hi - bottom));
    }
    labs.forEach((el, i) => {
      const [ax, ay] = pts[i];
      const lx = col, ly = ys[i];
      const dx = lx - 10 - ax, dy = ly - ay;
      el.style.setProperty('--ax', `${ax}px`);
      el.style.setProperty('--ay', `${ay}px`);
      el.style.setProperty('--lx', `${lx}px`);
      el.style.setProperty('--ly', `${ly}px`);
      el.style.setProperty('--len', `${Math.hypot(dx, dy)}px`);
      el.style.setProperty('--ang', `${Math.atan2(dy, dx)}rad`);
    });
  }

  function loop() {
    if (running) return;
    running = true;
    const tick = (now: number) => {
      if (!visible) { running = false; return; }
      frame(now);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
  loop();
}
