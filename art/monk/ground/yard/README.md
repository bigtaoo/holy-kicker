# The yards' walls and gates (one set per map; map 1's from the yard prototype, 2026-12-24)

Generated pictures (`tools/generate_image.sh`; each prompt is the `.txt` beside its `_raw.png`), cut and graded
by `python tools/yard_walls.py [map ...]`, 1.25 texels a world unit. `game/yardPlan.ts` says where they stand,
`game/yardSets.ts` holds each set's sizes and openings (the script prints them), `game/yardWalls.ts` draws the
stage's map's set, the only one loaded (docs/yard.md).

| Map | Sources | Set |
| --- | --- | --- |
| 1 Ruined Temple | this folder | `client/public/art/yard/` |
| 2 Marsh | `marsh/` | `client/public/art/ch2/yard/`: a palisade under thatch |
| 3 Snow ridge | `snow/` | `client/public/art/ch3/yard/`: snowed stone |
| 4 Street | `street/` | `client/public/art/ch4/yard/`: plaster under grey tiles |
| 5 Cave | `cave/` | `client/public/art/ch5/yard/`: slate with faint cracks |

What each source becomes (the flame and the mist are map 1's in every set):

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

Maps 2 to 5 (2026-12-25). From text alone: `marsh/wall_front`, `snow/post`, `street/wall_front`, `cave/wall_front`.
Edits of map 1's picture: all four `gate_front` (the marsh's in two passes), the marsh's, street's and cave's `post`,
and `snow/wall_front` (from map 1's wall cropped to one stretch and enlarged). Findings:
- Editing map 1's own picture keeps its view, its outline and an opening of the same size; a gate from text alone
  has to be fought for each of them.
- Words pull: "gate post" brings a gate, "squat log" a stump. The palisade had gaps until its logs were "each
  touching the next like a log cabin wall turned upright".
- The marsh gate kept two short posts through both edits; the script puts a second log there instead.
- Grade a wall next to its own ground: snow needs its shadow band drawn by the script, the street's plaster
  has to be darkened or it merges with the paving, and the cave's cracks stay dim so that the lit gate is
  the only violet that calls.
