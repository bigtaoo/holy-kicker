"""Draws the yard obstacles (docs/yard-design.md, section 7): each map's stones and ponds.

They are drawn here and not painted by the image model: it either gave the flat drawing back as it
was or bent it out of the footprint the engine blocks. A piece is as wide as its footprint and as
tall as the footprint's depth plus the height it stands: its top sits that much above the ground
it covers, its front face below. All sizes are world units. tools/yard_obstacles.py exports them.
"""
import math

from yard_obstacle_pen import INK, arc, mix, spans, turn

CELL = 80
# Footprint in cells (across, deep) and the height it stands.
STONES = {'pillar': (2, 2, 78), 'wall_x': (6, 2, 60), 'wall_y': (2, 5, 60), 'block': (5, 4, 60)}
PONDS = {'pond_s': (4, 3), 'pond_l': (8, 4), 'pond_y': (3, 6)}


def size(kind):
    """A piece's picture in world units."""
    cw, cd, h = STONES[kind] if kind in STONES else (*PONDS[kind], 0)
    return cw * CELL, cd * CELL + h


def slabs(p, x0, y0, x1, y1, across, deep, tone, vary=0.12, edge=8):
    """A top or a face laid of dressed stones, no two quite the same tone; returns their outlines."""
    p.tint([(x0, y0), (x1, y0), (x1, y1), (x0, y1)], INK)
    out = []
    for j in range(deep):
        for i in range(across):
            w, d = (x1 - x0) / across, (y1 - y0) / deep
            pts = p.worn(x0 + i * w, y0 + j * d, x0 + (i + 1) * w, y0 + (j + 1) * d)
            p.form(pts, mix(tone, (40, 48, 72), p.rng.uniform(0, vary)), edge)
            out.append(pts)
    return out


def courses(p, x0, y0, x1, y1, rows, about, tone):
    """Rows of blocks with staggered joints, the top row in the shadow of what lies on it."""
    p.tint([(x0, y0), (x1, y0), (x1, y1), (x0, y1)], INK)
    step = (y1 - y0) / rows
    for j in range(rows):
        cuts = spans(x1 - x0, about)
        if j % 2:
            half = cuts[1] / 2
            cuts = [0, *(c - half for c in cuts[1:]), x1 - x0]
        for a, b in zip(cuts, cuts[1:]):
            t = mix(tone, (30, 34, 60), p.rng.uniform(0, 0.16) + (0.22 if j == 0 else 0))
            p.form(p.worn(x0 + a, y0 + j * step, x0 + b, y0 + (j + 1) * step, 4, 1), t, 5, 2 if j else 0, 3)


# --- map 1: dressed granite -----------------------------------------------------------------

GRANITE, GRANITE_LOW, GRANITE_CRACK, MOSS = (132, 146, 162), (92, 104, 122), (72, 82, 102), (86, 112, 108)


def stele(p, w, d, h):
    courses(p, 8, d + 24, w - 8, d + h - 4, 1, 76, GRANITE_LOW)
    p.form(p.worn(4, d - 34, w - 4, d + 30), GRANITE)
    p.tint(p.lobes(82, d + 2, 62, 12), mix(GRANITE, (24, 24, 60), 0.4))
    # the stone itself: round-headed, its right shoulder broken off
    stone = [(26, d), (24, 60), *arc(80, 60, 56, 56, 180, 300), (112, 22), (126, 30), (124, 44), (136, 56), (134, d)]
    p.form(stone, GRANITE, 8, 5, 10)
    face = [(42, d - 16), (41, 62), *arc(80, 62, 39, 38, 180, 310), (114, 60), (118, 70), (117, d - 16)]
    p.form(face, GRANITE_LOW, 4, 0, 0)
    p.tint([(x + 4, y + 7) for x, y in face], mix(GRANITE_LOW, (255, 255, 255), 0.09), face)
    p.line([*face, face[0]], 4)
    # three worn columns of writing, too far gone to read
    for x, marks in ((60, (62, 78, 96, 112)), (80, (50, 66, 84, 118)), (100, (70, 86, 104))):
        for y in marks:
            p.line([(x - 6, y), (x + 6, y - 1)], 3, GRANITE_CRACK)
            p.line([(x, y - 4), (x + p.rng.uniform(-3, 3), y + 7)], 3, GRANITE_CRACK)
    p.crack(116, 56, 120, 60, INK)
    p.form(p.lobes(30, d + 14, 18, 9, 5), MOSS, 4, 2, 3)


def temple(p, kind, w, d, h):
    if kind == 'pillar':
        return stele(p, w, d, h)
    courses(p, 8, d - 4, w - 8, d + h - 4, 2, 110, GRANITE_LOW)
    across, deep = {'wall_x': (4, 1), 'wall_y': (1, 3), 'block': (3, 2)}[kind]
    tops = slabs(p, 4, 4, w - 4, d, across, deep, GRANITE)
    # a broken corner, a few cracks from an edge inwards, and moss in the joints
    p.form([(w - 34, 2), (w - 26, 16), (w - 12, 18), (w - 2, 32), (w - 2, 2)], GRANITE_LOW, 5, 0, 0)
    for i, pts in enumerate(tops):
        x, y = pts[0][0], pts[0][1]
        if i % 2 == 0:
            p.crack(x + 30 + p.rng.uniform(0, 26), y - 2, 80, 74, GRANITE_CRACK)
        else:
            sx, sy = pts[len(pts) // 2]
            p.crack(sx - 6, sy - 22, 200, 58, GRANITE_CRACK)
        for _ in range(3):
            cx, cy = x + p.rng.uniform(24, w / across - 30), y + p.rng.uniform(24, d / deep - 34)
            p.line([(cx, cy), (cx + p.rng.uniform(5, 11), cy + 1)], 3, mix(GRANITE, GRANITE_CRACK, 0.5))
    for x, y, r in ((24, d - 2, 20), (w * 0.62, d + 3, 15), (w - 12, d * 0.55, 9)):
        p.form(p.lobes(x, y, r, r * 0.5, 5), MOSS, 4, 2, 3)


# --- map 2: cut stilts and what is left of a boardwalk ---------------------------------------

PLANK, POST, ROPE = (112, 126, 116), (78, 92, 88), (142, 150, 140)


def post(p, x, foot, r, tall, rope=True):
    ry = r * 0.55
    head = foot - ry - tall
    body = [(x - r, head), *arc(x, foot - ry, r, ry, 0, 180)[::-1], (x + r, head)]
    p.form(body, POST, 8, 3, r * 0.55)
    p.line([(x - r * 0.35, head + ry + 10), (x - r * 0.4, foot - ry - 4)], 3, mix(POST, INK, 0.4))
    if rope and tall > 45:
        for i in (0, 9):
            y = head + ry + 14 + i
            band = arc(x, y, r, ry, 0, 180, 15)
            p.line(band, 10)
            p.line(band[1:-1], 5, ROPE)
    p.form(arc(x, head, r, ry), PLANK, 8, 3, 3)
    p.line(arc(x, head, r * 0.55, ry * 0.5, 20, 300), 3, mix(PLANK, INK, 0.45))
    p.line([(x + r * 0.1, head), (x + r * 0.75, head - ry * 0.35)], 3, mix(PLANK, INK, 0.6))


def planks(p, x0, y0, x1, y1, tall):
    """Old boards side by side, their ends uneven; `tall` boards run away from the viewer."""
    r = p.rng
    along = x1 - x0 if tall else y1 - y0
    cuts = spans(along, 54)
    grain = mix(PLANK, INK, 0.3)
    for i, (a, b) in enumerate(zip(cuts, cuts[1:])):
        e0, e1 = r.uniform(0, 12), r.uniform(0, 10)
        tone = mix(PLANK, (48, 62, 66), r.uniform(0, 0.3))
        snapped = i == len(cuts) // 2
        if tall:
            pts = p.worn(x0 + a + 1, y0 + e0, x0 + b - 1, y1 - e1, 4, 1)
            if snapped:
                pts = [(x0 + a + 1, y0 + 44), (x0 + a + 14, y0 + 30), (x0 + a + 22, y0 + 52), (x0 + a + 34, y0 + 26),
                       (x0 + b - 1, y0 + 48), (x0 + b - 1, y1 - 3), (x0 + a + 1, y1 - 3)]
        else:
            pts = p.worn(x0 + e0, y0 + a + 1, x1 - e1, y0 + b - 1, 4, 1)
            if snapped:
                pts = [(x0, y0 + a + 1), (x1 - 40, y0 + a + 1), (x1 - 26, y0 + a + 14), (x1 - 46, y0 + a + 22),
                       (x1 - 22, y0 + a + 36), (x1 - 44, y0 + b - 1), (x0, y0 + b - 1)]
        p.form(pts, tone, 6, 3, 6)
        lo = 58 if snapped else 22
        for t in (0.32, 0.62):
            q = a + (b - a) * t
            if tall:
                s, e = y0 + lo + r.uniform(0, 30), y1 - r.uniform(24, 60)
                p.line([(x0 + q, s), (x0 + q + 2, (s + e) / 2), (x0 + q - 1, e)], 2.5, grain)
            else:
                s, e = x0 + r.uniform(22, 44), x1 - lo - r.uniform(4, 24)
                p.line([(s, y0 + q), ((s + e) / 2, y0 + q + 2), (e, y0 + q - 1)], 2.5, grain)
        for n in ((x0 + (a + b) / 2, y1 - 20), ) if tall else ((x0 + 20, y0 + (a + b) / 2), ):
            p.tint(arc(*n, 4, 4, 0, 330, 30), INK)


def marsh(p, kind, w, d, h):
    if kind == 'pillar':
        for x, foot, r, tall in ((44, 92, 32, 52), (114, 84, 34, 36), (82, 156, 36, 88), (38, 206, 32, 62), (118, 234, 36, 74)):
            post(p, x, foot, r, tall)
        return
    p.tint([(14, 20), (w - 14, 20), (w - 14, d + h - 18), (14, d + h - 18)], (30, 40, 46))
    n = {'wall_x': 5, 'wall_y': 2, 'block': 4}[kind]
    for i in range(n):
        x = 26 + (w - 52) * i / (n - 1)
        p.form([(x - 20, d), (x + 20, d), *arc(x, d + h - 14, 20, 10, 0, 180, 20)], POST, 8, 0, 9)
        p.tint([(x - 16, d + 14), (x + 16, d + 14), (x + 16, d + 26), (x - 16, d + 26)], mix(POST, INK, 0.45))
    p.form(p.worn(4, d - 10, w - 4, d + 18, 4), mix(PLANK, (40, 52, 60), 0.35), 8, 3, 6)
    planks(p, 4, 4, w - 4, d, kind != 'wall_y')
    if kind == 'block':
        for x, y in ((38, 84), (w - 38, 84), (38, d - 14), (w - 38, d - 14)):
            post(p, x, y, 27, 48)


# --- map 3: ice under snow --------------------------------------------------------------------

SNOW, ICE, ICE_LOW, ICE_LIT = (188, 204, 222), (108, 142, 176), (68, 96, 134), (156, 188, 214)


def shard(p, x, foot, half, tall, lean=0):
    """One ice crystal: a lit side, a dark side and a cut head."""
    k = lean * 0.7
    left, tip = (x - half + k, foot - tall * 0.72), (x + lean, foot - tall)
    right, mid = (x + half + k, foot - tall * 0.64), (x + half * 0.2 + k, foot - tall * 0.56)
    body = [(x - half, foot), left, tip, right, (x + half, foot)]
    p.tint(body, ICE)
    p.tint([(x + half * 0.25, foot), mid, right, (x + half, foot)], ICE_LOW)
    p.tint([left, tip, right, mid], ICE_LIT)
    p.tint([(x - half * 0.72, foot), (x - half * 0.66 + k * 0.9, foot - tall * 0.6),
            (x - half * 0.36 + k * 0.9, foot - tall * 0.56), (x - half * 0.42, foot)], ICE_LIT)
    p.line([left, mid, right], 3)
    p.line([mid, (x + half * 0.25, foot)], 3)
    p.line([*body, body[0]], 7)


def drift(p, x, y, rx, ry, n=6):
    p.form(p.lobes(x, y, rx, ry, n), SNOW, 6, 3, 6, (140, 162, 192))


def cap(p, w, depth):
    """The snow lying along the back of a top, its near edge in slow waves."""
    a, b = p.rng.uniform(0, 6), p.rng.uniform(0, 6)
    low = [(x, depth * (1 + 0.28 * math.sin(x / 34 + a) + 0.16 * math.sin(x / 15 + b))) for x in range(round(w) - 4, 3, -6)]
    p.form([(4, 22), (20, 5), (w - 24, 5), (w - 4, 20), *low, (4, depth)], SNOW, 8, 3, 8, (140, 162, 192))


def snow(p, kind, w, d, h):
    if kind == 'pillar':
        for s in ((36, 150, 24, 108, -10), (122, 146, 26, 122, 12), (82, 190, 36, 184, 4), (30, 218, 22, 76, -8), (130, 222, 24, 92, 8)):
            shard(p, *s)
        drift(p, 80, 218, 70, 15, 7)
        return
    # the face: blocks of ice, each with a slanting gleam
    cuts = spans(w - 16, 80)
    for a, b in zip(cuts, cuts[1:]):
        pts = p.worn(8 + a, d - 6, 8 + b, d + h - 4, 5)
        p.form(pts, mix(ICE, ICE_LOW, 0.35 + p.rng.uniform(0, 0.35)), 6, 0, 5)
        x = 8 + a + 24
        p.tint([(x + 18, d), (x + 32, d), (x + 12, d + h - 9), (x - 2, d + h - 9)], mix(ICE, ICE_LIT, 0.35), pts)
        p.line([*pts, pts[0]], 6)
    across, deep = {'wall_x': (4, 1), 'wall_y': (1, 3), 'block': (3, 2)}[kind]
    for pts in slabs(p, 4, 4, w - 4, d, across, deep, ICE, 0.18):
        x0, y0 = min(x for x, _ in pts), min(y for _, y in pts)
        x1, y1 = max(x for x, _ in pts), max(y for _, y in pts)
        for t, wide in ((0.34, 20), (0.62, 8)):
            x = x0 + (x1 - x0) * t + 20
            p.tint([(x, y0 + 8), (x + wide, y0 + 8), (x + wide - 46, y1 - 13), (x - 46, y1 - 13)], mix(ICE, ICE_LIT, 0.55), pts)
        p.crack(x1 - 14, y1 - 8, 235, 56, ICE_LOW)
        p.line([*pts, pts[0]], 8)
    cap(p, w, {'wall_x': 52, 'wall_y': 78, 'block': 62}[kind])
    if kind == 'block':
        drift(p, 196, 236, 112, 30, 7)
        for s in ((138, 226, 28, 88, -14), (248, 224, 30, 104, 16), (192, 246, 36, 150, 2)):
            shard(p, *s)
        drift(p, 192, 250, 74, 13, 7)
    # snow that slid over the front edge, and icicles under it
    for x in {'wall_x': (70, 318), 'wall_y': (104,), 'block': (62, 330)}[kind]:
        for dx, tall in ((-26, 22), (-4, 32), (18, 20)):
            p.form([(x + dx - 7, d + 4), (x + dx + 7, d + 4), (x + dx, d + 8 + tall)], ICE_LIT, 4, 0, 0)
        drift(p, x, d - 6, 46, 17, 5)


# --- map 4: what the stalls stand on ----------------------------------------------------------

KERB, KERB_LOW, CLOTH, STRIPE, CRATE = (124, 142, 152), (84, 100, 114), (66, 84, 118), (134, 150, 170), (86, 98, 116)


def drum(p, w, d, h):
    """The stone foot a stall's pole stood in, cut like a drum stool."""
    courses(p, 8, d + 20, w - 8, d + h - 4, 1, 150, KERB_LOW)
    p.form(p.worn(4, 62, w - 4, d + 28), KERB)
    p.tint(p.lobes(84, 140, 66, 32, 3, 0.04), mix(KERB, (24, 24, 60), 0.4))
    p.form([(22, 46), *arc(80, 130, 58, 36, 0, 180)[::-1], (138, 46)], KERB_LOW, 8, 4, 22)
    for y in (76, 118):
        p.line(arc(80, y, 57, 35, 6, 174, 12), 4)
    for a in range(30, 171, 28):
        x, y = turn(80, 97, 54, a, 0.63)
        p.form(arc(x, y, 9 * abs(math.sin(math.radians(a))) + 1, 10, 0, 330, 30), KERB, 3, 0, 3)
    p.form(arc(80, 46, 58, 36), KERB, 8, 4, 5)
    p.line(arc(80, 46, 42, 25, 0, 360, 8), 3.5, KERB_LOW)
    p.line(arc(80, 46, 16, 9, 0, 360, 12), 3.5, KERB_LOW)
    p.crack(126, 36, 170, 34, KERB_LOW)
    p.crack(20, 120, 20, 34, KERB_LOW)


def cloth(p, x0, x1, y0, y1, hang):
    """A striped stall cloth over the top, its scalloped hem hanging down the front."""
    cuts = spans(x1 - x0, 34)
    p.tint([(x0, y0), (x1, y0), (x1, y1), (x0, y1)], INK)
    for i, (a, b) in enumerate(zip(cuts, cuts[1:])):
        tone, l, r = STRIPE if i % 2 else CLOTH, x0 + a, x0 + b
        p.tint([(l, y0), (r, y0), (r, y1), (l, y1)], tone)
        fold = [(r - 9, y0), (r, y0), (r, y1), (r - 9, y1)]
        p.tint(fold, mix(tone, (24, 24, 60), 0.28))
        hem = [(l, y1), (r, y1), *arc((l + r) / 2, y1 + hang - 14, (b - a) / 2, 14, 0, 180, 15)]
        p.form(hem, mix(tone, (24, 24, 60), 0.3), 5, 0, 0)
        p.line([(l, y0 + 4), (l, y1)], 3, mix(tone, INK, 0.55))
    p.line([(x0, y0), (x1, y0), (x1, y1), (x0, y1), (x0, y0)], 7)


def crate(p, x, y, w, d, h):
    p.tint([(x + 6, y + d + h - 10), (x + w + 12, y + d + h - 10), (x + w + 12, y + d + h + 8), (x + 6, y + d + h + 8)],
           mix(KERB, (24, 24, 60), 0.45))
    p.form([(x, y + d), (x + w, y + d), (x + w, y + d + h), (x, y + d + h)], mix(CRATE, (30, 34, 60), 0.35), 7, 0, 5)
    p.line([(x, y + d + h / 2), (x + w, y + d + h / 2)], 4)
    for i in range(3):
        p.form(p.worn(x + i * w / 3, y, x + (i + 1) * w / 3, y + d, 2, 1), CRATE, 5, 3, 4)
    p.line([(x, y), (x + w, y), (x + w, y + d), (x, y + d), (x, y)], 7)


def street(p, kind, w, d, h):
    if kind == 'pillar':
        return drum(p, w, d, h)
    courses(p, 8, d - 4, w - 8, d + h - 4, 2, 96, KERB_LOW)
    across, deep = {'wall_x': (5, 1), 'wall_y': (1, 4), 'block': (4, 3)}[kind]
    tops = slabs(p, 4, 4, w - 4, d, across, deep, KERB)
    for pts in tops[::2]:
        p.crack(pts[2][0] - 8, pts[2][1] + 14, 130, 40, KERB_LOW)
    if kind == 'wall_x':
        cloth(p, 50, 322, 26, d + 2, 38)
        crate(p, 364, 40, 76, 52, 34)
    elif kind == 'wall_y':
        cloth(p, 28, w - 28, 150, d + 2, 38)
        crate(p, 42, 38, 74, 44, 32)
    else:
        cloth(p, 34, 238, 92, d + 2, 38)
        crate(p, 274, 48, 86, 58, 38)
        crate(p, 264, 186, 78, 56, 36)


# --- map 5: teeth of rock ---------------------------------------------------------------------

ROCK, ROCK_LOW, ROCK_DEEP = (98, 96, 116), (62, 60, 80), (42, 40, 58)


def tooth(p, x, foot, half, tall, lean=0):
    tip, waist = (x + lean, foot - tall), foot - tall * 0.46
    ridge = [tip, (x + half * 0.02 + lean * 0.6, foot - tall * 0.62), (x + half * 0.26, waist), (x + half * 0.08, foot - tall * 0.16), (x + half * 0.2, foot)]
    body = [(x - half, foot - 4), (x - half * 0.72, waist), (x - half * 0.3 + lean * 0.7, foot - tall * 0.78), tip,
            (x + half * 0.4 + lean * 0.7, foot - tall * 0.7), (x + half * 0.7, waist + 6), (x + half, foot - 4), (x + half * 0.2, foot)]
    p.tint(body, ROCK)
    p.tint([(x - half, foot - 4), (x - half * 0.72, waist), (x - half * 0.3 + lean * 0.7, foot - tall * 0.78), tip,
            (x - half * 0.14 + lean * 0.7, foot - tall * 0.74), (x - half * 0.48, waist + 4), (x - half * 0.7, foot - 4)], mix(ROCK, (236, 244, 255), 0.2))
    p.tint([*ridge, *body[-2:-6:-1]], ROCK_LOW)
    p.line(ridge[1:], 3, ROCK_DEEP)
    p.line([(x - half * 0.3, foot - tall * 0.3), (x - half * 0.08, foot - tall * 0.38)], 3, ROCK_LOW)
    p.line([*body, body[0]], 7)


def peak(p, kind, w, d, h):
    r = p.rng
    if kind == 'pillar':
        p.form(p.lobes(80, 190, 72, 42, 5, 0.05), ROCK_DEEP, 8, 0, 0)
        for t in ((46, 164, 38, 122, -6), (118, 158, 36, 104, 8), (80, 206, 52, 200, 4), (36, 226, 30, 80, -4), (122, 230, 34, 98, 6)):
            tooth(p, *t)
        return
    base = p.worn(4, 70, w - 4, d + h - 4, 26, 5)
    p.form(base, ROCK_DEEP, 8, 0, 0)
    # rows staggered like roof tiles, then every tooth pushed about, so no row shows
    rows, n = {'wall_x': (3, 5), 'wall_y': (6, 2), 'block': (6, 4)}[kind]
    teeth = []
    for j in range(rows):
        foot = 112 + (d + h - 8 - 112) * j / (rows - 1)
        for i in range(n + (0 if j % 2 else 1)):
            half = w / n * r.uniform(0.44, 0.62)
            x = (i + (0.5 if j % 2 else 0)) * w / n + r.uniform(-9, 9)
            x = min(max(x, half + 8), w - half - 8)
            f = foot + (r.uniform(-12, 10) if j < rows - 1 else r.uniform(-9, 0))
            teeth.append((x, f, half, min(r.uniform(74, 124), f - 6), r.uniform(-9, 9)))
    for t in sorted(teeth, key=lambda t: t[1]):
        tooth(p, *t)
