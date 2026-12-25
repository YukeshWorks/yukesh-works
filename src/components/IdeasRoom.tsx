import SceneLife from "./SceneLife";
import pic from "@/assets/art/bg-ideas.webp";
import picMd from "@/assets/art/bg-ideas-md.webp";
import plate from "@/assets/art/ideas-plate.webp";
import mask from "@/assets/art/ideas-mask.webp";
import plane1 from "@/assets/art/ideas-plane1.webp";
import plane2 from "@/assets/art/ideas-plane2.webp";
import plane3 from "@/assets/art/ideas-plane3.webp";

const SCENE = `
vec2 move(vec2 q) {
  float wind = .7 + .3 * sin(t * .6);
  if (q.x > 850. && q.x < 1015. && q.y > 50. && q.y < 375.) {                       // lantern, and its tassel trailing behind
    float late = smoothstep(265., 356., q.y);
    return turn(q, vec2(933., 64.), .05 * sin(t * 1.25) + .06 * late * sin(t * 1.25 - 1.1));
  }
  if (q.x > 1200. && q.y > 780.) {                                                   // cloth, held by the table edge
    float d = smoothstep(800., 1000., q.y);
    return -vec2(d * wind * (7. * sin(t * 1.4 - q.y * .018) + 2.5 * sin(t * 2.9 + q.x * .06)), 0.);
  }
  if (q.x > 1040. && q.x < 1320. && q.y > 270.) return -wind * vec2(2.4 * sin(t * 1.6 + q.y * .05), 1.2 * cos(t * 2.1 + q.x * .06));  // blossoms
  return -wind * vec2(3.4 * sin(t * 1.3 + q.y * .021) + 1.4 * sin(t * 2.7 + q.x * .07), 1.8 * cos(t * 1.7 + (q.x + q.y) * .04));       // vines
}
vec2 bend(vec2 q) {
  float up = smoothstep(705., 640., q.y);
  vec2 v = -blob(q, vec2(772., 665.), vec2(38., 34.)) * up * vec2(4. * sin(t * 1.1 + q.y * .02), 0.);                          // terrarium plant
  v.y += 1.4 * sin(q.x * .22 + t * 3.) * (blob(q, vec2(926., 659.), vec2(24., 5.)) + blob(q, vec2(986., 659.), vec2(24., 5.)));     // liquid surface
  if (length(q - vec2(1494., 577.)) < 32.) v += turn(q, vec2(1494., 577.), t * .5);                                          // gear
  return v;
}
float bubbles(vec2 q, vec2 at, float w, float h, float k) {
  float s = 0.;
  for (int i = 0; i < 5; i++) {
    float n = float(i) + k, p = fract(t * (.22 + .16 * hash(n)) + hash(n + 3.));
    vec2 c = at + vec2((hash(n + 7.) - .5) * w + sin(t * 3. + n) * 1.5, -p * h);
    float r = 1.6 + 1.6 * hash(n + 5.), d = length(q - c);
    s += smoothstep(1., 0., abs(d - r)) * (1. - p * p);
  }
  return s;
}
vec3 light(vec2 q, vec3 c, float glow) {
  vec3 pink = vec3(1., .25, .62), cyan = vec3(.2, .9, 1.);
  // moon: a thin cloud slides over it, and its light breathes in the window
  float pane = smoothstep(150., 140., length((q - vec2(1157., 315.)) * vec2(1., .82))), dm = length(q - vec2(1217., 239.));
  float cloud = smoothstep(.35, .9, sin(q.x * .016 - t * .16 + sin(q.y * .05) * .5) * .6 + sin(q.y * .045 + q.x * .008 + t * .08) * .5);
  c *= 1. - .5 * cloud * smoothstep(74., 70., dm);
  c += pink * pane * smoothstep(70., 76., dm) * exp(-(dm - 72.) / 38.) * (.17 + .1 * sin(t * .8));
  // lantern candle
  float fl = .5 + .28 * sin(t * 2.3) + .14 * sin(t * 7.1) + .08 * sin(t * 13.7);
  float lan = blob(q, vec2(933. - 7. * sin(t * 1.25), 196.), vec2(105., 95.));
  c += (c * glow * .55 + pink * .07) * lan * fl;
  // coral: a pulse climbs from the trunk to the tips
  float cor = step(length((q - vec2(1108., 630.)) / vec2(62., 58.)), 1.) * step(q.y, 684.);
  float beat = pow(.5 + .5 * sin(t * 2.2 + length(q - vec2(1108., 684.)) * -.05), 5.);
  c += cor * glow * (pink * .5 + .35) * beat + pink * .1 * blob(q, vec2(1108., 630.), vec2(60., 55.)) * (.5 + .5 * sin(t * 2.2));
  // flasks
  c += vec3(.75, 1., 1.) * .8 * bubbles(q, vec2(926., 683.), 40., 22., 1.) + vec3(1., .8, .95) * .8 * bubbles(q, vec2(986., 683.), 36., 24., 11.);
  // tablet: a scan line runs down and the drawing lights up behind it
  vec2 s = vec2((q.x - 1294. + (q.y - 695.) * .36) / 57., (q.y - 643. - (q.x - 1294.) * .03) / 101.);
  if (abs(s.x) < 1. && s.y > 0. && s.y < 1.) {
    float p = fract(t * .23) * 1.5, d = p - s.y;
    c += cyan * (.55 * smoothstep(.022, 0., abs(d)) + step(0., d) * exp(-d * 3.5) * (.05 + glow * 1.6));
  }
  // desk lamp hums and sometimes stutters; crate light blinks
  float n = fract(t / 7.3), hum = .06 * sin(t * 5.) - .75 * step(.90, n) * step(.5, fract(n * 60.));
  c *= 1. + hum * (blob(q, vec2(1235., 552.), vec2(48., 22.)) + .35 * blob(q, vec2(1235., 720.), vec2(140., 70.)));
  c *= 1. - .75 * step(.55, fract(t * .7)) * step(abs(q.x - 672.), 22.) * step(abs(q.y - 878.), 9.);
  // fireflies in the terrarium
  for (int i = 0; i < 3; i++) {
    float k = float(i) * 2.1;
    vec2 at = vec2(775. + 46. * sin(t * .5 + k) + 10. * sin(t * 1.3 + k), 655. + 24. * sin(t * .73 + k * 1.7));
    float d = length(q - at);
    c += (i == 1 ? pink : cyan) * (smoothstep(3., 1.6, d) + .35 * exp(-d * d / 60.)) * (.55 + .45 * sin(t * 2.6 + k));
  }
  // steam from the mug, drawn as two flat ribbons
  float h = clamp((706. - q.y) / 100., 0., 1.);
  for (int i = 0; i < 2; i++) {
    float k = float(i), x = 1450. + k * 20. + sin(h * 6. - t * 1.6 + k * 2.) * (3. + 9. * h);
    float w = (3.5 + 2. * sin(h * 9. - t * 2. + k)) * smoothstep(0., .12, h) * smoothstep(1., .45, h);
    c += vec3(.95, .6, .85) * .3 * smoothstep(w, w - 1.5, abs(q.x - x)) * step(.01, w) * smoothstep(1., .3, h) * step(q.y, 706.);
  }
  return c;
}`;

const PLANES = [[67.578, 27.344, 5.729], [62.109, 34.18, 5.078], [57.812, 39.258, 5.469]];

/** The Ideas workshop: lantern, vines, cloth, moon, coral, flasks, tablet, gear and planes all move by code. */
const IdeasRoom = () => (
  <>
    <SceneLife pic={window.innerWidth < 768 ? picMd : pic} plate={plate} mask={mask} scene={SCENE} />
    {[plane1, plane2, plane3].map((src, i) => (
      <div key={src} className="paper-plane" style={{ left: `${PLANES[i][0]}%`, top: `${PLANES[i][1]}%`, width: `${PLANES[i][2]}%`, "--wait": `${i * 0.7}s` } as React.CSSProperties}>
        <img src={src} alt="" />
      </div>
    ))}
  </>
);

export default IdeasRoom;
