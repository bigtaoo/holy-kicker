"""Repaints the lobby courtyard's floor as flat, outlined flagstones (docs/art-direction.md).

The painted lobby (client/public/art/ui/lobby.jpg, from art/monk/ui/u4/bg_lobby_dusk_a2.png) had a
floor of soft brushed slabs, lit cream near the hall and streaked lavender toward the viewer, which
read as a photograph beside the sticker-style figures on it. This keeps everything above the floor
line, lifts the incense burner, the hall's steps and the stone lantern off the old floor by colour,
and lays a new one under them: rows of slabs in perspective from the hall's door, one flat dusk
colour each, a hard cel shadow along each slab's near edge and thick ink joints.

    python tools/lobby_floor.py            # writes art/monk/ui/u4/bg_lobby_dusk_a3.png and the jpg

Run it on the a2 picture only once: it reads the shipped jpg's old floor to cut the props out.
"""

from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "art/monk/ui/u4/bg_lobby_dusk_a2_lobby.png"
OUT_PNG = ROOT / "art/monk/ui/u4/bg_lobby_dusk_a3.png"
OUT_JPG = ROOT / "client/public/art/ui/lobby.jpg"

SS = 3  # supersampling for the new floor's edges
FLOOR_Y = 912  # the floor line, under the hall's grass
VANISH = (376, 640)  # where the joints run to: the hall's door
ROWS = [FLOOR_Y, 948, 994, 1056, 1138, 1246, 1392]
INK = (38, 28, 48)
# one flat colour per row, warm dusk near the lit hall to cool night at the viewer's feet
ROW_FILL = [(198, 184, 196), (184, 176, 200), (166, 162, 198), (146, 146, 190), (128, 130, 180), (112, 114, 166)]
DOOR_LIGHT = (226, 204, 178)  # the slabs in the door's light, the first rows' middle ones
SHADE = 0.8  # a slab's cel shadow, its near edge


def lum(a: np.ndarray) -> np.ndarray:
    return 0.3 * a[..., 0] + 0.59 * a[..., 1] + 0.11 * a[..., 2]


def props(old: np.ndarray) -> np.ndarray:
    """Where the old floor carries a prop to keep: the burner, the steps and the stone lantern."""
    h, w, _ = old.shape
    keep = np.zeros((h, w), bool)
    L = lum(old.astype(float))
    r, g, b = (old[..., i].astype(int) for i in range(3))
    green = (g > r + 8) & (g > b + 15)
    # the burner: dark iron on light stone
    box = np.zeros_like(keep)
    box[FLOOR_Y:1120, 10:200] = True
    burner = box & (L < 118) & ~green
    burner = ndimage.binary_closing(burner, iterations=3)
    burner = ndimage.binary_fill_holes(burner)
    burner = ndimage.binary_opening(burner, iterations=2)
    burner = largest(burner) & ~ndimage.binary_dilation(green, iterations=1)
    # the stone lantern, by its outline's steps below the floor line: roof, lit box, ledge, post, base
    stone = np.zeros_like(keep)
    for y0, y1, x0 in ((FLOOR_Y, 918, 677), (918, 944, 684), (944, 958, 686), (958, 998, 691), (998, 1021, 679)):
        stone[y0:y1, x0:w] = True
    # the old floor's cream in the steps' corners goes; the lit window, enclosed by its frame, stays
    cream = (L > 200) & (r - b > 25)
    stone &= ~(cream & ~ndimage.binary_fill_holes(stone & ~cream))
    # the steps come down past the floor line in front of the hall
    steps = np.zeros_like(keep)
    steps[FLOOR_Y:942, 282:496] = True
    return burner | stone | steps


def largest(mask: np.ndarray) -> np.ndarray:
    """The mask's biggest connected piece: drops the grass tufts and specks the colour test lets in."""
    labels, n = ndimage.label(mask)
    if not n:
        return mask
    sizes = ndimage.sum(mask, labels, range(1, n + 1))
    return labels == (1 + int(np.argmax(sizes)))


def slab_rows(w: int) -> list[list[tuple[float, float, float, float, int]]]:
    """Each row's slabs as (x at top left, x at top right, ...) in source pixels, staggered row by row."""
    vx, vy = VANISH
    rows = []
    for i in range(len(ROWS) - 1):
        top, bot = ROWS[i], ROWS[i + 1]
        # a slab's width at the bottom edge, in the picture's units, constant along the ground
        span = 210
        k_bot = (bot - vy) / (ROWS[-1] - vy)
        k_top = (top - vy) / (ROWS[-1] - vy)
        shift = (i % 2) * span / 2
        slabs = []
        j0 = -int((w / 2 + 600) / (span * k_bot)) - 2
        for j in range(j0, -j0 + 1):
            x0 = (j * span + shift - span / 2)
            x1 = x0 + span
            slabs.append((vx + x0 * k_top, vx + x1 * k_top, vx + x1 * k_bot, vx + x0 * k_bot, j))
        rows.append(slabs)
    return rows


def floor(w: int, h: int) -> Image.Image:
    im = Image.new("RGB", (w * SS, h * SS), INK)
    d = ImageDraw.Draw(im)
    joint = 2.4 * SS
    for i, slabs in enumerate(slab_rows(w)):
        top, bot = ROWS[i], ROWS[i + 1]
        depth = bot - top
        for (tl, tr, br, bl, j) in slabs:
            lit = i < 2 and abs((tl + tr) / 2 - VANISH[0]) < 150
            fill = DOOR_LIGHT if lit else ROW_FILL[i]
            # the joint: the slab shrinks inside its cell by half a joint's width each side
            g = joint * (0.6 + 0.6 * i / len(ROW_FILL))
            pts = [(tl * SS + g, top * SS + g), (tr * SS - g, top * SS + g), (br * SS - g, bot * SS - g), (bl * SS + g, bot * SS - g)]
            d.polygon(pts, fill=fill)
            # its cel shadow: a hard band along the near edge
            s = depth * 0.22 * SS
            shade = tuple(int(c * SHADE) for c in fill)
            ty = bot * SS - g - s
            fx = (ty / SS - top) / depth
            lx = tl + (bl - tl) * fx
            rx = tr + (br - tr) * fx
            d.polygon([(lx * SS + g, ty), (rx * SS - g, ty), pts[2], pts[3]], fill=shade)
    return im.resize((w, h), Image.LANCZOS)


def main() -> None:
    old_img = Image.open(OUT_JPG if not SRC.exists() else SRC).convert("RGB")
    if not SRC.exists():
        old_img.save(SRC)
    old = np.asarray(old_img)
    h, w, _ = old.shape
    keep = props(old)
    new = np.asarray(floor(w, h)).copy()
    out = old.copy()
    region = np.zeros((h, w), bool)
    region[FLOOR_Y:, :] = True
    # the burner's and the lantern's flat shadows on the new stone
    shadow = Image.new("L", (w, h), 0)
    sd = ImageDraw.Draw(shadow)
    sd.ellipse((22, 1086, 186, 1118), fill=255)
    sd.ellipse((664, 1004, w + 30, 1030), fill=255)
    sh = np.asarray(shadow) > 0
    new[sh & region] = (new[sh & region] * 0.62).astype(np.uint8)
    # soften the cut by a pixel so the kept props sit on the new floor without a jagged rim
    soft = np.asarray(Image.fromarray((keep * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.7))) / 255.0
    mix = np.where(region, soft, 1.0)[..., None]
    out = (old * mix + new * (1 - mix)).astype(np.uint8)
    # the floor line: one ink stroke under the grass
    out[FLOOR_Y - 1:FLOOR_Y + 2, :] = np.where(keep[FLOOR_Y - 1:FLOOR_Y + 2, :, None], out[FLOOR_Y - 1:FLOOR_Y + 2, :], INK)
    res = Image.fromarray(out)
    res.save(OUT_PNG)
    res.save(OUT_JPG, quality=84, optimize=True, progressive=True)
    print(f"wrote {OUT_PNG.relative_to(ROOT)} and {OUT_JPG.relative_to(ROOT)} ({OUT_JPG.stat().st_size // 1024} kB)")


if __name__ == "__main__":
    main()
