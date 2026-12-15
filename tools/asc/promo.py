"""The ad-free card's promotional image for the App Store page (docs/store.md "Promoted in-app
purchase"), 1024x1024 PNG.

The monk mid-kick on a lacquer panel with the night round it, kicking away the game's own no-ads
mark (a video badge struck through, as the Shop's card draws it): sticker outlines, one hard
shadow (docs/art-direction.md). Apple rounds the corners itself and shows no text on it, so
there is none.

    python tools/asc/promo.py         -> art/store/ios/iap_adfree_promo.png
"""

from PIL import Image, ImageDraw

import sys

from badges import LACQUER, LACQUER_LIT, NIGHT, OUTLINE, ROOT, SIZE, outlined

OUT = ROOT / "art/store/ios/iap_adfree_promo.png"
GOLD = (255, 216, 96)
TEXT = (255, 244, 220)
DANGER = (214, 58, 46)


def kicker():
    """The rig's kick reference, cut out, without its ground shadow (below the first empty row
    under the body)."""
    sys.path.insert(0, str(ROOT / "tools"))
    from cutout import cutout

    im = cutout(str(ROOT / "art/monk/rig/hero_kick_v1.png"))
    im = im.crop(im.getbbox())
    a = im.getchannel("A")
    rows = [a.crop((0, y, im.width, y + 1)).getextrema()[1] for y in range(im.height)]
    body = next(y for y in range(im.height // 2, im.height) if rows[y] < 40)
    im = im.crop((0, 0, im.width, body))
    return im.crop(im.getbbox())


def no_ads(h):
    """A rounded video badge with a play mark, struck through in red."""
    w = round(h * 1.4)
    pad = 24
    im = Image.new("RGBA", (w + 2 * pad, h + 2 * pad))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle((pad, pad, pad + w, pad + h), radius=h // 5, fill=TEXT, outline=OUTLINE, width=14)
    cx, cy, r = pad + w / 2, pad + h / 2, h * 0.26
    d.polygon([(cx - r * 0.7, cy - r), (cx - r * 0.7, cy + r), (cx + r, cy)], fill=OUTLINE)
    # the strike: an outlined red bar corner to corner
    a, b = (pad - 6, pad + h + 6), (pad + w + 6, pad - 6)
    d.line([a, b], fill=OUTLINE, width=round(h * 0.2))
    d.line([a, b], fill=DANGER, width=round(h * 0.12))
    return im


def shadowed(page, pic, x, y):
    shadow = Image.new("RGBA", pic.size, OUTLINE + (0,))
    shadow.putalpha(pic.getchannel("A").point(lambda a: a * 0.55))
    page.alpha_composite(shadow, (x + 14, y + 16))
    page.alpha_composite(pic, (x, y))


def main():
    page = Image.new("RGBA", (SIZE, SIZE), NIGHT + (255,))
    d = ImageDraw.Draw(page)
    # the lacquer panel with a gold rim, lit along its top
    d.rounded_rectangle((70, 70, SIZE - 70, SIZE - 70), radius=90, fill=OUTLINE)
    d.rounded_rectangle((84, 84, SIZE - 84, SIZE - 84), radius=80, fill=GOLD)
    d.rounded_rectangle((116, 116, SIZE - 116, SIZE - 116), radius=60, fill=OUTLINE)
    d.rounded_rectangle((128, 128, SIZE - 128, SIZE - 128), radius=52, fill=LACQUER_LIT)
    d.rounded_rectangle((128, 146, SIZE - 128, SIZE - 128), radius=52, fill=LACQUER)
    monk = kicker()
    k = 540 / monk.width
    monk = outlined(monk.resize((round(monk.width * k), round(monk.height * k)), Image.LANCZOS), 10)
    shadowed(page, monk, 150, SIZE - 150 - monk.height)
    # the mark flies off the sandal, tipped back
    mark = no_ads(170).rotate(10, resample=Image.BICUBIC, expand=True)
    mx, my = SIZE - 160 - mark.width, 160
    # three speed lines from the sandal to the mark: it was kicked
    for i, (x0, y0) in enumerate(((640, 470), (600, 430), (690, 505))):
        x1, y1 = x0 + 70 - i * 10, y0 - 70 + i * 10
        d.line([(x0, y0), (x1, y1)], fill=OUTLINE, width=22)
        d.line([(x0, y0), (x1, y1)], fill=TEXT, width=10)
    shadowed(page, mark, mx, my)
    page.convert("RGB").save(OUT, optimize=True)
    print(OUT)


if __name__ == "__main__":
    main()
