"""Packs the chosen lacquer parts into the game's frame atlas:
client/public/art/ui/frames.png and client/src/ui/frames.json.

    python art/ui_v2/pack.py

Each part is stored as a compact 9-slice: its four corners at SCALE times their in-game size, and
edges and centre a few pixels long. Every edge is made uniform along its length first (the median
across it), so a stretched edge is a clean band, never a streak of the AI sheet's mottle. Each
frame is extruded by PAD pixels so neither linear filtering nor a mip level samples a neighbour.
"""
import json
import pathlib

import numpy as np
from PIL import Image

from uikit import ROOT

HERE = pathlib.Path(__file__).parent
PARTS = HERE / "lacquer" / "parts"
OUT_PNG = ROOT / "client" / "public" / "art" / "ui" / "frames.png"
OUT_JSON = ROOT / "client" / "src" / "ui" / "frames.json"

# atlas texels per logical unit: 1.5 keeps the corners sharp on a large phone or a tablet
SCALE = 1.5
# each part's corner size in logical units (the 1080-wide design), from the mockups
CORNER = dict(panel=56, header=37, card=40, btn=26, tabbar=28, tab_active=28, nameplate=24, pill=20, bar=18)
MID = 6      # stored length of each edge and of the centre, in atlas px
PAD = 8      # extruded border around every frame: keeps the mip levels the game samples (to 1/8) clean
WIDTH = 512  # atlas width
# the parts the game draws (client/src/ui/widgets.ts, cardPanel.ts); the rest (header, nameplate,
# pill, tabbar, tab_active, bar_*) wait in parts/ until a screen draws them, so no texel ships unused
SHIP = {"panel", "card_spell", "card_relic", "card_passive", "card_evolve",
        "btn_saffron", "btn_jade", "btn_copper", "btn_grey"}


def corner_of(name):
    for key in ("card", "btn", "bar"):
        if name.startswith(key):
            return CORNER[key]
    return CORNER[name]


def compact(part, ins):
    """The part with its edges made uniform and cut to MID source-scale px, centre flat."""
    a = np.asarray(part.convert("RGBA")).astype(float)
    h, w = a.shape[:2]
    l, t, r, b = ins
    mid_w, mid_h = w - l - r, h - t - b
    # uniform edges: the median along each edge's length
    top = np.median(a[:t, l:w - r], axis=1, keepdims=True)
    bot = np.median(a[h - b:, l:w - r], axis=1, keepdims=True)
    left = np.median(a[t:h - b, :l], axis=0, keepdims=True)
    right = np.median(a[t:h - b, w - r:], axis=0, keepdims=True)
    centre = np.median(a[t:h - b, l:w - r].reshape(-1, 4), axis=0)
    m = max(4, round(MID * 2))  # source px; the resize brings it to about MID
    out = np.zeros((t + m + b, l + m + r, 4))
    out[:t, :l], out[:t, l + m:] = a[:t, :l], a[:t, w - r:]
    out[t + m:, :l], out[t + m:, l + m:] = a[h - b:, :l], a[h - b:, w - r:]
    out[:t, l:l + m] = np.repeat(top, m, 1)
    out[t + m:, l:l + m] = np.repeat(bot, m, 1)
    out[t:t + m, :l] = np.repeat(left, m, 0)
    out[t:t + m, l + m:] = np.repeat(right, m, 0)
    out[t:t + m, l:l + m] = centre
    assert mid_w > 0 and mid_h > 0
    return Image.fromarray(np.clip(out, 0, 255).astype(np.uint8), "RGBA"), m


def scaled(name, meta):
    part = Image.open(PARTS / f"{name}.png").convert("RGBA")
    ins = meta[name]["insets"]
    small, m = compact(part, ins)
    k = corner_of(name) * SCALE / ins[0]
    L, T, R, B = (max(2, round(v * k)) for v in ins)
    M = max(4, round(m * k))
    # resize each band on its own so the insets land on whole pixels
    cols = [(0, ins[0], L), (ins[0], ins[0] + m, M), (ins[0] + m, small.width, R)]
    rows = [(0, ins[1], T), (ins[1], ins[1] + m, M), (ins[1] + m, small.height, B)]
    out = Image.new("RGBA", (L + M + R, T + M + B))
    y = 0
    for sy0, sy1, dh in rows:
        x = 0
        for sx0, sx1, dw in cols:
            out.paste(small.crop((sx0, sy0, sx1, sy1)).resize((dw, dh), Image.LANCZOS), (x, y))
            x += dw
        y += dh
    return out, [L, T, R, B]


def dark_shadow(im):
    """The AI sheets baked the drop shadow as light grey (drawn over white): from each edge inwards,
    grey pixels up to the outline become a translucent black, so no pale rim shows on a dark screen."""
    a = np.asarray(im).astype(int).copy()
    h, w = a.shape[:2]
    rgb = a[..., :3]
    grey = (rgb.max(-1) - rgb.min(-1) < 14) & (rgb.mean(-1) > 60) & (a[..., 3] > 0)

    def walk(lines):
        for line in lines:
            for y, x in line:
                if a[y, x, 3] == 0:
                    continue  # through the clear margin to the shadow
                if not grey[y, x]:
                    break  # the outline
                a[y, x] = (0, 0, 0, min(a[y, x, 3], 110))

    walk([[(y, x) for y in range(h - 1, -1, -1)] for x in range(w)])
    walk([[(y, x) for y in range(h)] for x in range(w)])
    walk([[(y, x) for x in range(w - 1, -1, -1)] for y in range(h)])
    walk([[(y, x) for x in range(w)] for y in range(h)])
    return Image.fromarray(a.astype(np.uint8), "RGBA")


def extrude(im, pad):
    """The image with its border pixels repeated `pad` times outwards."""
    a = np.asarray(im)
    return Image.fromarray(np.pad(a, ((pad, pad), (pad, pad), (0, 0)), mode="edge"), "RGBA")


def pack(tiles):
    """Shelf packing, tallest first: name -> (x, y) of each padded tile."""
    order = sorted(tiles, key=lambda n: -tiles[n].height)
    pos, x, y, shelf = {}, 0, 0, 0
    for n in order:
        w, h = tiles[n].size
        if x + w > WIDTH:
            x, y, shelf = 0, y + shelf, 0
        pos[n] = (x, y)
        x += w
        shelf = max(shelf, h)
    return pos, y + shelf


def main():
    meta = json.loads((PARTS / "insets.json").read_text())
    tiles, insets = {}, {}
    for name in (n for n in meta if n in SHIP):
        im, ins = scaled(name, meta)
        tiles[name] = extrude(dark_shadow(im), PAD)
        insets[name] = ins
    pos, height = pack(tiles)
    atlas = Image.new("RGBA", (WIDTH, height))
    frames = {}
    for name, (x, y) in pos.items():
        atlas.paste(tiles[name], (x, y))
        w, h = tiles[name].width - 2 * PAD, tiles[name].height - 2 * PAD
        frames[name] = dict(x=x + PAD, y=y + PAD, w=w, h=h, insets=insets[name])
    OUT_PNG.parent.mkdir(parents=True, exist_ok=True)
    # 256 colours like the icon sheet (tools/pack_icons.py): a fifth of the bytes
    atlas.quantize(256, method=Image.Quantize.FASTOCTREE).save(OUT_PNG, optimize=True)
    # one line per frame
    rows = [f'  "{n}": {json.dumps(f)}' for n, f in sorted(frames.items())]
    head = "python art/ui_v2/pack.py: atlas px per logical unit, frame rects and 9-slice insets in atlas px"
    lines = ["{", f' "_": "{head}",', f' "scale": {SCALE},', ' "frames": {', ",\n".join(rows), " }", "}", ""]
    OUT_JSON.write_text("\n".join(lines))
    print(OUT_PNG, atlas.size, OUT_PNG.stat().st_size // 1024, "KB")


if __name__ == "__main__":
    main()
