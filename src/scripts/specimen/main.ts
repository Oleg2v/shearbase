// Direction C page wiring. The specimen stands in the hero slot, turning slowly (and leaning toward the
// pointer on desktop). In the anatomy it comes apart one joint at a time, in build order, and each step is
// named as it opens: callouts beside the model on desktop, a caption card under it on phones and tablets.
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
  const aSlot = root.querySelector<HTMLElement>('.show__aslot')!; // desktop: a fixed frame in the stage
  const anat = root.querySelector<HTMLElement>('.anat')!;
  const zone = root.querySelector<HTMLElement>('.anat__zone')!; // phones/tablets: the scroll track
  const pin = root.querySelector<HTMLElement>('.anat__pin')!;
  const zSlot = root.querySelector<HTMLElement>('.anat__slot')!;
  const labLayer = root.querySelector<HTMLElement>('.show__labels')!;
  const labs = [...root.querySelectorAll<HTMLElement>('.lab')];
  const labText = labs.map((el) => el.querySelector<HTMLElement>('.lab__t')!);
  const wide = () => innerWidth >= 1100;

  // the step texts come from the (screen-reader) list, so the copy lives in one place
  const steps = [...anat.querySelectorAll<HTMLElement>('.anat__group')].flatMap((g) => {
    const trade = g.querySelector('h3')!.textContent!.trim();
    return [...g.querySelectorAll('li')].map((li) => ({
      k: li.querySelector('.anat__k')!.textContent!.trim(),
      t: li.querySelector('b')!.textContent!.trim(),
      d: li.querySelector('.small')!.textContent!.trim(),
      trade,
    }));
  });
  const now = {
    box: zone.querySelector<HTMLElement>('.now')!,
    n: zone.querySelector<HTMLElement>('.now__n b')!,
    bar: [...zone.querySelectorAll<HTMLElement>('.now__bar i')],
    tr: zone.querySelector<HTMLElement>('.now__tr')!,
    body: zone.querySelector<HTMLElement>('.now__body')!,
    k: zone.querySelector<HTMLElement>('.now__k')!,
    t: zone.querySelector<HTMLElement>('.now__t')!,
    d: zone.querySelector<HTMLElement>('.now__d')!,
  };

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

  let cr = canvas.getBoundingClientRect();
  const regionOf = (r: DOMRect): Region => ({
    cx: ((r.left + r.width / 2 - cr.left) / cr.width) * 2 - 1,
    cy: 1 - ((r.top + r.height / 2 - cr.top) / cr.height) * 2,
    fx: r.width / cr.width,
    fy: r.height / cr.height,
  });

  // pointer lean (desktop)
  let px = 0, py = 0, tx = 0, ty = 0;
  addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    tx = (e.clientX / innerWidth) * 2 - 1;
    ty = (e.clientY / innerHeight) * 2 - 1;
  }, { passive: true });

  let visible = true;
  new IntersectionObserver(([en]) => { visible = en.isIntersecting; if (visible) loop(); }, { rootMargin: '100px' }).observe(root);
  new ResizeObserver(() => { sp.resize(); cr = canvas.getBoundingClientRect(); }).observe(canvas);

  const t0 = performance.now();
  let m = -1, p = -1; // eased: travel from hero to anatomy (desktop), and how far the stack is opened
  let live = false, drawn = true, active = -1;

  function frame(now: number) {
    const vh = innerHeight;
    cr = canvas.getBoundingClientRect();
    const t = (now - t0) / 1000;
    px += (tx - px) * 0.05;
    py += (ty - py) * 0.05;
    const ease = (cur: number, to: number, k: number) => (cur < 0 ? to : cur + (to - cur) * k);

    let region: Region, spin: number, el: number, show: number, inView: boolean;
    if (wide()) {
      // the model travels from between the headline words to its frame beside the copy, then opens
      const a = anat.getBoundingClientRect();
      m = ease(m, smooth(0, 1, (0.85 * vh - a.top) / (0.75 * vh)), 0.14);
      p = ease(p, clamp((0.1 * vh - a.top) / (a.height - 1.5 * vh)), 0.12);
      const sway = 0.3 * Math.sin((t * Math.PI * 2) / 18) * (1 - m);
      region = mix(regionOf(heroSlot.getBoundingClientRect()), regionOf(aSlot.getBoundingClientRect()), m);
      spin = lerp(HERO_POSE.spin, ANAT_POSE.spin, m) + sway + px * 0.08 * (1 - m * 0.5);
      el = lerp(HERO_POSE.el, ANAT_POSE.el, m) + py * 0.03;
      show = smooth(0.85, 1, m);
      inView = true;
    } else {
      // phones and tablets: the model stays inside whichever frame is on screen. In the hero it is the hero
      // slot; below the anatomy copy it rises with its own pinned frame, turning into place, and only then
      // opens, one step per stretch of scroll, under a caption that names the step.
      const z = zone.getBoundingClientRect();
      const pr = pin.getBoundingClientRect();
      if (z.top < vh) {
        const en = smooth(0, 1, 1 - pr.top / vh); // 0 as the frame enters at the bottom, 1 once pinned
        const r = zSlot.getBoundingClientRect();
        region = regionOf(r);
        p = ease(p, clamp(-z.top / (z.height - 1.3 * vh)), 0.16);
        spin = ANAT_POSE.spin - (1 - en) * 1.2;
        el = lerp(0.55, ANAT_POSE.el, en);
        show = smooth(0.8, 1, en);
        inView = r.bottom > 0 && r.top < vh;
      } else {
        const r = heroSlot.getBoundingClientRect();
        region = regionOf(r);
        p = 0;
        spin = HERO_POSE.spin + 0.3 * Math.sin((t * Math.PI * 2) / 18);
        el = HERO_POSE.el;
        show = 0;
        inView = r.bottom > 0 && r.top < vh;
      }
      m = 1;
    }

    if (!inView) {
      // nothing of the model on screen: clear once and rest
      if (drawn) { sp.renderer.clear(); drawn = false; labLayer.style.setProperty('--lab-o', '0'); }
      return;
    }
    drawn = true;
    sp.setPose({ spin, el, explode: Math.max(p, 0), stage: 7, region });
    sp.render();

    const step = Math.min(8, Math.floor(Math.max(p, 0) * 9 + 0.02));
    if (step !== active) setStep(step);
    if (show > 0) placeLabels();
    labLayer.style.setProperty('--lab-o', show.toFixed(3));

    if (!live) { live = true; root.classList.add('is-live'); }
  }

  /** The step being shown: callout states, the legend, and the caption card. */
  function setStep(i: number) {
    const first = active < 0;
    active = i;
    labs.forEach((el, j) => { el.dataset.s = j < i ? 'past' : j === i ? 'now' : 'next'; });
    anat.dataset.ph = i === 8 ? 'done' : i < 4 ? 'concrete' : 'framing';
    const s = steps[i];
    now.n.textContent = String(i + 1).padStart(2, '0');
    now.bar.forEach((b, j) => b.classList.toggle('on', j <= i));
    now.tr.textContent = s.trade;
    now.k.textContent = s.k;
    now.t.textContent = s.t;
    now.d.textContent = s.d;
    if (!first && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      now.body.animate(
        [{ opacity: 0, transform: 'translate3d(0, 10px, 0)' }, { opacity: 1, transform: 'none' }],
        { duration: 420, easing: 'cubic-bezier(0.22, 0.75, 0.12, 1)' },
      );
    }
  }

  function placeLabels() {
    const pts = labs.map((_, i) => sp.anchor(i));
    // read layout before writing anything this frame
    const slot = wide() ? aSlot.getBoundingClientRect() : null;
    const hs = slot ? labText.map((el) => el.offsetHeight) : [];
    labs.forEach((el, i) => { el.style.setProperty('--ax', `${pts[i][0]}px`); el.style.setProperty('--ay', `${pts[i][1]}px`); });
    if (!slot) return;
    // canvas coordinates (the stage scrolls away at the end of the section)
    const sTop = slot.top - cr.top, sBottom = slot.bottom - cr.top;
    const col = slot.right - cr.left + 36;
    // names in a column beside the model, each as near its layer as the others allow: sorted by height on
    // screen and pushed apart by their own measured heights (the current one is taller, it carries a
    // description), then stacked into the frame from the top and from the bottom so none leaves it
    const pad = 14, top = sTop + 8, bottom = sBottom - 8;
    const order = pts.map((_, i) => i).sort((a, b) => pts[a][1] - pts[b][1]);
    const ys = pts.map((q) => q[1] - 12); // label top, title centred on the anchor
    for (let it = 0; it < 40; it++) {
      for (let n = 1; n < order.length; n++) {
        const a = order[n - 1], b = order[n], d = ys[b] - ys[a], need = hs[a] + pad;
        if (d < need) { const push = (need - d) / 2; ys[a] -= push; ys[b] += push; }
      }
    }
    for (let n = 0; n < order.length; n++) {
      const i = order[n], prev = order[n - 1];
      ys[i] = Math.max(ys[i], n ? ys[prev] + hs[prev] + pad : top);
    }
    for (let n = order.length - 1; n >= 0; n--) {
      const i = order[n], next = order[n + 1];
      ys[i] = Math.min(ys[i], n < order.length - 1 ? ys[next] - hs[i] - pad : bottom - hs[i]);
    }
    labs.forEach((el, i) => {
      const [ax, ay] = pts[i];
      const lx = col, ly = ys[i] + 12;
      const dx = lx - 10 - ax, dy = ly - ay;
      el.style.setProperty('--lx', `${lx}px`);
      el.style.setProperty('--ly', `${ly}px`);
      el.style.setProperty('--len', `${Math.hypot(dx, dy)}px`);
      el.style.setProperty('--ang', `${Math.atan2(dy, dx)}rad`);
    });
  }

  let running = false;
  function loop() {
    if (running) return;
    running = true;
    const tick = (t: number) => {
      if (!visible) { running = false; return; }
      frame(t);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
  loop();
}
