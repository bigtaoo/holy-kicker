"""The door signs' judging sheets (README.md here): each icon on the paper sign that
client/src/game/doorView.ts hangs over a door, before a dark yard, at the sizes a player sees.

usage: python art/monk/ui/signs/sheet.py now      -> sheet_now.png, the borrowed icons
       python art/monk/ui/signs/sheet.py compare  -> sheet_compare.png, before and after
The sizes: enlarged, the landscape size (94 px: 104 units, 1080 px high), the 48 px the design
asks for, a phone's 37 CSS px, and the outline alone at 48 px, which must still tell it from the others.
"""
import json
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageEnhance, ImageFont

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[3]
ART = ROOT / "client/public/art"
sys.path.insert(0, str(ROOT / "tools"))

# sign: (its name, the icon it borrows now)
SIGNS = {
    "sutra": ("Sutra", "codex"), "medicine": ("Medicine", "train_hp"), "coin": ("Coin", "copper"),
    "elite": ("Elite", "wrath"), "merchant": ("Merchant", "patrol"), "blood": ("Blood Altar", "bowl"),
    "bell": ("Trial Bell", "bell"), "stele": ("Curse Stele", "vow"), "mark": ("Map's mark", "incense"),
    "hall": ("The Hall", "roar"),
}
OUTLINE, INK, GOLD = (26, 14, 10), (46, 28, 18), (232, 184, 74)
PAPER = [(255, 243, 208), (252, 236, 190), (243, 221, 163)]  # PAPER_SHADES.lit, top to foot
# doorView.ts SIGN and CORD, in world units
W, H, ICON, ICON_Y, NAME_Y, CORD = 250, 188, 104, -28, 58, 46
SS = 3


def font(size):
    return ImageFont.truetype(str(ART / "fonts/LilitaOne-Regular.ttf"), max(6, round(size)))


def sheet_icons():
    page = Image.open(ART / "icons/icons.png").convert("RGBA")
    frames = json.loads((ART / "icons/icons.json").read_text())["frames"]
    return {f["name"]: page.crop((f["x"], f["y"], f["x"] + f["w"], f["y"] + f["h"])) for f in frames}


def sign(icon, name, scale):
    """The sign at `scale` px a world unit, cords and all."""
    k = scale * SS
    f = font(52 * k)
    w = max(W, f.getlength(name) / k + 52)
    im = Image.new("RGBA", (round((w + 12) * k), round((H + CORD + 20) * k)))
    d = ImageDraw.Draw(im)
    cx, cy = im.width / 2, (CORD + 6 + H / 2) * k
    for s in (-1, 1):
        x = s * (w / 2 - 44)
        d.line([(cx + x * k, cy - (H / 2 - 12) * k), (cx + x * 0.8 * k, cy - (H / 2 + CORD) * k)], fill=OUTLINE, width=round(8 * k))
    box = [cx - w / 2 * k, cy - H / 2 * k, cx + w / 2 * k, cy + H / 2 * k]
    d.rounded_rectangle([box[0], box[1] + 8 * k, box[2], box[3] + 8 * k], 18 * k, fill=(0, 0, 0, 102))
    grad = Image.new("RGBA", im.size)
    gd = ImageDraw.Draw(grad)
    for y in range(round(box[1]), round(box[3]) + 1):
        t = 2 * (y - box[1]) / (box[3] - box[1])
        a, b = (PAPER[0], PAPER[1]) if t < 1 else (PAPER[1], PAPER[2])
        u = min(1, t - int(t)) if t < 2 else 1
        gd.line([(box[0], y), (box[2], y)], fill=tuple(round(p + (q - p) * u) for p, q in zip(a, b)) + (255,))
    mask = Image.new("L", im.size)
    ImageDraw.Draw(mask).rounded_rectangle(box, 18 * k, fill=255)
    im.paste(grad, (0, 0), mask)
    d.rounded_rectangle([box[0] + 7 * k, box[1] + 7 * k, box[2] - 7 * k, box[3] - 7 * k], 13 * k, outline=GOLD, width=round(6 * k))
    d.rounded_rectangle([box[0] - 3 * k, box[1] - 3 * k, box[2] + 3 * k, box[3] + 3 * k], 20 * k, outline=OUTLINE, width=round(6 * k))
    d.text((cx, cy + NAME_Y * k), name, font=f, fill=INK, anchor="mm")
    im = im.resize((round(im.width / SS), round(im.height / SS)), Image.LANCZOS)
    # the icon straight at its final size: the game draws it from a mipmap, not from a 3x copy
    n = max(1, round(ICON * scale))
    pic = icon.resize((n, n), Image.LANCZOS)
    im.alpha_composite(pic, (round((im.width - n) / 2), round(cy / SS + ICON_Y * scale - n / 2)))
    return im


def silhouette(icon, n):
    a = icon.resize((n, n), Image.LANCZOS).getchannel("A")
    im = Image.new("RGBA", (n, n), INK + (0,))
    im.putalpha(a)
    return im


def yard(w, h):
    """A dark yard's paving to stand the signs before."""
    tile = Image.open(ART / "ground/earth_soft.png").convert("RGB")
    im = Image.new("RGB", (w, h))
    for x in range(0, w, tile.width):
        for y in range(0, h, tile.height):
            im.paste(tile, (x, y))
    return Image.blend(ImageEnhance.Brightness(im).enhance(0.5), Image.new("RGB", (w, h), (27, 33, 64)), 0.25)


def centre(page, im, x, y):
    page.paste(im, (round(x - im.width / 2), round(y - im.height / 2)), im)


ROWS = [("x2", 208, 520), ("landscape", 94, 250), ("48 px", 48, 135), ("phone 37", 37, 110)]


def save(page, name):
    """In 256 colours: a third of the size, and nothing on the sheets shows it."""
    page.quantize(256).save(HERE / name)


def rows(page, d, y, cells, col, left):
    """The size rows and the outline row of `cells` [(icon, name, note)], from y down; the next free y."""
    for tag, px, high in ROWS:
        d.text((14, y + high / 2), tag, font=font(24), fill=(255, 244, 222), anchor="lm")
        for i, (icon, name, note) in enumerate(cells):
            cx = left + col * (i + 0.5)
            if icon is None:
                continue
            centre(page, sign(icon, name, px / ICON), cx, y + high / 2 - (12 if px > 100 else 0))
            if px > 100:
                d.text((cx, y + high - 26), note, font=font(24), fill=(201, 162, 122), anchor="mm")
        y += high
    d.text((14, y + 40), "outline", font=font(24), fill=(255, 244, 222), anchor="lm")
    for i, (icon, _, _) in enumerate(cells):
        if icon is None:
            continue
        x = round(left + col * (i + 0.5) - 32)
        d.rounded_rectangle([x, y + 8, x + 64, y + 72], 8, fill=PAPER[1])
        centre(page, silhouette(icon, 48), x + 32, y + 40)
    return y + 92


def now():
    icons = sheet_icons()
    names = list(SIGNS)
    col, left = 600, 150
    block = sum(r[2] for r in ROWS) + 110
    page = yard(left + col * 5, 2 * block)
    d = ImageDraw.Draw(page)
    for k in range(2):
        cells = [(icons[SIGNS[n][1]], SIGNS[n][0], f"borrows {SIGNS[n][1]}") for n in names[k * 5:k * 5 + 5]]
        rows(page, d, 10 + k * block, cells, col, left)
    save(page, "sheet_now.png")


# after README.md's order: the redrawn candidates of each sign, and the one recommended
CANDIDATES = {
    "sutra": ["sutra_a", "sutra_b"], "medicine": ["medicine_a"], "coin": [],
    "elite": ["elite_a", "elite_b"], "merchant": ["merchant_a", "merchant_b"],
    "blood": ["blood_a", "blood_b"], "bell": ["bell_a", "bell_b"], "stele": ["stele_a", "stele_b"],
    "mark": ["mark_a", "mark_b"], "hall": ["hall_a", "hall_b"],
}
PICK = {
    "sutra": "sutra_a", "medicine": "medicine_a", "elite": "elite_a", "merchant": "merchant_a",
    "blood": "blood_a", "bell": "bell_a", "stele": "stele_a", "mark": "mark_c_altar", "hall": "hall_a",
}
MECHANICS = ("altar", "bubble", "pillar", "soldier", "vent")


def own(name):
    return Image.open(HERE / f"{name}.png").convert("RGBA")


def cell(page, d, x, y, icon, name, note):
    """One candidate: the sign enlarged, and beside it the real sizes and the outline."""
    d.text((x + 10, y + 20), note, font=font(28), fill=(255, 244, 222), anchor="lm")
    centre(page, sign(icon, name, 124 / ICON), x + 205, y + 190)
    centre(page, sign(icon, name, 94 / ICON), x + 590, y + 134)
    centre(page, sign(icon, name, 48 / ICON), x + 510, y + 300)
    centre(page, sign(icon, name, 37 / ICON), x + 670, y + 300)
    d.rounded_rectangle([x + 768, y + 280, x + 832, y + 344], 8, fill=PAPER[1])
    centre(page, silhouette(icon, 48), x + 800, y + 312)


def strip(page, d, y, left, note, cells):
    """All the signs side by side at the landscape size and at 48 px, as a player tells them apart."""
    d.text((left, y + 18), note, font=font(30), fill=(255, 244, 222), anchor="lm")
    step = (page.width - 2 * left) / len(cells)
    for i, (icon, name) in enumerate(cells):
        cx = left + step * (i + 0.5)
        centre(page, sign(icon, name, 94 / ICON), cx, y + 150)
        centre(page, sign(icon, name, 48 / ICON), cx, y + 330)


def compare():
    icons = sheet_icons()
    col, high, left = 930, 370, 20
    page = yard(left * 2 + col * 3, high * (len(SIGNS) + 1) + 2 * 420 + 20)
    d = ImageDraw.Draw(page)
    y = 10
    for n, (name, borrowed) in SIGNS.items():
        cells = [(icons[borrowed], f"{name}: now ({borrowed})")]
        for c in CANDIDATES[n]:
            cells.append((own(c), c.replace("_", " ").upper() + ("  (recommended)" if PICK.get(n) == c else "")))
        for i, (icon, note) in enumerate(cells):
            cell(page, d, left + col * i, y, icon, name, note)
        if not CANDIDATES[n]:
            d.text((left + col + 20, y + high / 2), "kept", font=font(40), fill=GOLD, anchor="lm")
        y += high
    d.text((left, y + 24), "MARK C (recommended): each map's own thing, maps 1 to 5, art that ships already", font=font(26), fill=(255, 244, 222), anchor="lm")
    for i, m in enumerate(MECHANICS):
        x = left + 200 + i * 550
        centre(page, sign(own(f"mark_c_{m}"), "Map's mark", 94 / ICON), x - 40, y + 180)
        centre(page, sign(own(f"mark_c_{m}"), "Map's mark", 48 / ICON), x + 190, y + 180)
    y += high
    strip(page, d, y, left, "All ten now", [(icons[b], n) for n, b in SIGNS.values()])
    after = [(own(PICK[n]) if n in PICK else icons[b], name) for n, (name, b) in SIGNS.items()]
    strip(page, d, y + 420, left, "All ten as recommended", after)
    save(page, "sheet_compare.png")


if __name__ == "__main__":
    {"now": now, "compare": compare}[sys.argv[1]]()
