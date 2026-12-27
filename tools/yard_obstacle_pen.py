"""The pen the yard obstacles are drawn with (tools/yard_obstacle_shapes.py): sticker shapes with a
thick ink outline, a lit edge on the upper left and one hard shadow on the lower right."""
import math
import random

from PIL import Image, ImageChops, ImageDraw

TEXELS, SS = 1.25, 4
INK = (20, 12, 24)


def mix(a, b, t):
    return tuple(round(x + (y - x) * t) for x, y in zip(a, b))


def turn(cx, cy, r, a, squash=1.0):
    """The point `r` from a centre at the angle `a` in degrees."""
    return cx + r * math.cos(math.radians(a)), cy + r * squash * math.sin(math.radians(a))


def arc(cx, cy, rx, ry, a0=0, a1=350, step=10):
    return [(cx + rx * math.cos(math.radians(a)), cy + ry * math.sin(math.radians(a))) for a in range(a0, a1 + 1, step)]


def spans(total, about):
    """Even cuts of a length, each about `about` long."""
    n = max(1, round(total / about))
    return [total * i / n for i in range(n + 1)]


class Pen:
    """A transparent picture `w` by `h` world units."""

    def __init__(self, w, h, seed):
        self.k = TEXELS * SS
        self.size = round(w * self.k), round(h * self.k)
        self.final = round(w * TEXELS), round(h * TEXELS)
        self.im = Image.new("RGBA", self.size, (*INK, 0))
        self.g = ImageDraw.Draw(self.im)
        self.rng = random.Random(seed)

    def at(self, p):
        return p[0] * self.k, p[1] * self.k

    def line(self, pts, width=5, tone=INK):
        self.g.line([self.at(p) for p in pts], fill=tone, width=round(width * self.k), joint="curve")
        r = width / 2
        for x, y in pts:
            self.g.ellipse([self.at((x - r, y - r)), self.at((x + r, y + r))], fill=tone)

    def frame(self, pts):
        """The pixels a shape can touch, clipped to the picture: only these are masked."""
        xs, ys = zip(*(self.at(p) for p in pts))
        x0, y0 = max(0, math.floor(min(xs))), max(0, math.floor(min(ys)))
        x1, y1 = min(self.size[0], math.ceil(max(xs)) + 1), min(self.size[1], math.ceil(max(ys)) + 1)
        return x0, y0, max(x1, x0 + 1), max(y1, y0 + 1)

    def mask(self, pts, frame, dx=0.0, dy=0.0):
        x0, y0, x1, y1 = frame
        m = Image.new("L", (x1 - x0, y1 - y0))
        ImageDraw.Draw(m).polygon([((x + dx) * self.k - x0, (y + dy) * self.k - y0) for x, y in pts], fill=255)
        return m

    def lay(self, tone, mask, frame):
        self.im.paste((*tone, 255), frame, mask)

    def tint(self, pts, tone, clip=None):
        """A flat patch without an outline, kept inside the shape `clip`."""
        frame = self.frame(pts)
        m = self.mask(pts, frame)
        self.lay(tone, ImageChops.multiply(m, self.mask(clip, frame)) if clip else m, frame)

    def form(self, pts, tone, edge=8, lit=4, shade=7, dark=None):
        """A solid shape: `lit` and `shade` are how wide its light and dark rims show."""
        frame = self.frame(pts)
        body = self.mask(pts, frame)
        self.lay(tone, body, frame)
        half = edge / 2
        if lit:
            a = lit + half
            self.lay(mix(tone, (236, 244, 255), 0.3), ImageChops.subtract(body, self.mask(pts, frame, a, a)), frame)
        if shade:
            a = shade + half
            low = dark or mix(tone, (24, 24, 60), 0.32)
            self.lay(low, ImageChops.subtract(body, self.mask(pts, frame, -a, -a)), frame)
        if edge:
            self.line([*pts, pts[0]], edge)

    def worn(self, x0, y0, x1, y1, cut=7, wob=1.5):
        """A dressed stone's outline: a box with rubbed corners and edges not quite straight."""
        r = self.rng
        out = []
        corners = ((x0, y0, 1, 1), (x1, y0, -1, 1), (x1, y1, -1, -1), (x0, y1, 1, -1))
        for i, (x, y, sx, sy) in enumerate(corners):
            a, b = r.uniform(0.5, 1.3) * cut, r.uniform(0.5, 1.3) * cut
            two = [(x, y + sy * b), (x + sx * a, y)]
            out += two if i % 2 == 0 else two[::-1]
        dense = []
        for a, b in zip(out, out[1:] + out[:1]):
            n = max(1, round(math.dist(a, b) / 46))
            nx, ny = (b[1] - a[1]) / math.dist(a, b), (a[0] - b[0]) / math.dist(a, b)
            for i in range(n):
                t, off = i / n, -r.uniform(0, wob) if i else 0
                dense.append((a[0] + (b[0] - a[0]) * t + nx * off, a[1] + (b[1] - a[1]) * t + ny * off))
        return dense

    def lobes(self, cx, cy, rx, ry, n=6, deep=0.14):
        """A soft uneven patch: snow, moss, mud."""
        turned, swell = self.rng.uniform(0, 6.3), self.rng.uniform(0, 6.3)
        out = []
        for a in (math.radians(t) for t in range(0, 360, 5)):
            # round bumps that meet in creases, never points
            s = 1 - deep + deep * 1.6 * abs(math.sin((n * a + turned) / 2)) + deep * 0.4 * math.sin(2 * a + swell)
            out.append((cx + rx * s * math.cos(a), cy + ry * s * math.sin(a)))
        return out

    def crack(self, x, y, angle, length, tone, branch=True):
        """A forked split that thins out from where it starts."""
        r, steps = self.rng, 5
        for i in range(steps):
            angle += r.uniform(-38, 38)
            x2, y2 = turn(x, y, length / steps, angle)
            self.line([(x, y), (x2, y2)], 3.6 * (1 - i / steps) + 1.2, tone)
            if branch and i == 1:
                self.crack(x2, y2, angle + r.choice((-60, 60)), length * 0.4, tone, False)
            x, y = x2, y2

    def picture(self):
        """The finished sprite, premultiplied while it shrinks so the rim stays ink."""
        return self.im.convert("RGBa").resize(self.final, Image.BOX).convert("RGBA")
