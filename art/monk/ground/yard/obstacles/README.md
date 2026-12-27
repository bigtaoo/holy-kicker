# The yard's obstacles

Stones, ponds and breakables for the five maps (`docs/yard-design.md`, sections 7 and 12). They are
source art: `python tools/pack_yard.py` packs each map's into the sheet the game loads with a yard run
(`stones.png` in the map's yard folder; drawn by `client/src/game/stoneView.ts` and `jarView.ts`). `sheets/<map>.jpg` shows
every piece of a map at one pixel a world unit on that map's ground, with the hero (120) and mobs.

| map | stone | water | breakable |
|---|---|---|---|
| `temple` | granite platforms, a blank stele, a fallen bell on the big one | lotus pond | pale porcelain urn |
| `marsh` | sawn pier decks, a cluster of roped stilt posts | open water in a staked bank with cattails | reed bundle |
| `snow` | ice blocks under snow, ice pillars | frozen crevasse | heap of shovelled snow |
| `street` | stall bases with cloth and crates, a stone drum | street well with grave money afloat | paper robe on a stand |
| `peak` | rows of rock teeth | pit of ghost fire | bone pile |

## The sprites

`<map>/<kind>.png`, at 1.25 texels a world unit. Every kind is one whole sprite; nothing is tiled,
since the engine has only these sizes. A cell is 80 world units.

| kind | footprint (cells) | stands | sprite in world units | what it is |
|---|---|---|---|---|
| `pillar` | 2 x 2 | 78 | 160 x 238 | the small stone |
| `wall_x` | 6 x 2 | 60 | 480 x 220 | a wall across |
| `wall_y` | 2 x 5 | 60 | 160 x 460 | a wall along |
| `block` | 5 x 4 | 60 | 400 x 380 | the big middle piece |
| `pond_s`, `pond_l`, `pond_y` | 4 x 3, 8 x 4, 3 x 6 | 0 | the footprint | ponds |
| `breakable` | - | - | at most 70 x 68 | breaks when hit |

- A stone's sprite is exactly as wide as its footprint and as tall as the footprint's depth plus the
  height it stands. Put its bottom left corner on the footprint's bottom left corner. The front face is
  the bottom strip, and the top covers what is right behind it, so a mob there shows its head and shoulders.
- Sort a stone with the actors by the footprint's bottom edge. A pond lies in the ground: draw it above
  the ground and under everything that walks. A breakable stands on its bottom edge, sorted by its feet.
- No sprite has a cast shadow. The sheets draw a soft dark box 20 units below the footprint's top edge,
  10 to the right and 12 below, and an ellipse under a breakable, as under a mob.
- The temple's bell is a piece of its own in `small_raw.png`; the script lays it on the temple's `block`.

## How they are made

`python tools/yard_obstacles.py [map ...]` writes every sprite and sheet (about 5 s a map).

- **Stones, ponds and the snow heap are drawn by script**, straight to their footprints:
  `tools/yard_obstacle_pen.py` holds the ink outline and the hard cel shade, `yard_obstacle_shapes.py`
  the stones, `yard_obstacle_ponds.py` the ponds. Change a colour, a crack or a size there and run it
  again; the shapes are seeded, so nothing else moves.
- **The other breakables and the temple's bell are painted**: `small_guide.png` repainted by
  `bash tools/edit_image.sh small_guide.png small_raw.png small.txt` (`small.txt` is the prompt). The
  script cuts them from the white and grades them down to the map's props. The snow heap on that sheet
  is not used: it read as a club from a pack of cards.

Why the big pieces are not painted, so nobody need try again:

- From a prompt alone, or over plain grey boxes, every stone came back with a camera of its own: walls
  from the front, the block at an angle.
- Several big pieces on one guide come back swapped, bent and merged (an L-shaped pond, a pier at an
  angle). Six small, unlike things on one sheet are fine.
- One at a time over a detailed guide, a good result was the guide almost unchanged and a bad one had
  left the footprint the engine blocks.

What to keep when a piece is redrawn:

- The jar must not look like the temple's jar mob, a squat grey pot: it is tall and pale. The snow heap
  must not look like the snow child: it is low, wide and bluer.
- A solid pond has a raised bank all round, a wall below its lip and dark water. The marsh's decorative
  puddles, which are walked over, have none of these and no ink outline.
