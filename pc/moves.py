"""PulseDeck movement library: 26 procedural moves for the rigged spider.

Every move is a function of progress u (0..1) and time T (seconds) returning a dict of
modifiers that draw_rig() understands. Walk styles are used while travelling; the rest
are tricks played in place while resting.
"""
import math

P = math.pi


def ease(u): return 0.5 - 0.5 * math.cos(P * max(0.0, min(1.0, u)))


def bell(u): return math.sin(P * max(0.0, min(1.0, u)))


def M(**k):
    d = dict(gait=0.0, stride=1.0, lift=1.0, reach=1.0, dx=0.0, dy=0.0, rot=0.0, sx=1.0, sy=1.0,
             legs={}, thread=False, glow=None, bob=1.0)
    d.update(k); return d


# ---------------- walking styles (used while travelling) ----------------
WALKS = {
    "Walk":   dict(speed=1.0, gait=1.0, stride=1.0, lift=1.0, desc="Normal confident walk"),
    "Scurry": dict(speed=2.1, gait=2.2, stride=0.8, lift=0.8, desc="Fast panicked scurry"),
    "Sneak":  dict(speed=0.45, gait=0.5, stride=0.7, lift=0.5, desc="Slow, low creep"),
    "Strut":  dict(speed=0.9, gait=0.8, stride=1.3, lift=1.5, desc="Big proud steps"),
    "Zigzag": dict(speed=1.2, gait=1.3, stride=1.0, lift=1.0, zig=True, desc="Weaves side to side"),
    "Tiptoe": dict(speed=0.7, gait=1.4, stride=0.5, lift=1.8, desc="High, careful tiptoe"),
}


def _wave(u, T):          # front-right leg waves hello
    w = bell(u) * 1.0
    return M(legs={(1, 0): (60 * w, -260 * w + 40 * math.sin(T * 14) * w)})


def _dance(u, T):
    s = math.sin(T * 8)
    return M(gait=1.4, stride=0.25, rot=8 * s, dx=14 * s, dy=-abs(18 * math.sin(T * 16)))


def _spin(u, T): return M(rot=360 * ease(u), gait=0.8, stride=0.2)


def _jump(u, T):
    h = bell(u); return M(dy=-120 * h, sx=1 + 0.12 * h, sy=1 + 0.12 * h, reach=1 - 0.35 * h,
                          legs={})


def _hop(u, T):
    h = abs(math.sin(u * 3 * P)); return M(dy=-60 * h, reach=1 - 0.2 * h)


def _abseil(u, T):         # drops down on a silk thread and climbs back
    d = bell(u); return M(dy=420 * d, thread=True, reach=0.8, gait=0.3, stride=0.2)


def _swing(u, T):
    a = math.sin(T * 3) * 28 * bell(u); return M(rot=a, dx=8 * a, dy=160 * bell(u), thread=True, reach=0.85)


def _stretch(u, T): e = bell(u); return M(reach=1 + 0.25 * e, sx=1 + 0.05 * e, sy=1 - 0.04 * e)


def _look(u, T): return M(rot=28 * math.sin(u * 2 * P))


def _sleep(u, T):
    e = min(1.0, u * 4) * min(1.0, (1 - u) * 4)
    return M(reach=1 - 0.45 * e, sx=1 + 0.03 * math.sin(T * 2) * e, sy=1 + 0.03 * math.sin(T * 2) * e, bob=0.2)


def _shake(u, T): return M(dx=14 * math.sin(T * 60) * bell(u), rot=6 * math.sin(T * 47) * bell(u))


def _stomp(u, T):
    s = abs(math.sin(u * 4 * P)); return M(dy=30 * s, sy=1 - 0.06 * s, reach=1 + 0.08 * s, gait=0.0)


def _peek(u, T): return M(dy=-300 * bell(u))


def _backflip(u, T):
    e = ease(u); return M(dy=-150 * bell(u), sy=math.cos(2 * P * e), reach=1 - 0.3 * bell(u))


def _drum(u, T):
    a = abs(math.sin(T * 18)); b = abs(math.cos(T * 18))
    return M(legs={(-1, 0): (0, -90 * a), (1, 0): (0, -90 * b)})


def _bounce(u, T): s = abs(math.sin(T * 9)); return M(dy=-40 * s, sy=1 - 0.05 * (1 - s), sx=1 + 0.05 * (1 - s))


def _dash(u, T): return M(dx=380 * math.sin(P * u), gait=3.0, stride=0.9)


def _curl(u, T):
    e = min(1.0, u * 3) * min(1.0, (1 - u) * 3); return M(reach=1 - 0.6 * e, rot=360 * ease(u) * e)


def _victory(u, T):
    h = abs(math.sin(u * 2 * P)) * bell(u)
    return M(dy=-70 * h, legs={(-1, 0): (-40, -300 * bell(u)), (1, 0): (40, -300 * bell(u))})


def _twitch(u, T):
    k = int(T * 6) % 8; return M(legs={((-1) ** k, k % 4): (0, -40 * bell((T * 6) % 1))})


def _circle(u, T):
    a = 2 * P * ease(u); return M(dx=120 * math.sin(a), dy=-120 * (1 - math.cos(a)), rot=math.degrees(a), gait=1.5)


def _scratch(u, T):
    return M(legs={(-1, 1): (30, -140 * abs(math.sin(T * 20)) * bell(u))}, rot=-6 * bell(u))


def _flex(u, T):
    e = bell(u); return M(legs={(-1, 0): (-80 * e, -200 * e), (1, 0): (80 * e, -200 * e)}, sx=1 + 0.08 * e, sy=1 + 0.08 * e)


TRICKS = {
    "Wave hello": (2.2, _wave), "Dance": (3.0, _dance), "Spin": (1.4, _spin), "Jump": (1.0, _jump),
    "Triple hop": (1.5, _hop), "Abseil drop": (4.0, _abseil), "Thread swing": (4.0, _swing),
    "Stretch": (2.0, _stretch), "Look around": (2.4, _look), "Nap": (6.0, _sleep), "Shake off": (1.2, _shake),
    "Stomp": (1.6, _stomp), "Peek": (2.0, _peek), "Backflip": (1.3, _backflip), "Drum roll": (2.0, _drum),
    "Bounce": (2.0, _bounce), "Dash": (1.6, _dash), "Curl & roll": (2.4, _curl), "Victory": (2.2, _victory),
    "Twitch": (1.8, _twitch), "Circle run": (2.6, _circle), "Scratch": (1.8, _scratch), "Flex": (1.8, _flex),
}

ALL_MOVES = list(WALKS) + list(TRICKS)   # 6 walk styles + 23 tricks = 29 moves
