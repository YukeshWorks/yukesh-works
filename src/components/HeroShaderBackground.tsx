import { useEffect, useRef, useState } from "react";

// Home background, drawn live on the GPU instead of a video:
// a glowing "signal eye" (iris, pupil, rim light) inside rotating HUD rings,
// over a slow nebula, with orbiting sparks, light rays, scanlines and the odd glitch band.
// It takes its colours from the active theme (Ice / Fire / Void) and leans toward the cursor.

interface HeroShaderBackgroundProps {
  beatIntensity?: number;
  onLoaded?: () => void;
}

const VERT = `
attribute vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`;

const FRAG = `
precision highp float;
uniform vec2 uRes;
uniform float uTime;
uniform vec2 uCenter;
uniform float uRadius;
uniform vec2 uMouse;
uniform vec3 uA;
uniform vec3 uB;
uniform float uBeat;

const float TAU = 6.2831853;

float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
  for (int i = 0; i < 4; i++) { v += a * noise(p); p = m * p; a *= 0.5; }
  return v;
}
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
// Thin anti-aliased line at distance d (d and w in screen-height units).
float line(float d, float w, float px) { return 1.0 - smoothstep(w, w + px * 1.5, abs(d)); }

void main() {
  vec2 frag = gl_FragCoord.xy;
  float t = uTime;
  float px = 1.0 / uRes.y;

  // Rare horizontal glitch bands: shift a slice sideways for a few frames.
  float band = floor(frag.y / uRes.y * 46.0);
  float gt = floor(t * 7.0);
  float glitch = step(0.986, hash(vec2(band, gt)));
  frag.x += glitch * (hash(vec2(band, gt + 3.0)) - 0.5) * uRes.x * 0.08;

  vec2 p = frag / uRes.y;
  vec2 uv = (frag - uRes * uCenter) / uRes.y;
  float R = uRadius * (1.0 + uBeat * 0.035);
  float r = length(uv);
  vec2 dir = uv / max(r, 1e-4);
  float ang = atan(uv.y, uv.x);

  // --- Nebula backdrop ---
  vec2 q = vec2(fbm(p * 1.8 + vec2(0.0, t * 0.025)), fbm(p * 1.8 + vec2(5.2, 1.3) - t * 0.02));
  float n = fbm(p * 1.4 + q * 1.9 + t * 0.012);
  vec3 col = vec3(0.010, 0.013, 0.024);
  col += uA * 0.30 * smoothstep(0.45, 0.95, n);
  col += uB * 0.16 * smoothstep(0.55, 1.0, fbm(p * 2.6 - q * 2.0 + t * 0.018));
  // Faint perspective grid on the floor.
  float gy = frag.y / uRes.y;
  if (gy < 0.42) {
    float depth = 0.42 - gy;
    vec2 g = vec2((p.x - uCenter.x * uRes.x / uRes.y) / (depth + 0.02), 1.0 / (depth + 0.02) + t * 0.9);
    vec2 gf = abs(fract(g * vec2(0.9, 0.35)) - 0.5);
    float grid = (1.0 - smoothstep(0.0, 0.04, min(gf.x, gf.y))) * smoothstep(0.42, 0.05, depth) * 0.18;
    col += uA * grid * smoothstep(0.0, 0.25, depth);
  }

  // --- Light rays fanning out from the eye ---
  float rays = pow(fbm(dir * 5.0 + vec2(t * 0.05, -t * 0.04)), 3.0);
  col += uA * rays * 1.4 * smoothstep(R * 0.9, R * 1.05, r) * exp(-(r - R) * 2.2);

  // --- Outer halo ---
  col += uA * 0.35 * exp(-max(r - R, 0.0) * 5.5) * smoothstep(R * 0.8, R, r);

  // --- Iris ---
  float wob = (noise(dir * 2.0 + t * 0.35) - 0.5) * 0.012;
  float Rw = R + wob;
  float inIris = 1.0 - smoothstep(Rw - px * 2.0, Rw, r);
  if (inIris > 0.0) {
    vec2 tw = rot(t * 0.12 + r * 3.0) * dir;              // twisting fibres
    float fib = fbm(tw * 7.0 + vec2(0.0, -r * 9.0 + t * 0.5));
    float streak = pow(fbm(tw * 16.0), 2.0);
    float k = r / Rw;
    vec3 iris = mix(uA * 1.25, uB * 1.1, smoothstep(0.35, 1.0, k + (fib - 0.5) * 0.5));
    iris *= 0.3 + 0.95 * fib + streak * 1.0;
    iris += vec3(1.0) * pow(1.0 - abs(k - 0.62) * 2.2, 6.0) * 0.25 * fib; // bright collarette
    iris *= mix(0.25, 1.0, smoothstep(0.98, 0.7, k));                     // darker limbal edge
    col = mix(col, iris, inIris);
  }

  // Pupil, breathing slowly and opening on beats.
  float pr = R * (0.30 + 0.02 * sin(t * 0.7) + uBeat * 0.05);
  float pupil = 1.0 - smoothstep(pr - px * 2.0, pr + px * 2.0, r);
  col = mix(col, vec3(0.005, 0.006, 0.012), pupil);
  col += uA * 0.9 * line(r - pr, 0.0015, px) * (1.0 - pupil * 0.2);

  // Rim light on the iris edge.
  col += mix(uA, vec3(1.0), 0.35) * line(r - Rw, 0.0022, px) * 1.2;
  col += uA * exp(-abs(r - Rw) * 90.0) * 0.6;

  // Glossy highlights.
  vec2 hl = uv - R * vec2(-0.36, 0.38);
  col += vec3(1.0) * (1.0 - smoothstep(R * 0.06, R * 0.11, length(hl))) * 0.9;
  col += vec3(1.0) * (1.0 - smoothstep(R * 0.015, R * 0.04, length(uv - R * vec2(0.22, -0.30)))) * 0.6;

  // --- HUD rings ---
  float a01 = ang / TAU + 0.5;
  float ticks = step(fract(a01 * 120.0), 0.18) * step(R * 1.10, r) * step(r, R * 1.15);
  col += uA * ticks * 0.55;
  float dash = step(0.45, fract(a01 * 56.0 + t * 0.35));
  col += uA * line(r - R * 1.26, 0.0012, px) * dash * 0.8;
  float arcs = step(fract(a01 * 3.0 - t * 0.045), 0.62);
  col += mix(uA, uB, 0.5) * line(r - R * 1.46, 0.0016, px) * arcs * 0.7;
  float arcs2 = step(fract(a01 * 2.0 + t * 0.07), 0.2);
  col += uB * line(r - R * 1.62, 0.0026, px) * arcs2 * 0.8;
  // Scanning sweep line.
  float sweep = fract(a01 - t * 0.08);
  float sweepBand = smoothstep(R * 1.05, R * 1.15, r) * smoothstep(R * 1.7, R * 1.5, r);
  col += uA * pow(1.0 - sweep, 18.0) * sweepBand * 0.3;

  // --- Orbiting sparks on a tilted ellipse ---
  for (int i = 0; i < 7; i++) {
    float fi = float(i);
    float oa = t * (0.25 + fi * 0.035) + fi * 0.9;
    vec2 op = vec2(cos(oa), sin(oa) * 0.32) * R * (1.75 + 0.06 * fi);
    op = rot(0.35) * op;
    float d = length(uv - op);
    float front = step(0.0, sin(oa)) * 0.6 + 0.4;
    col += mix(uA, vec3(1.0), 0.5) * (0.000035 / (d * d + 0.00003)) * front * 0.25;
  }

  // Cursor glow.
  col += uA * 0.07 * exp(-length(p - uMouse) * 5.0);

  // --- Finish: glitch tint, scanlines, grain, vignette ---
  col += glitch * vec3(uB.r, -0.02, uA.b) * 0.12;
  col *= 0.93 + 0.07 * sin(frag.y * 3.14159);
  col += (hash(frag + fract(t) * 97.0) - 0.5) * 0.035;
  vec2 vq = frag / uRes - 0.5;
  col *= smoothstep(1.05, 0.25, length(vq * vec2(1.1, 1.0)));
  gl_FragColor = vec4(max(col, 0.0), 1.0);
}
`;

// "185 80% 50%" → [r, g, b] in 0..1
const hslVarToRgb = (raw: string): [number, number, number] => {
  const [h = 185, s = 80, l = 50] = raw.trim().replace(/%/g, "").split(/\s+/).map(Number);
  const sat = s / 100, lig = l / 100;
  const k = (n: number) => (n + h / 30) % 12;
  const a = sat * Math.min(lig, 1 - lig);
  const f = (n: number) => lig - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [f(0), f(8), f(4)];
};

// Theme primary plus a partner colour (cyan → violet, red → amber, grey → white).
const readPalette = () => {
  const raw = getComputedStyle(document.documentElement).getPropertyValue("--primary") || "185 80% 50%";
  const [h = 185, s = 80] = raw.trim().replace(/%/g, "").split(/\s+/).map(Number);
  const shift = h < 30 || h > 330 ? 38 : 115;
  return {
    a: hslVarToRgb(raw),
    b: hslVarToRgb(`${(h + shift) % 360} ${s} ${s < 10 ? 85 : 62}%`),
  };
};

const HeroShaderBackground = ({ beatIntensity = 0, onLoaded }: HeroShaderBackgroundProps) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const beatRef = useRef(0);
  const onLoadedRef = useRef(onLoaded);
  const [failed, setFailed] = useState(false);
  const [isMobile] = useState(() => window.innerWidth < 768);

  useEffect(() => { beatRef.current = beatIntensity; }, [beatIntensity]);
  useEffect(() => { onLoadedRef.current = onLoaded; }, [onLoaded]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const gl = canvas?.getContext("webgl", { antialias: false, alpha: false, powerPreference: "high-performance" });
    if (!canvas || !gl) { setFailed(true); onLoadedRef.current?.(); return; }

    const compile = (type: number, src: string) => {
      const sh = gl.createShader(type)!;
      gl.shaderSource(sh, src); gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh) ?? "shader");
      return sh;
    };
    let prog: WebGLProgram;
    try {
      prog = gl.createProgram()!;
      gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT));
      gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG));
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog) ?? "link");
    } catch (err) {
      console.warn("Hero background fell back to static:", err);
      setFailed(true); onLoadedRef.current?.(); return;
    }
    gl.useProgram(prog);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, "aPos");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const U = (n: string) => gl.getUniformLocation(prog, n);
    const u = { res: U("uRes"), time: U("uTime"), center: U("uCenter"), radius: U("uRadius"), mouse: U("uMouse"), a: U("uA"), b: U("uB"), beat: U("uBeat") };

    // Render below screen resolution; the look is soft and glowing, so upscaling is invisible
    // and keeps phones cool. Drops further if the device can't hold ~45 fps.
    let scale = isMobile ? 0.5 : 0.62;
    const resize = () => {
      const w = Math.max(1, Math.round(window.innerWidth * scale));
      const h = Math.max(1, Math.round(window.innerHeight * scale));
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      gl.viewport(0, 0, w, h);
      gl.uniform2f(u.res, w, h);
    };
    resize();
    window.addEventListener("resize", resize);

    const setColors = () => {
      const pal = readPalette();
      gl.uniform3f(u.a, ...pal.a);
      gl.uniform3f(u.b, ...pal.b);
    };
    setColors();
    const themeObs = new MutationObserver(setColors);
    themeObs.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });

    // Eye sits right of the headline on desktop; on phones it peeks in from the lower-right,
    // below the buttons, so the name and tagline stay clear.
    const base = isMobile ? { x: 0.8, y: 0.17, r: 0.16 } : { x: 0.68, y: 0.52, r: 0.27 };
    gl.uniform1f(u.radius, base.r);
    const mouse = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5 };
    const onMove = (e: PointerEvent) => { mouse.tx = e.clientX / window.innerWidth; mouse.ty = 1 - e.clientY / window.innerHeight; };
    window.addEventListener("pointermove", onMove, { passive: true });

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const t0 = performance.now();
    let raf = 0, last = t0, loaded = false, frames = 0, slowAcc = 0;
    const draw = (now: number) => {
      const dt = now - last; last = now;
      mouse.x += (mouse.tx - mouse.x) * 0.05; mouse.y += (mouse.ty - mouse.y) * 0.05;
      const aspect = window.innerWidth / window.innerHeight;
      gl.uniform1f(u.time, reduced ? 12 : (now - t0) / 1000);
      gl.uniform2f(u.center, base.x + (mouse.x - 0.5) * 0.025, base.y + (mouse.y - 0.5) * 0.025);
      gl.uniform2f(u.mouse, mouse.x * aspect, mouse.y);
      gl.uniform1f(u.beat, beatRef.current);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (!loaded) { loaded = true; onLoadedRef.current?.(); }
      // Adaptive quality: after warm-up, if frames are consistently slow, render fewer pixels.
      if (++frames > 30 && scale > 0.34) {
        slowAcc = slowAcc * 0.95 + (dt > 22 ? 1 : 0) * 0.05;
        if (slowAcc > 0.6) { scale = Math.max(0.34, scale * 0.8); slowAcc = 0; frames = 0; resize(); }
      }
      if (!reduced) raf = requestAnimationFrame(draw);
    };
    const paused = () => document.hidden || document.body.dataset.palette === "open";
    const sync = () => {
      cancelAnimationFrame(raf);
      if (!paused()) { last = performance.now(); raf = requestAnimationFrame(draw); }
    };
    raf = requestAnimationFrame(draw);
    document.addEventListener("visibilitychange", sync);
    const palObs = new MutationObserver(sync);
    palObs.observe(document.body, { attributes: true, attributeFilter: ["data-palette"] });

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("visibilitychange", sync);
      themeObs.disconnect(); palObs.disconnect();
      gl.deleteBuffer(buf); gl.deleteProgram(prog);
    };
  }, [isMobile]);

  return (
    <div className="absolute inset-0 overflow-hidden bg-background" aria-hidden="true">
      {failed ? (
        <div className="absolute inset-0" style={{
          background: "radial-gradient(circle at 68% 52%, hsl(var(--primary) / 0.35), transparent 30%), radial-gradient(ellipse at 30% 30%, hsl(var(--primary) / 0.12), transparent 60%), hsl(var(--background))",
        }} />
      ) : (
        <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />
      )}

      {/* Keep the headline readable over the eye. */}
      <div className="absolute inset-0 pointer-events-none" style={{
        background: isMobile
          ? "linear-gradient(to bottom, hsl(var(--background) / 0.35), hsl(var(--background) / 0.15) 40%, hsl(var(--background) / 0.55))"
          : "linear-gradient(to right, hsl(var(--background) / 0.75), hsl(var(--background) / 0.25) 45%, transparent 65%)",
      }} />
    </div>
  );
};

export default HeroShaderBackground;
