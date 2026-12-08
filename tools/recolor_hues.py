"""Turn warm paint cold: every pixel in a hue band (optionally inside a box) gets a new hue
and a fraction of its saturation, keeping its lightness. For the late mobs' brown belts,
ropes and hilts and the red bits that are not eyes (docs/art-direction.md: on enemies only
the eyes are red).
usage: python recolor_hues.py <in> <out.png> <rule> [<rule> ...]
  rule: lo:hi:hue:sat[:x0,y0,x1,y1]   OpenCV hues 0-180 (lo > hi wraps past 180);
        sat multiplies the saturation; pixels under 30 saturation are left alone."""
import sys

import cv2
import numpy as np


def apply(hsv, rule):
    parts = rule.split(":")
    lo, hi, hue = int(parts[0]), int(parts[1]), int(parts[2])
    sat = float(parts[3])
    h = hsv[..., 0]
    band = (h >= lo) & (h <= hi) if lo <= hi else (h >= lo) | (h <= hi)
    hit = band & (hsv[..., 1] >= 30)
    if len(parts) > 4:
        x0, y0, x1, y1 = (int(v) for v in parts[4].split(","))
        win = np.zeros(hit.shape, bool)
        win[y0:y1, x0:x1] = True
        hit &= win
    hsv[hit, 0] = hue
    hsv[hit, 1] = np.clip(hsv[hit, 1] * sat, 0, 255)
    return int(hit.sum())


if __name__ == "__main__":
    src, dst, *rules = sys.argv[1:]
    hsv = cv2.cvtColor(cv2.imread(src), cv2.COLOR_BGR2HSV).astype(np.int32)
    for r in rules:
        print(f"{r}: {apply(hsv, r)} px")
    cv2.imwrite(dst, cv2.cvtColor(hsv.astype(np.uint8), cv2.COLOR_HSV2BGR))
