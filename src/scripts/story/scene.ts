// The 3D sequence: one orthographic axonometric view of the house going up, stage by stage.
// Every element draws in as a line first, drops into place, then fills with a dithered fade.
import {
  WebGLRenderer, Scene, OrthographicCamera, BufferGeometry, BufferAttribute, Mesh, ShaderMaterial,
  Vector3, Color, ColorManagement, LinearSRGBColorSpace, DoubleSide, FrontSide, InstancedBufferAttribute,
} from 'three';
import { LineSegments2 } from 'three/examples/jsm/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/examples/jsm/lines/LineSegmentsGeometry.js';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';
import { elements, POUR_OUTLINE, CAMERA, LEVELS, type El, type Kind, type CamKey } from './model';

ColorManagement.enabled = false;

/** Colors of one visual direction. A = drawing set on paper; B = night site, hi-vis lime on asphalt. */
export interface Theme {
  bg: string; ink: string; siteInk: string; accent: string;
  /** soil hatch: < 0 darkens cut faces (light theme), > 0 lightens them (dark theme) */
  hatch: number;
  color: Record<Kind, string>;
}
export const THEMES: Record<'a' | 'b', Theme> = {
  a: {
    bg: '#f1efe8', ink: '#16171a', siteInk: '#8f8b80', accent: '#ff4f1f', hatch: -0.16,
    color: {
      soil: '#e3dfd4', concrete: '#d2cfc7', form: '#eadfc6', steel: '#34363b', hardware: '#7e838b',
      lumber: '#e6d2ab', joist: '#ead9b6', pt: '#cdd0b4', sheath: '#dcc59b', membrane: '#cdd1cf',
      prefab: '#50545c', string: '#ff4f1f',
    },
  },
  b: {
    bg: '#0c0c0b', ink: '#e9e5da', siteInk: '#5a5852', accent: '#d4ff2a', hatch: 0.9,
    color: {
      soil: '#1a1a18', concrete: '#4b4a46', form: '#3a3329', steel: '#bdbdb8', hardware: '#8e908d',
      lumber: '#5c4d36', joist: '#66573e', pt: '#454d39', sheath: '#6d5938', membrane: '#363c3e',
      prefab: '#a3a5a7', string: '#d4ff2a',
    },
  },
};
const DROP: number[] = [0.6, 0.3, 0.6, 0, 0.8, 0.7, 1.0, 1.4];

const vec3 = (hex: string) => { const c = new Color(hex); return new Vector3(c.r, c.g, c.b); };

type U = { value: number };
interface StageUniforms { reveal: U; drop: U; w: U; level: U }

const meshVert = /* glsl */ `
  attribute float aSeq;
  uniform float uReveal, uDrop, uW;
  varying vec3 vN;
  varying vec3 vWp;
  varying float vE;
  void main() {
    float e = clamp((uReveal - aSeq * (1.0 - uW)) / uW, 0.0, 1.0);
    vE = e;
    float lp = clamp(e * 2.0, 0.0, 1.0);
    vec4 wp = modelMatrix * vec4(position, 1.0);
    wp.y += (1.0 - smoothstep(0.0, 1.0, lp)) * uDrop;
    vWp = wp.xyz;
    vN = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const meshFrag = /* glsl */ `
  uniform vec3 uColor, uGlowColor;
  uniform float uHide, uLevel, uHatch, uHatchK, uGlow;
  varying vec3 vN;
  varying vec3 vWp;
  varying float vE;
  float bayer(vec2 p) {
    ivec2 i = ivec2(mod(p, 4.0));
    int k = i.x + i.y * 4;
    float m[16] = float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);
    return (m[k] + 0.5) / 16.0;
  }
  void main() {
    float fp = clamp(vE * 2.0 - 1.0, 0.0, 1.0) * (1.0 - uHide);
    if (fp < 0.999 && fp <= bayer(gl_FragCoord.xy)) discard;
    if (vWp.y > uLevel) discard;
    vec3 n = gl_FrontFacing ? normalize(vN) : vec3(0.0, 1.0, 0.0);
    float shade = 0.70 + 0.30 * n.y + 0.15 * n.z - 0.02 * n.x;
    vec3 col = uColor * clamp(shade, 0.45, 1.0);
    if (uHatch > 0.5 && abs(n.y) < 0.5) {
      // earth hatch on cut faces: 45-degree lines, constant width on screen
      float g = (vWp.y + (abs(n.x) > 0.5 ? vWp.z : vWp.x) * (n.x + n.z > 0.0 ? 1.0 : -1.0)) * 1.6;
      float d = abs(fract(g) - 0.5) / fwidth(g);
      col *= 1.0 + uHatchK * (1.0 - clamp(d - 0.6, 0.0, 1.0));
    }
    col = mix(col, uGlowColor, uGlow * 0.10);
    gl_FragColor = vec4(col, 1.0);
  }
`;

interface Group { stage: number; kind: Kind; until?: number; els: El[] }

export type Region = { fx: number; cx: number; fy: number; cy: number };

export interface SceneApi {
  setProgress(s: number, camS?: number): void;
  resize(): void;
  render(): void;
  project(p: [number, number, number]): { x: number; y: number; visible: boolean };
  dispose(): void;
  readonly canvas: HTMLCanvasElement;
}

export function createScene(
  canvas: HTMLCanvasElement,
  opts: {
    dpr?: number;
    region?: Region | ((vw: number, vh: number) => Region);
    theme?: Theme;
    /** Draw only the top N CSS px of the canvas; the rest stays transparent (needs alpha). */
    clip?: () => number;
    alpha?: boolean;
    preserve?: boolean;
  } = {},
): SceneApi {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: !!opts.alpha, powerPreference: 'high-performance', preserveDrawingBuffer: !!opts.preserve });
  renderer.outputColorSpace = LinearSRGBColorSpace;
  const T = opts.theme ?? THEMES.a;
  renderer.setClearColor(new Color(T.bg), 1);
  renderer.setPixelRatio(Math.min(opts.dpr ?? window.devicePixelRatio, 2));

  const scene = new Scene();
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 400);

  // ——— uniforms ———
  const stageU: StageUniforms[] = Array.from({ length: 8 }, (_, i) => ({
    reveal: { value: 0 }, drop: { value: DROP[i] }, w: { value: i === 1 || i === 4 ? 0.5 : 0.36 }, level: { value: 1e5 },
  }));
  const siteU: StageUniforms = { reveal: { value: 1 }, drop: { value: 0 }, w: { value: 1 }, level: { value: 1e5 } };
  const hideU = new Map<number, U>();
  const glowU: U = { value: 0 };
  const accentU = { value: new Color(T.accent) };
  const glowColor = vec3(T.accent);
  const lineMats: { mat: LineMaterial; stage: number }[] = [];
  const hideFor = (until?: number): U => {
    if (until === undefined) return { value: 0 };
    if (!hideU.has(until)) hideU.set(until, { value: 0 });
    return hideU.get(until)!;
  };

  // ——— group elements by stage + kind + removal ———
  const groups = new Map<string, Group>();
  for (const e of elements()) {
    const key = `${e.stage}|${e.kind}|${e.until ?? ''}`;
    if (!groups.has(key)) groups.set(key, { stage: e.stage, kind: e.kind, until: e.until, els: [] });
    groups.get(key)!.els.push(e);
  }

  const tmp = new Vector3();
  const corners = (e: El): Vector3[] => {
    const [cx, cy, cz] = e.c, [sx, sy, sz] = e.s;
    const out: Vector3[] = [];
    const cr = Math.cos(e.rx ?? 0), sr = Math.sin(e.rx ?? 0);
    for (let i = 0; i < 8; i++) {
      const x = (i & 1 ? 0.5 : -0.5) * sx, y = (i & 2 ? 0.5 : -0.5) * sy, z = (i & 4 ? 0.5 : -0.5) * sz;
      out.push(new Vector3(cx + x, cy + y * cr - z * sr, cz + y * sr + z * cr));
    }
    return out;
  };
  // faces as corner indices (counter-clockwise from outside) + local normal
  const FACES: [number[], [number, number, number]][] = [
    [[1, 3, 7, 5], [1, 0, 0]], [[0, 4, 6, 2], [-1, 0, 0]],
    [[2, 6, 7, 3], [0, 1, 0]], [[0, 1, 5, 4], [0, -1, 0]],
    [[4, 5, 7, 6], [0, 0, 1]], [[0, 2, 3, 1], [0, 0, -1]],
  ];
  const EDGES = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];

  for (const g of groups.values()) {
    const U = g.stage < 0 ? siteU : stageU[g.stage];
    const hide = hideFor(g.until);
    const n = g.els.length;
    const pos = new Float32Array(n * 24 * 3), nor = new Float32Array(n * 24 * 3), seq = new Float32Array(n * 24);
    const idx = new Uint32Array(n * 36);
    const segs: number[] = [], segSeq: number[] = [];
    g.els.forEach((e, k) => {
      const c = corners(e);
      const cr = Math.cos(e.rx ?? 0), sr = Math.sin(e.rx ?? 0);
      FACES.forEach(([f, nn], fi) => {
        const nx = nn[0], ny = nn[1] * cr - nn[2] * sr, nz = nn[1] * sr + nn[2] * cr;
        f.forEach((ci, vi) => {
          const o = (k * 24 + fi * 4 + vi) * 3;
          pos[o] = c[ci].x; pos[o + 1] = c[ci].y; pos[o + 2] = c[ci].z;
          nor[o] = nx; nor[o + 1] = ny; nor[o + 2] = nz;
          seq[k * 24 + fi * 4 + vi] = e.order;
        });
        const b = k * 24 + fi * 4, io = (k * 6 + fi) * 6;
        idx.set([b, b + 1, b + 2, b, b + 2, b + 3], io);
      });
      if (e.edges !== false) {
        for (const [a, b] of EDGES) {
          segs.push(c[a].x, c[a].y, c[a].z, c[b].x, c[b].y, c[b].z);
          segSeq.push(e.order);
        }
      }
    });
    const geo = new BufferGeometry();
    geo.setAttribute('position', new BufferAttribute(pos, 3));
    geo.setAttribute('normal', new BufferAttribute(nor, 3));
    geo.setAttribute('aSeq', new BufferAttribute(seq, 1));
    geo.setIndex(new BufferAttribute(idx, 1));
    const mat = new ShaderMaterial({
      uniforms: {
        uColor: { value: vec3(T.color[g.kind]) }, uGlowColor: { value: glowColor }, uGlow: g.stage < 0 ? { value: 0 } : glowU,
        uReveal: U.reveal, uDrop: U.drop, uW: U.w, uLevel: U.level, uHide: hide,
        uHatch: { value: g.kind === 'soil' ? 1 : 0 }, uHatchK: { value: T.hatch },
      },
      vertexShader: meshVert,
      fragmentShader: meshFrag,
      side: g.kind === 'concrete' ? DoubleSide : FrontSide,
      polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1,
    });
    const mesh = new Mesh(geo, mat);
    mesh.frustumCulled = false;
    scene.add(mesh);
    if (segs.length) addLines(segs, segSeq, U, hide, g.stage, g.kind === 'soil' ? 0.55 : 1);
  }

  // outline of the monolithic pour
  {
    const segs: number[] = [], sq: number[] = [];
    for (const pl of POUR_OUTLINE) for (let i = 0; i < pl.length - 1; i++) { segs.push(...pl[i], ...pl[i + 1]); sq.push(0); }
    addLines(segs, sq, stageU[3], { value: 0 }, 3, 1);
  }

  function addLines(segs: number[], sq: number[], U: StageUniforms, hide: U, stage: number, opacity: number) {
    const geo = new LineSegmentsGeometry();
    geo.setPositions(segs);
    geo.setAttribute('aSeq', new InstancedBufferAttribute(new Float32Array(sq), 1));
    const mat = new LineMaterial({ color: new Color(T.ink).getHex(), linewidth: 1.1, transparent: true, opacity, depthWrite: false });
    mat.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, { uReveal: U.reveal, uDrop: U.drop, uW: U.w, uLevel: U.level, uHide: hide });
      const v0 = shader.vertexShader;
      shader.vertexShader = v0
        .replace('attribute vec3 instanceEnd;', `attribute vec3 instanceEnd;
          attribute float aSeq;
          uniform float uReveal, uDrop, uW, uHide;
          varying float vLp;
          varying float vFp;
          varying float vWy;`)
        .replace(
          /vec4 start = modelViewMatrix \* vec4\( instanceStart, 1\.0 \);\s*vec4 end = modelViewMatrix \* vec4\( instanceEnd, 1\.0 \);/,
          `float e_ = clamp((uReveal - aSeq * (1.0 - uW)) / uW, 0.0, 1.0);
          float lp_ = clamp(e_ * 2.0, 0.0, 1.0);
          vLp = lp_ * (1.0 - uHide);
          vFp = clamp(e_ * 2.0 - 1.0, 0.0, 1.0);
          float dy_ = (1.0 - smoothstep(0.0, 1.0, lp_)) * uDrop;
          vec3 iS = instanceStart + vec3(0.0, dy_, 0.0);
          vec3 iE = mix(instanceStart, instanceEnd, lp_) + vec3(0.0, dy_, 0.0);
          vWy = (position.y < 0.5) ? iS.y : iE.y;
          vec4 start = modelViewMatrix * vec4( iS, 1.0 );
          vec4 end = modelViewMatrix * vec4( iE, 1.0 );`,
        );
      if (shader.vertexShader === v0 || !shader.vertexShader.includes('vLp = ')) throw new Error('line shader patch failed');
      Object.assign(shader.uniforms, { uAccent: accentU, uGlowL: stage < 0 ? { value: 0 } : glowU });
      shader.fragmentShader = `uniform float uLevel, uGlowL;\nuniform vec3 uAccent;\nvarying float vLp;\nvarying float vFp;\nvarying float vWy;\n` +
        shader.fragmentShader
          .replace('void main() {', 'void main() {\n\t\t\tif ( vLp <= 0.001 || vWy > uLevel + 0.001 ) discard;')
          .replace('vec4 diffuseColor = vec4( diffuse, alpha );', 'vec4 diffuseColor = vec4( mix( uAccent, diffuse, smoothstep( 0.0, 1.0, vFp ) * ( 1.0 - uGlowL ) ), alpha );');
    };
    const line = new LineSegments2(geo, mat);
    line.frustumCulled = false;
    line.renderOrder = 2;
    scene.add(line);
    lineMats.push({ mat, stage });
  }

  // ——— camera ———
  let vw = 1, vh = 1;
  const ink = new Color(T.ink), siteInk = new Color(T.siteInk);
  const key = (s: number): CamKey => {
    const t = Math.min(Math.max(s - 0.5, 0), CAMERA.length - 1);
    const i = Math.min(Math.floor(t), CAMERA.length - 2);
    let f = t - i;
    f = f * f * (3 - 2 * f);
    const a = CAMERA[i], b = CAMERA[i + 1];
    const m = (x: number, y: number) => x + (y - x) * f;
    return { az: m(a.az, b.az), el: m(a.el, b.el), r: m(a.r, b.r), t: [m(a.t[0], b.t[0]), m(a.t[1], b.t[1]), m(a.t[2], b.t[2])] };
  };

  function frame(k: CamKey) {
    const az = (k.az * Math.PI) / 180, el = (k.el * Math.PI) / 180;
    const dir = new Vector3(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az));
    camera.position.set(k.t[0], k.t[1], k.t[2]).addScaledVector(dir, 150);
    camera.up.set(0, 1, 0);
    camera.lookAt(k.t[0], k.t[1], k.t[2]);
    const aspect = vw / vh;
    const wide = vw >= 1100;
    // free region for the model, in NDC: desktop = right of the text column; mobile = the top panel, under the HUD
    const R = typeof opts.region === 'function' ? opts.region(vw, vh)
      : opts.region ?? (wide ? { fx: 0.6, cx: 0.38, fy: 0.8, cy: -0.04 } : { fx: 0.94, cx: 0, fy: 0.62, cy: -0.18 });
    const { fx, cx, fy, cy } = R;
    const H = Math.max(k.r / fy, k.r / (aspect * fx));
    camera.left = -H * aspect * (1 + cx); camera.right = H * aspect * (1 - cx);
    camera.top = H * (1 - cy); camera.bottom = -H * (1 + cy);
    camera.near = 1; camera.far = 400;
    camera.updateProjectionMatrix();
  }

  let progress = 0, camProgress = 0;
  function setProgress(s: number, camS = s) {
    progress = s;
    camProgress = camS;
    for (let i = 0; i < 8; i++) {
      const r = Math.min(Math.max(s - i, 0), 1);
      if (i === 3) {
        stageU[3].reveal.value = r > 0.001 ? 1 : 0;
        stageU[3].level.value = r >= 0.999 ? 1e5 : LEVELS.footBottom - 0.05 + (0.05 - LEVELS.footBottom + 0.05) * r;
      } else stageU[i].reveal.value = r;
    }
    for (const [until, u] of hideU) u.value = Math.min(Math.max((s - until) * 2.5, 0), 1);
    glowU.value = Math.min(Math.max((s - 8.05) / 0.4, 0), 1);
    for (const { mat, stage } of lineMats) mat.color.copy(stage < 0 ? siteInk : ink);
    frame(key(camS));
  }

  function resize() {
    const r = canvas.getBoundingClientRect();
    vw = Math.max(1, Math.round(r.width)); vh = Math.max(1, Math.round(r.height));
    renderer.setSize(vw, vh, false);
    for (const { mat } of lineMats) { mat.resolution.set(vw, vh); mat.linewidth = vw < 700 ? 1.05 : 1.1; }
    frame(key(camProgress));
  }

  function render() {
    const ch = opts.clip?.() ?? 0;
    if (ch > 0 && ch < vh) {
      renderer.setScissorTest(true);
      renderer.setScissor(0, vh - ch, vw, ch);
    } else renderer.setScissorTest(false);
    renderer.render(scene, camera);
  }

  function project(p: [number, number, number]) {
    tmp.set(p[0], p[1], p[2]).project(camera);
    return { x: (tmp.x * 0.5 + 0.5) * vw, y: (-tmp.y * 0.5 + 0.5) * vh, visible: Math.abs(tmp.x) < 1 && Math.abs(tmp.y) < 1 };
  }

  function dispose() {
    scene.traverse((o) => {
      const m = o as Mesh;
      m.geometry?.dispose();
      (m.material as ShaderMaterial | undefined)?.dispose?.();
    });
    renderer.dispose();
  }

  resize();
  setProgress(0);
  return { setProgress, resize, render, project, dispose, canvas };
}

