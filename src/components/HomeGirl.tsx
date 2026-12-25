import { useEffect, useRef } from "react";
import plateSrc from "@/assets/art/home-plate.webp";
import hairSrc from "@/assets/art/home-hair.webp";
import girlSrc from "@/assets/art/home-girl.webp";
import maskSrc from "@/assets/art/home-mask.webp";
import blinkSrc from "@/assets/art/home-blink.webp";

// Size of the cut-out in the 1536 x 1024 picture; its place on the page is set in index.css (.girl).
const W = 684, H = 828;

const VERT = `attribute vec2 p; varying vec2 uv; void main() { uv = vec2(p.x * .5 + .5, .5 - p.y * .5); gl_Position = vec4(p, 0., 1.); }`;

/*
 * Three layers: background, hair, then her and her clothes. Only the hair and the loose cloth are pushed
 * around by the wind, so the background never wobbles and the hair slides behind the jacket.
 * Mask: red = hair, green = her and her clothes, blue = how freely the hair moves (roots 0, tips 1).
 */
const FRAG = `precision highp float;
varying vec2 uv; uniform float t; uniform sampler2D plate, hair, girl, mask;
const vec2 S = vec2(${W}., ${H}.);
vec2 cloth(vec2 q, vec2 at, float size, vec2 push, float k) {
  vec2 d = (q - at) / size; float w = exp(-dot(d, d));
  return w * push * (sin(t * 1.7 + k + (q.x - q.y) * .022) + .4 * sin(t * 3.3 + k * 2. + q.y * .05));
}
void main() {
  vec2 q = uv * S;
  float gust = .62 + .26 * sin(t * .53) + .12 * sin(t * 1.27 + 1.);
  float f = texture2D(mask, uv).b, y = q.y * .043;
  vec2 h = f * gust * vec2(5. + 10. * sin(t * 1.9 - y) + 3.6 * sin(t * 3.4 - y * 1.9 + q.x * .03), 3. * cos(t * 1.9 - y));
  vec2 c = cloth(q, vec2(205., 318.), 42., vec2(2.6, 1.4), 0.)   // left sleeve
         + cloth(q, vec2(534., 402.), 52., vec2(3., 1.6), 1.6)     // right sleeve
         + cloth(q, vec2(452., 182.), 26., vec2(2.2, 1.2), 2.4)    // collar
         + cloth(q, vec2(574., 505.), 60., vec2(3.6, 1.8), 3.1)    // back of the jacket
         + cloth(q, vec2(150., 560.), 72., vec2(4., 1.6), .8)      // trouser legs
         + cloth(q, vec2(415., 650.), 78., vec2(4., 1.6), 2.2)
         + cloth(q, vec2(388., 172.), 20., vec2(2., .6), 4.);      // loose strand on the collar
  vec2 hu = uv - h / S, cu = uv - c / S;
  vec3 col = texture2D(plate, uv).rgb;
  col = mix(col, texture2D(hair, hu).rgb, texture2D(mask, hu).r);
  col = mix(col, texture2D(girl, cu).rgb, texture2D(mask, cu).g);
  vec2 e = smoothstep(vec2(0.), vec2(.03), uv) * smoothstep(vec2(0.), vec2(.03), 1. - uv);
  float a = e.x * e.y;
  gl_FragColor = vec4(col * a, a);
}`;

const load = (src: string) => new Promise<HTMLImageElement>((ok, no) => {
  const im = new Image();
  im.onload = () => ok(im);
  im.onerror = no;
  im.src = src;
});

/** Wind in her hair and clothes, and a blink every few seconds. A still picture when motion is reduced. */
const HomeGirl = () => {
  const canvas = useRef<HTMLCanvasElement>(null);
  const eyes = useRef<HTMLDivElement>(null);

  // Blink: the 12 frames once, in order, then a pause with the eyes open.
  useEffect(() => {
    const el = eyes.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let timer = 0, frame = 0, alive = true;
    const step = () => {
      el.style.visibility = "visible";
      el.style.backgroundPosition = `${((frame % 4) / 3) * 100}% ${(Math.floor(frame / 4) / 2) * 100}%`;
      frame = (frame + 1) % 12;
      timer = window.setTimeout(step, frame ? 42 : 2600 + Math.random() * 2600);
    };
    load(blinkSrc).then(() => { if (alive) timer = window.setTimeout(step, 1200); }).catch(() => undefined);
    return () => { alive = false; window.clearTimeout(timer); };
  }, []);

  useEffect(() => {
    const cv = canvas.current;
    if (!cv || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0, alive = true, visible = true, dispose = () => {};

    const start = (imgs: HTMLImageElement[]) => {
      const gl = cv.getContext("webgl", { premultipliedAlpha: true, antialias: false });
      if (!gl) return;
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
      ["plate", "hair", "girl", "mask"].forEach((name, i) => {
        gl.activeTexture(gl.TEXTURE0 + i);
        gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, imgs[i]);
        for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
        gl.uniform1i(gl.getUniformLocation(prog, name), i);
      });
      const time = gl.getUniformLocation(prog, "t");
      const fit = () => {
        const w = Math.min(W * 2, Math.round(cv.clientWidth * Math.min(window.devicePixelRatio || 1, 2)));
        cv.width = w; cv.height = Math.round(w * H / W);
        gl.viewport(0, 0, cv.width, cv.height);
      };
      fit();
      const draw = (now: number) => {
        raf = visible ? requestAnimationFrame(draw) : 0;
        gl.uniform1f(time, now / 1000);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        cv.style.opacity = "1";
      };
      const ro = new ResizeObserver(fit);
      ro.observe(cv);
      const io = new IntersectionObserver(([e]) => {
        visible = e.isIntersecting;
        if (visible && !raf) raf = requestAnimationFrame(draw);
      });
      io.observe(cv);
      // If the graphics chip drops the canvas, the still picture underneath takes over.
      const lost = () => { cancelAnimationFrame(raf); io.disconnect(); cv.style.display = "none"; };
      cv.addEventListener("webglcontextlost", lost);
      dispose = () => { ro.disconnect(); io.disconnect(); cv.removeEventListener("webglcontextlost", lost); };
    };

    Promise.all([plateSrc, hairSrc, girlSrc, maskSrc].map(load)).then(i => { if (alive) start(i); }).catch(() => undefined);
    return () => { alive = false; cancelAnimationFrame(raf); dispose(); };
  }, []);

  return (
    <>
      <canvas ref={canvas} className="girl" />
      <div ref={eyes} className="girl-eyes" style={{ backgroundImage: `url(${blinkSrc})` }} />
    </>
  );
};

export default HomeGirl;
