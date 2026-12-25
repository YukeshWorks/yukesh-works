import { useEffect, useRef, type RefObject } from "react";
import { detail, onDetailChange, onPace } from "@/lib/pace";
import { freeWhenGone } from "@/lib/glPicture";

const VERT = `attribute vec2 p; void main() { gl_Position = vec4(p, 0., 1.); }`;

/*
 * Behind the word and the portrait: a flat inked sun that beats like a speaker, sound bars around it,
 * dark clouds drifting across, and comic dots that swell with every beat and near the cursor.
 * All sizes are CSS pixels; sun = centre x, centre y, radius.
 */
const FRAG = `precision highp float;
uniform vec2 size, mouse; uniform float t, k, dim; uniform vec3 sun, ink, bg;
float hash(float n) { return fract(sin(n * 91.7) * 437.58); }
float beat(float x) { float f = fract(x); return exp(-f * 4.5) + .55 * exp(-fract(x + .62) * 6.); }
float bump(float x, float s) { float i = floor(x), f = fract(x) - .5; return sqrt(max(0., .25 - f * f)) * (.5 + hash(i + s)); }
// Height of a cloud's puffy top edge at x.
float puff(float x, float s) { return max(bump(x / 74., s) * 62., max(bump(x / 41. + .4, s + 7.) * 40., bump(x / 118. + .2, s + 3.) * 84.)); }
void main() {
  vec2 q = vec2(gl_FragCoord.x / k, size.y - gl_FragCoord.y / k);
  float r = sun.z, b = beat(t * .82), aa = 1. / k; vec2 d = q - sun.xy; float l = length(d), a = atan(d.y, d.x);
  float R = r * (1. + .018 * b);
  vec4 o = vec4(0.);

  // comic dots: a wave leaves the sun with each beat
  float cell = max(13., r * .052), c1 = .866, s1 = .5;
  vec2 g = vec2(q.x * c1 + q.y * s1, q.y * c1 - q.x * s1) / cell, id = floor(g) + .5, m = (g - id) * cell;
  vec2 at = vec2(id.x * c1 - id.y * s1, id.y * c1 + id.x * s1) * cell; float ld = length(at - sun.xy);
  float wave = pow(.5 + .5 * sin(ld / r * 5.2 - t * 5.15), 3.), near = exp(-dot(at - mouse, at - mouse) / (r * r * .22));
  float low = smoothstep(.42, 1., at.y / size.y), fall = exp(-max(0., ld - r) / (r * 1.35));
  float dot_ = cell * (.05 + .3 * wave * fall + .2 * low * (.5 + .5 * sin(at.x * .012 - t * 1.3 + at.y * .01)) + .36 * near);
  o = vec4(ink, 1.) * smoothstep(aa, -aa, length(m) - min(dot_, cell * .47)) * (.13 + .4 * wave * fall + .16 * low + .42 * near);

  // halo and thin sound rings
  o += vec4(ink, 1.) * exp(-max(0., l - R) / (r * .42)) * (.2 + .16 * b) * (1. - o.a);
  for (int i = 0; i < 3; i++) {
    float p = fract(t * .27 + float(i) / 3.), rr = R * (1.2 + p * .95) + r * .012 * sin(a * 11. + t * 3. + float(i));
    o += vec4(ink, 1.) * smoothstep(1.6, .4, abs(l - rr)) * (1. - p) * .5 * (1. - o.a);
  }
  // sound bars standing on the edge of the sun
  float n = 96., s = (a / 6.28318 + .5) * n, bi = floor(s), bx = abs(fract(s) - .5) * 6.28318 * l / n;
  float mir = abs(bi - n * .5), h = r * (.025 + .15 * pow(abs(sin(mir * .37 + t * 2.1) * sin(mir * .13 - t * 1.3) + .35 * sin(mir * 1.1 + t * 4.)), 1.3) * (.55 + .6 * b));
  float bar = smoothstep(aa, -aa, bx - r * .0165) * step(R * 1.045, l) * smoothstep(aa, -aa, l - R * 1.045 - h);
  o = mix(o, vec4(ink, 1.), bar * .95);

  // the sun: flat colour, dotted shade on its lower side, one ring like a record groove
  float disc = smoothstep(aa, -aa, l - R), shade = smoothstep(-.35, 1., (d.y * .85 - d.x * .3) / r);
  vec2 g2 = vec2(q.x * .7071 + q.y * .7071, q.y * .7071 - q.x * .7071) / (cell * .72); float dd = length(fract(g2) - .5);
  vec3 face = mix(ink, ink * .42, smoothstep(.04, -.04, dd - shade * .62));
  face = mix(face, ink * .55, smoothstep(1.8, .6, abs(l - R * .8 - r * .01 * sin(a * 7. + t))) * .7);
  o = mix(o, vec4(face, 1.), disc);

  // two inked clouds sliding across it
  for (int i = 0; i < 2; i++) {
    float f = float(i), y0 = sun.y + r * (.34 + .4 * f), x = q.x + t * (9. + 8. * f) * (f < .5 ? 1. : -1.) + f * 300.;
    float sc = r / 330., top = y0 - puff(x / sc, f * 13.) * sc, fade = smoothstep(r * 1.12, r * .8, abs(d.x));
    float body = smoothstep(aa, -aa, top - q.y) * smoothstep(r * .3, 0., q.y - y0) * fade;
    o = mix(o, vec4(bg, 1.), body * .94);
    o = mix(o, vec4(ink, 1.), smoothstep(2.4, 1.2, abs(q.y - top - 1.)) * fade * .85);
  }
  gl_FragColor = o * dim;
}`;

const hsl = (el: Element, name: string): [number, number, number] => {
  const [h, s, l] = getComputedStyle(el).getPropertyValue(name).trim().split(/\s+/).map(parseFloat);
  const f = (n: number) => { const k = (n + h / 30) % 12; return l / 100 - (s / 100) * Math.min(l / 100, 1 - l / 100) * Math.max(-1, Math.min(k - 3, 9 - k, 1)); };
  return [f(0), f(8), f(4)];
};

/** Follows the portrait's box, so the sun always sits behind the head. One still frame when motion is reduced. */
const AboutSun = ({ man }: { man: RefObject<HTMLDivElement> }) => {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const cv = canvas.current;
    const gl = cv?.getContext("webgl", { premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: true });
    if (!cv || !gl) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const prog = gl.createProgram();
    for (const [type, code] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) {
      const s = gl.createShader(type);
      if (!s) return;
      gl.shaderSource(s, code); gl.compileShader(s); gl.attachShader(prog, s);
    }
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const p = gl.getAttribLocation(prog, "p");
    gl.enableVertexAttribArray(p);
    gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
    const u = Object.fromEntries(["size", "mouse", "t", "k", "dim", "sun", "ink", "bg"].map(n => [n, gl.getUniformLocation(prog, n)]));

    let stop: (() => void) | null = null, tick = 0;
    const to = { x: -9999, y: -9999 }, cur = { x: -9999, y: -9999 };
    // Sizes and theme colours; the offset numbers do not include the portrait's entrance slide.
    const fit = () => {
      const w = cv.clientWidth, h = cv.clientHeight, m = man.current;
      if (!w || !m) return;
      const k = Math.min(window.devicePixelRatio || 1, 1.5) * detail(), small = w < 768;
      cv.width = Math.round(w * k); cv.height = Math.round(h * k);
      gl.viewport(0, 0, cv.width, cv.height);
      gl.uniform2f(u.size, w, h);
      gl.uniform1f(u.k, k);
      gl.uniform1f(u.dim, small ? 0.6 : 1);
      gl.uniform3f(u.sun, m.offsetLeft + m.offsetWidth * 0.6, m.offsetTop + m.offsetHeight * 0.37, m.offsetHeight * (small ? 0.3 : 0.35));
    };
    const colours = () => {
      gl.uniform3f(u.ink, ...hsl(cv, "--primary"));
      gl.uniform3f(u.bg, ...hsl(cv, "--background"));
    };
    const draw = (now: number) => {
      if (tick++ % 30 === 0) colours();
      if (cur.x < -5000) { cur.x = to.x; cur.y = to.y; }
      cur.x += (to.x - cur.x) * 0.12; cur.y += (to.y - cur.y) * 0.12;
      gl.uniform2f(u.mouse, cur.x, cur.y);
      gl.uniform1f(u.t, still ? 3 : now / 1000);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    const onMove = (e: PointerEvent) => { const r = cv.getBoundingClientRect(); to.x = e.clientX - r.left; to.y = e.clientY - r.top; };
    const ro = new ResizeObserver(() => { fit(); if (still) draw(0); });
    ro.observe(cv);
    const io = new IntersectionObserver(([e]) => {
      if (still) { if (e.isIntersecting) draw(0); }
      else if (e.isIntersecting && !stop) stop = onPace(draw);
      else if (!e.isIntersecting && stop) { stop(); stop = null; }
    });
    io.observe(cv);
    fit();
    const unwatch = onDetailChange(fit);
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => { stop?.(); unwatch(); ro.disconnect(); io.disconnect(); freeWhenGone(cv, gl); window.removeEventListener("pointermove", onMove); };
  }, [man]);

  return <canvas ref={canvas} className="about-sun" aria-hidden="true" />;
};

export default AboutSun;
