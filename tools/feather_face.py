"""Feather the edges of each monk's face patch in its packed atlas.

The face image is a skin-coloured patch drawn over the head; its frame ended in a hard edge, which
read as a faint rectangle on the forehead wherever the monk stood in front of something bright (the
title screen's moon). This ramps the patch's alpha to nothing over its outer FEATHER pixels, as the
hurt and strain faces already do. The head part needs skin under the patch for that (its "hidden"
area in the split spec): over a hole the ramp shows the figure's dark outline as a box round the face.
Run once per rewritten atlas (a second run ramps the ramp), then tools/webp.py.
usage: python tools/feather_face.py [hero | fat | novice ...]   (default: all three)
"""
import json
import os
import sys

import numpy as np
from PIL import Image

ROOT = os.path.join(os.path.dirname(__file__), "..", "client", "public", "art")
RIGS = {"hero": "hero", "fat": os.path.join("monks", "fat"), "novice": os.path.join("monks", "novice")}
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
    for name in sys.argv[1:] or RIGS:
        feather(RIGS[name])
