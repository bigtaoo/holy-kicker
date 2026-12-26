"""Exports the yard obstacles (docs/yard-design.md, section 7) to art/monk/ground/yard/obstacles/ and
lays them out on each map's ground to judge them. The stones, ponds and snow heap are drawn by
yard_obstacle_shapes.py and yard_obstacle_ponds.py; the other breakables and the temple's bell are
cut out of the painted small_raw.png.
usage: python tools/yard_obstacles.py [map ...]
  <map>/<kind>.png   the sprite at 1.25 texels a world unit, exactly as wide as its footprint and as
                     tall as the footprint's depth plus the height it stands
  sheets/<map>.jpg   every piece at 1 pixel a world unit with the hero and mobs, some behind a stone
Nothing here goes to client/public: the game takes the sprites in when the obstacles get their art."""
import json
import sys
from functools import cache
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter

sys.path.insert(0, str(Path(__file__).parent))
from cutout import background_mask  # noqa: E402
from yard_obstacle_pen import TEXELS, Pen  # noqa: E402
from yard_obstacle_ponds import heap, pond  # noqa: E402
from yard_obstacle_shapes import CELL, PONDS, STONES, marsh, peak, size as units, snow, street, temple  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
ART = ROOT / "client/public/art"
SRC = ROOT / "art/monk/ground/yard/obstacles"
DRAW = {"temple": temple, "marsh": marsh, "snow": snow, "street": street, "peak": peak}
# the painted sheet: cells of 110 units, three across, in the order of the maps, the bell last
PAPER, CELLS, SMALL = 1024, 110, ("temple", "marsh", "snow", "street", "peak", "bell")
BREAKABLE = (70, 68)
BELL = 170
# how the painted colours are taken down to the map's own props (red, green, blue)
GRADE = {
    "temple": (0.84, 0.88, 0.90),
    "marsh": (0.86, 0.90, 0.88),
    "street": (0.86, 0.90, 0.92),
    "peak": (0.90, 0.88, 0.94),
}
# the ground tile (every tile covers 768 units) and the mobs a sheet shows, with their heights in the world
SCENE = {
    "temple": ("ground/grass", (("mobs/fox", 72), ("ch1/mobs/hungry", 88), ("ch1/mobs/jar", 80))),
    "marsh": ("ch2/ground/marsh", (("ch2/mobs/waterghost", 88), ("ch2/mobs/toad", 72), ("ch2/mobs/softshell", 80))),
    "snow": ("ch3/ground/snow", (("ch3/mobs/skeleton", 88), ("ch3/mobs/wolf", 76), ("ch3/mobs/frostchild", 80))),
    "street": ("ch4/ground/street", (("ch4/mobs/effigy", 88), ("ch4/mobs/lantern", 80), ("ch4/mobs/umbrella", 88))),
    "peak": ("ch5/ground/cave", (("ch5/mobs/shadow", 84), ("ch5/mobs/monk", 88), ("ch5/mobs/golem", 88))),
}
TILE = 768


def shrink(im, size):
    """Premultiplied while it shrinks, so no backdrop white bleeds into the rim."""
    px = np.asarray(im).astype(np.float32)
    px[..., :3] *= px[..., 3:] / 255
    px = cv2.resize(px, size, interpolation=cv2.INTER_AREA)
    px[..., :3] /= np.maximum(px[..., 3:], 1) / 255
    return Image.fromarray(np.clip(px, 0, 255).astype(np.uint8))


def painted(name, theme):
    """One piece of small_raw.png, cut and graded."""
    im = Image.open(SRC / "small_raw.png").convert("RGB").resize((PAPER, PAPER), Image.LANCZOS)
    paint = 255 - np.asarray(background_mask(im, 215, 24))
    n, lab, st, mid = cv2.connectedComponentsWithStats((paint > 0).astype(np.uint8))
    k, i = (PAPER - 48) / (3 * CELLS), SMALL.index(name)
    x, y, side = 24 + i % 3 * CELLS * k, (PAPER - 2 * CELLS * k) / 2 + i // 3 * CELLS * k, CELLS * k
    mine = [j for j in range(1, n) if x < mid[j][0] < x + side and y < mid[j][1] < y + side]
    big = max(st[j, cv2.CC_STAT_AREA] for j in mine)
    # specks the model left beside the piece
    keep = [j for j in mine if st[j, cv2.CC_STAT_AREA] > big * 0.02]
    solid = Image.fromarray((np.isin(lab, keep) * 255).astype(np.uint8))
    rgb = np.asarray(im).astype(np.float32) * np.array(GRADE[theme])
    out = Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8)).convert("RGBA")
    out.putalpha(solid.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.8)))
    return out.crop(solid.getbbox())


def breakable(theme):
    if theme == "snow":
        p = Pen(*BREAKABLE, 5)
        heap(p)
        return p.picture()
    jar = painted(theme, theme)
    k = min(BREAKABLE[0] / jar.width, BREAKABLE[1] / jar.height) * TEXELS
    return shrink(jar, (round(jar.width * k), round(jar.height * k)))


def save(im, path):
    path.parent.mkdir(exist_ok=True)
    im.quantize(128, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE).save(path, optimize=True)


def pieces(theme):
    """Every sprite of one map, drawn to its footprint and saved."""
    out = {}
    for kind in (*STONES, *PONDS):
        w, h = units(kind)
        p = Pen(w, h, f"{theme} {kind}")
        if kind in PONDS:
            pond(p, theme, w, h)
        else:
            DRAW[theme](p, kind, w, STONES[kind][1] * CELL, STONES[kind][2])
        out[kind] = p.picture()
    if theme == "temple":
        # the bell lies on the middle of the big stone, all of it inside the stone's top
        bell = painted("bell", theme)
        w = round(BELL * TEXELS)
        bell = shrink(bell, (w, round(bell.height * w / bell.width)))
        x, y = round(200 * TEXELS - w / 2), round(158 * TEXELS - bell.height / 2)
        shade = Image.new("L", out["block"].size)
        ImageDraw.Draw(shade).ellipse((x + 6, y + bell.height * 0.55, x + w + 12, y + bell.height + 14), fill=120)
        dark = Image.new("RGBA", shade.size, (24, 26, 48, 255))
        dark.putalpha(shade)
        out["block"].alpha_composite(dark)
        out["block"].alpha_composite(bell, (x, y))
    out["breakable"] = breakable(theme)
    for kind, im in out.items():
        save(im, SRC / theme / f"{kind}.png")
    return out


def mob(path, tall, frame=0):
    meta = json.loads((ART / f"{path}.json").read_text())
    im = Image.open(ART / f"{path}.png").convert("RGBA")
    w, h = meta["frameW"], meta["frameH"]
    x, y = frame % meta["cols"] * w, frame // meta["cols"] * h
    im = im.crop((x, y, x + w, y + h))
    k = tall / meta["height"]
    ax, ay = meta["anchor"]
    return shrink(im, (round(w * k), round(h * k))), ax * k, ay * k


@cache
def hero():
    raw = Image.open(ROOT / "art/monk/rig/hero_apose_v3.png").convert("RGB")
    # cut at a third of its size: it is shown 120 px tall
    raw = raw.resize((raw.width // 3, raw.height // 3), Image.LANCZOS)
    solid = ImageChops.invert(background_mask(raw))
    im = raw.convert("RGBA")
    im.putalpha(solid)
    im = im.crop(solid.getbbox())
    k = 120 / im.height
    return shrink(im, (round(im.width * k), 120)), im.width * k / 2, 118


# where a sheet puts each piece: the footprint's left and top edge in world units
PLACES = {
    "wall_x": (90, 150), "pillar": (690, 150), "wall_y": (980, 140), "block": (1270, 170),
    "pond_s": (90, 500), "pillar2": (530, 510), "pond_y": (740, 460), "pond_l": (1030, 660),
}
JARS = ((200, 850), (290, 868), (610, 830))
SHEET = (1760, 1040)
HERO = (520, 420)
# feet of the mobs; the first four stand right behind a stone
FEET = ((230, 122), (450, 122), (770, 122), (1500, 142), (650, 400), (420, 900), (1210, 610), (520, 800), (460, 640))


def sheet(theme, sprites):
    ground, mobs = SCENE[theme]
    tile = Image.open(ART / f"{ground}.png").convert("RGB").resize((TILE, TILE), Image.LANCZOS)
    im = Image.new("RGBA", SHEET)
    for y in range(0, SHEET[1], TILE):
        for x in range(0, SHEET[0], TILE):
            im.paste(tile, (x, y))
    shade = Image.new("L", SHEET)
    pen = ImageDraw.Draw(shade)
    things = []
    small = {k: shrink(v, (round(v.width / TEXELS), round(v.height / TEXELS))) for k, v in sprites.items()}
    for name, (x, y) in PLACES.items():
        kind = name.rstrip("2")
        if kind in PONDS:
            # a pond lies in the ground: under everything that walks
            im.alpha_composite(small[kind], (x, y))
            continue
        cw, cd, h = STONES[kind]
        pen.rounded_rectangle((x - 4, y + 20, x + cw * CELL + 10, y + cd * CELL + 12), 24, 90)
        things.append((y + cd * CELL, small[kind], x, y - h))
    actors = [(*mob(*mobs[i % len(mobs)]), at) for i, at in enumerate(FEET)] + [(*hero(), HERO)]
    jar = small["breakable"]
    actors += [(jar, jar.width / 2, jar.height - 4, at) for at in JARS]
    for pic, ax, ay, (x, y) in actors:
        pen.ellipse((x - 32, y - 13, x + 32, y + 13), 100)
        things.append((y, pic, round(x - ax), round(y - ay)))
    dark = Image.new("RGBA", SHEET, (10, 12, 30, 255))
    dark.putalpha(shade)
    im.alpha_composite(dark)
    for _, pic, x, y in sorted(things, key=lambda t: t[0]):
        im.alpha_composite(pic, (x, y))
    (SRC / "sheets").mkdir(exist_ok=True)
    # not a palette: that washes the hero's orange out
    im.convert("RGB").save(SRC / "sheets" / f"{theme}.jpg", quality=90)


def main():
    for theme in sys.argv[1:] or SCENE:
        sprites = pieces(theme)
        sheet(theme, sprites)
        print(theme, len(sprites), "pieces")


if __name__ == "__main__":
    main()
