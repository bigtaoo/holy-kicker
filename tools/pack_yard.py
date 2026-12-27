"""Packs what stands in a yard and hangs over its doors into the sheets the game loads with a yard run
(docs/yard-design.md, sections 6, 7 and 12).
usage: python tools/pack_yard.py
  art/monk/ground/yard/obstacles/<map>/<kind>.png -> client/public/<the map's yard folder>/stones.png
  art/monk/ui/signs/<name>.png                    -> client/public/art/yard/signs.png
Each sheet has a .json beside it: {"frames": [{"name", "x", "y", "w", "h"}, ...]}, the layout of
deco.json. A stone's frame is its kind, a sign's the engine's name for it (the map's mark: mark1 to
mark5). The pieces are pasted as they are: yard_obstacles.py and signs/export.py have sized them."""
import json
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
PUBLIC = ROOT / "client/public"
STONES = ROOT / "art/monk/ground/yard/obstacles"
SIGNS = ROOT / "art/monk/ui/signs"
YARDS = {
    "temple": "art/yard", "marsh": "art/ch2/yard", "snow": "art/ch3/yard", "street": "art/ch4/yard",
    "peak": "art/ch5/yard",
}
# where each piece's top left corner goes: 8 clear pixels between them keep the mipmaps apart
PLACES = {
    "pond_l": (0, 0), "wall_y": (816, 0), "block": (0, 408), "pond_y": (508, 408), "pillar": (816, 584),
    "breakable": (872, 900), "wall_x": (0, 1016), "pond_s": (608, 1016),
}
PAGE = (1016, 1316)
# the owner's choice (signs/README.md); the coin keeps the lobby's copper, from the icon sheet
CHOSEN = {
    "sutra": "sutra_a", "medicine": "medicine_a", "elite": "elite_a", "merchant": "merchant_a", "blood": "blood_a",
    "bell": "bell_a", "stele": "stele_a", "hall": "hall_a", "mark1": "mark_c_altar", "mark2": "mark_c_bubble",
    "mark3": "mark_c_pillar", "mark4": "mark_c_soldier", "mark5": "mark_c_vent",
}
CELL, STEP, COLS = 128, 136, 4


def save(page, frames, path):
    page.quantize(256, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE).save(path.with_suffix(".png"), optimize=True)
    path.with_suffix(".json").write_text(json.dumps({"frames": frames}, indent=1) + "\n", newline="\n")
    print(f"{path.relative_to(PUBLIC)}: {len(frames)} frames, {page.width}x{page.height}, "
          f"{path.with_suffix('.png').stat().st_size // 1024} KB")


def stones(theme, folder):
    page, frames = Image.new("RGBA", PAGE), []
    for kind, (x, y) in PLACES.items():
        im = Image.open(STONES / theme / f"{kind}.png").convert("RGBA")
        page.paste(im, (x, y))
        frames.append({"name": kind, "x": x, "y": y, "w": im.width, "h": im.height})
    save(page, frames, PUBLIC / folder / "stones")


def coin():
    meta = json.loads((PUBLIC / "art/icons/icons.json").read_text())
    f = next(f for f in meta["frames"] if f["name"] == "copper")
    sheet = Image.open(PUBLIC / "art/icons/icons.png").convert("RGBA")
    return sheet.crop((f["x"], f["y"], f["x"] + f["w"], f["y"] + f["h"]))


def signs():
    cells = {"coin": coin(), **{name: Image.open(SIGNS / f"{stem}.png").convert("RGBA") for name, stem in CHOSEN.items()}}
    page, frames = Image.new("RGBA", (COLS * STEP, -(-len(cells) // COLS) * STEP)), []
    for i, (name, im) in enumerate(cells.items()):
        x, y = i % COLS * STEP + 4, i // COLS * STEP + 4
        page.paste(im, (x, y))
        frames.append({"name": name, "x": x, "y": y, "w": CELL, "h": CELL})
    save(page, frames, PUBLIC / "art/yard/signs")


if __name__ == "__main__":
    for theme, folder in YARDS.items():
        stones(theme, folder)
    signs()
