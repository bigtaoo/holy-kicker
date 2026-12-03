"""Cuts each direction's chosen candidates into named parts: <direction>/parts/<part>.png,
with the 9-slice insets in <direction>/parts/insets.json.

    python art/ui_v2/parts.py            # all three directions
"""
import json
import pathlib
import sys

from uikit import split, flatten_centre, lighten

HERE = pathlib.Path(__file__).parent

# per direction: part -> (sheet, candidate, index in the sheet, inset as a fraction of the
# part's shorter side, optional flat centre colour). Index counts objects top to bottom.
PICKS = {
    "lacquer": dict(
        panel=("panel", "a", 0, 0.24), header=("header", "a", 0, 0.30),
        card_spell=("cards", "b", 0, 0.30), card_relic=("cards", "b", 1, 0.30),
        card_passive=("cards", "b", 2, 0.30), card_evolve=("cards", "b", 3, 0.30),
        btn_saffron=("buttons", "a", 0, 0.32), btn_jade=("buttons", "a", 1, 0.32),
        btn_copper=("buttons", "a", 2, 0.32), btn_grey=("buttons", "a", 3, 0.32),
        tabbar=("tabbar", "a", 0, 0.30), tab_active=("tabbar", "a", 1, 0.14),
        nameplate=("topbar", "a", 0, 0.22), pill=("topbar", "a", 1, 0.45),
        bar_track=("progress", "c", 0, 0.45), bar_fill=("progress", "c", 1, 0.45),
    ),
    "scroll": dict(
        panel=("panel", "a", 0, 0.16), header=("header", "b", 0, [0.9, 0.3, 0.9, 0.3]),
        card_spell=("cards", "b", 0, 0.26), card_relic=("cards", "b", 1, 0.26),
        card_passive=("cards", "b", 2, 0.26), card_evolve=("cards", "b", 3, 0.26),
        btn_saffron=("buttons", "b", 0, [0.3, 0.3, 0.75, 0.3]), btn_jade=("buttons", "b", 1, [0.3, 0.3, 0.75, 0.3]),
        btn_copper=("buttons", "b", 2, [0.3, 0.3, 0.75, 0.3]), btn_grey=("buttons", "b", 3, [0.3, 0.3, 0.75, 0.3]),
        tabbar=("tabbar", "a", 0, 0.32), tab_active=("tabbar", "a", 1, 0.2),
        nameplate=("topbar", "a", 1, 0.45), pill=("topbar", "a", 1, 0.45),
        bar_track=("progress", "c", 2, 0.45), bar_fill=("progress", "c", 3, 0.45),
    ),
    "jade": dict(
        panel=("panel", "a", 0, 0.22), header=("topbar", "a", 0, 0.24),
        card_spell=("cards", "b", 0, 0.26), card_relic=("cards", "b", 1, 0.26),
        card_passive=("cards", "b", 2, 0.26), card_evolve=("cards", "b", 3, 0.26),
        btn_saffron=("buttons", "a", 0, 0.30), btn_jade=("buttons", "a", 1, 0.30),
        btn_copper=("buttons", "a", 2, 0.30), btn_grey=("buttons", "a", 3, 0.30),
        tabbar=("tabbar", "a", 0, [0.9, 0.3, 0.9, 0.3]), tab_active=("tabbar", "a", 1, 0.22),
        nameplate=("topbar", "a", 0, 0.24), pill=("topbar", "a", 1, 0.45),
        bar_track=("progress", "a", 0, [0.9, 0.3, 0.9, 0.3]), bar_fill=("progress", "a", 1, [0.9, 0.3, 0.9, 0.3]),
    ),
}

# per direction: gamma on the lacquer's value (under 1 lightens), applied before the centre is flattened
LIGHTEN = {"lacquer": 0.6}
KEEP_DARK = {"bar_track"}  # an empty groove stays dark


def build(direction):
    out = HERE / direction / "parts"
    out.mkdir(exist_ok=True)
    cache = {}
    meta = {}
    for name, spec in PICKS[direction].items():
        sheet, cand, idx, frac = spec[:4]
        colour = spec[4] if len(spec) > 4 else None
        src = HERE / direction / "r1" / f"{sheet}_{cand}.jpg"
        if not src.exists():
            print("missing", src)
            continue
        if src not in cache:
            cache[src] = split(src)
        objs = cache[src]
        if idx >= len(objs):
            print(f"{direction} {name}: only {len(objs)} objects in {src.name}")
            continue
        part = objs[idx]
        side = min(part.size)
        # one fraction of the shorter side for all four insets, or [l, t, r, b] fractions
        ins = [round(side * f) for f in (frac if isinstance(frac, (list, tuple)) else [frac] * 4)]
        if direction in LIGHTEN and name not in KEEP_DARK:
            part = lighten(part, LIGHTEN[direction])
        part = flatten_centre(part, ins, colour)
        part.save(out / f"{name}.png", optimize=True)
        meta[name] = dict(insets=ins, size=part.size)
    (out / "insets.json").write_text(json.dumps(meta, indent=1))
    return meta


if __name__ == "__main__":
    for d in sys.argv[1:] or PICKS:
        m = build(d)
        print(d, {k: v["size"] for k, v in m.items()})
