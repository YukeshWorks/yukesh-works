import { useEffect, useRef } from "react";
import { glPicture } from "@/lib/glPicture";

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

interface SceneLifeProps { pic: string; plate?: string; mask: string; scene: string }

/** Put inside <Scene>. The still picture shows when motion is reduced or WebGL is missing. */
const SceneLife = ({ pic, mask, scene, plate = mask }: SceneLifeProps) => {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!canvas.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    return glPicture({ canvas: canvas.current, frag: frag(scene), textures: [["pic", pic], ["plate", plate], ["mask", mask]], maxDpr: 2, maxWidth: 2304 });
  }, [pic, plate, mask, scene]);

  return <canvas ref={canvas} className="scene-life" />;
};

export default SceneLife;
