"""The lobby icons drawn in code rather than by text-to-image (art/monk/ui/README.md, "Round 5").

usage: python art/monk/ui/vector_icons.py
Writes art/monk/ui/vector/{jade,copper,settings,lock}.png (512 px, cut out), which
tools/pack_icons.py packs like the generated ones:
- jade: a bi disc, face-on, carved dots, a red cord knot on top (the knot keeps it from reading
  as a coin or a washer; text-to-image drew a tyre).
- copper: one cash coin, face-on, copper coloured, a plain square hole, four raised dots and no
  characters (art-direction.md section 7).
- settings, lock: the steel cog and the gold padlock recoloured to bronze, the universal
  controls' "bronze and cream" (art-direction.md section 7).
Drawn at 4x and shrunk, in the sticker style of the sheet: a thick dark outline, flat colours,
one hard cel shadow and a small white highlight.
"""
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageOps

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[2] / "tools"))
from cutout import cutout  # noqa: E402

OUT = HERE / "vector"
SIZE = 512
K = 4  # supersampling
LINE = (30, 16, 10)
W = 15 * K  # outline width at 4x (about 3.7 px in a 128 px cell)


def canvas():
    im = Image.new("RGBA", (SIZE * K, SIZE * K), (0, 0, 0, 0))
    return im, ImageDraw.Draw(im)


def box(cx, cy, r):
    return [(cx - r) * K, (cy - r) * K, (cx + r) * K, (cy + r) * K]


def shrink(im):
    return im.resize((SIZE, SIZE), Image.LANCZOS)


def lune(d, cx, cy, r, dx, dy, fill):
    """The cel shadow: the disc minus itself shifted towards the light, leaving a crescent on the lower right."""
    m = Image.new("L", d.im.size, 0)
    md = ImageDraw.Draw(m)
    md.ellipse(box(cx, cy, r), fill=255)
    md.ellipse(box(cx - dx, cy - dy, r), fill=0)
    d._image.paste(Image.new("RGBA", d.im.size, fill), (0, 0), m)


def jade():
    im, d = canvas()
    cx, cy, r, hole = 256, 284, 200, 74
    light, mid, dark, deep = (178, 238, 206), (120, 212, 168), (62, 164, 124), (34, 112, 86)
    # the cord: two short ends hanging over the top edge, a knot, a loop above
    d.line([(244 * K, 92 * K), (222 * K, 150 * K)], fill=LINE, width=34 * K)
    d.line([(268 * K, 92 * K), (290 * K, 150 * K)], fill=LINE, width=34 * K)
    d.line([(244 * K, 92 * K), (222 * K, 150 * K)], fill=(176, 40, 28), width=20 * K)
    d.line([(268 * K, 92 * K), (290 * K, 150 * K)], fill=(176, 40, 28), width=20 * K)
    d.ellipse(box(256, 44, 34), outline=LINE, width=W + 20 * K)
    d.ellipse(box(256, 44, 34), outline=(176, 40, 28), width=20 * K)
    d.ellipse(box(cx, cy, r), fill=mid, outline=LINE, width=W)
    lune(d, cx, cy, r - W // K, 34, 34, dark)
    d.ellipse(box(cx, cy, r), outline=LINE, width=W)
    # a lighter carved band with a ring of raised dots
    d.ellipse(box(cx, cy, 152), outline=dark, width=6 * K)
    d.ellipse(box(cx, cy, hole + 26), outline=dark, width=6 * K)
    import math
    for i in range(14):
        a = i * 2 * math.pi / 14
        x, y = cx + 126 * math.cos(a), cy + 126 * math.sin(a)
        d.ellipse(box(x, y, 13), fill=light, outline=deep, width=4 * K)
    # the hole, with a thin shadow on its upper left lip (the inside edge catches the dark)
    d.ellipse(box(cx, cy, hole), fill=(0, 0, 0, 0), outline=LINE, width=W)
    d.arc(box(cx, cy, hole + 10), 160, 290, fill=deep, width=10 * K)
    # the knot over the top edge
    d.ellipse(box(256, 100, 30), fill=(176, 40, 28), outline=LINE, width=W - 4 * K)
    d.ellipse(box(246, 92, 9), fill=(236, 120, 96))
    # highlight
    d.ellipse([(118) * K, (178) * K, (170) * K, (214) * K], fill=(236, 255, 244))
    return shrink(im)


def copper():
    im, d = canvas()
    cx, cy, r = 256, 256, 216
    base, shade, deep, lit = (216, 138, 74), (176, 100, 46), (128, 66, 26), (244, 186, 130)
    d.ellipse(box(cx, cy, r), fill=base, outline=LINE, width=W)
    lune(d, cx, cy, r - W // K, 40, 40, shade)
    d.ellipse(box(cx, cy, r), outline=LINE, width=W)
    # the raised rim
    d.ellipse(box(cx, cy, r - 38), outline=deep, width=8 * K)
    # the square hole with a raised square lip round it
    s, lip = 54, 84
    d.rectangle([(cx - lip) * K, (cy - lip) * K, (cx + lip) * K, (cy + lip) * K], outline=deep, width=8 * K)
    d.rectangle([(cx - s) * K, (cy - s) * K, (cx + s) * K, (cy + s) * K], fill=(0, 0, 0, 0), outline=LINE, width=W)
    # four raised dots where the characters would be
    for (x, y) in ((cx, cy - 128), (cx + 128, cy), (cx, cy + 128), (cx - 128, cy)):
        d.ellipse(box(x, y, 19), fill=lit, outline=deep, width=5 * K)
    d.ellipse([92 * K, 96 * K, 152 * K, 128 * K], fill=(255, 226, 190))
    return shrink(im)


def bronze(stem, holes):
    """A generated icon recoloured by brightness into a bronze ramp, its alpha kept."""
    im = cutout(HERE / f"{stem}.jpg", holes)
    a = im.getchannel("A")
    g = ImageOps.autocontrast(ImageOps.grayscale(im.convert("RGB")), cutoff=1)
    col = ImageOps.colorize(g, black=(34, 18, 8), mid=(150, 92, 40), white=(246, 206, 140),
                            blackpoint=20, whitepoint=235, midpoint=125).convert("RGBA")
    col.putalpha(a)
    k = SIZE / max(col.size)
    col = col.resize((round(col.width * k), round(col.height * k)), Image.LANCZOS)
    out = Image.new("RGBA", (SIZE, SIZE))
    out.alpha_composite(col, ((SIZE - col.width) // 2, (SIZE - col.height) // 2))
    return out


def main():
    OUT.mkdir(exist_ok=True)
    jade().save(OUT / "jade.png", optimize=True)
    copper().save(OUT / "copper.png", optimize=True)
    # the same seeds as tools/pack_icons.py HOLES
    bronze("settings", [(0.5, 0.5)]).save(OUT / "settings.png", optimize=True)
    bronze("lock", [(0.5, 0.28)]).save(OUT / "lock.png", optimize=True)
    print("wrote", ", ".join(p.name for p in sorted(OUT.glob("*.png"))))


if __name__ == "__main__":
    main()
