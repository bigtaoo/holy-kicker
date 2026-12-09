"""Grades a generated ground prop into the cold night before it is packed (add_deco.py): the
art direction keeps warm colours for the monk, his spells and pickups, and violet for enemy
attacks, so text-to-image's red pillars, brown wood and violet fire turn a muted cold blue-grey.
Writes the prop cut out (cutout.py), so the packer keeps its alpha.
usage: python tools/cool_prop.py <raw.png> <out.png> [options]
  --violet       grade violet and magenta too (hue 125-165, e.g. Demon Peak's fire)
  --moss         grey the yellow-green moss toward a cold green
  --loose        cut out pale blue-grey ground and shadow round the foot too, not only white
  --strict       cut out only near-white, so pale stone touching the backdrop stays
  --pale K       darken near-white, low-saturation pixels (plaster, pale stone) by K
  --dark K       darken the whole prop by K, so it sits back on a dark ground
  --hole FX,FY   also cut out the white enclosed at that point (fractions; a doorway)
  --keep N       drop opaque specks under N pixels (crumbs round the foot)
  --body R       keep only the biggest piece, its strands thinner than 2R pixels cut off (cast shadow)
  --lilac        turn the lavender shade a cold slate (violet is the enemies'): every hue from blue-violet
                 through magenta to pink (224-340 degrees) with a little saturation, so a pink part turns too
  --foot FY,L,R  clear L and R pixels at the left and right edges below FY (a fraction of the height):
                 the last of a cast shadow beside the legs
or, for frames already on a shipped sheet (their outline and alpha stay; then python tools/webp.py):
python tools/cool_prop.py --sheet <sheet key, e.g. ground/deco> <frame>... [--violet] [--moss]"""
import argparse
import sys
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageChops, ImageFilter

sys.path.insert(0, str(Path(__file__).parent))
from cutout import background_mask  # noqa: E402

COLD_HUE = 100  # OpenCV hue (0-180): a slate blue


def grade(rgb, violet, moss):
    hsv = cv2.cvtColor(rgb, cv2.COLOR_RGB2HSV).astype(np.int32)
    h, s, v = hsv[..., 0], hsv[..., 1], hsv[..., 2]
    warm = ((h <= 30) | (h >= (125 if violet else 160))) & (s > 40) & (v > 40)
    hsv[warm, 0] = COLD_HUE
    hsv[warm, 1] = s[warm] * 35 // 100
    hsv[warm, 2] = v[warm] * 85 // 100
    if moss:
        green = (h > 30) & (h < 50) & (s > 60)
        hsv[green, 0] = 60
        hsv[green, 1] = s[green] * 45 // 100
    print(f"{int(warm.sum())} warm px graded")
    return cv2.cvtColor(hsv.astype(np.uint8), cv2.COLOR_HSV2RGB)


def grade_sheet(key, names, violet, moss):
    import json
    from pack_deco import to_palette
    from sticker_sheet import PUB
    png, js = PUB / f"{key}.png", PUB / f"{key}.json"
    page = np.array(Image.open(png).convert("RGBA"))
    frames = json.loads(js.read_text(encoding="utf-8"))["frames"]
    for f in frames:
        if f["name"] in names:
            box = page[f["y"]:f["y"] + f["h"], f["x"]:f["x"] + f["w"]]
            box[..., :3] = grade(np.ascontiguousarray(box[..., :3]), violet, moss)
    to_palette(Image.fromarray(page), frames[-1]).save(png, optimize=True)


def main():
    if sys.argv[1:2] == ["--sheet"]:
        rest = [v for v in sys.argv[2:] if not v.startswith("--")]
        return grade_sheet(rest[0], set(rest[1:]), "--violet" in sys.argv, "--moss" in sys.argv)
    ap = argparse.ArgumentParser()
    ap.add_argument("src")
    ap.add_argument("dst")
    ap.add_argument("--violet", action="store_true")
    ap.add_argument("--moss", action="store_true")
    ap.add_argument("--loose", action="store_true")
    ap.add_argument("--strict", action="store_true")
    ap.add_argument("--pale", type=float, default=1.0)
    ap.add_argument("--dark", type=float, default=1.0)
    ap.add_argument("--hole", action="append", default=[])
    ap.add_argument("--keep", type=int, default=0)
    ap.add_argument("--body", type=int, default=0)
    ap.add_argument("--lilac", action="store_true")
    ap.add_argument("--foot")
    a = ap.parse_args()
    rgb = grade(np.array(Image.open(a.src).convert("RGB")), a.violet, a.moss)
    holes = [tuple(float(v) for v in h.split(",")) for h in a.hole]
    bg = background_mask(Image.fromarray(rgb), *((165, 70) if a.loose else (215, 18) if a.strict else (130, 30)), holes=holes)
    f = rgb.astype(np.float32)
    lo, hi = f.min(2), f.max(2)
    f[(lo > 170) & (hi - lo < 70)] *= a.pale
    f *= a.dark
    im = Image.fromarray(f.round().clip(0, 255).astype(np.uint8)).convert("RGBA")
    im.putalpha(ImageChops.invert(bg).filter(ImageFilter.GaussianBlur(0.6)))
    arr = np.array(im)
    if a.keep:
        n, lab, st, _ = cv2.connectedComponentsWithStats((arr[..., 3] > 128).astype(np.uint8))
        arr[~np.isin(lab, [i for i in range(1, n) if st[i, cv2.CC_STAT_AREA] >= a.keep]), 3] = 0
    arr = crop(arr)
    if a.body:
        arr = crop(body(arr, a.body))
    if a.lilac:
        arr = lilac(arr)
    if a.foot:
        fy, left, right = a.foot.split(",")
        top = int(arr.shape[0] * float(fy))
        arr[top:, : int(left), 3] = 0
        arr[top:, arr.shape[1] - int(right) :, 3] = 0
        arr = crop(arr)
    Image.fromarray(arr).save(a.dst, optimize=True)


def crop(arr):
    ys, xs = np.nonzero(arr[..., 3])
    if not len(ys):
        sys.exit("cool_prop: nothing is left of the image (try a smaller --body R or --foot edges)")
    return np.ascontiguousarray(arr[ys.min() : ys.max() + 1, xs.min() : xs.max() + 1])


def body(arr, r):
    # open away thin strands, keep the biggest piece, then let it regrow over its own outline
    a = (arr[..., 3] > 0).astype(np.uint8)
    core = cv2.morphologyEx(a, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * r + 1, 2 * r + 1)))
    n, lab, st, _ = cv2.connectedComponentsWithStats(core, 8)
    if n < 2:
        sys.exit(f"cool_prop: --body {r} opens the whole image away; try a smaller R")
    big = (lab == 1 + np.argmax(st[1:, cv2.CC_STAT_AREA])).astype(np.uint8)
    big = cv2.dilate(big, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * r + 3, 2 * r + 3))) & a
    arr[big == 0, 3] = 0
    return arr


def lilac(arr):
    # judged on a smoothed copy, so a whole patch turns at once instead of in specks
    rgb = np.ascontiguousarray(arr[..., :3])
    hsv = cv2.cvtColor(rgb, cv2.COLOR_RGB2HSV).astype(np.int32)
    sm = cv2.cvtColor(cv2.medianBlur(rgb, 7), cv2.COLOR_RGB2HSV).astype(np.int32)
    m = ((sm[..., 0] > 112) & (sm[..., 0] < 170) & (sm[..., 1] > 20)).astype(np.uint8)
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8)).astype(bool) & (arr[..., 3] > 0)
    hsv[m, 0] = 104
    hsv[m, 1] = hsv[m, 1] * 60 // 100
    hsv[m, 2] = hsv[m, 2] * 80 // 100
    arr[..., :3] = cv2.cvtColor(hsv.astype(np.uint8), cv2.COLOR_HSV2RGB)
    return arr


if __name__ == "__main__":
    main()
