// Enhanced sequence: smooth scroll, scroll-mapped 3D build, callouts, HUD and card reveals.
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { createScene, THEMES, type SceneApi, type Region } from './scene';
import { CALLOUTS, STAGES } from './model';

/** Build-time stills (scripts/posters.mjs): render one stage into a fresh canvas and return a PNG. */
function posterHook() {
  (window as unknown as Record<string, unknown>).__sbPoster = (s: number, camS: number, w: number, h: number, region: Region, theme: 'a' | 'b' = 'a') => {
    const box = document.createElement('div');
    box.style.cssText = `position:fixed;left:0;top:0;width:${w}px;height:${h}px;z-index:9999`;
    const c = document.createElement('canvas');
    c.style.cssText = 'width:100%;height:100%;display:block';
    box.appendChild(c);
    document.body.appendChild(box);
    const api = createScene(c, { dpr: 1, region, preserve: true, theme: THEMES[theme] });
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
  const hud = root.querySelector<HTMLElement>('.story__hud')!;
  const panel = root.querySelector<HTMLElement>('.story__panel')!;
  // Phones/tablets: the model lives in a top panel below the HUD. The canvas still covers the whole sticky
  // stage (a canvas shorter than its sticky parent gets clipped by Chromium once the stage scrolls away);
  // it draws only inside the panel and stays transparent over the cards. Measured on resize.
  let hudBottom = 0, panelH = 0;
  const measurePanel = () => {
    const top = canvas.getBoundingClientRect().top;
    hudBottom = hud.getBoundingClientRect().bottom - top;
    panelH = panel.offsetHeight ? panel.clientHeight : 0;
  };
  // Desktop framing comes from the section (data-region="fx,cx,fy,cy"), so each direction can compose its own.
  const [fx, cx, fy, cy] = (root.dataset.region ?? '0.6,0.38,0.8,-0.04').split(',').map(Number);
  const desk: Region = { fx, cx, fy, cy };
  const theme = THEMES[root.dataset.theme === 'b' ? 'b' : 'a'];
  const region = (_vw: number, vh: number): Region => {
    if (!panelH) return desk;
    const top = Math.min(hudBottom + 8, panelH * 0.5), free = panelH - top - 8;
    // r is a loose bound: on a short, wide panel the model can run a little past it and still fit
    return { fx: 0.96, cx: 0, fy: (free / vh) * 1.15, cy: 1 - (2 * (top + free / 2)) / vh };
  };
  let api: SceneApi;
  try {
    measurePanel();
    api = createScene(canvas, { region, clip: () => panelH, alpha: !!panelH, theme });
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

  // ——— scroll -> stage progress s in [0, 9], measured per step so the HUD always names the card being read.
  // Desktop: the read line is the viewport center. Mobile: the bottom edge of the model panel, where a card
  // settles before it slides under the panel. A card at the read line <=> its stage is ~80% built.
  const items = Array.from(steps.children) as HTMLElement[];
  let tops: number[] = [], hs: number[] = [];
  let readY = 0, lead = 0.3;
  const measure = () => {
    const y0 = scrollY;
    tops = items.map((el) => el.getBoundingClientRect().top + y0);
    hs = items.map((el) => Math.max(el.offsetHeight, 1));
    const wide = innerWidth >= 1100;
    readY = wide ? innerHeight / 2 : panel.offsetHeight;
    lead = wide ? 0.3 : 0.8;
  };
  const progressAt = () => {
    const y = scrollY + readY;
    let i = 0;
    while (i < items.length - 1 && y >= tops[i + 1]) i++;
    return Math.min(Math.max(i + (y - tops[i]) / hs[i] + lead, 0), 9);
  };
  let target = 0;
  let shown = -1;
  ScrollTrigger.create({
    trigger: steps,
    start: 'top bottom',
    end: 'bottom top',
    onUpdate: () => { target = progressAt(); },
    onRefresh: () => { measure(); target = progressAt(); },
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

  const ro = new ResizeObserver(() => { measurePanel(); api.resize(); shown = -1; });
  ro.observe(canvas);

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
    // labels stay inside the model's band: clear of the screen edges and, on desktop, of the text column
    const bandL = wide && !panelH ? Math.max(12, ((desk.cx - desk.fx + 1) / 2) * cw) : 12;
    const bandR = wide && !panelH ? Math.min(cw - 12, ((desk.cx + desk.fx + 1) / 2) * cw) : cw - 12;
    const live: { c: (typeof cos)[number]; x: number; y: number; bx: number; by: number; flip: boolean }[] = [];
    for (const c of cos) {
      const r = shown - c.stage;
      const on = r > 0.62 && r < 1.2 && (wide || c.text.length < 26);
      if (on) {
        if (!c.w) c.w = c.txt.offsetWidth || c.text.length * 7.4 + 16;
        const p = api.project(c.p);
        const flip = p.x + 30 + c.w > bandR;
        const bx = Math.min(Math.max(flip ? p.x - 30 - c.w : p.x + 30, bandL), bandR - c.w);
        live.push({ c, x: p.x, y: p.y, bx, by: p.y - 46, flip });
      }
      if (on !== c.on) { c.on = on; c.el.classList.toggle('on', on); }
    }
    type L = (typeof live)[number];
    const overlapX = (a: L, b: L) => b.bx < a.bx + a.c.w + 8 && a.bx < b.bx + b.c.w + 8;
    live.sort((a, b) => a.by - b.by);
    for (let i = 1; i < live.length; i++) {
      for (let j = 0; j < i; j++) {
        const a = live[j], b = live[i];
        if (overlapX(a, b) && b.by < a.by + 30) b.by = a.by + 30;
      }
    }
    // A label pushed down onto a dot (its own or another's) is lifted above it instead.
    const BOX = 24;
    for (const b of live) {
      const d = live.find((d) => d.x > b.bx - 8 && d.x < b.bx + b.c.w + 8 && d.y > b.by - 8 && d.y < b.by + BOX + 8);
      if (!d) continue;
      b.by = Math.min(b.by, d.y - BOX - 12);
      for (const a of live) if (a !== b && overlapX(a, b) && Math.abs(a.by - b.by) < 30) b.by = a.by - 30;
    }
    // Phones/tablets: the HUD sits at the top of the panel; labels stay below it.
    if (panelH) {
      for (const b of live) b.by = Math.max(b.by, hudBottom + 6);
      live.sort((a, b) => a.by - b.by);
      for (let i = 1; i < live.length; i++) {
        for (let j = 0; j < i; j++) if (overlapX(live[j], live[i]) && live[i].by < live[j].by + 30) live[i].by = live[j].by + 30;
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
