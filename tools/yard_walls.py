"""Builds each map's yard walls and gates from the generated pictures in art/monk/ground/yard/ (map 1)
and its folders marsh, snow, street and cave (maps 2 to 5): two seamless strips and one sheet a map, all at
1.25 texels a world unit, into client/public/art/yard/ (map 1) and client/public/art/ch<map>/yard/.
usage: python tools/yard_walls.py [map ...]   (every map without one; prints the sizes yardSets.ts takes)
  front.png  the wall face under its tiled coping, seamless along x (the top and bottom walls)
  side.png   the same coping seen from above, ridge in the middle, seamless along y (the side walls)
  props.png  + props.json: the gatehouse, the lantern post and the ghost flame
  mist.png   the light a lit gate pours over the ground (white, drawn here, tinted in the game); map 1's
             folder only, every map draws it
Everything is graded to the stone of the map's props (ground/deco): cold and quieter than drawn."""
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
PUBLIC = ROOT / "client/public/art"
FRONT_H, HALF_W = 226, 78  # the walls' height and half the side walls' width: FRONT_H and SIDE_W in yardPlan.ts
GATE_H, POST_H, FLAME_H = 340, 236, 76
# map 1: the props' stone over the generated wall's, channel by channel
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
    """A source picture, by its path under the yard's folder."""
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


def toned(gain, sat, knee, slope):
    """A map's grade: colours pulled to `sat` of their strength and times `gain`, what is lighter than `knee`
    pressed down to `slope` of the step, so snow and plaster stay under the mobs."""
    def grade(rgb):
        grey = rgb.mean(-1, keepdims=True)
        px = (grey + (rgb - grey) * sat) * np.array(gain)
        lum = px.mean(-1, keepdims=True)
        return np.clip(px * np.where(lum > knee, (knee + (lum - knee) * slope) / np.maximum(lum, 1), 1), 0, 255)
    return grade


def save(arr, path):
    im = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8))
    im.quantize(256, dither=Image.Dither.NONE).save(path, optimize=True)
    print(path.name, im.size, path.stat().st_size)


def stone_strips():
    """Map 1's front and half its coping."""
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
    return front, graded(roof)


def part(wall, rows, cols, scale=1.0, height=None):
    """A stretch of the wall made to repeat along x, at `scale` or `height` texels tall."""
    tile = seamless(wall[slice(*rows)], *cols)
    h = height or round(len(tile) * scale)
    return cv2.resize(tile, (round(tile.shape[1] * h / len(tile)), h), interpolation=cv2.INTER_AREA)


def stack(parts):
    """Stretches of one wall under each other, brought to the first one's width (their seams were cut alone)."""
    w = parts[0].shape[1]
    return np.concatenate([p if p.shape[1] == w else cv2.resize(p, (w, len(p)), interpolation=cv2.INTER_AREA)
                           for p in parts])


def spread(tile, width):
    """`tile` side by side across `width`, as often as fits it best."""
    n = max(1, round(width / tile.shape[1]))
    return cv2.resize(np.tile(tile, (1, n, 1)), (width, len(tile)), interpolation=cv2.INTER_AREA)


def marsh_strips():
    """A palisade under reed thatch: the roof's lower tier, the logs from the eave past the rail, and their feet
    in the grass (the logs run straight, so a stretch between comes out unseen)."""
    wall = load("marsh/wall_front_raw.png")
    roof = part(wall, (192, 315), (330, 620), height=HALF_W)
    roof += (roof.mean((0, 1)) - roof) * 0.35  # its reeds are finer than anything else on the map
    face = stack([part(wall, rows, (248, 766), 0.6325) for rows in ((315, 460), (547, 636))])
    return np.concatenate([spread(roof, face.shape[1]), face]), roof


def snow_strips():
    """Slate blocks under a blanket of snow: the snow is thin in the picture, so its top goes on up, with one
    hard shadow drawn along its fall."""
    wall = load("snow/wall_front_raw.png")
    cols = (57, 875)
    lip = part(wall, (214, 262), cols, 0.5)
    up = np.repeat(lip[:1], HALF_W - len(lip), 0)
    up[:] = np.median(lip[:3], (0, 1))
    roof = np.concatenate([up, lip])
    turn = np.arange(roof.shape[1]) / roof.shape[1] * 2 * np.pi
    fall = 34 + 5 * np.sin(2 * turn) + 3 * np.sin(5 * turn + 1)
    lit = (np.arange(HALF_W)[:, None] < fall) & (roof.min(2) > 215)
    roof = np.where(lit[..., None], roof, np.minimum(roof, (188, 206, 222)))
    return stack([roof, *(part(wall, rows, cols, 0.5) for rows in ((262, 450), (667, 775)))]), roof


def street_strips():
    """A house wall: tiles, a beam, cracked plaster between posts, a stone foot."""
    wall = load("street/wall_front_raw.png")
    roof = part(wall, (97, 262), (440, 533), height=HALF_W)
    face = stack([part(wall, rows, (165, 835), 0.5) for rows in ((267, 331), (458, 690))])
    return np.concatenate([spread(roof, face.shape[1]), face]), roof


def cave_strips():
    """A ledge over the foot of the rock, where the cracks glow."""
    wall = load("cave/wall_front_raw.png")
    roof = part(wall, (62, 146), (30, 660), height=HALF_W)
    face = part(wall, (440, 736), (30, 1010), 0.5)
    face[:10] *= 0.55
    return np.concatenate([spread(roof, face.shape[1]), face]), roof


def strips(kit, out):
    front, half = kit["strips"]()
    if kit["wall"]:
        # the coping gets its ink, and the backdrop under the foot goes
        bare = kit["bare"] & (front.min(2) > 215)
        bare[:-40] = False
        front, half = kit["wall"](front), kit["wall"](half)
        front[:4] = INK
        front = np.dstack([front, np.where(bare, 0, 255)])
        front[bare] = 0
    assert front.shape[0] == FRONT_H and half.shape[0] == HALF_W, (front.shape, half.shape)
    save(front, out / "front.png")
    # from above: the coping turned either way from its ridge, the half away from the moon darker
    half = half.copy()
    half[-4:] = INK
    right = np.rot90(half, 1)
    left = right[:, ::-1]
    save(np.concatenate([left, right * 0.8], 1), out / "side.png")


def twin_logs(rgb):
    """The marsh gate's pillars, each made of two logs: the tall log again a little nearer the middle, behind
    itself, over the short posts the picture has there."""
    px, top, foot, by = rgb.copy(), 352, 800, 84
    px[top:foot, 345:860] = 255
    for (x0, x1), step in (((150, 346), by), ((856, 1034), -by)):
        log = rgb[top:foot, x0:x1]
        solid = np.asarray(background_mask(Image.fromarray(log.astype(np.uint8)), 135, 45)) == 0
        for dx in (step, 0):
            px[top:foot, x0 + dx:x1 + dx][solid] = log[solid]
    return px


def cut(name, top, bottom, height, tone, holes=(), shade=0, prepare=None):
    """A prop between two rows of its picture, cut out, graded and `height` texels tall. The lowest `shade`
    rows lose the shadow the picture casts on its backdrop and the dry grass it grew there too."""
    rgb = load(name)
    rgb = (prepare(rgb) if prepare else rgb)[top:bottom]
    im = Image.fromarray(rgb.astype(np.uint8))
    bg = np.asarray(background_mask(im, 200, 30, holes=list(holes)))
    if shade:
        cast = np.asarray(background_mask(im, 120, 48, holes=list(holes)))
        cast = np.where(rgb[..., 0] - rgb[..., 2] > 8, 255, cast)
        bg = np.concatenate([bg[:-shade], cast[-shade:]]).astype(np.uint8)
    # specks of the picture's shadow or grass left lying around it
    _, ids, st, _ = cv2.connectedComponentsWithStats((bg < 128).astype(np.uint8))
    bg = np.where(np.isin(ids, np.flatnonzero(st[:, cv2.CC_STAT_AREA] < 400)), 255, bg).astype(np.uint8)
    im = Image.fromarray(tone(rgb).astype(np.uint8)).convert("RGBA")
    im.putalpha(Image.fromarray(255 - bg).filter(ImageFilter.GaussianBlur(0.6)))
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
    path = PUBLIC / "yard/mist.png"
    im.save(path, optimize=True)
    print(path.name, im.size, path.stat().st_size)


def sheet(kit, out):
    parts = {
        "gate": cut(height=GATE_H, tone=kit["tone"], **kit["gate"]),
        "post": cut(height=POST_H, tone=kit["tone"], **kit["post"]),
        "flame": flame(FLAME_H),
    }
    pad = 4
    w = parts["gate"].width + 2 * pad
    page = Image.new("RGBA", (w, GATE_H + POST_H + 3 * pad))
    row2 = GATE_H + 2 * pad
    at = {"gate": (pad, pad), "post": (pad, row2),
          "flame": (2 * pad + parts["post"].width, row2)}
    frames = []
    for name, im in parts.items():
        page.paste(im, at[name])
        frames.append({"name": name, "x": at[name][0], "y": at[name][1], "w": im.width, "h": im.height})
    page.quantize(256, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE).save(out / "props.png", optimize=True)
    (out / "props.json").write_text(json.dumps({"frames": frames}, indent=1) + "\n", encoding="utf-8", newline="\n")
    print("props.png", page.size, (out / "props.png").stat().st_size, frames)
    print("opening", opening(parts["gate"]), "window", window(parts["post"]))


def opening(gate):
    """A gate's opening as shares of its picture: its middle from the picture's, half its width, its height."""
    clear = np.asarray(gate)[..., 3] < 128
    w, h = gate.size
    row = clear[round(h * 0.8)]
    x0 = x1 = w // 2
    while row[x0 - 1]:
        x0 -= 1
    while row[x1]:
        x1 += 1
    top = int(np.argmax(clear[h // 4:, (x0 + x1) // 2])) + h // 4
    return {"x": round((x0 + x1 - w) / 2 / w, 3), "half": round((x1 - x0) / 2 / w, 3), "h": round(1 - top / h, 3)}


def window(post):
    """A post's dark window in texels: its middle from the foot's middle, and its half size."""
    px = np.asarray(post).astype(int)
    dark = ((px[..., :3].max(2) < 48) & (px[..., 3] > 200)).astype(np.uint8)
    dark = cv2.erode(dark, np.ones((9, 9), np.uint8))
    _, _, st, mid = cv2.connectedComponentsWithStats(dark)
    k = 1 + int(np.argmax(st[1:, cv2.CC_STAT_AREA]))
    x, y, w, h = (int(v) for v in st[k, :4])
    return {"x": x + w / 2 - post.width / 2, "up": post.height - (y + h / 2), "w": w / 2 + 4, "h": h / 2 + 4}


# By map: its folder of client/public/art, its two strips, the grade of its props and of its walls, whether the backdrop shows under the
# wall's foot, and its gatehouse and post with their rows in the pictures.
KITS = {
    1: {"out": "yard", "strips": stone_strips, "tone": graded, "wall": None,
        "gate": {"name": "gate_front_raw.png", "top": 60, "bottom": 699, "holes": [(0.52, 0.8)]},
        "post": {"name": "post_raw.png", "top": 8, "bottom": 688}},
    2: {"out": "ch2/yard", "strips": marsh_strips, "tone": toned((0.80, 0.86, 0.84), 0.8, 110, 0.6),
        "wall": toned((0.80, 0.86, 0.86), 0.55, 105, 0.6), "bare": True,
        "gate": {"name": "marsh/gate_front_raw.png", "top": 20, "bottom": 779, "holes": [(0.5, 0.8)], "shade": 60,
                 "prepare": twin_logs},
        "post": {"name": "marsh/post_raw.png", "top": 20, "bottom": 852, "shade": 60}},
    3: {"out": "ch3/yard", "strips": snow_strips, "tone": toned((0.80, 0.88, 0.98), 0.8, 115, 0.45),
        "wall": toned((0.80, 0.88, 0.97), 0.8, 115, 0.45), "bare": False,
        "gate": {"name": "snow/gate_front_raw.png", "top": 20, "bottom": 806, "holes": [(0.5, 0.8)], "shade": 40},
        "post": {"name": "snow/post_raw.png", "top": 20, "bottom": 664}},
    4: {"out": "ch4/yard", "strips": street_strips, "tone": toned((0.86, 0.90, 0.92), 0.8, 100, 0.35),
        "wall": toned((0.68, 0.75, 0.80), 0.8, 80, 0.35), "bare": True,
        "gate": {"name": "street/gate_front_raw.png", "top": 20, "bottom": 802, "holes": [(0.5, 0.8)], "shade": 40},
        "post": {"name": "street/post_raw.png", "top": 20, "bottom": 838, "shade": 60}},
    5: {"out": "ch5/yard", "strips": cave_strips, "tone": toned((0.95, 1.0, 1.0), 0.6, 95, 0.6),
        "wall": toned((0.86, 0.95, 0.90), 0.45, 80, 0.5), "bare": False,
        "gate": {"name": "cave/gate_front_raw.png", "top": 20, "bottom": 800, "holes": [(0.5, 0.8)], "shade": 40},
        "post": {"name": "cave/post_raw.png", "top": 20, "bottom": 842, "shade": 60}},
}


if __name__ == "__main__":
    for n in [int(a) for a in sys.argv[1:]] or KITS:
        print("map", n)
        folder = PUBLIC / KITS[n]["out"]
        folder.mkdir(parents=True, exist_ok=True)
        strips(KITS[n], folder)
        if n == 1:
            mist()
        sheet(KITS[n], folder)
