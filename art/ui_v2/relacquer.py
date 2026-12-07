"""The theme bible's lacquer (docs/art-direction.md section 4) over the AI parts' brown wood and grey
button faces, for pack.py: the frames keep their gold fittings, outlines and shading, and the brown
(or grey) between them becomes red lacquer by its brightness, from the outline through deep lacquer
and the lacquer face to its lit edge.

    python art/ui_v2/relacquer.py   writes art/review/theme/relacquer.png, the parts before and after
"""
import colorsys

import numpy as np
from PIL import Image

# the bible's tokens (client/src/ui/widgets/palette.ts TEMPLE)
OUTLINE = 0x1A0E0A
LACQUER_DEEP = 0x4A120D
LACQUER = 0x6B1C14
LACQUER_LIT = 0x8A2A1C

# value (HSV) of a source pixel -> lacquer colour; between stops the colour is mixed in RGB
BROWN_RAMP = [(0.0, OUTLINE), (0.10, 0x2C0C08), (0.20, LACQUER_DEEP), (0.29, LACQUER), (0.40, LACQUER_LIT), (0.60, 0xB04A30)]
# a grey button face is lighter than the wood: its face (value about 0.47) lands on the lit edge,
# so a secondary button stands off the deep lacquer field it sits on
GREY_RAMP = [(0.0, OUTLINE), (0.12, 0x2C0C08), (0.28, LACQUER_DEEP), (0.38, LACQUER), (0.47, 0x7E2419), (0.62, 0xA23A26)]


def rgb(c):
    return np.array([(c >> 16) & 0xFF, (c >> 8) & 0xFF, c & 0xFF], float)


def ramp(stops, v):
    """The colours of `stops` at values `v` (an array), mixed linearly between stops."""
    xs = np.array([s for s, _ in stops])
    cols = np.stack([rgb(c) for _, c in stops])
    return np.stack([np.interp(v, xs, cols[:, i]) for i in range(3)], -1)


def hsv(a):
    """Hue in degrees, saturation and value of an RGB float array (0..255)."""
    flat = a.reshape(-1, 3) / 255
    out = np.array([colorsys.rgb_to_hsv(*p) for p in flat]).reshape(a.shape)
    out[..., 0] *= 360
    return out


def relacquer(im, grey=False):
    """`im` (RGBA) with its brown wood, or with `grey` its grey face, turned to lacquer. Gold, the
    translucent shadow and the near-black outline stay; so does any coloured inlay."""
    a = np.asarray(im.convert("RGBA")).astype(float)
    col = a[..., :3]
    h, s, v = np.moveaxis(hsv(col), -1, 0)
    solid = a[..., 3] > 200
    if grey:
        pick = solid & (s < 0.16) & (v > 0.12) & (v < 0.66)
        stops = GREY_RAMP
    else:
        # the wood is red-brown to brown (hue up to about 34 degrees) and dark; the gold's own
        # shading sits at a yellower hue or above half value, the outline below a tenth
        pick = solid & ((h < 34) | (h > 345)) & (s > 0.35) & (v > 0.06) & (v < 0.52)
        stops = BROWN_RAMP
    out = a.copy()
    out[..., :3][pick] = ramp(stops, v[pick])
    return Image.fromarray(np.clip(np.round(out), 0, 255).astype(np.uint8), "RGBA")


def review():
    """A sheet of each shipped part before and after, for a look by eye."""
    import pathlib
    here = pathlib.Path(__file__).parent
    parts = here / "lacquer" / "parts"
    rows = []
    for name, grey in (("panel", False), ("card_evolve", False), ("btn_grey", True), ("btn_saffron", False)):
        im = Image.open(parts / f"{name}.png").convert("RGBA")
        im.thumbnail((520, 260))
        rows.append((im, relacquer(im, grey)))
    w = max(a.width for a, _ in rows) * 2 + 30
    sheet = Image.new("RGBA", (w, sum(a.height + 20 for a, _ in rows)), (27, 33, 64, 255))
    y = 10
    for a, b in rows:
        sheet.alpha_composite(a, (10, y))
        sheet.alpha_composite(b, (w // 2 + 5, y))
        y += a.height + 20
    out = here.parents[1] / "art" / "review" / "theme" / "relacquer.png"
    sheet.save(out)
    print(out)


if __name__ == "__main__":
    review()
