// Direction C renderer: the specimen as a lit, shadowed model on a transparent canvas, like a product
// photograph. Instanced boxes and rods; materials get their grain, flake and aggregate procedurally in
// the shader (no texture downloads), plus a fine darkening at every box edge so the model reads crisply.
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, InstancedMesh, BoxGeometry, CylinderGeometry,
  MeshStandardMaterial, Matrix4, Quaternion, Euler, Vector3, Color, DirectionalLight, HemisphereLight,
  PlaneGeometry, ShadowMaterial, Mesh, PCFShadowMap, NeutralToneMapping, SRGBColorSpace, PMREMGenerator,
} from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { parts, visibleAt, LAYER_LIFT, ANCHORS, PIVOT, BOUNDS, type Mat, type Part } from './model';

export interface Region { cx: number; cy: number; fx: number; fy: number }
export interface Pose {
  spin: number; // radians about the vertical, 0 = the hero view
  el: number; // camera elevation, radians
  explode: number; // 0..1
  stage: number; // 0..7, build stage shown (7 = complete)
  region: Region; // where the specimen sits, as a fraction of the canvas
}

const LOOK = (26 * Math.PI) / 180; // lens over the specimen's own frame, whatever the canvas
const AZ = Math.PI / 4; // camera looks into the corner along the diagonal

const MATS: Record<Mat, { color: string; rough: number; metal?: number; pat: number }> = {
  soil: { color: '#5b4637', rough: 1, pat: 1 },
  concrete: { color: '#bfbbb2', rough: 0.9, pat: 2 },
  membrane: { color: '#24262d', rough: 0.45, pat: 3 },
  rebar: { color: '#7d4f37', rough: 0.75, metal: 0.25, pat: 4 },
  chair: { color: '#8f949a', rough: 0.6, pat: 0 },
  form: { color: '#b48552', rough: 0.85, pat: 5 },
  steel: { color: '#c7ccd1', rough: 0.36, metal: 0.75, pat: 6 },
  lumber: { color: '#e6c48f', rough: 0.8, pat: 5 },
  pt: { color: '#b9b88c', rough: 0.8, pat: 5 },
  lvl: { color: '#e9c27f', rough: 0.75, pat: 5 },
  osb: { color: '#d2a865', rough: 0.88, pat: 7 },
  string: { color: '#ffffff', rough: 0.5, pat: 0 },
};

const NOISE = /* glsl */ `
float h31(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float vn(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y), f.z); }
float fbm(vec3 p){ return 0.5 * vn(p) + 0.25 * vn(p * 2.03) + 0.125 * vn(p * 4.01) + 0.0625 * vn(p * 8.07); }
`;

function material(m: Mat, rod: boolean) {
  const d = MATS[m];
  const mat = new MeshStandardMaterial({ color: new Color(d.color), roughness: d.rough, metalness: d.metal ?? 0 });
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vLp; varying vec3 vSc; varying vec3 vSeed;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vLp = position;
        #ifdef USE_INSTANCING
          vSc = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
          vSeed = instanceMatrix[3].xyz;
        #else
          vSc = vec3(1.0); vSeed = vec3(0.0);
        #endif`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vLp; varying vec3 vSc; varying vec3 vSeed;\n${NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        {
          vec3 q = vLp * vSc;
          float sd = h31(floor(vSeed * 7.31) + 0.5);
          float lng; vec2 ab;
          if (vSc.x >= vSc.y && vSc.x >= vSc.z) { lng = q.x; ab = q.yz; }
          else if (vSc.y >= vSc.z) { lng = q.y; ab = q.xz; }
          else { lng = q.z; ab = q.xy; }
          float k = 1.0;
          #if PAT == 1
            // a cut through the ground: soft strata, fine grit
            float y = q.y + 0.35 * fbm(vec3(q.x * 0.35, 0.0, q.z * 0.35) + 4.0);
            float band = 0.5 + 0.5 * sin(y * 4.2 + fbm(q * 0.8) * 2.0);
            k = mix(0.8, 1.08, band) * (0.9 + 0.2 * fbm(q * 6.0 + sd));
            k *= 1.0 - 0.22 * smoothstep(0.82, 0.9, vn(q * 22.0));
          #elif PAT == 2
            k = 0.9 + 0.13 * fbm(q * 2.2 + sd * 3.0);
            k *= 1.0 - 0.18 * smoothstep(0.84, 0.9, vn(q * 46.0));
          #elif PAT == 3
            k = 0.85 + 0.3 * fbm(q * 1.4);
          #elif PAT == 4
            k = 0.8 + 0.25 * step(0.5, fract(lng * 13.0)) + 0.1 * vn(q * 20.0);
          #elif PAT == 5
            float t = (ab.x + ab.y * 0.55) * 6.5 + fbm(vec3(lng * 0.22, ab * 2.5) + sd * 11.0) * 3.2;
            float ring = 0.5 + 0.5 * sin(t * 6.2831);
            k = mix(0.86, 1.05, smoothstep(0.15, 0.85, ring)) * mix(0.93, 1.05, sd);
            k *= 1.0 - 0.06 * vn(vec3(lng * 9.0, ab * 30.0));
          #elif PAT == 6
            k = 0.93 + 0.12 * vn(q * 28.0 + sd);
          #elif PAT == 7
            // oriented strands: long flakes in two directions, light and dark
            vec3 sq = q + sd * 5.0;
            float f1 = vn(vec3(sq.x * 2.2, sq.y * 9.0, sq.z * 9.0));
            float f2 = vn(vec3(sq.x * 9.0, sq.y * 2.4, sq.z * 2.4) + 7.0);
            float f3 = vn(sq * 26.0);
            k = 0.82 + 0.16 * f1 + 0.12 * f2 + 0.06 * f3;
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.42, 0.22), smoothstep(0.66, 0.8, f2 * 0.6 + f3 * 0.5) * 0.45);
          #endif
          diffuseColor.rgb *= k;
          #ifdef EDGE
            vec3 dd = (0.5 - abs(vLp)) * vSc;
            float mn = min(dd.x, min(dd.y, dd.z)), mx = max(dd.x, max(dd.y, dd.z));
            float mid = dd.x + dd.y + dd.z - mn - mx;
            diffuseColor.rgb *= mix(0.7, 1.0, smoothstep(0.0, 0.022, mid));
          #endif
        }`);
  };
  mat.defines = { PAT: d.pat, ...(rod ? {} : { EDGE: '' }) };
  mat.customProgramCacheKey = () => `sc-${m}-${rod ? 'r' : 'b'}`;
  return mat;
}

export function createSpecimen(canvas: HTMLCanvasElement, opts: { dpr?: number; preserve?: boolean; shadow?: number } = {}) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: !!opts.preserve, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = NeutralToneMapping;
  renderer.toneMappingExposure = 1.02;
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;

  const scene = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.32;
  pmrem.dispose();

  const camera = new PerspectiveCamera(30, 1, 0.5, 400);
  const spec = new Group();
  scene.add(spec);

  // light: a warm sun from over the camera's left shoulder, cool sky fill, a cool rim from behind
  const sun = new DirectionalLight('#fff0da', 3.6);
  sun.castShadow = true;
  const sz = opts.shadow ?? 2048;
  sun.shadow.mapSize.set(sz, sz);
  Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 30, bottom: -30, near: 1, far: 140 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.025;
  sun.shadow.radius = 3;
  scene.add(sun, sun.target);
  scene.add(new HemisphereLight('#e4e9ff', '#2f37a8', 0.75));
  const rim = new DirectionalLight('#c8d0ff', 0.9);
  scene.add(rim, rim.target);

  const shadowMat = new ShadowMaterial({ color: '#070b3d', opacity: 0.22 });
  const catcher = new Mesh(new PlaneGeometry(400, 400), shadowMat);
  catcher.rotation.x = -Math.PI / 2;
  catcher.receiveShadow = true;
  scene.add(catcher);

  // one instanced mesh per material and shape
  const boxG = new BoxGeometry(1, 1, 1);
  const rodG = new CylinderGeometry(0.5, 0.5, 1, 10, 1);
  const buckets = new Map<string, { mesh: InstancedMesh; list: Part[] }>();
  for (const p of parts) {
    const key = `${p.m}|${p.sh}`;
    if (!buckets.has(key)) buckets.set(key, { mesh: null as unknown as InstancedMesh, list: [] });
    buckets.get(key)!.list.push(p);
  }
  for (const b of buckets.values()) {
    const p0 = b.list[0];
    const mesh = new InstancedMesh(p0.sh === 'rod' ? rodG : boxG, material(p0.m, p0.sh === 'rod'), b.list.length);
    mesh.castShadow = p0.m !== 'string';
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    spec.add(mesh);
    b.mesh = mesh;
  }

  const m4 = new Matrix4(), q = new Quaternion(), e = new Euler(), v = new Vector3(), sc = new Vector3();
  const up0 = new Vector3(0, 1, 0);
  // vertical half-extent of every part, rotation included
  const halfY = parts.map((p) => {
    m4.makeRotationFromEuler(e.set(p.r?.[0] ?? 0, p.r?.[1] ?? 0, p.r?.[2] ?? 0));
    const el = m4.elements; // column-major: row 1 = elements[1], [5], [9]
    return (Math.abs(el[1]) * p.s[0] + Math.abs(el[5]) * p.s[1] + Math.abs(el[9]) * p.s[2]) / 2;
  });
  const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  // The stack opens one joint at a time, in build order: over explode 0..1 there are nine equal steps,
  // and in step j everything above layer j rises by that joint's gap (step 8 only holds on the roof).
  // explode = 1 is the fully opened stack, as before.
  const GAP = LAYER_LIFT.slice(1).map((y, j) => y - LAYER_LIFT[j]);
  const liftAt = (lay: number, x: number) => {
    const s = x * 9;
    let y = 0;
    for (let j = 0; j < lay; j++) y += GAP[j] * ease(Math.min(Math.max((s - j - 0.04) / 0.62, 0), 1));
    return y;
  };
  let vw = 1, vh = 1;
  let last = '';
  const pose: Pose = { spin: 0, el: 0.25, explode: 0, stage: 7, region: { cx: 0, cy: 0, fx: 1, fy: 1 } };

  function layout() {
    for (const b of buckets.values()) {
      b.list.forEach((p, i) => {
        const on = visibleAt(p, pose.stage);
        v.set(p.c[0] - PIVOT[0], p.c[1] + liftAt(p.lay, pose.explode), p.c[2] - PIVOT[2]);
        e.set(p.r?.[0] ?? 0, p.r?.[1] ?? 0, p.r?.[2] ?? 0);
        q.setFromEuler(e);
        sc.set(on ? p.s[0] : 0, on ? p.s[1] : 0, on ? p.s[2] : 0);
        b.mesh.setMatrixAt(i, m4.compose(v, q, sc));
      });
      b.mesh.instanceMatrix.needsUpdate = true;
    }
    catcher.position.y = BOUNDS.yMin - 0.002;
    // the floor shadow belongs to the model standing on the ground: it goes as soon as the stack lifts
    const off = Math.min(Math.max(pose.explode * 9 / 0.3, 0), 1);
    shadowMat.opacity = 0.22 * (1 - off * off * (3 - 2 * off));
    catcher.visible = shadowMat.opacity > 0.002;
  }

  /** Height range of what is shown, for framing. Spin is left out on purpose: the frame stays still while it turns. */
  function extent() {
    let y0 = Infinity, y1 = -Infinity;
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i];
      if (!visibleAt(p, pose.stage)) continue;
      const lift = liftAt(p.lay, pose.explode);
      const h = halfY[i];
      y0 = Math.min(y0, p.c[1] - h + lift);
      y1 = Math.max(y1, p.c[1] + h + lift);
    }
    return [y0, y1];
  }

  function frame() {
    const { region } = pose;
    const [y0, y1] = extent();
    const yc = (y0 + y1) / 2;
    const target = new Vector3(0, yc, 0);
    const dir = new Vector3(Math.sin(AZ) * Math.cos(pose.el), Math.sin(pose.el), Math.cos(AZ) * Math.cos(pose.el));
    // fit the visible box into the region with the specimen's own lens
    const frameAspect = (region.fx * vw) / Math.max(region.fy * vh, 1);
    const tanV = Math.tan(LOOK / 2), tanH = tanV * frameAspect, margin = 0.94;
    const up = new Vector3(0, 1, 0);
    const right = new Vector3().crossVectors(up, dir).normalize();
    const camUp = new Vector3().crossVectors(dir, right).normalize();
    let d = 0;
    const xs = [-2.2 - PIVOT[0], 8 - PIVOT[0]], zs = [-2.2 - PIVOT[2], 6 - PIVOT[2]];
    for (const x of xs) for (const z of zs) for (const y of [y0, y1]) {
      const p = new Vector3(x, y - yc, z);
      const r = p.dot(right), u = p.dot(camUp), f = p.dot(dir);
      d = Math.max(d, f + Math.abs(u) / (tanV * margin), f + Math.abs(r) / (tanH * margin));
    }
    camera.fov = (2 * Math.atan(tanV / Math.max(region.fy, 0.05)) * 180) / Math.PI;
    camera.aspect = vw / vh;
    camera.position.copy(target).addScaledVector(dir, d);
    camera.up.set(0, 1, 0);
    camera.lookAt(target);
    camera.updateProjectionMatrix();
    camera.projectionMatrix.elements[8] = -region.cx;
    camera.projectionMatrix.elements[9] = -region.cy;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();

    // sun from over the left shoulder, rim from behind right; both follow the camera
    sun.target.position.copy(target);
    sun.position.copy(target).addScaledVector(dir, 30).addScaledVector(right, -26).addScaledVector(up, 38);
    rim.target.position.copy(target);
    rim.position.copy(target).addScaledVector(dir, -30).addScaledVector(right, 22).addScaledVector(up, 12);
    sun.shadow.camera.updateProjectionMatrix();
  }

  function setPose(p: Partial<Pose>) {
    Object.assign(pose, p);
    if (p.region) pose.region = { ...p.region };
  }

  function render() {
    const key = `${pose.stage}|${pose.explode.toFixed(4)}`;
    if (key !== last) { layout(); last = key; }
    spec.rotation.y = pose.spin;
    frame();
    renderer.render(scene, camera);
  }

  function resize(w?: number, h?: number, dpr?: number) {
    const r = canvas.getBoundingClientRect();
    vw = Math.max(1, Math.round(w ?? r.width));
    vh = Math.max(1, Math.round(h ?? r.height));
    renderer.setPixelRatio(dpr ?? opts.dpr ?? Math.min(devicePixelRatio, 2));
    renderer.setSize(vw, vh, false);
  }

  /** Screen position (canvas px) of a layer's callout point, after spin and lift. */
  const pt = new Vector3();
  function anchor(lay: number): [number, number, number] {
    const a = ANCHORS[lay];
    pt.set(a[0] - PIVOT[0], a[1] + liftAt(lay, pose.explode), a[2] - PIVOT[2]).applyAxisAngle(up0, pose.spin).project(camera);
    return [((pt.x + 1) / 2) * vw, ((1 - pt.y) / 2) * vh, pt.z];
  }

  resize();
  return { renderer, setPose, render, resize, anchor, pose, get size() { return [vw, vh]; } };
}
export type Specimen = ReturnType<typeof createSpecimen>;
