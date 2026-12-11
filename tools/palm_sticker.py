"""The Rulai Palm in the sticker style (CLAUDE.md art rule: thick outline, flat colours, one hard
cel shadow), from the gilded statue hand (art/monk/fx/palm_statue.png, cut out at 420 px).

The statue hand's polished gradients and soft golden halo read as a glossy 3D object over the
horde. This keeps its shape (four fingers together, thumb tucked, back up: a statue's hand, not
an ordinary one) and its drawn ink lines, and repaints it:
  1. the halo ring (a thin gold band between two ink lines round the hand) is dropped: pieces of
     gold that never reach deeper than the band inside the cut-out's edge go, and the hand's
     silhouette is the rest, closed over its inner lines and with its holes filled;
  2. the gold's smoothed lightness is cut into three flat tones: a pale highlight, the base gold
     and one hard amber shadow, cleaned with a median filter so the bands have smooth edges;
  3. the old dark lines inside the hand stay as ink, and one even ink outline is drawn round the
     silhouette, and the picture is cropped to it.

python tools/palm_sticker.py art/monk/fx/palm_statue_cut.png client/public/art/palm.png
(palm_statue_cut.png is the statue hand as it shipped from 2026-11-18 to 2026-12-11), then
python tools/webp.py for its WebP twin."""
import sys

import cv2
import numpy as np
from PIL import Image

INK = (0x14, 0x0C, 0x18)  # hordeView.ts OUTLINE, the mobs' ink
LIGHT = (0xFF, 0xE6, 0x8C)
BASE = (0xF2, 0xBA, 0x30)
SHADOW = (0xC0, 0x76, 0x18)
INK_L = 80      # Lab lightness (0..255) under which a pixel is a drawn line
HALO = 12       # px: gold no deeper than this inside the cut-out's edge is the halo band
SPECK = 150     # sq px: smaller bits of gold past it are halo too
GROW = 3        # px: the hand's gold grown over its inner ink line
BLUR = 4.0      # px: lightness smoothing before the cut into tones
SHADE_CUT = 38  # percentile of the gold's lightness under which it is shadow
LIGHT_CUT = 94  # percentile over which it is highlight
CLEAN = 11      # px: median filter over the tones
OUTLINE = 8     # px: the ink outline's width
OUT_SHARE = 3   # px of it outside the hand's silhouette
PAD = 2         # px of clear edge kept round the hand


def disc(d):
    return cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (d, d))


def fill_holes(mask):
    h, w = mask.shape
    flood = np.pad(mask, 1).astype(np.uint8) * 255
    cv2.floodFill(flood, np.zeros((h + 4, w + 4), np.uint8), (0, 0), 128)
    return (flood[1:-1, 1:-1] != 128)


def palm_sticker(rgba):
    rgb, alpha = rgba[..., :3], rgba[..., 3]
    L = cv2.cvtColor(rgb, cv2.COLOR_RGB2LAB)[..., 0].astype(np.float32)
    solid = alpha > 128
    gold = solid & (L >= INK_L)
    # the halo's gold band never lies deeper than HALO px inside the cut-out's edge; the hand's
    # gold all starts deeper, so the hand is the gold past that depth (its specks dropped), closed
    # over its inner lines, grown back out over the inner ink line it sat in
    depth = cv2.distanceTransform(np.pad(solid, 1).astype(np.uint8), cv2.DIST_L2, 5)[1:-1, 1:-1]
    hand = (gold & (depth > HALO)).astype(np.uint8)
    n, labels, stats, _ = cv2.connectedComponentsWithStats(hand, connectivity=4)
    hand = np.isin(labels, 1 + np.nonzero(stats[1:, cv2.CC_STAT_AREA] >= SPECK)[0])
    hand = fill_holes(cv2.morphologyEx(hand.astype(np.uint8), cv2.MORPH_CLOSE, disc(9)) > 0)
    sil = cv2.dilate(hand.astype(np.uint8), disc(2 * GROW + 1)) > 0

    soft = cv2.GaussianBlur(np.where(gold, L, np.nan_to_num(L)), (0, 0), BLUR)
    vals = soft[gold & sil]
    lo, hi = np.percentile(vals, [SHADE_CUT, LIGHT_CUT])
    tone = np.where(soft < lo, 0, np.where(soft > hi, 2, 1)).astype(np.uint8) * 100
    tone = cv2.medianBlur(tone, CLEAN) // 100

    out = np.zeros_like(rgba)
    for t, c in enumerate((SHADOW, BASE, LIGHT)):
        out[tone == t, :3] = c
    inner = cv2.erode(sil.astype(np.uint8), disc(2 * (OUTLINE - OUT_SHARE) + 1)) > 0
    outer = cv2.dilate(sil.astype(np.uint8), disc(2 * OUT_SHARE + 1)) > 0
    out[(inner & ~gold) | (outer & ~inner), :3] = INK
    out[..., 3] = np.where(outer, 255, 0)
    # cropped to the hand: the game draws the picture's height at the palm's size (palmView.ts)
    ys, xs = np.nonzero(outer)
    return out[max(0, ys.min() - PAD):ys.max() + PAD + 1, max(0, xs.min() - PAD):xs.max() + PAD + 1]


def main():
    src, dst = sys.argv[1:3]
    rgba = np.array(Image.open(src).convert('RGBA'))
    Image.fromarray(palm_sticker(rgba)).save(dst, optimize=True)


if __name__ == '__main__':
    main()
