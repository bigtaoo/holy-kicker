"""The five maps' boss faces for the lobby's stage path (client/src/ui/lobby/stagePathView.ts).

Crops each boss's head out of the art it is played with, so the lobby shows the boss without
loading his whole sheet: python tools/boss_faces.py -> client/public/art/ui/boss_faces.png,
one 224 px square a map, map 1 first.
"""

import json
from pathlib import Path

from PIL import Image

ART = Path(__file__).resolve().parent.parent / "client/public/art"
SIZE = 224
# a baked sheet's first frame: its path, the head's middle and the square's side, in frame px
SHEETS = [("ch2/mobs/carp", 124, 142, 236), ("ch3/mobs/witch", 170, 110, 188), ("ch4/mobs/judge", 178, 128, 232)]


def rig_head(rig: str, slots: list[str], images: dict[str, str]) -> Image.Image:
    """A cutout rig's head at rest: its slots drawn over each other where the skeleton puts them."""
    skeleton = json.loads((ART / rig / "skeleton.json").read_text(encoding="utf-8"))
    atlas = Image.open(ART / rig / "atlas.png").convert("RGBA")
    slot_of = {s["id"]: s for s in skeleton["slots"]}
    out = Image.new("RGBA", (600, 600))
    for name in slots:
        slot, image = slot_of[name], skeleton["images"][images.get(name, slot_of[name]["image"])]
        x, y, w, h = (image[k] for k in ("x", "y", "w", "h"))
        part = atlas.crop((x, y, x + w, y + h))
        out.alpha_composite(part, (300 + round(slot["x"]), 300 + round(slot["y"])))
    return out


def square(image: Image.Image, cx: float, cy: float, side: float) -> Image.Image:
    box = [round(v) for v in (cx - side / 2, cy - side / 2, cx + side / 2, cy + side / 2)]
    return image.crop(box).resize((SIZE, SIZE), Image.LANCZOS)


def fitted(image: Image.Image, margin: float) -> Image.Image:
    """The square round what the image holds, with `margin` of its size to spare."""
    x0, y0, x1, y1 = image.getbbox()
    return square(image, (x0 + x1) / 2, (y0 + y1) / 2, max(x1 - x0, y1 - y0) * margin)


if __name__ == "__main__":
    faces = [fitted(rig_head("boss_monk", ["head"], {}), 1.0)]
    for path, cx, cy, side in SHEETS:
        frame = json.loads((ART / f"{path}.json").read_text(encoding="utf-8"))
        sheet = Image.open(ART / f"{path}.png").convert("RGBA").crop((0, 0, frame["frameW"], frame["frameH"]))
        faces.append(square(sheet, cx, cy, side))
    faces.append(fitted(rig_head("ch5/demon", ["head", "face"], {"face": "face_strain"}), 1.06))
    strip = Image.new("RGBA", (SIZE * len(faces), SIZE))
    for i, face in enumerate(faces):
        strip.paste(face, (i * SIZE, 0))
    strip.quantize(256, dither=Image.Dither.NONE).save(ART / "ui/boss_faces.png", optimize=True)
