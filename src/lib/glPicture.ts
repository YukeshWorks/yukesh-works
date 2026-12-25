import { detail, onDetailChange, onPace } from "./pace";

const VERT = `attribute vec2 p; uniform vec4 win; varying vec2 uv; void main() { uv = win.xy + vec2(p.x * .5 + .5, .5 - p.y * .5) * win.zw; gl_Position = vec4(p, 0., 1.); }`;

interface Options {
  canvas: HTMLCanvasElement;
  /** Fragment shader. uv runs 0 to 1 over the whole picture; t = seconds. */
  frag: string;
  /** Sampler name and picture address. */
  textures: [string, string][];
  /** Most device pixels per CSS pixel, and most pixels across the whole picture. */
  maxDpr: number;
  maxWidth: number;
}

const load = (src: string) => new Promise<HTMLImageElement>((ok, no) => {
  const im = new Image();
  im.onload = () => ok(im);
  im.onerror = no;
  im.src = src;
});

/** Hands graphics memory back at once, unless the same canvas is about to be used again. */
export const freeWhenGone = (cv: HTMLCanvasElement, gl: WebGLRenderingContext) => {
  window.setTimeout(() => { if (!cv.isConnected) gl.getExtension("WEBGL_lose_context")?.loseContext(); }, 0);
};

/**
 * Runs a shader over a painted backdrop, but only over the part of it that is on screen: on a phone
 * that is about a third of the picture. Pauses off screen and frees its graphics memory when it closes.
 */
export const glPicture = ({ canvas: cv, frag, textures, maxDpr, maxWidth }: Options) => {
  let alive = true, dispose = () => {};

  const start = (imgs: HTMLImageElement[]) => {
    const gl = cv.getContext("webgl", { premultipliedAlpha: true, antialias: false, depth: false, stencil: false });
    const box = cv.parentElement, frame = cv.closest(".scene, .lamp");
    if (!gl || !box || !frame) return;
    const prog = gl.createProgram();
    for (const [type, code] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, frag]] as const) {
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
    imgs.forEach((im, i) => {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im);
      for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      gl.uniform1i(gl.getUniformLocation(prog, textures[i][0]), i);
      im.src = "";
    });
    const time = gl.getUniformLocation(prog, "t"), win = gl.getUniformLocation(prog, "win");

    // With a mouse the backdrop drifts a little, so keep some spare edge.
    const spare = window.matchMedia("(hover: hover) and (pointer: fine)").matches ? 34 : 3;
    const fit = () => {
      const b = box.getBoundingClientRect(), f = frame.getBoundingClientRect();
      if (!b.width || !b.height) return;
      const x0 = Math.max(0, (f.left - spare - b.left) / b.width), x1 = Math.min(1, (f.right + spare - b.left) / b.width);
      const y0 = Math.max(0, (f.top - spare - b.top) / b.height), y1 = Math.min(1, (f.bottom + spare - b.top) / b.height);
      if (x1 <= x0 || y1 <= y0) return;
      Object.assign(cv.style, { left: `${x0 * 100}%`, top: `${y0 * 100}%`, width: `${(x1 - x0) * 100}%`, height: `${(y1 - y0) * 100}%` });
      const k = Math.min(window.devicePixelRatio || 1, maxDpr, maxWidth / b.width) * detail();
      cv.width = Math.max(1, Math.round(b.width * (x1 - x0) * k));
      cv.height = Math.max(1, Math.round(b.height * (y1 - y0) * k));
      gl.viewport(0, 0, cv.width, cv.height);
      gl.uniform4f(win, x0, y0, x1 - x0, y1 - y0);
    };
    const draw = (now: number) => {
      gl.uniform1f(time, now / 1000);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      cv.style.opacity = "1";
    };
    fit();
    let stop: (() => void) | null = null;
    const ro = new ResizeObserver(fit);
    ro.observe(frame); ro.observe(box);
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting && !stop) stop = onPace(draw);
      else if (!e.isIntersecting && stop) { stop(); stop = null; }
    });
    io.observe(frame);
    const unwatch = onDetailChange(fit);
    const halt = () => { stop?.(); stop = null; io.disconnect(); ro.disconnect(); unwatch(); };
    // If the graphics chip drops the canvas, the still picture underneath takes over.
    const lost = () => { halt(); cv.style.display = "none"; };
    cv.addEventListener("webglcontextlost", lost);
    dispose = () => { cv.removeEventListener("webglcontextlost", lost); halt(); freeWhenGone(cv, gl); };
  };

  Promise.all(textures.map(([, src]) => load(src))).then(i => { if (alive) start(i); }).catch(() => undefined);
  return () => { alive = false; dispose(); };
};
