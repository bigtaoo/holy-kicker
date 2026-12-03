"""The side-by-side sheet of the three directions: art/review/ui_v2_directions.png, one row per
direction (the current UI on top), shop / cards / results in portrait, the shop in landscape and
the direction's card and button parts as 9-slices. Also prints each part's rough atlas size.

    python art/ui_v2/sheet.py
"""
import json
import pathlib

from PIL import Image, ImageDraw, ImageFont

from uikit import ROOT, nine, atlas_bytes

HERE = pathlib.Path(__file__).parent
SHOTS = ROOT / "layout-report"
OUT = ROOT / "art" / "review" / "ui_v2_directions.png"
DIRS = [("lacquer", "A  Lacquer & gold"), ("scroll", "B  Rice-paper scroll"), ("jade", "C  Jade & bronze")]
NOW = {"shop": "390x844-lobby.shop.png", "cards": "390x844-run.cards.png",
       "results": "390x844-results.won.png", "landscape": "1920x1080-lobby.shop.png"}
H = 900           # row height of the screenshots
GAP, LABEL = 24, 70
BG, INK = (0x1B, 0x1E, 0x1C), (0xF2, 0xE6, 0xC8)
FONT = ImageFont.truetype("C:/Windows/Fonts/arialbd.ttf", 44)
SMALL = ImageFont.truetype("C:/Windows/Fonts/arialbd.ttf", 28)
GAME_SCALE = 1.0  # parts at their portrait-shot size (1170 px wide = 1080 logical units, near enough)
CORNER = dict(card=44, btn=26, panel=64, header=40, tabbar=30, tab_active=30, nameplate=26, pill=22, bar=20)


def fit(im, h):
    return im.resize((round(im.width * h / im.height), h), Image.LANCZOS)


def parts_column(direction, h):
    """The four card frames and four buttons of a direction, drawn as 9-slices."""
    base = HERE / direction / "parts"
    meta = json.loads((base / "insets.json").read_text())
    col = Image.new("RGBA", (520, h), BG + (255,))
    d = ImageDraw.Draw(col)
    for i, kind in enumerate(("spell", "relic", "passive", "evolve")):
        name = f"card_{kind}"
        part = Image.open(base / f"{name}.png").convert("RGBA")
        ins = meta[name]["insets"]
        tile = nine(part, ins, 500, 150, CORNER["card"] / ins[0])
        col.alpha_composite(tile, (10, 10 + i * 168))
        d.text((40, 60 + i * 168), kind, font=SMALL, fill=INK if direction != "scroll" else (0x2B, 0x21, 0x1B))
    for i, colour in enumerate(("saffron", "jade", "copper", "grey")):
        name = f"btn_{colour}"
        part = Image.open(base / f"{name}.png").convert("RGBA")
        ins = meta[name]["insets"]
        tile = nine(part, ins, 240, 96, CORNER["btn"] / ins[0])
        col.alpha_composite(tile, (10 + (i % 2) * 260, 700 + (i // 2) * 104))
    return col


def row(label, shots, extra=None):
    ims = [fit(s, H) for s in shots[:3]] + [fit(shots[3], H)]
    w = sum(i.width for i in ims) + GAP * (len(ims) + 1) + (520 + GAP if extra else 0)
    r = Image.new("RGBA", (w, H + LABEL + GAP), BG + (255,))
    ImageDraw.Draw(r).text((GAP, 12), label, font=FONT, fill=INK)
    x = GAP
    for im in ims + ([extra] if extra else []):
        r.alpha_composite(im.convert("RGBA"), (x, LABEL))
        x += im.width + GAP
    return r


def sizes(direction):
    base = HERE / direction / "parts"
    meta = json.loads((base / "insets.json").read_text())
    out = {}
    for name, m in meta.items():
        key = "card" if name.startswith("card") else "btn" if name.startswith("btn") else \
            "bar" if name.startswith("bar") else name
        part = Image.open(base / f"{name}.png").convert("RGBA")
        out[name] = atlas_bytes(part, m["insets"], CORNER[key] * GAME_SCALE / m["insets"][0])
    return out


if __name__ == "__main__":
    rows = [row("Now", [Image.open(SHOTS / NOW[k]) for k in ("shop", "cards", "results", "landscape")])]
    for d, label in DIRS:
        shots = [Image.open(HERE / d / f"mockup_{k}.png") for k in ("shop", "cards", "results", "landscape")]
        rows.append(row(label, shots, parts_column(d, H)))
    W = max(r.width for r in rows)
    sheet = Image.new("RGB", (W, sum(r.height for r in rows) + GAP), BG)
    y = GAP
    for r in rows:
        sheet.paste(r, (0, y), r)
        y += r.height
    OUT.parent.mkdir(exist_ok=True)
    sheet.thumbnail((3000, 4000), Image.LANCZOS)
    sheet.save(OUT, optimize=True)
    print(OUT, sheet.size, OUT.stat().st_size // 1024, "KB")
    for d, _ in DIRS:
        s = sizes(d)
        total = sum(b for _, b in s.values())
        print(d, f"total {total // 1024} KB", {k: f"{wh[0]}x{wh[1]} {b // 1024}KB" for k, (wh, b) in s.items()})
