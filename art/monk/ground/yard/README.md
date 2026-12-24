# The yard's walls and gates (the yard prototype, 2026-12-24)

Four text-to-image pictures (`tools/generate_image.sh`; each prompt is the `.txt` beside its `_raw.png`),
cut and graded by `python tools/yard_walls.py` into `client/public/art/yard/`, 1.25 texels a world unit.
`game/yardPlan.ts` says where they stand, `game/yardWalls.ts` draws them (docs/yard.md).

| Source | Becomes |
| --- | --- |
| `wall_front` | `front.png`: the coping over the wall's face, seamless along x (the top and bottom walls); `side.png`: the coping turned and its far half darkened, seamless along y (the side walls) |
| `gate_front` | `gate` in `props.png`: the archway in the top wall, its opening cut out |
| `post` | `post`: the stone lantern beside the other gates and at the corners, its window dark |
| `ghost_fire` | `flame`: the fire in a lit gate's lanterns |
| (none) | `mist.png`: the light through a gate, drawn by the script, white to tint |

Findings:
- A wall "seen from above" came back as whole buildings from above, twice. The coping of the front view, turned
  by 90 degrees, does the job and matches by itself.
- Fog came back as clouds with outlines, and drawn by script in flat tones it stepped like stairs once
  scaled up. A smooth fade reads as light; it needs a file of its own, as a palette shows steps in it.
- The first gatehouses had wooden pillars, steps and plants. The prompt that worked names the only three
  parts there may be and says what is seen through the opening.
