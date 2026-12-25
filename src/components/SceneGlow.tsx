import { useEffect, useRef } from "react";
import { glPicture } from "@/lib/glPicture";
import { isUprightPhone, phoneArt } from "@/lib/phoneArt";
import { SCENES, type GlowScene } from "./glowScenes";

/*
 * Adds light on top of a painted backdrop and nothing else: the picture itself is never cut or moved.
 * Positions are pixels of the 1536 x 1024 picture. c = the picture's colour there, g = how bright it is.
 */
const HEAD = `precision highp float;
varying vec2 uv; uniform float t; uniform sampler2D pic;
const vec3 PINK = vec3(1., .22, .62), CYAN = vec3(.18, .88, 1.), WARM = vec3(1., .72, .5);
float hash(float n) { return fract(sin(n * 91.7) * 437.58); }
float hash2(vec2 p) { return fract(sin(dot(p, vec2(12.99, 78.23))) * 4375.85); }
float box(vec2 q, vec2 a, vec2 b) { vec2 s = step(a, q) * step(q, b); return s.x * s.y; }
float blob(vec2 q, vec2 at, vec2 r) { vec2 d = (q - at) / r; return exp(-dot(d, d)); }
float breath(float speed, float k) { return .5 + .5 * sin(t * speed + k); }
float candle(float k) { return .55 + .25 * sin(t * 2.3 + k) + .13 * sin(t * 7.1 + k * 3.) + .07 * sin(t * 13.7 + k); }
// Big moon: the face brightens, a wide halo swells and slow rays turn around it.
vec3 moon(vec2 q, vec2 at, float r, vec3 col, vec3 c, float g) {
  vec2 d = q - at; float l = length(d), b = breath(.9, 0.), a = atan(d.y, d.x), out_ = smoothstep(r - 2., r + 4., l);
  float rays = .5 + .5 * sin(a * 9. + t * .25) * sin(a * 5. - t * .17);
  return c * mix(col, vec3(1.), .12) * g * (1. - out_) * (.1 + .32 * b)
    + col * out_ * (exp(-(l - r) / (r * .32)) * (.4 + .32 * b) + exp(-(l - r) / (r * 1.25)) * (.1 + .14 * b + .16 * rays));
}
vec3 lamp(vec2 q, vec2 at, float r, vec3 col, vec3 c, float g, float k) {
  float f = candle(k);
  return (c * g * .7 * blob(q, at, vec2(r)) + col * .26 * blob(q, at, vec2(r * 2.3))) * f;
}
// Windows and dew: single spots light up and fade, each in its own time.
float twinkle(vec2 q, float cell, float speed) {
  float n = hash2(floor(q / cell)); return pow(.5 + .5 * sin(t * speed * (.5 + n) + n * 40.), 6.);
}
// Reflections on wet ground run in thin broken bands.
float ripple(vec2 q) { return pow(.5 + .5 * sin(q.y * .42 - t * 2.2 + sin(q.x * .03 + t * .7) * 2.4), 3.) * (.5 + .5 * sin(q.x * .05 + t * .9)); }
float fly(vec2 q, float k, vec2 a, vec2 b) {
  vec2 m = mix(a, b, .5), h = (b - a) * .5;
  vec2 at = m + h * vec2(sin(t * (.11 + .1 * hash(k)) + k * 2.4) * .75 + .25 * sin(t * .61 + k), sin(t * (.17 + .1 * hash(k + 5.)) + k * 1.7) * .8 + .2 * sin(t * .83 + k));
  float l = length(q - at); return (smoothstep(4., 2., l) + .5 * exp(-l * l / 170.)) * (.3 + .7 * pow(breath(2.1, k * 3.), 2.));
}
// Flat little petals, tumbling down to the left.
vec3 petals(vec2 q, vec2 from, vec2 to, float spread) {
  vec3 s = vec3(0.);
  for (int i = 0; i < 7; i++) {
    float k = float(i), p = fract(t * (.045 + .03 * hash(k)) + hash(k + 2.));
    vec2 at = mix(from, to, p) + vec2((hash(k + 9.) - .5) * spread + 34. * sin(t * .9 + k * 2.), 14. * sin(t * 1.3 + k));
    float a = t * (.8 + hash(k)) + k; vec2 d = q - at; d = vec2(d.x * cos(a) + d.y * sin(a), d.y * cos(a) - d.x * sin(a));
    d.y /= .35 + .65 * abs(sin(t * 1.4 + k)); float l = length(d / vec2(9., 5.));
    s += mix(vec3(1., .3, .62), vec3(1., .62, .82), step(0., d.y)) * smoothstep(1.1, .95, l) * smoothstep(0., .12, p) * smoothstep(1., .8, p);
  }
  return s;
}
`;
const TAIL = `
void main() {
  vec2 q = uv * vec2(1536., 1024.); vec3 c = texture2D(pic, uv).rgb;
  float g = smoothstep(.3, .95, max(c.r, max(c.g, c.b)));
  gl_FragColor = vec4(clamp(light(q, c, g), 0., 1.), 0.);
}`;

/** Put inside <Scene>. Not drawn when motion is reduced or WebGL is missing. */
const SceneGlow = ({ scene, pic }: { scene: GlowScene; pic: string }) => {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!canvas.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // The shader only asks "how bright is it here", so a phone gets a small copy of the picture.
    const map = isUprightPhone() ? phoneArt(scene).light : pic;
    return glPicture({ canvas: canvas.current, frag: HEAD + SCENES[scene] + TAIL, textures: [["pic", map]], maxDpr: 1.25, maxWidth: 1600 });
  }, [scene, pic]);

  return <canvas ref={canvas} className="scene-life" />;
};

export default SceneGlow;
