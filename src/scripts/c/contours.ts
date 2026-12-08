// Hero background: the lot before anything is built. Slow-moving topographic contours, every fifth line an
// index contour, warm where the ground is high and chalk-blue where it is low. One full-screen triangle and
// one fragment shader at reduced resolution; it stops when the hero is off screen and never runs with
// reduced motion. The shader compiles in parallel where the browser allows it, so the page never waits.

const VS = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`;

const FS = `#version 300 es
precision highp float;
uniform vec2 r; uniform float t; uniform float k; // resolution, time, narrow screen (0 or 1)
out vec4 o;
vec2 h2(vec2 p){ p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3))); return -1. + 2. * fract(sin(p) * 43758.5453); }
float n2(vec2 p){
  vec2 i = floor(p), f = fract(p), u = f * f * (3. - 2. * f);
  return mix(mix(dot(h2(i), f), dot(h2(i + vec2(1, 0)), f - vec2(1, 0)), u.x),
             mix(dot(h2(i + vec2(0, 1)), f - vec2(0, 1)), dot(h2(i + vec2(1, 1)), f - vec2(1, 1)), u.x), u.y);
}
float fbm(vec2 p){ float a = .5, s = 0.; mat2 m = mat2(1.6, 1.2, -1.2, 1.6); for (int i = 0; i < 3; i++){ s += a * n2(p); p = m * p; a *= .45; } return s; }
void main(){
  vec2 uv = gl_FragCoord.xy / r;
  vec2 p = (gl_FragCoord.xy - .5 * r) / r.y * (1. + .45 * k);
  float tt = t * .012;
  float e = fbm(p * .8 + vec2(tt, -tt * .7));
  e += .22 * (uv.x - .5) - .12 * uv.y;                       // the lot rises toward the right
  float v = e * 46.;
  float w = fwidth(v);
  float ln = 1. - smoothstep(.0, 1.05 * w, abs(fract(v + .5) - .5));          // each contour, a hairline
  float il = 1. - smoothstep(.0, 1.5 * w, abs(fract(v / 5. + .5) - .5) * 5.);  // every fifth, a touch heavier
  float h = smoothstep(-.3, .4, e);
  vec3 cool = vec3(.36, .62, 1.), warm = vec3(1., .45, .2), hot = vec3(1., .76, .46);
  vec3 c = mix(cool, warm, h); c = mix(c, hot, smoothstep(.6, 1., h));
  // the text side stays clear; on narrow screens the lines keep to the top right
  float mask = mix(smoothstep(.36, .8, uv.x), smoothstep(.25, 1., uv.x * .6 + uv.y * .7), k);
  mask *= smoothstep(.02, .3, uv.y);
  float glow = exp(-3. * length((uv - vec2(.8, .6)) * vec2(1., 1.3)));
  float a = (ln * .15 + il * .34) * mask * (.55 + .45 * glow) + glow * .08 * mask;
  o = vec4(c * a, a);
}`;

export function startContours(canvas: HTMLCanvasElement) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'low-power' });
  if (!gl) return;
  const par = gl.getExtension('KHR_parallel_shader_compile');
  const sh = (type: number, src: string) => { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const prog = gl.createProgram()!;
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS));
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
  gl.linkProgram(prog);

  const go = () => {
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      if (import.meta.env.DEV) console.error(gl.getProgramInfoLog(prog), gl.getAttachedShaders(prog)?.map((x) => gl.getShaderInfoLog(x)));
      return;
    }
    gl.useProgram(prog);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const uR = gl.getUniformLocation(prog, 'r'), uT = gl.getUniformLocation(prog, 't'), uK = gl.getUniformLocation(prog, 'k');

    // hairlines need close to full resolution; cap it for very dense screens
    const scale = Math.min(devicePixelRatio, 1.5) * 0.8;
    const resize = () => {
      const w = Math.max(1, Math.round(canvas.clientWidth * scale)), h = Math.max(1, Math.round(canvas.clientHeight * scale));
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      gl.viewport(0, 0, w, h);
      gl.uniform2f(uR, w, h);
      gl.uniform1f(uK, canvas.clientWidth < 720 ? 1 : 0);
    };
    new ResizeObserver(resize).observe(canvas);
    resize();

    let on = true, raf = 0, last = 0;
    const t0 = performance.now() - 40000 * Math.random();
    const draw = (now: number) => {
      raf = requestAnimationFrame(draw);
      if (now - last < 33) return; // ~30 fps: the ground moves slowly
      last = now;
      gl.uniform1f(uT, (now - t0) / 1000);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    new IntersectionObserver(([en]) => {
      on = en.isIntersecting;
      cancelAnimationFrame(raf);
      if (on) raf = requestAnimationFrame(draw);
    }).observe(canvas);
    requestAnimationFrame((n) => { draw(n); canvas.classList.add('is-on'); });
  };

  if (par) {
    const wait = () => (gl.getProgramParameter(prog, par.COMPLETION_STATUS_KHR) ? go() : setTimeout(wait, 50));
    wait();
  } else go();
}
