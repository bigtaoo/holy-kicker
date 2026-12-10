"""Robe dyes: tune the rules client/src/game/robeDye.ts recolours a monk's robe by at run time.

client/src/game/robes.json holds, per monk, which atlas parts are cloth and which pixels of them
are robe (a hue window, a saturation window, a lowest value), and the robe's two luminance
levels, its lit colour and its cel shadow; per dye, its lit and its shadow colour. The game maps
every robe pixel's luminance onto the dye's two colours (robeDye.ts), so the shading and the
outline stay as drawn. This script mirrors that mapping:

    python tools/robes.py                 # measure each monk's two levels into robes.json
    python tools/robes.py --preview out.png   # every dye on every monk's robe parts, for a look

A new dye (one gold and one season dye a season, docs/economy.md "Robe dyes") is a line in
robes.json's "dyes" and an entry at the end of balance.json's dyes.list; then run --preview.
"""

import argparse
import colorsys
import json
import os

import numpy as np
from PIL import Image, ImageDraw

ROOT = os.path.join(os.path.dirname(__file__), '..', 'client')
TABLE = os.path.join(ROOT, 'src', 'game', 'robes.json')
DIRS = {'kicker': 'public/art/hero', 'fat': 'public/art/monks/fat', 'novice': 'public/art/monks/novice'}


def load(monk: str):
    d = os.path.join(ROOT, DIRS[monk])
    skel = json.load(open(os.path.join(d, 'skeleton.json'), encoding='utf-8'))
    atlas = np.asarray(Image.open(os.path.join(d, 'atlas.png')).convert('RGBA')).astype(np.float64) / 255
    return skel, atlas


def weight(rgb: np.ndarray, rule: dict) -> np.ndarray:
    """0..1 per pixel: how much of it is robe cloth (as robeWeight in robeDye.ts)."""
    out = np.zeros(rgb.shape[:2])
    lo, hi = rule['hue']
    for idx in np.ndindex(rgb.shape[:2]):
        h, s, v = colorsys.rgb_to_hsv(*rgb[idx])
        h *= 360
        if h < lo:
            h += 360
        if lo <= h <= hi and rule['sat'][0] <= s <= rule['sat'][1]:
            out[idx] = min(1.0, max(0.0, (v - rule['val']) / 0.08))
    return out


def luma(rgb: np.ndarray) -> np.ndarray:
    return rgb[..., 0] * 0.299 + rgb[..., 1] * 0.587 + rgb[..., 2] * 0.114


def hex_rgb(h: str) -> np.ndarray:
    return np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], np.float64) / 255


def dye(L: np.ndarray, rule: dict, base: np.ndarray, shade: np.ndarray) -> np.ndarray:
    """The dyed colour of each luminance (as dyedColour in robeDye.ts)."""
    t = (L - rule['shade']) / (rule['base'] - rule['shade'])
    deep = shade[None, :] * np.clip(L / rule['shade'], 0, 1)[:, None]
    mid = shade[None, :] + (base - shade)[None, :] * np.clip(t, 0, 1)[:, None]
    lit = base[None, :] + (1 - base)[None, :] * np.clip((t - 1) * 0.5, 0, 0.6)[:, None]
    return np.where((t <= 0)[:, None], deep, np.where((t <= 1)[:, None], mid, lit))


def parts(skel: dict, atlas: np.ndarray, rule: dict):
    for name in rule['parts']:
        r = skel['images'].get(name)
        if r:
            yield name, atlas[r['y']:r['y'] + r['h'], r['x']:r['x'] + r['w']]


def levels(table: dict) -> None:
    for monk, rule in table['monks'].items():
        skel, atlas = load(monk)
        ls = []
        for _, px in parts(skel, atlas, rule):
            w = weight(px[..., :3], rule)
            ls.append(luma(px[..., :3])[(w >= 1) & (px[..., 3] > 0.9)])
        L = np.sort(np.concatenate(ls))
        lo, hi = L[len(L) // 4], L[3 * len(L) // 4]
        for _ in range(20):  # two-means on the luminance: the cel shadow and the lit cloth
            split = (lo + hi) / 2
            lo, hi = np.median(L[L < split]), np.median(L[L >= split])
        rule['shade'], rule['base'] = round(float(lo), 3), round(float(hi), 3)
        print(monk, len(L), 'pixels, shade', rule['shade'], 'base', rule['base'])
    text = json.dumps(table, indent=2)
    open(TABLE, 'w', encoding='utf-8', newline='\n').write(text + '\n')


def preview(table: dict, out: str) -> None:
    names = ['own'] + list(table['dyes'])
    rows = []
    for monk, rule in table['monks'].items():
        skel, atlas = load(monk)
        crops = list(parts(skel, atlas, rule))
        width = sum(px.shape[1] + 4 for _, px in crops)
        height = max(px.shape[0] for _, px in crops)
        for n in names:
            row = np.ones((height + 4, width + 110, 4))
            row[..., :3] = 0.18  # the night ground the robe is mostly seen on
            x = 110
            for _, px in crops:
                img = px.copy()
                if n != 'own':
                    base, shade = (hex_rgb(c) for c in table['dyes'][n])
                    w = weight(img[..., :3], rule)
                    flat = img[..., :3].reshape(-1, 3)
                    dyed = dye(luma(flat), rule, base, shade).reshape(img[..., :3].shape)
                    img[..., :3] = img[..., :3] * (1 - w[..., None]) + dyed * w[..., None]
                a = img[..., 3:4]
                h, wd = img.shape[:2]
                row[2:2 + h, x:x + wd, :3] = row[2:2 + h, x:x + wd, :3] * (1 - a) + img[..., :3] * a
                x += wd + 4
            pic = Image.fromarray((row * 255).astype(np.uint8))
            ImageDraw.Draw(pic).text((6, height // 2), f'{monk[:3]} {n}', fill=(255, 255, 255, 255))
            rows.append(pic)
    W = max(r.width for r in rows)
    sheet = Image.new('RGBA', (W, sum(r.height for r in rows)), (40, 40, 40, 255))
    y = 0
    for r in rows:
        sheet.paste(r, (0, y))
        y += r.height
    sheet.save(out)
    print('wrote', out, sheet.size)


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument('--preview', help='write a sheet of every dye on every monk here instead of measuring')
    args = ap.parse_args()
    table = json.load(open(TABLE, encoding='utf-8'))
    if args.preview:
        preview(table, args.preview)
    else:
        levels(table)


if __name__ == '__main__':
    main()
