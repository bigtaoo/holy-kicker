# UI v2: three material directions

A study to choose the material for the new UI frames, which replace the code-drawn slate `panel()`.

## Chosen: A, lacquer & gold, lightened (2026-12-03)

The user picked A with the lacquer a little lighter. The parts in `lacquer/parts/` are the shipping
source for `client/public/art/ui/frames.png`, with insets in `lacquer/parts/insets.json`.

`parts.py` (`LIGHTEN`, `uikit.lighten`) lightens the lacquer by gamma 0.6 on its value only:
- The panel centre goes from `#28160A` to about `#50290A`, which is about as bright as today's slate `#2C3631`.
- Hue, saturation, the near-black outline and the gold trim stay as they were.
- The empty bar track stays dark.

Atlas size: ~53 KB at 1x, ~210 KB at 2x; the shipped atlas (1.5x) is ~61 KB.

Watch points for the build step:
- The copper button sits closer to the brown panel than before.
- The red top and tab strips are fairly loud. They can be toned down with a lower gamma just for `tabbar` and `nameplate`.
The comparison sheet is `art/review/ui_v2_directions.png`. Its rows are the current UI, then A, B and C.
Each row shows the shop, the level-up cards and the results in portrait, the shop in landscape, and the
direction's four card frames and four buttons as 9-slices.

All parts are AI sheets made with `tools/generate_image.sh` (Mistral). Each sheet's prompt sits next to it
as `<direction>/<sheet>.txt`; the candidates are in `<direction>/r1/`. Every part follows the house sticker
style: a thick dark outline, flat colours, one hard cel shadow and a plain flat centre.

## Pipeline

| Step | Command | What it does |
|---|---|---|
| Prompts | `python mkprompts.py` | Writes the prompts. |
| Generate | `MISTRAL_KEY=X bash gen.sh <dir> <letter>` | Generates a candidate set. |
| Cut | `python parts.py` | Cuts the picks into `<dir>/parts/*.png` and writes the 9-slice insets to `insets.json`. The picks are in `PICKS`, and each part's flat centre is painted one colour. |
| Mockups | `python mockup.py` | Lays the parts over the real `layout-report/` screenshots and lifts the real text, icons and badges back on top, writing `<dir>/mockup_{shop,cards,results,landscape}.png`. |
| Sheet | `python sheet.py` | Builds the sheet and prints each part's atlas size. |
| Relacquer | `python relacquer.py` | Writes `art/review/theme/relacquer.png`, each shipped part before and after `relacquer()`: pack.py runs it on the panel, the evolve card and the grey button, turning their brown wood (or grey face) into the theme bible's red lacquer by brightness (docs/art-direction.md section 4), gold fittings and outline kept. |
| Atlas | `python pack.py` | Packs the lacquer parts into `client/public/art/ui/frames.png` (256 colours, ~60 KB) and `client/src/ui/widgets/frames.json`: corners at 1.5 atlas px per logical unit, edges made uniform, the AI sheets' light-grey baked shadow turned into translucent black (`dark_shadow`), each frame extruded 8 px so the game's mipmaps never sample a neighbour. It also records each panel and card frame's flat middle and colour (`inner`, `fill`) and cuts `client/public/art/ui/grain.png`, the seamless wood grain laid inside them, from `lacquer/r1/grain_b.jpg` (prompt in `lacquer/grain.txt`). |

## In the game

`client/src/ui/widgets/frames.ts` loads the atlas with the first screen's art and draws a frame as 9-slices
into a plain Graphics (`frameSlices.ts` holds the tested math). `widgets/panel.ts` and `widgets/button.ts` pick it by fill colour:
- `panel()`: the lacquer and locked panels, and the gold card and chosen-monk fills, get the `panel` / `card_evolve`
  frame when their radius is at least 24; smaller inner boxes keep the drawn look. Since 2026-12-07 the
  panel's field is deep lacquer `#4A120D` and the evolve card's lacquer `#6B1C14`, under a grain of about ±6 %.
- `button()`: saffron, jade and copper get their own buttons; lacquer and locked get `btn_lacquer` (the
  relacquered grey button), the locked one tinted darker (unlit, not grey).
- While the atlas is not in, and in the corgi build, everything keeps the drawn look.

The atlas ships only those six parts (`SHIP` in pack.py). Not used: `header`, `tabbar`, `tab_active`,
`nameplate`, `pill`, `bar_*` and the relic, spell and passive card frames (the monk's cards are paper,
docs/art-direction.md section 4). The nameplate and bar track parts have small artefacts to clean
before they are.

The real level-up offer had three spells. To show the card colours, the mockup draws them as
spell / passive / evolve; the relic card appears only in the parts column. Text colours are the current
ones. On B some of them would need restyling; nothing else was changed.

## Atlas size

The sizes come from `sheet.py`. Each part is stored the way the atlas will store it: corners at their
in-game size plus a few pixels of edge and centre, packed as 256-colour PNG.

| Direction | 16 parts at 1x | At 2x for sharp corners on large phones |
|---|---|---|
| A lacquer (lightened) | ~53 KB | ~210 KB |
| B scroll | ~44 KB | ~180 KB |
| C jade | ~44 KB | ~180 KB |

- Each part costs 1–7 KB at 1x. The panel is the largest and the bar caps the smallest.
- Every direction fits the 350 KB budget for `client/public/art/ui/frames.png` even at 2x.
- At 1x, all of them fit easily within the WeChat main package's ~0.78 MB.
- Cut parts at source resolution: ~1.6 MB per direction. These are working files and are not shipped.

## A: Lacquer & gold (temple plaque)

**Look**
- Deep red-brown lacquer with rounded gold corner fittings.
- The four card kinds are told apart by the colour of the inner rim (slate-blue, saffron, jade, gold).

**How it reads**
- All current text, which is white or grey with a dark outline, reads unchanged.
- Saffron, copper and jade buttons sit well in their gold rims.
- It stays warm, matching the hero, and leaves the cold teal and purple to the enemies.

**9-slice**
- The best of the three.
- Corners hold all the ornament, the edges are plain gold bands and the centre is truly flat.
- No stretch artefacts from 60 px buttons up to the full-height results panel.
- The red title ribbon and the dark-red tab and top strips come from the same sheet.

**Risk**
- Dark on dark: the panels are darker than today's slate, so the screens look heavier.
- A lighter lacquer tint is a single `tint()` away.

## B: Rice-paper scroll (ink and ribbons)

**Look**
- Cream paper on dark wooden rollers, with red ribbon headers and small red cord knots at the corners.
- The most distinct and "storybook" of the three.

**How it reads**
- It is the only light material, so every text style on it has to change:
  - White text was re-inked dark brown in the mockups.
  - Text with a dark outline or a colour ("+1750", "3 stars! Hard mode…", and the tab labels) smears or doubles on paper.
- Fixing this means new text styles across the whole game, which is far more than a frame swap.

**9-slice**
- Panels and cards slice well.
- The buttons carry a red seal near the right edge. It needed a wider right inset and shows on every button, which could be trimmed.
- The nameplate stretched badly and had to reuse the pill.

**Risk**
- Light panels over the dark battlefield are very bright.
- The red ribbon nears the enemies' red eyes, though the red is not saturated warm.

## C: Jade & bronze

**Look**
- Dark green jade with a bronze rim and studded corners.
- Clean and calm, and the cards read as four clear rim colours.

**How it reads**
- Text reads as on A.
- The yellow "Chapter cleared!" sits on a dark-green header. A light-jade header lost contrast, so the darker one is used.

**9-slice**
- Good.
- The header and the tab strip came out as long thin bars, so they need wide side insets.
- The bar parts are thin.

**Risk**
- Green and teal are the enemies' cold palette: jade panels pull the UI towards the enemy side of the colour split.
- Jade buttons blend into a jade panel (see the shop's "80 jade").

## Recommendation

A, lacquer & gold:
- It keeps every current text style and has the cleanest 9-slice.
- It is warm like the hero, leaving the cold colours to enemies.
- It is ~200 KB even at 2x.

C is the fallback. B looks the most distinctive but needs a whole-game restyle of the text.
