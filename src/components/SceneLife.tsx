import { useEffect, useRef } from "react";

const VERT = `attribute vec2 p; varying vec2 uv; void main() { uv = vec2(p.x * .5 + .5, .5 - p.y * .5); gl_Position = vec4(p, 0., 1.); }`;

/*
 * Brings one painted backdrop to life. Positions are pixels of the 1536 x 1024 picture.
 * plate = the picture painted without the movable things; only needed when move() is used.
 * mask  = red: the movable things, green: where anything happens at all, blue: how bright the picture is there.
 * Each scene brings three small GLSL functions:
 *   vec2 move(vec2 q)          how far the movable thing at q has travelled
 *   vec2 bend(vec2 q)          the same for things painted into the background
 *   vec3 light(vec2 q, vec3 c, float glow)  glows, bubbles, screens
 */
const frag = (scene: string) => `precision highp float;
varying vec2 uv; uniform float t; uniform sampler2D pic, plate, mask;
const vec2 S = vec2(1536., 1024.);
vec2 turn(vec2 q, vec2 at, float a) { vec2 d = q - at; return at + vec2(d.x * cos(a) + d.y * sin(a), d.y * cos(a) - d.x * sin(a)) - q; }
float blob(vec2 q, vec2 at, vec2 r) { vec2 d = (q - at) / r; return exp(-dot(d, d)); }
float hash(float n) { return fract(sin(n * 91.7) * 437.58); }
${scene}
void main() {
  vec4 here = texture2D(mask, uv);
  if (here.g < .004) { gl_FragColor = vec4(0.); return; }
  vec2 q = uv * S;
  vec2 m = uv + move(q) / S, b = uv + bend(q) / S;
  // Where something movable was painted, show what is behind it.
  vec3 col = mix(texture2D(pic, b).rgb, texture2D(plate, uv).rgb, smoothstep(0., .2, texture2D(mask, b).r + here.r));
  vec4 thing = texture2D(mask, m);
  col = mix(col, texture2D(pic, m).rgb, thing.r);
  col = light(q, col, max(here.b * (1. - here.r), thing.b * thing.r));
  gl_FragColor = vec4(clamp(col, 0., 1.) * here.g, here.g);
}`;

const load = (src: string) => new Promise<HTMLImageElement>((ok, no) => {
  const im = new Image();
  im.onload = () => ok(im);
  im.onerror = no;
  im.src = src;
});

interface SceneLifeProps { pic: string; plate?: string; mask: string; scene: string }

/** Put inside <Scene>. Pauses off screen; the still picture shows when motion is reduced or WebGL is missing. */
const SceneLife = ({ pic, mask, scene, plate = mask }: SceneLifeProps) => {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const cv = canvas.current;
    if (!cv || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0, alive = true, visible = true, dispose = () => {};

    const start = (imgs: HTMLImageElement[]) => {
      const gl = cv.getContext("webgl", { premultipliedAlpha: true, antialias: false });
      if (!gl) return;
      const prog = gl.createProgram();
      for (const [type, code] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, frag(scene)]] as const) {
        const s = gl.createShader(type);
        if (!s) return;
        gl.shaderSource(s, code); gl.compileShader(s); gl.attachShader(prog, s);
        if (import.meta.env.DEV && !gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s));
      }
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
      gl.useProgram(prog);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      const p = gl.getAttribLocation(prog, "p");
      gl.enableVertexAttribArray(p);
      gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
      ["pic", "plate", "mask"].forEach((name, i) => {
        gl.activeTexture(gl.TEXTURE0 + i);
        gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, imgs[i]);
        for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
        gl.uniform1i(gl.getUniformLocation(prog, name), i);
      });
      const time = gl.getUniformLocation(prog, "t");
      const fit = () => {
        cv.width = Math.min(2304, Math.round(cv.clientWidth * Math.min(window.devicePixelRatio || 1, 2)));
        cv.height = Math.round(cv.width / 1.5);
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
      const lost = () => { cancelAnimationFrame(raf); io.disconnect(); cv.style.display = "none"; };
      cv.addEventListener("webglcontextlost", lost);
      dispose = () => { ro.disconnect(); io.disconnect(); cv.removeEventListener("webglcontextlost", lost); };
    };

    Promise.all([pic, plate, mask].map(load)).then(i => { if (alive) start(i); }).catch(() => undefined);
    return () => { alive = false; cancelAnimationFrame(raf); dispose(); };
  }, [pic, plate, mask, scene]);

  return <canvas ref={canvas} className="scene-life" />;
};

export default SceneLife;
