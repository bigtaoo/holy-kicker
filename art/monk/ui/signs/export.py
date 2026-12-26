"""Exports the door signs' icons (README.md here) as 128 px cells beside their sources, cut out and
sized the way tools/pack_icons.py packs the shipped sheet, so Y4 can hand it the same pictures.

usage: python art/monk/ui/signs/export.py [name...]   (no name: every .jpg here, and the maps' marks)
mark_c_<thing>.png are the maps' own mechanics, taken from the shipped client/public/art/ch1/ground/late.png.
"""
import json
import sys
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[3]
sys.path.insert(0, str(ROOT / "tools"))
from cutout import cutout  # noqa: E402
from pack_icons import CELL, optical  # noqa: E402

# background showing through a closed shape, as pack_icons.py HOLES
HOLES = {
    "merchant_a": [(0.5, 0.5)], "merchant_b": [(0.24, 0.5), (0.74, 0.35)],
}
# hall_a.jpg came with yellow eyes; an enemy's are red (docs/art-direction.md): the box they are in
RED_EYES = {"hall_a": (0.36, 0.42, 0.66, 0.6)}
MECHANICS = ("altar", "bubble", "pillar", "soldier", "vent")  # maps 1 to 5


def cell(im):
    im = im.crop(im.getbbox())
    k = CELL / max(im.size) * optical(im)
    im = im.resize((max(1, round(im.width * k)), max(1, round(im.height * k))), Image.LANCZOS)
    out = Image.new("RGBA", (CELL, CELL))
    out.alpha_composite(im, ((CELL - im.width) // 2, (CELL - im.height) // 2))
    return out


def red_eyes(im, box):
    """Turns the yellow in `box` (fractions of the picture) red, its light and shade kept."""
    at = [round(f * im.size[i % 2]) for i, f in enumerate(box)]
    part = im.crop(at)
    r, g, b, a = part.split()
    red = Image.merge("RGBA", (r, g.point(lambda v: v // 4), b.point(lambda v: v // 3), a))
    # only where it is yellow: the doorway's blue black stays
    im.paste(red, at[:2], ImageChops.subtract(r, b).point(lambda v: min(255, v * 4)))
    return im


def picture(src):
    im = cutout(src, HOLES.get(src.stem, ()))
    if src.stem == "merchant_a":  # the coin on the counter came with a dollar sign
        ImageDraw.Draw(im).ellipse((181, 403, 206, 435), fill=(255, 208, 44, 255))
    return red_eyes(im, RED_EYES[src.stem]) if src.stem in RED_EYES else im


def main():
    names = sys.argv[1:]
    for src in sorted(HERE.glob("*.jpg")):
        if not names or src.stem in names:
            cell(picture(src)).save(HERE / f"{src.stem}.png", optimize=True)
    if names:
        return
    ground = ROOT / "client/public/art/ch1/ground"
    page = Image.open(ground / "late.png").convert("RGBA")
    for f in json.loads((ground / "late.json").read_text())["frames"]:
        if f["name"] in MECHANICS:
            im = page.crop((f["x"], f["y"], f["x"] + f["w"], f["y"] + f["h"]))
            if f["name"] == "soldier":
                im = im.crop((0, 0, im.width, round(im.height * 0.62)))  # head and banner: whole he is a sliver
            cell(im).save(HERE / f"mark_c_{f['name']}.png", optimize=True)


if __name__ == "__main__":
    main()
