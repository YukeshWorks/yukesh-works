#!/usr/bin/env python3
"""Builds the phone widget's kickboxers from the same drawings and rules as the always-on display.

  python3 tools/apk-build/kick_reel.py <assets/anim folder>

Writes kick_a and kick_b as layers (fighter, robot, impact star) plus a "reel" text file:
  ms <time per step>   size <w> <h>   s <file> <x> <y>   f <shake x> <shake y> <sprites, back to front>
Every drawing is stored once, so three full routines fit in the memory a widget may use.
"""
import json, math, os, random, shutil, sys
from PIL import Image, ImageDraw

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "public", "aod")
html = open(os.path.join(ROOT, "index.html"), encoding="utf-8").read()
FI = json.JSONDecoder().raw_decode(html[html.index("const FI=") + 9:])[0]
Q, MS = 1.5, 50                       # stored pixels per drawing unit, time per step
# drawing number: (strength, height of the hit), from scene.kick in public/aod/index.html
HIT = {"k": {12: (2, .21)}, "p": {4: (1, .27), 9: (1.2, .27), 14: (1.3, .29)},
       "f": {2: (1, .27), 4: (1.2, .27), 7: (2, .12), 14: (1.2, .1), 15: (1.1, .28), 18: (1.6, .42)}}
COL = {"A": ("#ff3fa8", "#ffffff", "#1b1d4a"), "B": ("#ff4133", "#fff1dc", "#141a30")}


def sheet(key):
    im, I = Image.open(os.path.join(ROOT, "art", "hd", key + "_0.webp")).convert("RGBA"), FI[key]
    w, h, c = I["w"] * 2, I["h"] * 2, I["cols"]
    return [im.crop((i % c * w + 2, i // c * h + 2, i % c * w + w - 2, i // c * h + h - 2)) for i in range(im.height // h * c)], I


def star(r, k, col):
    """The comic impact star; k runs from 0 (fresh) to 1 (gone)."""
    z, R = 4 * Q, r * (.55 + .6 * min(1, k * 3)); n = int(r * 2.6 * z) * 2; c = n / 2
    im = Image.new("RGBA", (n, n)); d = ImageDraw.Draw(im); al = 255 if k < .6 else int(255 * (1 - (k - .6) / .4))
    def pts(a, b): return [(c + math.cos(i / 9 * math.pi) * q, c + math.sin(i / 9 * math.pi) * q) for i in range(18) for q in [(b if i % 2 else a) * (1 + .22 * math.sin(i * 5.3 + 9)) * z]]
    if k < .55:
        p = pts(R, R * .5); d.polygon(p, fill=col[0]); d.line(p + p[:2], fill=col[2], width=int(2.4 * z), joint="curve"); d.polygon(pts(R * .55, R * .28), fill=col[1])
    for i in range(8):
        q, a, s = i / 4 * math.pi + .3, R * (1 + k * .9), (1 - k) * r * .13
        d.polygon([(c + math.cos(q + o) * m * z, c + math.sin(q + o) * m * z) for o, m in ((0, a + s * 3), (.09, a), (-.09, a))], fill=col[0])
    im.putalpha(im.getchannel("A").point(lambda v: v * al // 255))
    return im.resize((n // 4, n // 4), Image.LANCZOS)


def build(L, out):
    shutil.rmtree(out, ignore_errors=True); os.makedirs(out)
    F = {a: sheet("kb" + L + ("" if a == "f" else a)) for a in "kpf"}; robs, RI = sheet("rob" + L)
    sprites, order = {}, []

    def add(key, make):
        """make() gives a picture and its top-left corner in units; empty edges are cut off."""
        if key not in sprites:
            im, x, y = make(); b = im.getchannel("A").point(lambda v: 255 if v > 6 else 0).getbbox()
            sprites[key] = (im.crop(b), x * Q + b[0], y * Q + b[1]); order.append(key)
        return key

    def small(im): return im.resize((round(im.width * Q / 2), round(im.height * Q / 2)), Image.LANCZOS)
    def fighter(a, i): I = F[a][1]; return add((a, i), lambda: (small(F[a][0][i]), 62 - I["ext"][0] + 1, 1 - I["ground"]))

    def robot(pose, wob):
        w = round(wob / .035) * .035

        def make():
            im, pad = robs[pose], 90; big = Image.new("RGBA", (im.width + pad * 2, im.height)); big.paste(im, (pad, 0)); g = RI["ground"] * 2
            big = big.transform(big.size, Image.AFFINE, (1, w, -w * g, 0, 1, 0), Image.BICUBIC)     # leans from its foot
            return small(big), 172 - RI["px"] + 1 - pad / 2, 1 - RI["ground"]
        return add(("r", pose, round(w, 3)), make)

    steps, bursts, rr, rv, rb, rt, rnd = [], [], 0., 0., 0, 9., random.Random(7)
    dt = MS / 1000

    def step(a, i, hit=None, still=False):
        nonlocal bursts, rr, rv, rb, rt
        dx = dy = 0
        if hit:
            I = F[a][1]; p, h = hit; r = 13 + p * 9
            bursts.append([62 + I["ext"][i] - I["ext"][0] + 2, -I["ground"] + I["h"] * h, r, 0, .2 + p * .05])
            rb, rt = (2 if p > 1.45 else 1), 0; rv += p * 7; dx, dy = rnd.choice((-1, 1)) * p * 1.3, -p * .8
        f = 2 if rb == 2 and rt < .34 else 1 if rb == 2 and rt < .62 or rb == 1 and rt < .2 else 3 if rb == 2 and rt < DIZZY else 0
        row = [robot(f, rr * .16 + (.05 * math.sin(len(steps) * dt * 7) if f == 3 else 0)), fighter(a, i)]
        for b in bursts:
            ph = min(2, int(b[3] / b[4] * 3)); r = 24 if b[2] < 28 else 32
            im = lambda ph=ph, r=r: star(r, (.12, .45, .78)[ph], COL[L])
            key = ("s", r, ph); s = add(key, lambda: (im(), 0, 0)); row.append((s, b[0], b[1], r))
        steps.append((dx, dy, row)); rt += dt
        for b in bursts: b[3] += dt
        bursts = [b for b in bursts if b[3] < b[4]][-2:]
        for _ in range(10): rv += (-rr * 190 - rv * 5) * dt / 10; rr += rv * dt / 10

    def rest(n):
        for j in range(n): step("p", (0, 1, 2, 1)[j // 3 % 4])

    DIZZY = 1.5
    def move(a):
        for i in range(len(F[a][1]["ext"])):
            hit = HIT[a].get(i); step(a, i, hit)
            if hit or a == "f" and i % 3: step(a, i)      # a short stop on contact; the freestyle is drawn at 12 a second

    rest(8); move("k"); rest(12); move("p"); rest(8); move("f"); rest(24)
    # stars share one picture but land in different places, so each place is its own line in the reel
    spots, lines, rows = {}, [], []

    def spot(e):
        if e not in spots:
            key = e if len(e) != 4 else e[0]; im, x, y = sprites[key]
            if len(e) == 4: n = star(e[3], .12, COL[L]).width / 2; x, y = x + e[1] * Q - n, y + e[2] * Q - n
            spots[e] = len(lines); lines.append([key, x, y, im.width, im.height])
        return spots[e]
    for dx, dy, row in steps: rows.append((dx * Q, dy * Q, [spot(e) for e in row]))
    # the soft shadow under both of them
    sh = Image.new("RGBA", (int(300 * Q), int(12 * Q))); ImageDraw.Draw(sh).ellipse((0, 0, sh.width - 1, sh.height - 1), fill=(120, 110, 220, 46) if L == "A" else (255, 70, 50, 34))
    sprites["shadow"] = (sh, 0, 0); order.append("shadow"); lines.append(["shadow", -20 * Q, -5 * Q, sh.width, sh.height]); g = len(lines) - 1
    x0, y0 = min(l[1] for l in lines) - 4, min(l[2] for l in lines) - 4
    W, H = math.ceil(max(l[1] + l[3] for l in lines) - x0 + 4), math.ceil(max(l[2] + l[4] for l in lines) - y0 + 4)
    names = {k: f"{n:03d}.webp" for n, k in enumerate(order)}
    for k in order: sprites[k][0].save(os.path.join(out, names[k]), quality=90, method=4)
    with open(os.path.join(out, "reel"), "w") as t:
        t.write(f"ms {MS}\nsize {W} {H}\n")
        for k, x, y, _, _ in lines: t.write(f"s {names[k]} {x - x0:.1f} {y - y0:.1f}\n")
        for dx, dy, r in rows: t.write(f"f {dx:.1f} {dy:.1f} {' '.join(map(str, [g] + r))}\n")
    px = sum(sprites[k][0].width * sprites[k][0].height for k in order)
    print(L, "canvas", W, H, "pictures", len(order), "steps", len(rows), "seconds", len(rows) * dt, "megapixels", round(px / 1e6, 2), "KB", sum(os.path.getsize(os.path.join(out, f)) for f in os.listdir(out)) // 1024, "layers", max(len(r[2]) for r in rows) + 1)


for L in "AB": build(L, os.path.join(sys.argv[1], "kick_" + L.lower()))
