"""Builds the yard's walls and gates (client/public/art/yard/) from the generated pictures in
art/monk/ground/yard/: two seamless strips and one sheet, all at 1.25 texels a world unit.
usage: python tools/yard_walls.py
  front.png  the wall face under its tiled coping, seamless along x (the top and bottom walls)
  side.png   the same coping seen from above, ridge in the middle, seamless along y (the side walls)
  props.png  + props.json: the gatehouse, the lantern post, the ghost flame, and the mist a lit
             gate pours over the ground (white, drawn here, tinted in the game)
Everything is graded to the stone of the chapter's props (ground/deco): cold and quieter than drawn."""
import json
import sys
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageFilter

sys.path.insert(0, str(Path(__file__).parent))
from cutout import background_mask  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "art/monk/ground/yard"
OUT = ROOT / "client/public/art/yard"
# the props' stone over the generated wall's, channel by channel
GRADE = np.array([0.70, 0.77, 0.76])
INK = np.array([13, 15, 22])
# in wall_front_raw.png: three straight tile ribs, and the stretch of blocks that repeats best
RIBS = (502, 574)
RIB_REPEATS = 9
ROOF = (240, 318)
BLOCKS = (126, 797)
SEAM = 24
# the courses kept of the face, top to bottom: big blocks, then the small ones at the foot with the grass
COURSES = [(377, 485), (557, 597)]
MIST_W, MIST_H = 200, 150
# the opening's share of its width: the client lays it by this (MIST in yardWalls.ts)
MIST_OPEN = 0.6


def load(name):
    return np.asarray(Image.open(SRC / name).convert("RGB")).astype(np.float32)


def seamless(px, x0, x1):
    """px[:, x0:x1] made to repeat: its last SEAM columns are cut into the ones before x0 along the cheapest line."""
    tile = px[:, x0:x1].copy()
    a, b = tile[:, -SEAM:], px[:, x0 - SEAM:x0]
    cost = np.abs(a - b).sum(2)
    acc = cost.copy()
    for y in range(1, len(acc)):
        up = np.pad(acc[y - 1], 1, constant_values=np.inf)
        acc[y] += np.minimum(np.minimum(up[:-2], up[1:-1]), up[2:])
    x = int(np.argmin(acc[-1]))
    for y in range(len(acc) - 1, -1, -1):
        a[y, x:] = b[y, x:]
        if y:
            lo = max(0, x - 1)
            x = lo + int(np.argmin(acc[y - 1][lo:x + 2]))
    return tile


def graded(rgb):
    return np.clip(rgb * GRADE, 0, 255)


def save(arr, name):
    im = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8))
    im.quantize(256, dither=Image.Dither.NONE).save(OUT / name, optimize=True)
    print(name, im.size, (OUT / name).stat().st_size)


def strips():
    wall = load("wall_front_raw.png")
    roof = seamless(wall[slice(*ROOF)], *RIBS)
    width = BLOCKS[1] - BLOCKS[0]
    coping = cv2.resize(np.tile(roof, (1, RIB_REPEATS, 1)), (width, len(roof)), interpolation=cv2.INTER_AREA)
    face = np.concatenate([seamless(wall[slice(*c)], *BLOCKS) for c in COURSES])
    # the coping's hard shadow on the blocks
    face[:16] *= 0.55
    front = graded(np.concatenate([coping, face]))
    front[:4] = INK
    front[len(coping) - 2:len(coping) + 3] = INK
    # the lowest blocks sit back in the grass
    front = np.dstack([front, np.full(front.shape[:2], 255.0)])
    foot = wall[slice(*COURSES[-1])][:, slice(*BLOCKS)]
    white = np.zeros(front.shape[:2], bool)
    white[-len(foot):] = foot.min(2) > 200
    front[white] = 0
    save(front, "front.png")
    # from above: the coping turned either way from its ridge, the half away from the moon darker
    half = graded(roof)
    half[-4:] = INK
    right = np.rot90(half, 1)
    left = right[:, ::-1]
    save(np.concatenate([left, right * 0.8], 1), "side.png")


def cut(name, top, bottom, height, holes=(), left=0, right=None):
    """A prop between two rows and columns of its picture, cut out, graded and `height` texels tall."""
    rgb = load(name)[top:bottom, left:right]
    bg = background_mask(Image.fromarray(rgb.astype(np.uint8)), 200, 30, holes=list(holes))
    im = Image.fromarray(graded(rgb).astype(np.uint8)).convert("RGBA")
    im.putalpha(Image.fromarray(255 - np.asarray(bg)).filter(ImageFilter.GaussianBlur(0.6)))
    im = im.crop(im.getchannel("A").point(lambda v: 255 if v > 40 else 0).getbbox())
    # premultiplied while it shrinks, so no backdrop white bleeds into the rim
    px = np.asarray(im).astype(np.float32)
    px[..., :3] *= px[..., 3:] / 255
    px = cv2.resize(px, (round(im.width * height / im.height), height), interpolation=cv2.INTER_AREA)
    px[..., :3] /= np.maximum(px[..., 3:], 1) / 255
    return Image.fromarray(np.clip(px, 0, 255).astype(np.uint8))


def flame(height):
    """The generated flame without its sticker rim, in the horde's violet."""
    rgb = load("ghost_fire_raw.png")
    lit = (rgb.max(2) > 95).astype(np.uint8)
    n, lab, st, _ = cv2.connectedComponentsWithStats(lit)
    # the rim is the widest piece, the flame the next
    order = sorted(range(1, n), key=lambda i: -st[i, cv2.CC_STAT_WIDTH])
    mask = lab == order[1]
    x, y, w, h = st[order[1], :4]
    lum = rgb.mean(2) / 255
    steps = [0.0, 0.5, 0.75, 1.0]
    ramp = np.array([[0x5C, 0x40, 0xB4], [0x7E, 0x66, 0xD8], [0xB4, 0xA4, 0xF4], [0xF0, 0xEC, 0xFF]], np.float32)
    px = np.dstack([np.interp(lum, steps, ramp[:, c]) for c in range(3)] + [mask * 255.0])[y:y + h, x:x + w]
    im = Image.fromarray(px.astype(np.uint8))
    return im.resize((round(w * height / h), height), Image.LANCZOS)


def mist():
    """The light through a gate, white to tint: full across the opening at the top edge, a fan that widens,
    softens and breaks into wisps on its way down. Its own file: a palette would show steps in the fade."""
    rng = np.random.default_rng(7)
    yy, xx = np.mgrid[0:MIST_H, 0:MIST_W].astype(np.float32)
    down = yy / (MIST_H - 1)
    side = np.abs(xx - (MIST_W - 1) / 2) / MIST_W
    half, soft = MIST_OPEN / 2 + 0.10 * down, 0.02 + 0.13 * down
    edge = np.clip((half + soft - side) / (2 * soft), 0, 1)
    edge = edge * edge * (3 - 2 * edge)
    noise = np.zeros((MIST_H, MIST_W), np.float32)
    for cells, share in ((5, 0.65), (10, 0.35)):
        noise += share * cv2.resize(rng.random((cells, cells), np.float32), (MIST_W, MIST_H), interpolation=cv2.INTER_CUBIC)
    wisps = 1 - np.clip(down * 1.6, 0, 1) * np.clip(noise * 1.5 - 0.2, 0, 1) * 0.75
    a = edge * (1 - down) ** 1.35 * wisps
    px = np.full((MIST_H, MIST_W, 2), 255, np.uint8)
    px[..., 1] = np.clip(a * 255, 0, 255).round().astype(np.uint8)
    im = Image.fromarray(px, "LA")
    im.save(OUT / "mist.png", optimize=True)
    print("mist.png", im.size, (OUT / "mist.png").stat().st_size)


def sheet():
    parts = {
        "gate": cut("gate_front_raw.png", 60, 699, 340, holes=[(0.52, 0.8)]),
        "post": cut("post_raw.png", 8, 688, 236),
        "flame": flame(76),
    }
    pad = 4
    w = parts["gate"].width + 2 * pad
    page = Image.new("RGBA", (w, 340 + 236 + 3 * pad))
    row2 = 340 + 2 * pad
    at = {"gate": (pad, pad), "post": (pad, row2),
          "flame": (2 * pad + parts["post"].width, row2)}
    frames = []
    for name, im in parts.items():
        page.paste(im, at[name])
        frames.append({"name": name, "x": at[name][0], "y": at[name][1], "w": im.width, "h": im.height})
    page.quantize(256, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE).save(OUT / "props.png", optimize=True)
    (OUT / "props.json").write_text(json.dumps({"frames": frames}, indent=1) + "\n", encoding="utf-8", newline="\n")
    print("props.png", page.size, (OUT / "props.png").stat().st_size, frames)


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    strips()
    mist()
    sheet()
