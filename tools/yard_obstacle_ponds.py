"""Draws the ponds of the yard obstacles and the snow heap that breaks (docs/yard-design.md,
section 7). A pond is a bank, the drop below its lip, the water or the dark, and the few things of
its map in it. Each lies flat, exactly as large as the footprint the engine blocks."""
import math

from yard_obstacle_pen import INK, arc, mix, spans, turn
from yard_obstacle_shapes import (GRANITE, GRANITE_LOW, ICE_LIT, ICE_LOW, KERB, KERB_LOW, MOSS, PLANK, POST, ROCK,
                                  ROCK_LOW, SNOW, drift, tooth)

# bank, its joints, the drop, the water, how wide the bank is, how far its line strays, corner radius
WATER = {
    'temple': (GRANITE, GRANITE_LOW, (62, 72, 92), (34, 58, 80), 36, 0, 44),
    'marsh': ((94, 106, 96), POST, (44, 54, 58), (26, 48, 60), 36, 7, 70),
    'snow': (SNOW, ICE_LOW, (92, 128, 166), (22, 32, 60), 34, 9, 44),
    'street': (KERB, KERB_LOW, (62, 76, 92), (26, 40, 66), 38, 0, 12),
    'peak': ((86, 84, 104), ROCK_LOW, (50, 48, 68), (18, 20, 38), 36, 9, 50),
}


def ring(p, w, d, inset, wob, r):
    """A closed line round the footprint, `inset` inside it; slow waves when `wob` is not 0."""
    x0, y0, x1, y1 = inset, inset, w - inset, d - inset
    pts = []
    for cx, cy, a in ((x1 - r, y0 + r, -90), (x1 - r, y1 - r, 0), (x0 + r, y1 - r, 90), (x0 + r, y0 + r, 180)):
        pts += [turn(cx, cy, r, a + t) for t in range(0, 91, 10)]
    dense = []
    for a, b in zip(pts, pts[1:] + pts[:1]):
        n = max(1, round(math.dist(a, b) / 12))
        dense += [(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n) for i in range(n)]
    if not wob:
        return dense
    # whole waves round the line, so its two ends meet
    laps = max(5, round((w + d) / 90))
    waves = [(laps, p.rng.uniform(0, 6.3), 0.5), (laps * 2 + 1, p.rng.uniform(0, 6.3), 0.3), (laps * 5, p.rng.uniform(0, 6.3), 0.2)]
    out = []
    for i, (x, y) in enumerate(dense):
        (ax, ay), (bx, by) = dense[i - 1], dense[(i + 1) % len(dense)]
        long = math.dist((ax, ay), (bx, by)) or 1
        m = wob * (1 + sum(k * math.sin(f * i / len(dense) * math.tau + o) for f, o, k in waves))
        out.append((x - (by - ay) / long * m, y + (bx - ax) / long * m))
    return out


def ripple(p, x, y, r, tone):
    p.line(arc(x, y, r, r * 0.4, 20, 130, 10), 3.5, tone)
    p.line(arc(x + r * 0.5, y + 9, r * 0.5, r * 0.2, 20, 130, 10), 3, tone)


def pad(p, x, y, r, a):
    """A lily pad with its notch turned to `a`."""
    p.form([(x, y), *arc(x, y, r, r * 0.72, a + 18, a + 342, 9)], (92, 124, 116), 5, 3, 4)
    for t in (90, 145, 200, 255):
        p.line([turn(x, y, r * 0.2, a + t, 0.72), turn(x, y, r * 0.68, a + t, 0.72)], 2.5, (66, 94, 94))


def lotus(p, x, y, s):
    """A closed lotus: two petals behind, two at the sides, one in front."""
    tone = (170, 182, 208)
    for lean, wide, tall, k in ((-0.5, 8, 26, 0.24), (0.5, 8, 26, 0.24), (-1.15, 9, 20, 0.12), (1.15, 9, 20, 0.12), (0, 10, 24, 0)):
        tip = (x + lean * 17 * s, y - tall * s)
        p.form([(x, y + 4 * s), (x + (lean * 8 - wide) * s, y - 7 * s), tip, (x + (lean * 8 + wide) * s, y - 7 * s)],
               mix(tone, (70, 84, 130), k), 4, 2, 3)


def reeds(p, x, y, s):
    """Cattails: stalks first in ink, then their colour, then the two heads."""
    stalks = [[(x + dx * s, y), (x + (dx + lean * 0.4) * s, y - tall * 0.55 * s), (x + (dx + lean) * s, y - tall * s)]
              for dx, tall, lean in ((-13, 34, -10), (-5, 56, -4), (4, 44, 5), (13, 30, 11))]
    for wide, tone in ((11, INK), (5, (116, 138, 120))):
        for pts in stalks:
            p.line(pts, wide * s, tone)
    for pts in stalks[1:3]:
        p.form(arc(pts[2][0], pts[2][1], 6 * s, 12 * s), (92, 96, 104), 4, 2, 3)


def paper(p, x, y, a):
    """A sheet of the market's grave money, afloat."""
    p.form([turn(x, y, 15, a + t, 0.7) for t in (-32, 32, 148, 212)], (138, 146, 172), 4, 0, 3)


def ghost_fire(p, x, y, r):
    for k, tone in ((1, (36, 84, 98)), (0.55, (78, 136, 144))):
        p.tint([(x - r * k, y), (x - r * 0.9 * k, y - r * 0.8 * k), (x - r * 0.25 * k, y - r * 2.3 * k),
                (x + r * 0.2 * k, y - r * 1.1 * k), (x + r * 0.7 * k, y - r * 1.6 * k), (x + r * k, y - r * 0.2 * k),
                (x + r * 0.6 * k, y + r * 0.5 * k), (x - r * 0.6 * k, y + r * 0.5 * k)], tone)


def dress(p, theme, w, d, rim):
    """The same few things in every size: they keep to the edges, so the middle reads as deep."""
    x0, x1, y0, y1 = rim + 34, w - rim - 34, rim + 62, d - rim - 28
    far = w > 400 or d > 400
    if theme in ('temple', 'marsh', 'street'):
        for fx, fy in ((0.36, 0.5), (0.74, 0.22), *(((0.5, 0.8), (0.16, 0.62), (0.9, 0.55)) if far else ())):
            ripple(p, x0 + (x1 - x0) * fx, y0 + (y1 - y0) * fy, 22, (74, 104, 122))
    if theme == 'temple':
        pads = [(x0, y0, 23, 300), (x1 - 2, y1 - 2, 27, 200), (x1 - 44, y1 + 7, 14, 20)]
        pads += [(x0 + 2, y1 - 4, 25, 330), (x1 + 2, y0 + 8, 18, 120)] if far else []
        for q in pads:
            pad(p, *q)
        lotus(p, x1 - 8, y1 - 8, 1.05)
        if far:
            lotus(p, x0 + 4, y1 - 5, 0.9)
    elif theme == 'marsh':
        for x, y, s in ((x0 - 6, y1 + 12, 0.9), *(((x1 + 6, y1 + 14, 1), (x1 - 26, y1 + 16, 0.75)) if far else ())):
            reeds(p, x, y, s)
    elif theme == 'street':
        for x, y, a in ((x0 + 4, y0 + 6, 20), *(((x1 - 8, y1 + 4, -25), (x1 - 40, y1 - 8, 50)) if far else ())):
            paper(p, x, y, a)
    elif theme == 'peak':
        for fx, fy in ((0.24, 0.62), (0.76, 0.9), *(((0.5, 0.42), (0.94, 0.4), (0.08, 0.95)) if far else ())):
            ghost_fire(p, x0 + (x1 - x0) * fx, y0 + (y1 - y0) * fy, 14)


def bank(p, theme, w, d, rim):
    """What the rim is made of, over its flat tone."""
    tone, joint, *_ = WATER[theme]
    r = p.rng
    if theme in ('temple', 'street'):
        for i, x in enumerate(spans(w - 2 * rim, 84)[1:-1]):
            for a, b in ((8, rim - 4), (d - rim + 4, d - 8)):
                p.line([(rim + x, a), (rim + x + r.uniform(-2, 2), b)], 4)
        for y in spans(d - 2 * rim, 84)[1:-1]:
            for a, b in ((8, rim - 4), (w - rim + 4, w - 8)):
                p.line([(a, rim + y), (b, rim + y + r.uniform(-2, 2))], 4)
        p.crack(w * 0.3, 8, 80, 26, joint, False)
        p.crack(w - 10, d * 0.4, 190, 24, joint, False)
        p.crack(w * 0.62, d - 8, 280, 24, joint, False)
        if theme == 'temple':
            for x, y in ((rim * 0.8, d - rim * 0.7), (w - rim * 0.8, rim * 0.6)):
                p.form(p.lobes(x, y, 19, 11, 5), MOSS, 4, 2, 3)
    elif theme == 'marsh':
        # sawn stakes hold the bank: from above only their heads, no two the same
        for x in spans(w - 150, 58):
            for y in (20, d - 20):
                p.form(arc(75 + x + r.uniform(-6, 6), y + r.uniform(-3, 3), r.uniform(11, 15), r.uniform(9, 12)), PLANK, 5, 2, 4)
        for y in spans(d - 170, 58):
            for x in (20, w - 20):
                p.form(arc(x + r.uniform(-3, 3), 85 + y + r.uniform(-6, 6), r.uniform(11, 15), r.uniform(9, 12)), PLANK, 5, 2, 4)
    elif theme == 'snow':
        for x, y, a in ((w * 0.3, 32, 250), (w * 0.7, d - 32, 70), (30, d * 0.4, 170), (w - 30, d * 0.65, 10)):
            p.crack(x, y, a, 24, ICE_LOW, False)
        for x, y in ((40, 36), (w - 46, d - 32)):
            drift(p, x, y, 32, 20, 5)
    else:
        for x, y in ((w * 0.26, 34), (w * 0.74, d - 12), (28, d * 0.62), (w - 28, d * 0.42)):
            p.form(p.lobes(x, y, 15, 10, 3, 0.1), ROCK_LOW, 5, 2, 4)
            p.form(p.lobes(x + 16, y + 6, 7, 5, 3, 0.1), ROCK_LOW, 4, 2, 2)


def pond(p, theme, w, d):
    tone, joint, drop, water, rim, wob, r = WATER[theme]
    p.form(ring(p, w, d, 4, wob * 0.5, r + 24), tone, 8, 4, 6)
    hole = ring(p, w, d, rim, wob, r)
    p.tint(hole, drop)
    # the far wall shows below the lip: how deep it goes
    deep = 46 if theme in ('snow', 'peak') else 30
    foot = [(x, y + deep) for x, y in hole]
    if deep > 30:
        for i in range(6, w // 26 - 1):
            x = i * 26 - 60 + p.rng.uniform(-6, 6)
            y = rim + 6
            p.tint([(x, y), (x + 15, y), (x + 9, y + deep + 14), (x + 3, y + deep + 14)], mix(drop, ICE_LIT if theme == 'snow' else ROCK, 0.4), hole)
        ledge = [(x, y + deep * 0.62) for x, y in hole]
        p.tint(ledge, mix(drop, water, 0.55), hole)
    p.tint(foot, water, hole)
    if deep == 30:
        p.tint([(x, y + 22) for x, y in ring(p, w, d, rim + 26, wob, max(r - 20, 6))], mix(water, INK, 0.28), foot)
    p.line([*hole, hole[0]], 8)
    bank(p, theme, w, d, rim)
    dress(p, theme, w, d, rim)
    if theme == 'peak':
        tooth(p, 30, d - 8, 24, 46, -3)
        tooth(p, w - 34, 60, 22, 44, 3)


def heap(p):
    """The snow heap that breaks, 70 by 68: lumps of shovelled snow run together in one outline."""
    tone, low = mix(SNOW, ICE_LOW, 0.08), (128, 152, 188)
    lumps = ((27, 25, 14), (41, 33, 14), (15, 41, 12), (30, 43, 18), (54, 47, 12), (12, 54, 9), (28, 53, 12), (45, 54, 11), (58, 55, 8))
    for grow, up, fill in ((5, 0, INK), (0, 0, low), (-4, 3, tone)):
        for x, y, r in lumps:
            p.tint(arc(35 + (x - 35) * 0.92 - up * 0.7, y - 2 - up, r + grow, r + grow, 0, 360, 12), fill)
    # the near lumps keep their own shade, so the heap has a front
    p.line(arc(41, 30, 13, 12, 25, 95, 10), 3, low)
    p.line(arc(28, 39, 16, 14, 35, 130, 10), 3, low)
