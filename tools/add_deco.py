"""Adds props to a shipped prop sheet without rebuilding the rest: the sheet's frames were outlined
in place (sticker_sheet.py), long after their sources were packed, so a repack from the sources
would drop that pass. The old frames keep their pixels; each new image is cut out (cutout.py; an
image that already has alpha keeps it), scaled so its longest side is MAX px as in pack_deco.py (or
px, for a landmark drawn several times a prop's size), outlined at the world size its DecoStyle gives it, and the whole sheet is shelf-packed
again. A name already on the sheet is replaced.
usage: python tools/add_deco.py <sheet key, e.g. ch3/ground/snow_deco> <img>[@px]...
Add the kind to the DecoStyle in decoView.ts first (its size is the outline's scale), then
python tools/webp.py if the sheet has a WebP twin."""
import json
import sys
from pathlib import Path

from PIL import Image

sys.path.insert(0, str(Path(__file__).parent))
from cutout import cutout  # noqa: E402
from pack_deco import MAX, PAD, PAGE_W, patch, to_palette  # noqa: E402
from sticker_sheet import DECO, DECO_SPECK, PUB, deco_sizes, outline  # noqa: E402


def main():
    key, srcs = sys.argv[1], sys.argv[2:]
    png, js = PUB / f"{key}.png", PUB / f"{key}.json"
    page = Image.open(png).convert("RGBA")
    frames = json.loads(js.read_text(encoding="utf-8"))["frames"]
    sizes = deco_sizes(DECO[key])
    sprites = {f["name"]: page.crop((f["x"], f["y"], f["x"] + f["w"], f["y"] + f["h"]))
               for f in frames if f["name"] != "patch"}
    for arg in srcs:
        s, _, px = arg.partition("@")
        name = Path(s).stem
        if name not in sizes:
            sys.exit(f"{name}: no kind of that name in {DECO[key]}_DECO (decoView.ts)")
        im = cutout(s)
        im = im.crop(im.getbbox())
        k = (int(px) if px else MAX) / max(im.size)
        im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
        sprites[name] = outline(im, sizes[name], DECO_SPECK)
    sprites["patch"] = patch()
    out, x, y, row = [], PAD, PAD, 0
    for name, im in sprites.items():
        if x + im.width + PAD > PAGE_W:
            x, y, row = PAD, y + row + PAD, 0
        out.append({"name": name, "x": x, "y": y, "w": im.width, "h": im.height})
        x += im.width + PAD
        row = max(row, im.height)
    sheet = Image.new("RGBA", (PAGE_W, y + row + PAD))
    for im, f in zip(sprites.values(), out):
        sheet.alpha_composite(im, (f["x"], f["y"]))
    to_palette(sheet, out[-1]).save(png, optimize=True)
    js.write_text(json.dumps({"frames": out}, indent=1))
    print(f"{key}: {len(out)} frames, {sheet.size[0]}x{sheet.size[1]}, {png.stat().st_size // 1024} KB")


if __name__ == "__main__":
    main()
