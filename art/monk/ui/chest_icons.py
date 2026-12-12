"""The four chests drawn in code (art/monk/ui/README.md, "Round 6"): lacquer boxes with bronze locks.

usage: python art/monk/ui/chest_icons.py
Writes art/monk/ui/vector/{chest,chest_free,chest_ad,chest_jade}.png (512 px, cut out), which
tools/pack_icons.py packs like the others. Each is the same box seen from the front and a little
above: a lid band with a top face, a body, a plinth on four feet, cloud-cornered fittings, and a
round lock plate with a Chinese bar lock hanging from the lid's hasp.
- chest: red (cinnabar) lacquer, bronze fittings, a gold-leaf line round the lid (the copper
  chest and the chapter card's progress chests).
- chest_free: black lacquer tied with a red cord and knot on the lid (the free and gift chests).
- chest_ad: black lacquer with gold-leaf bands and gold corners (the bonus chest).
- chest_jade: red lacquer with a jade band in the lid and two jade discs beside the lock.
The lid meets the body at 37 % of the packed 128 px cell (`seam()` prints it), where the chest
opening (client/src/ui/economy/haulPanel.ts, LID) cuts the icon in two.
Sticker style as vector_icons.py: a thick dark outline, flat colours, one hard cel shadow.
"""
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter

HERE = Path(__file__).resolve().parent
OUT = HERE / "vector"
SIZE = 512
K = 4
LINE = (30, 16, 10)
W = 9 * K  # inner lines; the silhouette gets a thicker one

RED = {"base": (196, 50, 34), "shade": (140, 30, 22), "lit": (226, 88, 58), "deep": (112, 22, 16)}
BLACK = {"base": (66, 46, 42), "shade": (36, 25, 23), "lit": (112, 86, 78), "deep": (20, 13, 12)}
BRONZE = {"base": (184, 120, 56), "shade": (128, 76, 32), "lit": (232, 178, 104)}
GOLD = {"base": (232, 184, 74), "shade": (176, 126, 40), "lit": (252, 226, 150)}
CORD, CORD_DARK = (206, 36, 30), (140, 20, 18)
JADE = {"base": (120, 208, 166), "shade": (62, 160, 122), "lit": (190, 240, 212)}

# the box (512 px space): D is the depth vector of the oblique view
DX, DY = 60, -52
LID = (44, 150, 408, 224)  # the lid band's front face: x0, top, x1, seam
BODY = (58, 224, 394, 432)
BASE = (46, 432, 406, 466)
FOOT = 24  # the feet's height below the plinth


def P(pts):
    return [(x * K, y * K) for x, y in pts]


def poly(d, pts, fill, width=W):
    d.polygon(P(pts), fill=fill, outline=LINE, width=width)


def rect(d, x0, y0, x1, y1, fill, width=W, r=0):
    if r:
        d.rounded_rectangle([x0 * K, y0 * K, x1 * K, y1 * K], r * K, fill=fill, outline=LINE, width=width)
    else:
        d.rectangle([x0 * K, y0 * K, x1 * K, y1 * K], fill=fill, outline=LINE, width=width)


def circle(d, cx, cy, r, fill, width=W):
    d.ellipse([(cx - r) * K, (cy - r) * K, (cx + r) * K, (cy + r) * K], fill=fill, outline=LINE, width=width)


def box_faces(d, lac):
    """The plinth, body and lid faces: top lit, front base, right side and the lid's cast band shaded."""
    x0, y0, x1, y1 = BASE
    poly(d, [(x1, y0), (x1 + DX, y0 + DY), (x1 + DX, y1 + DY), (x1, y1)], lac["shade"])
    rect(d, x1 + DX - 30, y1 + DY - 4, x1 + DX - 4, y1 + DY + FOOT - 6, lac["shade"])
    for fx in (x0 + 8, x1 - 50):
        rect(d, fx, y1 - 4, fx + 42, y1 + FOOT, lac["base"])
    rect(d, x0, y0, x1, y1, lac["base"])
    d.line(P([(x0 + 14, y0 + 12), (x1 - 14, y0 + 12)]), fill=lac["shade"], width=5 * K)
    bx0, by0, bx1, by1 = BODY
    poly(d, [(bx1, by0), (bx1 + DX, by0 + DY), (bx1 + DX, by1 + DY), (bx1, by1)], lac["shade"])
    rect(d, bx0, by0, bx1, by1, lac["base"])
    # the hard shadow the lid's overhang casts on the body
    d.rectangle([(bx0 + 3) * K, (by0 + 3) * K, (bx1 - 3) * K, (by0 + 20) * K], fill=lac["shade"])
    lx0, ly0, lx1, ly1 = LID
    poly(d, [(lx0, ly0), (lx1, ly0), (lx1 + DX, ly0 + DY), (lx0 + DX, ly0 + DY)], lac["lit"])
    poly(d, [(lx1, ly0), (lx1 + DX, ly0 + DY), (lx1 + DX, ly1 + DY), (lx1, ly1)], lac["shade"])
    rect(d, lx0, ly0, lx1, ly1, lac["base"])
    # the hipped top: a bevel line inset on the top face
    i = 16
    d.polygon(P([(lx0 + i + 6, ly0 - 6), (lx1 - i + 6, ly0 - 6), (lx1 + DX - i - 4, ly0 + DY + 7),
                 (lx0 + DX + i - 4, ly0 + DY + 7)]), outline=lac["shade"], width=5 * K)


def cloud_corner(d, x, y, sx, sy, metal):
    """A cloud-headed corner fitting at (x, y), its lobe pointing into the face along (sx, sy)."""
    s = 46
    pts = [(x, y), (x + sx * s, y), (x + sx * s * 0.5, y + sy * s * 0.5), (x, y + sy * s)]
    poly(d, pts, metal["base"], width=6 * K)
    circle(d, x + sx * s * 0.52, y + sy * s * 0.52, 14, metal["base"], width=6 * K)
    circle(d, x + sx * 14, y + sy * 14, 5, metal["shade"], width=0)
    d.line(P([(x + sx * 6, y + sy * 4), (x + sx * (s - 10), y + sy * 4)]), fill=metal["lit"], width=4 * K)


def fittings(d, metal):
    lx0, ly0, lx1, ly1 = LID
    bx0, by0, bx1, by1 = BODY
    for (x, y, sx, sy) in ((lx0, ly0, 1, 1), (lx1, ly0, -1, 1), (bx0, by1, 1, -1), (bx1, by1, -1, -1)):
        cloud_corner(d, x, y, sx, sy, metal)


def lock(d, cx=226):
    """The round lock plate on the body, the hasp from the lid, and a bar lock through it."""
    seam = LID[3]
    circle(d, cx, seam + 70, 58, BRONZE["shade"])
    d.ellipse([(cx - 46) * K, (seam + 24) * K, (cx + 46) * K, (seam + 116) * K], outline=BRONZE["base"], width=6 * K)
    # the hasp: a tongue on the lid band reaching the seam
    rect(d, cx - 20, LID[1] + 16, cx + 20, seam, BRONZE["base"], r=8)
    circle(d, cx, LID[1] + 38, 7, BRONZE["shade"], width=4 * K)
    # the shackle comes up through the hasp's loop below the seam, the barrel lies across the plate
    sh = [(cx - 26) * K, (seam + 10) * K, (cx + 26) * K, (seam + 70) * K]
    d.arc(sh, 180, 360, fill=LINE, width=18 * K)
    d.arc(sh, 180, 360, fill=BRONZE["lit"], width=8 * K)
    rect(d, cx - 62, seam + 42, cx + 62, seam + 78, BRONZE["lit"], r=10)
    rect(d, cx - 62, seam + 42, cx - 42, seam + 78, BRONZE["base"], r=6)
    rect(d, cx + 42, seam + 42, cx + 62, seam + 78, BRONZE["base"], r=6)
    d.line([((cx - 34) * K, (seam + 70) * K), ((cx + 34) * K, (seam + 70) * K)], fill=BRONZE["base"], width=5 * K)
    circle(d, cx, seam + 98, 6, LINE, width=0)


def gold_trim(d, width=5):
    lx0, ly0, lx1, ly1 = LID
    d.rectangle([(lx0 + 14) * K, (ly0 + 14) * K, (lx1 - 14) * K, (ly1 - 14) * K], outline=GOLD["base"], width=width * K)


def body_panel(d, colour, width=5):
    bx0, by0, bx1, by1 = BODY
    d.rectangle([(bx0 + 18) * K, (by0 + 32) * K, (bx1 - 18) * K, (by1 - 18) * K], outline=colour, width=width * K)


def highlight(d, lac):
    lx0, ly0 = LID[0], LID[1]
    d.polygon(P([(lx0 + 34, ly0 - 10), (lx0 + 110, ly0 - 10), (lx0 + 136, ly0 - 30), (lx0 + 60, ly0 - 30)]),
              fill=tuple(min(255, c + 70) for c in lac["lit"]))


def cord_knot(d):
    """A red cord crossing the lid's top face, a round knot with two loops, two ends over the front."""
    lx0, ly0, lx1, ly1 = LID
    mx, my = (lx0 + lx1) / 2 + DX / 2, ly0 + DY / 2
    for (a, b) in (((lx0 + DX / 2, my), (lx1 + DX / 2, my)), ((mx - DX / 2, ly0), (mx + DX / 2, ly0 + DY))):
        d.line(P([a, b]), fill=LINE, width=28 * K)
        d.line(P([a, b]), fill=CORD, width=15 * K)
    for sx in (-1, 1):
        lo = [(mx + sx * 44 - 32) * K, (my - 26) * K, (mx + sx * 44 + 32) * K, (my + 14) * K]
        d.ellipse(lo, outline=LINE, width=26 * K)
        d.ellipse(lo, outline=CORD, width=12 * K)
    circle(d, mx, my, 22, CORD)
    circle(d, mx - 4, my - 9, 5, (246, 120, 96), width=0)
    # the two ends with tassels, hanging over the lid band left of the hasp
    for x in (112, 148):
        d.line(P([(mx - 20, my), (x, ly0), (x, ly0 + 40)]), fill=LINE, width=24 * K, joint="curve")
        d.line(P([(mx - 20, my), (x, ly0), (x, ly0 + 40)]), fill=CORD, width=11 * K, joint="curve")
        rect(d, x - 12, ly0 + 36, x + 12, ly0 + 68, CORD_DARK, width=7 * K, r=5)


def jade_inlay(d):
    lx0, ly0, lx1, ly1 = LID
    rect(d, lx0 + 22, ly0 + 18, lx1 - 22, ly1 - 18, JADE["base"], width=8 * K, r=8)
    d.line(P([(lx0 + 34, ly0 + 28), (lx0 + 150, ly0 + 28)]), fill=JADE["lit"], width=6 * K)
    # a jade plaque set in the body under the lock
    bx0, by0, bx1, by1 = BODY
    rect(d, bx0 + 40, by1 - 62, bx1 - 40, by1 - 22, JADE["base"], width=8 * K, r=10)
    d.rectangle([(bx0 + 46) * K, (by1 - 38) * K, (bx1 - 46) * K, (by1 - 27) * K], fill=JADE["shade"])
    d.line(P([(bx0 + 56, by1 - 52), (bx0 + 150, by1 - 52)]), fill=JADE["lit"], width=6 * K)


def finish(im):
    """The thick silhouette outline (dilated alpha under the drawing), then shrink."""
    a = im.getchannel("A").point(lambda v: 255 if v > 0 else 0)
    grown = a.filter(ImageFilter.MaxFilter(2 * (5 * K) + 1))
    back = Image.new("RGBA", im.size, (0, 0, 0, 0))
    back.paste(Image.new("RGBA", im.size, LINE + (255,)), (0, 0), grown)
    back.alpha_composite(im)
    return back.resize((SIZE, SIZE), Image.LANCZOS)


def chest(kind):
    im = Image.new("RGBA", (SIZE * K, SIZE * K), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    lac = BLACK if kind in ("chest_free", "chest_ad") else RED
    metal = GOLD if kind == "chest_ad" else BRONZE
    box_faces(d, lac)
    highlight(d, lac)
    if kind == "chest_ad":
        d.rectangle([(LID[0] + 6) * K, (LID[1] + 8) * K, (LID[2] - 6) * K, (LID[1] + 18) * K], fill=GOLD["base"])
        d.rectangle([(LID[0] + 6) * K, (LID[3] - 18) * K, (LID[2] - 6) * K, (LID[3] - 8) * K], fill=GOLD["base"])
        body_panel(d, GOLD["base"], 6)
    elif kind == "chest_jade":
        jade_inlay(d)
    else:
        gold_trim(d)
        body_panel(d, lac["deep"] if lac is RED else lac["lit"])
    fittings(d, metal)
    lock(d)
    if kind == "chest_free":
        cord_knot(d)
    return finish(im)


def seam(im):
    """Where the lid meets the body in the packed 128 px cell, as tools/pack_icons.py places it."""
    import sys
    sys.path.insert(0, str(HERE.parents[2] / "tools"))
    from pack_icons import CELL, optical  # noqa: E402

    bb = im.getchannel("A").getbbox()
    cut = im.crop(bb)
    k = CELL / max(cut.size) * optical(cut)
    h = round(cut.height * k)
    top = (CELL - h) // 2
    return (top + (LID[3] - bb[1] / (SIZE / SIZE)) * k) / CELL


def main():
    OUT.mkdir(exist_ok=True)
    for kind in ("chest", "chest_free", "chest_ad", "chest_jade"):
        im = chest(kind)
        im.save(OUT / f"{kind}.png", optimize=True)
        print(f"{kind}: seam at {seam(im):.3f} of the cell")


if __name__ == "__main__":
    main()
