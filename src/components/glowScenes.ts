/** What lights up in each picture. One GLSL function per page: light(position, picture colour, brightness). */
export const SCENES = {
  // Moon, music in the headphones, equalizer on the hologram, city windows, power in the cables, petals.
  home: `
float bars(vec2 q) {
  vec2 s = vec2((q.x - 748.) / 132., (352. + (q.x - 748.) * .13 - q.y) / 72.);
  if (s.x < 0. || s.x > 1. || s.y < 0.) return 0.;
  float i = floor(s.x * 14.), x = fract(s.x * 14.);
  float h = .12 + .8 * abs(sin(t * (2.2 + 2.4 * hash(i)) + i * 1.7)) * (.45 + .55 * abs(sin(t * 3.6)));
  return step(.18, x) * step(x, .82) * step(s.y, h) * step(.22, fract(s.y * 9.));
}
vec3 light(vec2 q, vec3 c, float g) {
  float beat = pow(abs(sin(t * 3.6)), 8.);
  vec3 o = moon(q, vec2(926., 131.), 82., PINK, c, g) * 1.45;
  vec2 d = q - vec2(1141., 309.); float l = length(d), right = smoothstep(-.2, .5, d.x / max(l, 1.));
  o += PINK * (c.r * step(l, 26.) * .5 + .3 * exp(-l * l / 900.)) * beat;
  for (int i = 0; i < 3; i++) { float p = fract(t * .57 + float(i) / 3.); o += mix(PINK, CYAN, p) * smoothstep(2.4, .6, abs(l - 26. - p * 62.)) * right * (1. - p) * .8; }
  o += mix(CYAN, PINK, clamp((330. - q.y) / 70., 0., 1.)) * bars(q) * .62;
  float w = 418. + 13. * sin(q.x * .13 + t * 4.) * sin(t * 1.7 + q.x * .02);
  o += CYAN * .7 * smoothstep(2.2, .6, abs(q.y - w - (q.x - 733.) * .06)) * box(q, vec2(692., 392.), vec2(778., 450.));
  o += PINK * .55 * step(fract((q.x - 796.) / 11.), .6) * step(q.x, 796. + 66. * fract(t * .16)) * box(q, vec2(796., 488.), vec2(862., 500.));
  float city = box(q, vec2(240., 575.), vec2(840., 1010.)) * step(q.x, 850.);
  o += c * g * city * (1.1 * twinkle(q, 13., 1.6) + .1);
  float cable = box(q, vec2(1442., 250.), vec2(1536., 800.)) * smoothstep(.25, .6, c.r - c.b * .75);
  o += PINK * cable * pow(.5 + .5 * sin(q.y * .035 - q.x * .02 - t * 3.4), 10.) * .9;
  o += CYAN * box(q, vec2(1362., 680.), vec2(1410., 695.)) * step(.5, fract(t * .8)) * .5;
  return o + petals(q, vec2(960., 210.), vec2(520., 930.), 260.);
}`,
  // The eyes in the clouds burn, far lightning, lantern, windows of the town.
  blink: `
vec3 light(vec2 q, vec3 c, float g) {
  float e = max(blob(q, vec2(1025., 226.), vec2(70., 34.)), blob(q, vec2(1350., 140.), vec2(75., 48.))), b = breath(1.3, 0.);
  vec3 o = c * g * e * (.3 + .8 * b) + CYAN * .24 * b * (blob(q, vec2(1025., 226.), vec2(150., 80.)) + blob(q, vec2(1350., 140.), vec2(160., 95.)));
  float n = fract(t / 6.7), flash = (step(.90, n) * step(n, .915) + .7 * step(.935, n) * step(n, .96)) * smoothstep(560., 380., q.y);
  o += (c * 1.3 + CYAN * .05) * flash;
  o += PINK * .13 * breath(.7, 1.) * blob(q, vec2(1190., 420.), vec2(260., 90.));
  o += lamp(q, vec2(1415., 478.), 46., PINK, c, g, 1.);
  o += c * g * smoothstep(545., 570., q.y) * (1.3 * twinkle(q, 24., 1.2));
  return o + petals(q, vec2(1400., 60.), vec2(780., 740.), 420.);
}`,
  // Light runs out along the web, dew sparkles, mushrooms and beetle glow, fireflies.
  pulse: `
vec3 light(vec2 q, vec3 c, float g) {
  vec3 o = moon(q, vec2(802., 88.), 92., PINK, c, g) * smoothstep(1010., 900., q.x);
  float l = length((q - vec2(1250., 295.)) * vec2(1., 1.08)), web = box(q, vec2(700., 0.), vec2(1536., 760.));
  o += c * g * web * (1.5 * pow(.5 + .5 * sin(l * .022 - t * 2.1), 12.) + .9 * twinkle(q, 30., 1.3));
  o += CYAN * .22 * blob(q, vec2(1250., 295.), vec2(70.)) * breath(2.1, 0.);
  o += lamp(q, vec2(1500., 665.), 60., PINK, c, g, 0.) + lamp(q, vec2(1145., 808.), 34., PINK, c, g, 2.) + lamp(q, vec2(1378., 706.), 40., CYAN, c, g, 4.);
  for (int i = 0; i < 8; i++) { float k = float(i); o += mix(CYAN, vec3(.6, 1., .45), step(.5, hash(k))) * fly(q, k, vec2(640., 380.), vec2(1500., 900.)); }
  return o;
}`,
  // Moon, lanterns, glowing goods, a neon tube that stutters, wet street.
  apps: `
vec3 light(vec2 q, vec3 c, float g) {
  vec3 o = moon(q, vec2(1200., 113.), 62., PINK, c, g);
  o += lamp(q, vec2(1480., 248.), 62., PINK, c, g, 0.) + lamp(q, vec2(1010., 268.), 30., PINK, c, g, 1.) + lamp(q, vec2(936., 248.), 28., PINK, c, g, 2.)
     + lamp(q, vec2(1162., 396.), 26., PINK, c, g, 3.) + lamp(q, vec2(183., 675.), 40., PINK, c, g, 4.) + lamp(q, vec2(860., 300.), 16., PINK, c, g, 5.);
  float n = fract(t / 5.3);
  o += PINK * blob(q, vec2(1382., 268.), vec2(80., 16.)) * (.5 + .5 * step(.12, abs(n - .8)) - .5 * step(.88, n) * step(.5, fract(n * 70.)));
  o += c * g * box(q, vec2(1200., 340.), vec2(1536., 520.)) * (.25 + .9 * pow(.5 + .5 * sin(q.x * .03 - t * 1.7), 4.));
  o += CYAN * .22 * breath(1.4, 0.) * blob(q, vec2(1285., 440.), vec2(70., 80.));
  o += c * g * blob(q, vec2(1055., 396.), vec2(40.)) * breath(2., 1.) + CYAN * blob(q, vec2(1160., 478.), vec2(22., 9.)) * step(.12, fract(t / 3.7)) * .4;
  o += c * smoothstep(.12, .6, max(c.r, c.b)) * smoothstep(520., 600., q.y) * step(400., q.x) * ripple(q) * 1.5;
  return o + petals(q, vec2(420., 60.), vec2(140., 760.), 380.);
}`,
  // Lamp, rain on the glass, light running through the paper trail, ink.
  services: `
vec3 light(vec2 q, vec3 c, float g) {
  vec3 o = lamp(q, vec2(1430., 238.), 40., WARM, c, g, 0.) * 1.5 + WARM * .12 * candle(0.) * smoothstep(250., 330., q.y) * smoothstep(.75, .1, abs(q.x - 1430.) / (q.y - 170.)) * smoothstep(860., 300., q.y);
  float glass = box(q, vec2(1165., 0.), vec2(1400., 330.)) * step(c.r, .3), col = floor(q.x / 7.), r = hash(col);
  o += CYAN * .5 * glass * step(.45, r) * smoothstep(.8, 1., fract(q.y / 210. - t * (.8 + r) + r * 9.)) * step(abs(fract(q.x / 7.) - .5), .16);
  float trail = smoothstep(1110., 1060., q.x) * step(780., q.x) * step(q.y, 740.);
  o += c * g * trail * 1.2 * pow(.5 + .5 * sin(q.y * .016 + t * 2.4), 6.);
  o += c * g * box(q, vec2(780., 530.), vec2(1220., 720.)) * .5 * pow(.5 + .5 * sin(q.x * .012 - t * 1.8), 4.);
  o += lamp(q, vec2(1290., 745.), 38., CYAN, c, g, 2.) + lamp(q, vec2(1366., 755.), 38., PINK, c, g, 3.);
  return o;
}`,
  // Crescent moon, lanterns, cabinet lights that chase each other, screens, wet floor.
  games: `
float crt(vec2 q, vec2 at, vec2 r, float k) { return blob(q, at, r) * (.6 + .4 * step(.5, fract(q.y / 6. - t * 2.))) * (.5 + .5 * hash(floor(t * 5.) + k)); }
vec3 light(vec2 q, vec3 c, float g) {
  vec2 d = q - vec2(778., 308.); float l = length(d);
  vec3 o = CYAN * (exp(-abs(l - 104.) / 46.) * (.16 + .3 * breath(.9, 0.))) + c * g * step(l, 112.) * (.15 + .5 * breath(.9, 0.));
  o += lamp(q, vec2(254., 128.), 56., PINK, c, g, 0.) + lamp(q, vec2(1382., 128.), 56., PINK, c, g, 2.) + lamp(q, vec2(541., 250.), 22., PINK, c, g, 3.) + lamp(q, vec2(1014., 250.), 22., PINK, c, g, 4.);
  float side = abs(q.x - 768.), cab = box(q, vec2(60., 180.), vec2(1470., 620.)) * step(180., side);
  o += c * g * cab * (1.4 * pow(.5 + .5 * sin(side * .02 - t * 3.), 8.));
  o += CYAN * .3 * (crt(q, vec2(165., 385.), vec2(58., 72.), 1.) + crt(q, vec2(1232., 385.), vec2(44., 58.), 3.)) + PINK * .3 * (crt(q, vec2(1392., 385.), vec2(58., 72.), 2.) + crt(q, vec2(330., 385.), vec2(36., 52.), 4.));
  o += c * smoothstep(.1, .5, max(c.r, c.b)) * smoothstep(440., 660., q.y) * ripple(q) * 1.6;
  return o + petals(q, vec2(300., 40.), vec2(120., 760.), 320.) + petals(vec2(1536. - q.x, q.y), vec2(260., 60.), vec2(90., 800.), 300.);
}`,
  // Broken moon, stars, clouds that catch its light.
  lost: `
vec3 light(vec2 q, vec3 c, float g) {
  vec3 o = moon(q, vec2(1267., 142.), 148., CYAN, c, g * .55);
  float sky = smoothstep(560., 420., q.y) * step(520., q.x);
  vec2 k = floor(q / 26.), f = fract(q / 26.) - .5; float n = hash2(k), l = length(f - (vec2(hash(n), hash(n + 1.)) - .5) * .6);
  o += vec3(.8, .95, 1.) * sky * step(.86, n) * smoothstep(.09, .02, l) * pow(breath(1. + 2. * n, n * 50.), 4.) * step(max(c.r, c.b), .45);
  o += c * g * smoothstep(300., 380., q.y) * .6 * pow(.5 + .5 * sin(q.x * .008 + q.y * .012 - t * .9), 4.);
  for (int i = 0; i < 5; i++) o += CYAN * fly(q, float(i), vec2(620., 420.), vec2(1300., 760.)) * .8;
  return o;
}`,
  // Windows go on and off, wet stones shimmer, blossoms fall.
  vault: `
vec3 light(vec2 q, vec3 c, float g) {
  vec3 o = c * g * smoothstep(740., 700., q.y) * step(330., q.x) * step(230., q.y + step(1230., q.x) * 200.) * 1.1 * twinkle(q, 34., .9);
  o += c * smoothstep(.12, .6, max(c.r, c.b)) * smoothstep(740., 800., q.y) * ripple(q) * 1.6;
  return o + petals(q, vec2(420., 60.), vec2(180., 900.), 420.);
}`,
} as const;

export type GlowScene = keyof typeof SCENES;
