"""Game Center achievement badges (docs/store.md "Game Center"), 1024x1024 PNG.

A lacquer disc in a metal ring (bronze, silver or gold by how hard the goal is) on the night
colour, the game's own icon in the middle with a sticker outline and one hard shadow
(docs/art-direction.md). Game Center crops them to a circle, so nothing sits in the corners.

    python tools/asc/badges.py        -> art/store/ios/gamecenter/<id>.png
"""

import sys
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "tools"))
from cutout import cutout  # noqa: E402

SIZE = 1024
NIGHT = (27, 33, 64)
LACQUER = (107, 28, 20)
LACQUER_LIT = (138, 42, 28)
OUTLINE = (26, 14, 10)
RINGS = {"bronze": (216, 138, 74), "silver": (214, 220, 228), "gold": (255, 216, 96)}
ICONS = ROOT / "art/monk/icons"
OUT = ROOT / "art/store/ios/gamecenter"

# id -> (icon, ring); ids as in client/src/platform/ios/gameServices.ts
BADGES = {
    "hk.clear1": ("ball", "bronze"),
    "hk.clear5": ("lotus", "silver"),
    "hk.clear10": ("halo", "gold"),
    "hk.clear20": ("karma", "gold"),
    "hk.hard1": ("wrath", "silver"),
    "hk.hard10": ("roar", "gold"),
    "hk.kills10k": ("palm", "bronze"),
    "hk.kills200k": ("bolt", "gold"),
    "hk.runs100": ("incense", "silver"),
    "hk.monks3": ("monks", "silver"),
    "hk.streak7": ("lanterns", "bronze"),
    "hk.mastered1": ("staff", "silver"),
}


def outlined(im, width):
    """The picture with a sticker outline `width` px wide round its alpha."""
    a = im.getchannel("A")
    grown = a.filter(ImageFilter.MaxFilter(width * 2 + 1))
    out = Image.new("RGBA", im.size, OUTLINE + (0,))
    out.putalpha(grown)
    out.alpha_composite(im)
    return out


def monks():
    """The three monks' portraits side by side, the kicker in front."""
    sheet = Image.open(ROOT / "client/public/art/icons/monks.png").convert("RGBA")
    cells = [sheet.crop((2 + i * 260, 2, 2 + i * 260 + 256, 258)) for i in range(3)]
    cells = [c.crop(c.getbbox()) for c in cells]

    def tall(im, h):
        return im.resize((round(im.width * h / im.height), h), Image.LANCZOS)

    fat, novice, kicker = tall(cells[1], 230), tall(cells[2], 230), tall(cells[0], 270)
    pic = Image.new("RGBA", (fat.width + novice.width + kicker.width, 280))
    pic.alpha_composite(fat, (0, 50))
    pic.alpha_composite(novice, (pic.width - novice.width, 50))
    pic.alpha_composite(kicker, ((pic.width - kicker.width) // 2, 5))
    return pic.crop(pic.getbbox())


def icon(name):
    if name == "monks":
        return monks()
    src = ICONS / f"{name}.jpg"
    im = cutout(str(src))
    return im.crop(im.getbbox())


def badge(name, ring):
    page = Image.new("RGBA", (SIZE, SIZE), NIGHT + (255,))
    d = ImageDraw.Draw(page)
    c = SIZE // 2
    # ring: outline, metal, outline, then the lacquer disc with a lit upper rim
    for r, col in ((500, OUTLINE), (488, RINGS[ring]), (430, OUTLINE), (418, LACQUER_LIT)):
        d.ellipse((c - r, c - r, c + r, c + r), fill=col)
    d.ellipse((c - 418, c - 400, c + 418, c + 436), fill=LACQUER)
    pic = icon(name)
    k = 560 / max(pic.size)
    pic = pic.resize((round(pic.width * k), round(pic.height * k)), Image.LANCZOS)
    pic = outlined(pic, 10)
    # one hard cel shadow, down and right
    shadow = Image.new("RGBA", pic.size, OUTLINE + (0,))
    shadow.putalpha(pic.getchannel("A").point(lambda a: a * 0.55))
    x, y = c - pic.width // 2, c - pic.height // 2
    page.alpha_composite(shadow, (x + 14, y + 16))
    page.alpha_composite(pic, (x, y))
    return page.convert("RGB")


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for gid, (name, ring) in BADGES.items():
        badge(name, ring).save(OUT / f"{gid}.png", optimize=True)
        print(OUT / f"{gid}.png")


if __name__ == "__main__":
    main()
