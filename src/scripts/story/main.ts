// Enhanced sequence: smooth scroll, scroll-mapped 3D build, callouts, HUD and card reveals.
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { createScene, type SceneApi, type Region } from './scene';
import { CALLOUTS, STAGES } from './model';

/** Build-time stills (scripts/posters.mjs): render one stage into a fresh canvas and return a PNG. */
function posterHook() {
  (window as unknown as Record<string, unknown>).__sbPoster = (s: number, camS: number, w: number, h: number, region: Region) => {
    const box = document.createElement('div');
    box.style.cssText = `position:fixed;left:0;top:0;width:${w}px;height:${h}px;z-index:9999`;
    const c = document.createElement('canvas');
    c.style.cssText = 'width:100%;height:100%;display:block';
    box.appendChild(c);
    document.body.appendChild(box);
    const api = createScene(c, { dpr: 1, region, preserve: true });
    api.setProgress(s, camS);
    api.render();
    const url = c.toDataURL('image/png');
    api.dispose();
    box.remove();
    return url;
  };
}

export function start(root: HTMLElement) {
  if (/[?&]poster\b/.test(location.search)) posterHook();
  const canvas = root.querySelector<HTMLCanvasElement>('.story__canvas')!;
  const steps = root.querySelector<HTMLElement>('.story__steps')!;
  let api: SceneApi;
  try {
    api = createScene(canvas);
    api.render();
  } catch {
    root.classList.add('story--fail');
    return;
  }

  gsap.registerPlugin(ScrollTrigger);
  const lenis = new Lenis({ lerp: 0.11, smoothWheel: true });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);

  // In-page anchors go through Lenis so the smooth scroll is not fought by the browser.
  document.addEventListener('click', (e) => {
    const a = (e.target as HTMLElement).closest<HTMLAnchorElement>('a[href^="#"]');
    if (!a) return;
    const id = a.getAttribute('href')!;
    const el = id.length > 1 ? document.querySelector<HTMLElement>(id) : null;
    if (!el) return;
    e.preventDefault();
    lenis.scrollTo(el, { offset: -70 });
    try { history.replaceState(null, '', id); } catch { /* sandboxed viewers */ }
  });

  // ——— scroll -> stage progress s in [0, 9]: step i centered in the viewport <=> s = i + 0.5 ———
  let target = 0;
  let shown = -1;
  ScrollTrigger.create({
    trigger: steps,
    start: 'top center',
    end: 'bottom center',
    onUpdate: (self) => { target = Math.min(self.progress * 9 + 0.3, 9); },
    onRefresh: (self) => { target = Math.min(self.progress * 9 + 0.3, 9); },
  });

  // ——— callouts ———
  const layer = root.querySelector<HTMLElement>('.story__callouts')!;
  const cos = CALLOUTS.map((c) => {
    const el = document.createElement('div');
    el.className = 'co';
    el.innerHTML = `<span class="co__lead"></span><span class="co__dot"></span><span class="co__txt"></span>`;
    el.querySelector('.co__txt')!.textContent = c.text;
    layer.appendChild(el);
    return { ...c, el, lead: el.querySelector<HTMLElement>('.co__lead')!, txt: el.querySelector<HTMLElement>('.co__txt')!, on: false, w: 0 };
  });

  // ——— HUD ———
  const hudN = root.querySelector<HTMLElement>('.hud__n b')!;
  const hudT = root.querySelector<HTMLElement>('.hud__t')!;
  const hudFill = root.querySelector<HTMLElement>('.hud__fill')!;
  let hudStage = -1;

  // ——— card reveals ———
  root.querySelectorAll<HTMLElement>('.step__card, .final').forEach((card) => {
    const parts = card.querySelectorAll(':scope > *');
    gsap.from(parts, {
      y: 22, opacity: 0, duration: 0.7, ease: 'power3.out', stagger: 0.07,
      scrollTrigger: { trigger: card, start: 'top 82%', toggleActions: 'play none none reverse' },
    });
  });

  let visible = true;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }, { rootMargin: '10% 0px' }).observe(root.querySelector('.story__body')!);

  const ro = new ResizeObserver(() => { api.resize(); shown = -1; });
  ro.observe(canvas.parentElement!);

  let first = true;
  gsap.ticker.add((_t, dt) => {
    if (!visible) return;
    const k = 1 - Math.exp(-(dt / 1000) * 7);
    const next = shown < 0 ? target : shown + (target - shown) * k;
    if (Math.abs(next - shown) < 1e-4 && !first) return;
    shown = Math.abs(next - target) < 1e-4 ? target : next;
    api.setProgress(shown);
    api.render();
    if (first) { root.classList.add('is-live'); first = false; }

    // HUD
    const st = Math.min(Math.max(Math.floor(shown), 0), 7);
    if (st !== hudStage) {
      hudStage = st;
      hudN.textContent = String(st + 1).padStart(2, '0');
      hudT.textContent = STAGES[st].title;
    }
    hudFill.style.transform = `scaleX(${Math.min(Math.max(shown / 8, 0), 1)})`;

    // callouts: shown for the stage being built once it is mostly there; boxes kept apart
    const wide = innerWidth >= 1100;
    const cw = canvas.clientWidth;
    const live: { c: (typeof cos)[number]; x: number; y: number; bx: number; by: number; flip: boolean }[] = [];
    for (const c of cos) {
      const r = shown - c.stage;
      const on = r > 0.62 && r < 1.2 && (wide || c.text.length < 26);
      if (on) {
        if (!c.w) c.w = c.txt.offsetWidth || c.text.length * 7.4 + 16;
        const p = api.project(c.p);
        const flip = p.x + 30 + c.w > cw - 12;
        live.push({ c, x: p.x, y: p.y, bx: flip ? p.x - 30 - c.w : p.x + 30, by: p.y - 46, flip });
      }
      if (on !== c.on) { c.on = on; c.el.classList.toggle('on', on); }
    }
    live.sort((a, b) => a.by - b.by);
    for (let i = 1; i < live.length; i++) {
      for (let j = 0; j < i; j++) {
        const a = live[j], b = live[i];
        const overlapX = b.bx < a.bx + a.c.w + 8 && a.bx < b.bx + b.c.w + 8;
        if (overlapX && b.by < a.by + 30) b.by = a.by + 30;
      }
    }
    for (const l of live) {
      const tx = l.bx - l.x, ty = l.by - l.y;
      const ax = l.flip ? tx + l.c.w : tx, ay = ty + 22;
      const len = Math.hypot(ax, ay), ang = Math.atan2(ay, ax);
      l.c.el.style.transform = `translate3d(${l.x.toFixed(1)}px, ${l.y.toFixed(1)}px, 0)`;
      l.c.txt.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0)`;
      l.c.lead.style.width = `${len.toFixed(1)}px`;
      l.c.lead.style.transform = `rotate(${ang.toFixed(4)}rad)`;
    }
  });
}
