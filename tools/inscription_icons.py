"""Draws the ten inscription icons (docs/mastery.md Part 3) and packs them into one sheet.
usage: python tools/inscription_icons.py
Each icon is its spell's or passive's build icon (client/public/art/icons/icons.png, the frame of
the same name) laid on a slip of talisman paper with a vermilion seal stamp in its corner: the
seal-and-talisman motif of docs/art-direction.md (paper #F2D98A, ink red rule #7A2418, vermilion
#B0281C, the UI outline #1A0E0A, one hard cel shadow down and to the right, abstract marks only).
Drawn at 4x and shrunk, so the outlines stay smooth. Writes the 256 px sources to
art/monk/icons/inscriptions/ and the 128 px sheet to client/public/art/icons/seals.{png,json},
frames named ins_<id> (pack_icons.py's layout)."""
import json
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
ICONS = ROOT / "client/public/art/icons"
SRC = ROOT / "art/monk/icons/inscriptions"
IDS = ["cymbal", "incense", "bolt", "karma", "bell", "palm", "talisman", "knives", "bomb", "wrath"]

PAPER, PAPER_LIT, INK_RED, VERMILION, OUTLINE, CREAM = "#F2D98A", "#FFF3D0", "#7A2418", "#B0281C", "#1A0E0A", "#FFF4DE"
SS = 4  # supersampling
OUT = 256  # source size
CELL, PAD, COLS = 128, 4, 4
S = OUT * SS


def frames():
    sheet = Image.open(ICONS / "icons.png").convert("RGBA")
    meta = json.loads((ICONS / "icons.json").read_text())["frames"]
    return {f["name"]: sheet.crop((f["x"], f["y"], f["x"] + f["w"], f["y"] + f["h"])) for f in meta}


def slip():
    """The paper slip, tilted a little, with its shadow, outline, ink red rule and two corner keys."""
    layer = Image.new("RGBA", (S, S))
    w, h = int(S * 0.6), int(S * 0.86)
    x0, y0 = (S - w) // 2, (S - h) // 2
    ow = int(S * 0.035)
    d = ImageDraw.Draw(layer)
    sh = int(S * 0.03)
    d.rounded_rectangle((x0 + sh, y0 + sh, x0 + w + sh, y0 + h + sh), radius=int(S * 0.04), fill=(46, 28, 18, 90))
    d.rounded_rectangle((x0, y0, x0 + w, y0 + h), radius=int(S * 0.04), fill=PAPER, outline=OUTLINE, width=ow)
    # a lit band down the left edge (the one cel highlight) and the inner rule
    d.rectangle((x0 + ow, y0 + ow + int(S * 0.02), x0 + ow + int(S * 0.035), y0 + h - ow - int(S * 0.02)), fill=PAPER_LIT)
    m = int(S * 0.07)
    d.rectangle((x0 + m, y0 + m, x0 + w - m, y0 + h - m), outline=INK_RED, width=int(S * 0.014))
    # an abstract brush mark top and bottom: a short bar with two ticks
    for yy, sgn in ((y0 + m + int(S * 0.05), 1), (y0 + h - m - int(S * 0.05), -1)):
        cx = S // 2
        d.line((cx - int(S * 0.09), yy, cx + int(S * 0.09), yy), fill=INK_RED, width=int(S * 0.02))
        for dx in (-int(S * 0.05), int(S * 0.05)):
            d.line((cx + dx, yy, cx + dx, yy + sgn * int(S * 0.035)), fill=INK_RED, width=int(S * 0.016))
    return layer.rotate(-6, resample=Image.BICUBIC, center=(S // 2, S // 2))


def seal():
    """The square vermilion stamp with an abstract mark (a squared spiral), outlined, tilted the other way."""
    n = int(S * 0.3)
    layer = Image.new("RGBA", (n + 40, n + 40))
    d = ImageDraw.Draw(layer)
    o = 20
    sh = int(S * 0.018)
    d.rounded_rectangle((o + sh, o + sh, o + n + sh - 1, o + n + sh - 1), radius=int(n * 0.14), fill=(46, 28, 18, 90))
    d.rounded_rectangle((o, o, o + n - 1, o + n - 1), radius=int(n * 0.14), fill=VERMILION, outline=OUTLINE, width=int(S * 0.028))
    # a squared spiral in cream: the stamp's mark, no character
    lw = int(n * 0.085)
    c = o + n // 2
    pts = [(-0.28, -0.28), (0.28, -0.28), (0.28, 0.28), (-0.16, 0.28), (-0.16, -0.1), (0.1, -0.1), (0.1, 0.1)]
    d.line([(c + int(x * n), c + int(y * n)) for x, y in pts], fill=CREAM, width=lw, joint="curve")
    return layer.rotate(8, resample=Image.BICUBIC, expand=False)


def icon(spell):
    page = slip()
    pic = spell.resize((int(S * 0.66), int(S * 0.66)), Image.LANCZOS)
    page.alpha_composite(pic, ((S - pic.width) // 2, int(S * 0.13)))
    st = seal()
    page.alpha_composite(st, (S - st.width - int(S * 0.04), S - st.height - int(S * 0.02)))
    return page.resize((OUT, OUT), Image.LANCZOS)


def main():
    src = frames()
    SRC.mkdir(parents=True, exist_ok=True)
    step = CELL + PAD * 2
    rows = (len(IDS) + COLS - 1) // COLS
    sheet = Image.new("RGBA", (COLS * step, rows * step))
    meta = []
    for i, sid in enumerate(IDS):
        im = icon(src[sid])
        im.save(SRC / f"ins_{sid}.png")
        x, y = (i % COLS) * step + PAD, (i // COLS) * step + PAD
        sheet.alpha_composite(im.resize((CELL, CELL), Image.LANCZOS), (x, y))
        meta.append({"name": f"ins_{sid}", "x": x, "y": y, "w": CELL, "h": CELL})
    sheet.quantize(256, method=Image.Quantize.FASTOCTREE).save(ICONS / "seals.png", optimize=True)
    (ICONS / "seals.json").write_text(json.dumps({"frames": meta}) + "\n")
    print(f"seals.png {sheet.size} {(ICONS / 'seals.png').stat().st_size // 1024} KB")


if __name__ == "__main__":
    main()
