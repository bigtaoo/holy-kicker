"""Feather the edges of each monk's face patch in its packed atlas.

The face image is a skin-coloured patch drawn over the head; its frame ended in a hard edge, which
read as a faint rectangle on the forehead wherever the monk stood in front of something bright (the
title screen's moon). This ramps the patch's alpha to nothing over its outer FEATHER pixels, as the
hurt and strain faces already do. Run once after pack_tao.py rewrites an atlas, then tools/webp.py.
usage: python tools/feather_face.py
"""
import json
import os

import numpy as np
from PIL import Image

ROOT = os.path.join(os.path.dirname(__file__), "..", "client", "public", "art")
RIGS = ["hero", os.path.join("monks", "fat"), os.path.join("monks", "novice")]
FEATHER = 7


def feather(rig: str) -> None:
    skeleton = json.load(open(os.path.join(ROOT, rig, "skeleton.json"), encoding="utf-8"))
    path = os.path.join(ROOT, rig, "atlas.png")
    atlas = np.array(Image.open(path).convert("RGBA")).astype(np.float32)
    f = skeleton["images"]["face"]
    x, y, w, h = f["x"], f["y"], f["w"], f["h"]
    yy, xx = np.mgrid[0:h, 0:w]
    edge = np.minimum.reduce([xx, yy, w - 1 - xx, h - 1 - yy]).astype(np.float32)
    k = np.clip(edge / FEATHER, 0, 1)
    ramp = k * k * (3 - 2 * k)
    atlas[y:y + h, x:x + w, 3] *= ramp
    Image.fromarray(atlas.round().astype(np.uint8)).save(path, optimize=True)
    print("feathered", rig)


if __name__ == "__main__":
    for r in RIGS:
        feather(r)
