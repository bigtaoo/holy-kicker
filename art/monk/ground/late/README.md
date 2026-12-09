# Late ground props (map mechanics, act 2 on, engine 60)

The things of docs/content.md "Map mechanics": the incense altar (map 1), the gas bubble (2),
the ice pillar (3), the ghost soldier who marches in the column (4) and the ghost-fire vent (5),
drawn with `tools/edit_image.sh` (prompts in the `.txt` files), cut out by `cut_props.py` into
`cut/` and packed into one sheet, `client/public/art/ch1/ground/late.{png,json}` (frames by name;
plus a soft `patch` the vent's glow is drawn with):

```
python cut_props.py
python ../../../../tools/pack_deco.py --max 256 --name late ../../../../client/public/art/ch1/ground cut/altar.png cut/bubble.png cut/pillar.png cut/vent.png cut/soldier.png
```

The client draws them in `game/propView.ts` (sizes and foot lines at its top); the hazards' decals
and glows are `game/hazardView.ts`, the one-tick strikes `game/groundFx.ts`. The corgi theme
(frozen) draws flat shapes instead and no soldiers.
