"""Composites each direction's parts over real screenshots from layout-report/, keeping the
real text, icons and art on top: <direction>/mockup_{shop,cards,results,landscape}.png.

    python art/ui_v2/mockup.py [direction ...]
"""
import json
import pathlib
import sys

from PIL import Image, ImageDraw, ImageOps

from uikit import ROOT, nine, lift, repaste, corners, shrink, grow

HERE = pathlib.Path(__file__).parent
SHOTS = ROOT / "layout-report"

FILL, DARK, OUTLINE = (0x2C, 0x36, 0x31), (0x1F, 0x21, 0x1F), (0x0B, 0x0E, 0x0C)
SAFFRON = [(0xF0, 0xA0, 0x20), (0xF5, 0xBD, 0x63), (0x9C, 0x68, 0x15), (0xF2, 0xAE, 0x41)]
COPPER = [(0xD8, 0x8A, 0x4A), (0xE4, 0xAD, 0x80), (0x8C, 0x5A, 0x30), (0xDE, 0x9B, 0x65)]
JADEB = [(0x4F, 0xD1, 0xA0), (0x84, 0xDF, 0xBD), (0x33, 0x88, 0x68), (0x69, 0xD8, 0xAE)]
GREYB = [(0x23, 0x2A, 0x26), (0x17, 0x1B, 0x19), (0x65, 0x6A, 0x67), (0x44, 0x4A, 0x46)]
RED_DOT = [(0xE0, 0x30, 0x3A), (0xF3, 0x37, 0x34)]

# How each direction draws text: light materials turn the white and grey text to ink.
STYLE = {
    "lacquer": dict(ink=None),
    "scroll": dict(ink=(0x2B, 0x21, 0x1B)),
    "jade": dict(ink=None),
}
# corner size of each part, in screen px on the portrait shots (1170 px wide)
CORNER = dict(panel=64, header=40, card=44, btn=26, tabbar=30, tab_active=30, nameplate=26, pill=22, bar=20)


class Kit:
    def __init__(self, direction, unit):
        self.dir = direction
        self.unit = unit
        base = HERE / direction / "parts"
        self.meta = json.loads((base / "insets.json").read_text())
        self.img = {k: Image.open(base / f"{k}.png").convert("RGBA") for k in self.meta}
        self.ink = STYLE[direction]["ink"]

    def draw(self, canvas, name, box, corner, flip=False):
        part = self.img[name]
        ins = self.meta[name]["insets"]
        if flip:
            part = ImageOps.flip(part)
            ins = [ins[0], ins[3], ins[2], ins[1]]
        scale = corner * self.unit / ins[0]
        w, h = box[2] - box[0], box[3] - box[1]
        canvas.alpha_composite(nine(part, ins, w, h, scale), (box[0], box[1]))


def paste(canvas, layer, box):
    canvas.alpha_composite(layer, (box[0], box[1]))


def keep_box(canvas, shot, box, radius=18):
    """Puts a rectangle of the original back, rounded (a button we keep as it is)."""
    m = Image.new("L", shot.size, 0)
    ImageDraw.Draw(m).rounded_rectangle(box, radius, fill=255)
    canvas.paste(shot, (0, 0), m)


def button(canvas, shot, kit, face, colour, bgs, ink_text=False):
    """face: the coloured face of the old button (screen px); the new one covers its outline."""
    frame = (face[0] - 14, face[1] - 14, face[2] + 14, face[3] + 22)
    label = shrink(face, 4)
    layer = lift(shot, label, bg=bgs, floor=40, soft=50,
                 ink=kit.ink if ink_text else None, ink_boxes=[label])
    kit.draw(canvas, f"btn_{colour}", frame, CORNER["btn"])
    paste(canvas, layer, label)
    return grow(frame, 4)


def panel(canvas, shot, kit, fill, part="panel", corner=None, holes=(), ink_boxes=(), header=None):
    """fill: the old panel's outer fill box; the new frame covers it and its outline."""
    frame = grow(fill, 12)
    inner = shrink(fill, 18)
    layer = lift(shot, inner, bg=[FILL, DARK], holes=list(corners(inner, 52)) + list(holes),
                 ink=kit.ink, ink_boxes=ink_boxes)
    kit.draw(canvas, part, frame, corner or CORNER["panel"])
    if header:
        kit.draw(canvas, "header", header, CORNER["header"])
    paste(canvas, layer, inner)


# --- screens ---------------------------------------------------------------------------------

def shop_portrait(kit):
    shot = Image.open(SHOTS / "390x844-lobby.shop.png").convert("RGBA")
    c = shot.copy()
    # top bar: the strip, the name plate and the two currency pills under the real content
    top = (0, 0, 1170, 150)
    layer = lift(shot, top, bg=[FILL, DARK, (0x23, 0x2A, 0x26)], floor=30, soft=45,
                 ink=kit.ink, ink_boxes=[(165, 10, 500, 140), (660, 30, 1000, 125)])
    kit.draw(c, "tabbar", (-20, -10, 1190, 162), CORNER["tabbar"], flip=True)
    kit.draw(c, "nameplate", (150, 4, 590, 150), CORNER["nameplate"] * 0.8)
    kit.draw(c, "pill", (612, 42, 800, 122), CORNER["pill"])
    kit.draw(c, "pill", (828, 42, 1004, 122), CORNER["pill"])
    paste(c, layer, top)
    keep_box(c, shot, (1018, 14, 1154, 140), 22)
    repaste(c, shot, RED_DOT[1], box=(100, 0, 180, 60), grow=6)
    # the four offers
    buttons = [((774, 346, 1089, 462), "saffron", SAFFRON), ((774, 801, 1089, 917), "saffron", SAFFRON),
               ((774, 1256, 1089, 1372), "copper", COPPER), ((774, 1711, 1089, 1827), "jade", JADEB)]
    for i, y in enumerate((211, 666, 1121, 1576)):
        fill = (48, y, 1122, y + 402)
        face = buttons[i][0]
        panel(c, shot, kit, fill, holes=[grow(face, 40)], ink_boxes=[(280, y + 20, 770, y + 390)])
    for face, colour, bgs in buttons:
        button(c, shot, kit, face, colour, bgs, ink_text=False)
    repaste(c, shot, RED_DOT[0], box=(1060, 180, 1170, 260), grow=6)
    # tab bar with the active tab
    bar = (0, 2186, 1170, 2382)
    layer = lift(shot, bar, bg=[FILL] + SAFFRON[:3], floor=36, soft=50,
                 ink=None)  # outlined tab labels read on any strip; inking them smears
    kit.draw(c, "tabbar", (-20, 2170, 1190, 2392), CORNER["tabbar"])
    kit.draw(c, "tab_active", (2, 2180, 232, 2372), CORNER["tab_active"])
    paste(c, layer, bar)
    return c


def cards_portrait(kit):
    shot = Image.open(SHOTS / "390x844-run.cards.png").convert("RGBA")
    c = shot.copy()
    # xp bar
    kit.draw(c, "bar_track", (30, 26, 945, 86), CORNER["bar"])
    kit.draw(c, "bar_fill", (38, 32, 300, 80), CORNER["bar"])
    kinds = ["spell", "passive", "evolve"]
    for i, y in enumerate((656, 1139, 1622)):
        fill = (71, y, 1099, y + 424)
        panel(c, shot, kit, fill, part=f"card_{kinds[i]}", corner=CORNER["card"],
              ink_boxes=[(340, y + 30, 1090, y + 410)])
    repaste(c, shot, (0xFF, 0xD3, 0x4A), grow=9, tol=40)
    return c


def results_portrait(kit):
    shot = Image.open(SHOTS / "390x844-results.won.png").convert("RGBA")
    c = shot.copy()
    panel(c, shot, kit, (91, 152, 1079, 1930), header=(170, 168, 1000, 300),
          ink_boxes=[(130, 490, 1040, 565), (130, 1560, 1040, 1640)])
    if kit.ink:  # the dark "New best!" pill stays, or its yellow text would sit on paper
        keep_box(c, shot, (440, 688, 728, 780), 40)
    button(c, shot, kit, (243, 1999, 927, 2137), "saffron", SAFFRON)
    button(c, shot, kit, (91, 2205, 569, 2320), "grey", GREYB)
    button(c, shot, kit, (601, 2205, 1079, 2320), "grey", GREYB)
    repaste(c, shot, (0xFF, 0xD8, 0x60), box=(700, 1900, 1170, 2260), grow=9, tol=40)
    return c


def shop_landscape(kit):
    shot = Image.open(SHOTS / "1920x1080-lobby.shop.png").convert("RGBA")
    c = shot.copy()
    top = (0, 0, 1920, 103)
    layer = lift(shot, top, bg=[FILL, DARK, (0x23, 0x2A, 0x26)], floor=30, soft=45,
                 ink=kit.ink, ink_boxes=[(115, 5, 400, 100), (1560, 20, 1810, 90)])
    kit.draw(c, "tabbar", (-20, -10, 1940, 114), CORNER["tabbar"], flip=True)
    kit.draw(c, "nameplate", (100, 0, 424, 106), CORNER["nameplate"] * 0.8)
    kit.draw(c, "pill", (1536, 26, 1666, 88), CORNER["pill"])
    kit.draw(c, "pill", (1686, 26, 1808, 88), CORNER["pill"])
    paste(c, layer, top)
    keep_box(c, shot, (1818, 8, 1904, 98), 16)
    repaste(c, shot, RED_DOT[1], box=(80, 0, 130, 40), grow=5)
    xs = (78, 532, 986, 1440)
    btns = [("saffron", SAFFRON), ("saffron", SAFFRON), ("copper", COPPER), ("jade", JADEB)]
    for i, x in enumerate(xs):
        fill = (x, 154, x + 402, 762)
        face = (x + 45, 638, x + 357, 718)
        panel(c, shot, kit, fill, corner=CORNER["panel"] * 0.8, holes=[grow(face, 30)],
              ink_boxes=[(x + 20, 380, x + 382, 610)])
        button(c, shot, kit, face, *btns[i])
    repaste(c, shot, RED_DOT[0], box=(440, 140, 500, 190), grow=5)
    bar = (0, 893, 1920, 1030)
    layer = lift(shot, bar, bg=[FILL] + SAFFRON[:3], floor=36, soft=50,
                 ink=None)
    kit.draw(c, "tabbar", (-20, 880, 1940, 1095), CORNER["tabbar"])
    kit.draw(c, "tab_active", (452, 886, 658, 1024), CORNER["tab_active"])
    paste(c, layer, bar)
    c.alpha_composite(shot.crop((800, 1030, 1120, 1080)), (800, 1030))
    return c


SCREENS = {"shop": (shop_portrait, 1.0), "cards": (cards_portrait, 1.0),
           "results": (results_portrait, 1.0), "landscape": (shop_landscape, 0.72)}


if __name__ == "__main__":
    dirs = [a for a in sys.argv[1:] if a in STYLE] or list(STYLE)
    only = [a for a in sys.argv[1:] if a in SCREENS] or list(SCREENS)
    for d in dirs:
        for name in only:
            fn, unit = SCREENS[name]
            img = fn(Kit(d, unit)).convert("RGB")
            img.save(HERE / d / f"mockup_{name}.png", optimize=True)
            print(d, name, img.size)
