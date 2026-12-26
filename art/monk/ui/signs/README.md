# The door signs' icons

The ten signs that hang over a yard's doors (`docs/yard-design.md` section 6) borrow icons that
already mean something else. This folder judges them, redraws the ones that fail and keeps the
candidates. Nothing here ships: putting the chosen ones into the icon sheet is step Y4.

- `sheet_now.png`: the borrowed icons on their signs. `sheet_compare.png`: before and after, and all
  ten side by side. Sizes: enlarged, landscape (94 px), the 48 px the design asks for, a phone's 37 CSS
  px, and the outline alone at 48 px.
- `<name>.txt` the prompt, `<name>.jpg` the source, `<name>.png` the 128 px cell, cut out and sized as
  `tools/pack_icons.py` does it. `r1/`: rejected first tries.
- `gen.sh` generates the missing sources, `export.py` writes the cells, `sheet.py now|compare` the sheets.

## Chosen

By the owner from `sheet_compare.png`, 2026-12-25: the whole recommended set, and the mark drawn per map.

| Sign | Was | Judgement | Now | Why |
| --- | --- | --- | --- | --- |
| Sutra | `codex` | thin and cream on cream paper; it is the Codex tab | `sutra_a` | three cards: what the door gives, a free pick |
| Medicine | `train_hp` | the peach is the HP training | `medicine_a` | the design's gourd; the heart says health |
| Coin | `copper` | passes: the same copper as in the lobby, an outline of its own | `copper` | kept |
| Elite | `wrath` | the Wrath passive, reads as an attack buff | `elite_a` | a cold, horned demon with red eyes: a strong enemy waits |
| Merchant | `patrol` | the bundle is the Patrol | `merchant_a` | a stall with its awning is a shop at any size |
| Blood Altar | `bowl` | the bowl relic, no blood, the coin's oval outline | `blood_a` | a drop over an offering bowl: blood is the price |
| Trial Bell | `bell` | the Bell spell; says nothing of a race with time | `bell_a` | an hourglass: beat the clock |
| Curse Stele | `vow` | the Vow passive, warm honey wood | `stele_a` | a cracked stone in violet fire: cursed |
| Map's mark | `incense` | the Incense spell, true of map 1 at most | `mark_c_*` | the very thing that waits on that map |
| The Hall | `roar` | the Lion's Roar spell, a round blob in outline | `hall_a` | the hall itself, and something in it looking back |

The other variants, and why not:

- `sutra_b` (open book): cream pages on cream paper, and close to the Codex again.
- `elite_b` (horned helmet): clear, but a Viking's, not this world's.
- `merchant_b` (scales): thin at 48 px, and reads as justice.
- `blood_b` (stone block): a grey box at 48 px, the blood gone.
- `bell_b` (gong): nearer to the sign's name, silent about the time, and thin.
- `stele_b` (chains and an eye): a gravestone at 48 px; the chains vanish.
- `mark_a` (ghost flame): good looking, but true of map 5 only, and violet like the stele.
- `mark_b` (map with a cross): cream on cream; the red cross reads as "forbidden".
- `hall_b` (demon king): a second demon's head beside the Elite's.
- `r1/`: a sword for the altar's dagger, a hall with a white hole for a door, a skull whose crown grew
  horns, a map with a tiny cross, a stele with too thin a crack.

## For Y4

- Map's mark takes one icon per map: `mark_c_altar` (1), `mark_c_bubble` (2), `mark_c_pillar` (3),
  `mark_c_soldier` (4), `mark_c_vent` (5). They are cut from `client/public/art/ch1/ground/late.png`
  (the soldier to his head and banner), so `SIGN_ICON.mark` in `client/src/game/doorPlan.ts` becomes a
  lookup by map; the sign wants a name of its own too (`client/src/i18n/monk/sites/`).
- The sizes hold down to 37 px, but `mark_c_soldier` is the weakest of the set; look at it first on a phone.
- `pack_icons.py` works from the sources, so it needs the hole seeds in `export.py` and that script's two
  touch-ups (the hall's eyes turned red, the dollar sign off the merchant's coin). Handing it the `.png`
  cells skips both: `cutout()` keeps an alpha that is already there. `optical()` leaves the cells
  at or near their size.
