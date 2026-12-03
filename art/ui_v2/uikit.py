"""Helpers for the UI material study: cut parts out of the generated sheets, draw them as
9-slices, lift the real text and icons off a screenshot and lay them back on a new frame."""
import io
import sys
import pathlib

import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter
from scipy import ndimage

ROOT = pathlib.Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "tools"))
from cutout import background_mask  # noqa: E402


def cut(src):
    """RGBA of the whole generated image with the white background removed (not cropped)."""
    im = Image.open(src).convert("RGBA")
    bg = background_mask(im.convert("RGB"), min_light=200, max_chroma=24)
    alpha = ImageChops.invert(bg).filter(ImageFilter.GaussianBlur(0.6))
    im.putalpha(alpha)
    return im


def split(src, min_area=4000):
    """The separate objects of a sheet, top to bottom then left to right, each cropped."""
    im = cut(src)
    a = np.asarray(im.getchannel("A")) > 128
    lab, n = ndimage.label(a)
    sizes = ndimage.sum(a, lab, range(1, n + 1))
    parts = []
    for i, (s, sl) in enumerate(zip(sizes, ndimage.find_objects(lab))):
        if s < min_area:
            continue
        box = (sl[1].start, sl[0].start, sl[1].stop, sl[0].stop)
        piece = im.crop(box)
        own = Image.fromarray(((lab[sl] == i + 1) * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(3))
        piece.putalpha(ImageChops.multiply(piece.getchannel("A"), own))
        parts.append((box, piece))
    rows = sorted(parts, key=lambda p: (p[0][1] + p[0][3]) / 2)
    return [p for _, p in rows]


def flatten_centre(part, ins, colour=None):
    """Paints the 9-slice centre one flat colour (its median), as the atlas will store it."""
    l, t, r, b = ins
    part = part.copy()
    box = (l, t, part.width - r, part.height - b)
    if colour is None:
        c = np.asarray(part.convert("RGB").crop(box)).reshape(-1, 3)
        colour = tuple(int(v) for v in np.median(c, 0))
    ImageDraw.Draw(part).rectangle((box[0], box[1], box[2] - 1, box[3] - 1), fill=colour + (255,))
    return part


def nine(part, ins, w, h, scale):
    """Draws `part` as a 9-slice at w x h; corners keep their shape at `scale`."""
    l, t, r, b = ins
    W, H = part.size
    L, T, R, B = (max(1, round(v * scale)) for v in ins)
    # never let the corners overlap on a small target
    k = min(1.0, w / (L + R + 2), h / (T + B + 2))
    if k < 1:
        L, T, R, B = (max(1, int(v * k)) for v in (L, T, R, B))
    cw, ch = max(1, w - L - R), max(1, h - T - B)
    out = Image.new("RGBA", (w, h))
    xs = [(0, l, 0, L), (l, W - r, L, cw), (W - r, W, L + cw, R)]
    ys = [(0, t, 0, T), (t, H - b, T, ch), (H - b, H, T + ch, B)]
    for sx0, sx1, dx, dw in xs:
        for sy0, sy1, dy, dh in ys:
            if sx1 <= sx0 or sy1 <= sy0:
                continue
            tile = part.crop((sx0, sy0, sx1, sy1)).resize((dw, dh), Image.LANCZOS)
            out.alpha_composite(tile, (dx, dy))
    return out


def atlas_bytes(part, ins, scale, pad=8):
    """Rough PNG size of the part as an atlas stores it: corners at game scale, a few px of edge
    and centre, quantised to 256 colours like the icon sheet."""
    l, t, r, b = ins
    w = round((l + r) * scale) + pad
    h = round((t + b) * scale) + pad
    tex = nine(part, ins, w, h, scale)
    q = tex.quantize(256, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE)
    buf = io.BytesIO()
    q.save(buf, "PNG", optimize=True)
    return (w, h), len(buf.getvalue())


def tint(part, rgb, amount=1.0):
    """Recolours the saturated pixels of a part towards `rgb`, keeping light and dark."""
    a = np.asarray(part).astype(float)
    rgbf = a[..., :3]
    mx, mn = rgbf.max(2), rgbf.min(2)
    sat = (mx - mn) / np.maximum(mx, 1)
    lum = (0.3 * rgbf[..., 0] + 0.59 * rgbf[..., 1] + 0.11 * rgbf[..., 2]) / 255
    target = np.array(rgb, float) / 255
    ref_l = 0.3 * target[0] + 0.59 * target[1] + 0.11 * target[2]
    new = np.clip(target[None, None, :] * (lum / max(ref_l, 0.05))[..., None], 0, 1) * 255
    w = (np.clip((sat - 0.25) / 0.25, 0, 1) * amount)[..., None]
    a[..., :3] = rgbf * (1 - w) + new * w
    return Image.fromarray(a.astype(np.uint8), "RGBA")


# --- lifting the real content off a screenshot --------------------------------------------

def mode_colour(im, box):
    c = im.convert("RGB").crop(box).getcolors(1 << 22)
    return max(c)[1]


def lift(shot, box, bg=None, soft=70, holes=(), ink=None, ink_boxes=(), floor=0):
    """RGBA of what is drawn on the flat background inside `box`: text, icons, badges.
    `bg` is one colour or a list (each pixel measured against the nearest). Pixels far from it
    stay opaque, near ones fade out with their colour un-mixed from bg; differences under
    `floor` count as background. `holes` are boxes (screen coords) left out, like the old corner
    brackets. With `ink`, the light grey/white text inside `ink_boxes` turns to that colour."""
    im = shot.convert("RGB").crop(box)
    if bg is None:
        bg = mode_colour(shot, box)
    a = np.asarray(im).astype(float)
    bgs = np.array([bg] if np.ndim(bg) == 1 else bg, float)
    ds = np.stack([np.abs(a - b).sum(2) for b in bgs])
    near = ds.argmin(0)
    d = ds.min(0)
    B = bgs[near]
    al = np.clip((d - floor) / soft, 0, 1)
    F = B + (a - B) / np.maximum(al, 1e-3)[..., None]
    F = np.clip(F, 0, 255)
    x0, y0 = box[0], box[1]
    for hb in holes:
        al[max(0, hb[1] - y0):max(0, hb[3] - y0), max(0, hb[0] - x0):max(0, hb[2] - x0)] = 0
    if ink is not None:
        mx, mn = F.max(2), F.min(2)
        textish = (mx - mn < 40) & (mx > 110)
        zone = np.zeros(al.shape, bool)
        for ib in ink_boxes:
            zone[max(0, ib[1] - y0):max(0, ib[3] - y0), max(0, ib[0] - x0):max(0, ib[2] - x0)] = True
        sel = textish & zone
        F[sel] = np.array(ink, float)
        # the text's old dark outline would now be a dark halo on dark ink; let it go thin
    out = np.dstack([F, al * 255]).astype(np.uint8)
    return Image.fromarray(out, "RGBA")


def repaste(canvas, shot, colour, box=None, grow=12, tol=14, min_area=300):
    """Puts back the original pixels of every blob of `colour` (grown by `grow` px, which takes
    its outline along): number badges, key hints, red dots."""
    rgb = np.asarray(shot.convert("RGB")).astype(int)
    col = np.array(colour)
    m = np.abs(rgb - col).sum(2) < tol
    if box is not None:
        keep = np.zeros_like(m)
        keep[box[1]:box[3], box[0]:box[2]] = True
        m &= keep
    lab, n = ndimage.label(m)
    sizes = ndimage.sum(m, lab, range(1, n + 1))
    big = np.isin(lab, [i + 1 for i, s in enumerate(sizes) if s >= min_area])
    big = ndimage.binary_dilation(big, iterations=grow)
    mask = Image.fromarray((big * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1))
    canvas.paste(shot.convert("RGBA"), (0, 0), mask)


def corners(box, size):
    """The four corner squares of a box: the old gold brackets to leave out."""
    x0, y0, x1, y1 = box
    s = size
    return [(x0, y0, x0 + s, y0 + s), (x1 - s, y0, x1, y0 + s), (x0, y1 - s, x0 + s, y1), (x1 - s, y1 - s, x1, y1)]


def shrink(box, n):
    return (box[0] + n, box[1] + n, box[2] - n, box[3] - n)


def grow(box, n):
    return shrink(box, -n)


def lighten(part, gamma=0.55):
    """Lifts the dark red-brown lacquer of a part (v -> v**gamma on value, hue and saturation
    kept), leaving the near-black outline, the gold trim and every other hue alone."""
    a = np.asarray(part).astype(float)
    rgb = a[..., :3] / 255
    v = rgb.max(2)
    mn = rgb.min(2)
    sat = (v - mn) / np.maximum(v, 1e-3)
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    # hue near red-orange: red is the largest channel and blue the smallest
    warm = (r >= g) & (g >= b - 0.02) & (r > 0)
    hue_ok = warm & ((g - b) <= 0.55 * (r - b) + 0.02)  # under ~33 degrees, not gold
    w = np.clip((v - 0.03) / 0.04, 0, 1) * np.clip((0.6 - v) / 0.15, 0, 1)
    w *= hue_ok * np.clip((sat - 0.3) / 0.15, 0, 1)
    nv = v ** gamma
    k = 1 + (nv / np.maximum(v, 1e-3) - 1) * w
    a[..., :3] = np.clip(a[..., :3] * k[..., None], 0, 255)
    return Image.fromarray(a.astype(np.uint8), "RGBA")
