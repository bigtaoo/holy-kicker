"""The Holy Kicker wordmark (docs/art-direction.md section 15, step 7; direction A of the U3 plan).

usage: python art/logo/logo.py
HOLY over KICKER in Lilita One, gold leaf with a lighter top half (flat two-tone, no gradient), a
thick dark outline and one hard cel shadow; the O of HOLY is the cuju ball, kicked mid-word, with
three speed lines behind it; a vermilion brush swash underlines KICKER. The same wordmark in every
language (it is the game's name).

Writes
- client/public/art/ui/logo.png: the title screen's logo (1200 px wide; webp twin by tools/webp.py);
- art/logo/logo_1600.png: store pages and covers;
- art/logo/logo_600.png: share cards.
"""
import math
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[2]
FONT = ROOT / "client/public/art/fonts/LilitaOne-Regular.ttf"
BALL = Image.open(ROOT / "art/monk/rig/cuju_cut.png").convert("RGBA")

OUTLINE = (26, 14, 10)
GOLD_LEAF = (232, 184, 74)
GOLD = (255, 216, 96)
CREAM = (255, 244, 222)
VERMILION = (176, 40, 28)

# the design is laid out on a 900 x 380 grid and drawn at S times that
BASE_W, BASE_H = 900, 380


def gold_text(im, s, xy, text, size, sw=9):
    """Gold letters, a lighter top half, the outline and a hard shadow down and right."""
    f = ImageFont.truetype(str(FONT), round(size * s))
    x, y = xy[0] * s, xy[1] * s
    w = round(sw * s)
    d = ImageDraw.Draw(im)
    d.text((x + 6 * s, y + 8 * s), text, font=f, fill=OUTLINE, stroke_width=w, stroke_fill=OUTLINE)
    d.text((x, y), text, font=f, fill=GOLD_LEAF, stroke_width=w, stroke_fill=OUTLINE)
    top = Image.new("RGBA", im.size, (0, 0, 0, 0))
    td = ImageDraw.Draw(top)
    td.text((x, y), text, font=f, fill=GOLD)
    box = td.textbbox((x, y), text, font=f)
    mask = Image.new("L", im.size, 0)
    ImageDraw.Draw(mask).rectangle((0, 0, im.size[0], (box[1] + box[3]) // 2), fill=255)
    im.alpha_composite(Image.composite(top, Image.new("RGBA", im.size, (0, 0, 0, 0)), mask))


def swash(im, s, x0, y0, x1, y1, thick, bend):
    """An ink-brush swash: a thick quadratic stroke tapering at both ends."""
    d = ImageDraw.Draw(im)
    mx, my = (x0 + x1) / 2, (y0 + y1) / 2 + bend
    n = 120
    for i in range(n):
        t = i / (n - 1)
        x = (1 - t) ** 2 * x0 + 2 * (1 - t) * t * mx + t * t * x1
        y = (1 - t) ** 2 * y0 + 2 * (1 - t) * t * my + t * t * y1
        r = thick * (0.25 + 0.75 * math.sin(math.pi * min(1, t * 1.15)) ** 0.6)
        d.ellipse(((x - r) * s, (y - r * 0.55) * s, (x + r) * s, (y + r * 0.55) * s), fill=VERMILION)


def trails(im, s, cx, cy, r, angle, length):
    """Three speed lines leaving the ball's back along `angle` (degrees, 0 = to the left, down is
    positive); drawn before the letters, so they come out from behind the H."""
    d = ImageDraw.Draw(im)
    a = math.radians(angle)
    ux, uy = -math.cos(a), math.sin(a)  # along the trail, away from the ball
    px, py = -uy, ux  # across it
    for i in (-1, 0, 1):
        ln = length * (1 - abs(i) * 0.3)
        ox, oy = cx + px * i * 0.55 * r + ux * r * 0.7, cy + py * i * 0.55 * r + uy * r * 0.7
        x1, y1 = ox + ux * ln, oy + uy * ln
        d.line((ox * s, oy * s, x1 * s, y1 * s), fill=OUTLINE, width=round(15 * s))
        d.line(((ox + ux * 4) * s, (oy + uy * 4) * s, (x1 - ux * 4) * s, (y1 - uy * 4) * s),
               fill=CREAM, width=round(7 * s))


def ball(im, s, cx, cy, size, angle):
    w = round(size * s)
    b = BALL.resize((w, round(w * BALL.height / BALL.width)), Image.LANCZOS)
    b = b.rotate(angle, expand=True, resample=Image.BICUBIC)
    im.alpha_composite(b, (round(cx * s - b.width / 2), round(cy * s - b.height / 2)))


def width(text, size):
    return ImageFont.truetype(str(FONT), size).getlength(text)


def logo(s):
    im = Image.new("RGBA", (round(BASE_W * s), round(BASE_H * s)), (0, 0, 0, 0))
    top, bottom = 150, 132  # HOLY and KICKER font sizes
    cx = BASE_W / 2
    d_ball, gap = 116, 8
    w_holy = width("H", top) + gap + d_ball + gap + width("LY", top)
    w_kick = width("KICKER", bottom)
    x_holy = cx - w_holy / 2
    x_ball = x_holy + width("H", top) + gap + d_ball / 2
    y_ball = 100  # a little above the letters' middle: kicked up
    swash(im, s, cx - w_kick / 2 - 20, 326, cx + w_kick / 2 + 50, 296, 17, 16)
    trails(im, s, x_ball, y_ball, d_ball / 2, -28, 70)
    gold_text(im, s, (x_holy, 30), "H", top)
    ball(im, s, x_ball, y_ball, d_ball + 6, -20)
    gold_text(im, s, (x_ball + d_ball / 2 + gap, 30), "LY", top)
    gold_text(im, s, (cx - w_kick / 2, 168), "KICKER", bottom)
    return im.crop(im.getchannel("A").getbbox())


def save(width, path):
    im = logo(width / BASE_W * 1.02)
    im = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
    path.parent.mkdir(parents=True, exist_ok=True)
    im.save(path, optimize=True)
    print(f"{path.relative_to(ROOT)}: {im.width}x{im.height}, {path.stat().st_size // 1024} KB")


if __name__ == "__main__":
    save(1200, ROOT / "client/public/art/ui/logo.png")
    save(1600, ROOT / "art/logo/logo_1600.png")
    save(600, ROOT / "art/logo/logo_600.png")
