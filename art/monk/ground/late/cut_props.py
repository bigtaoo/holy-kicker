"""Cut the late ground's props out of their generated drawings (the *_v1.png beside this file).
usage: python cut_props.py   (writes cut/<name>.png, which pack_deco.py keeps as cut)
The drawings stand on a pale blue ground shadow with no outline, so the background flood takes
light paint up to a chroma of 90 (the outlines stop it); a seeded hole clears the paper
between the soldier's spear and his tail, and only the largest piece is kept (shadow specks)."""
import sys
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

sys.path.insert(0, str(Path(__file__).parents[4] / "tools"))
from cutout import background_mask  # noqa: E402

HOLES = {"soldier": [(474 / 1184, 689 / 896)]}

Path("cut").mkdir(exist_ok=True)
for name in ["altar", "bubble", "pillar", "vent", "soldier"]:
    rgb = Image.open(f"{name}_v1.png").convert("RGB")
    bg = np.asarray(background_mask(rgb, min_light=120, max_chroma=90, holes=HOLES.get(name, ())))
    fg = (bg == 0).astype(np.uint8)
    n, lab, stats, _ = cv2.connectedComponentsWithStats(fg)
    keep = 1 + int(np.argmax(stats[1:, cv2.CC_STAT_AREA]))
    alpha = np.where(lab == keep, 255, 0).astype(np.uint8)
    alpha = cv2.GaussianBlur(alpha, (3, 3), 0)
    rgba = np.dstack([np.asarray(rgb), alpha])
    Image.fromarray(rgba, "RGBA").save(f"cut/{name}.png")
    print(name, "cut")
