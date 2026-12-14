# Store covers

Key art for the CrazyGames covers (`docs/store.md` "Images"). `edit_image` keeps the input's aspect
ratio, so each cover is an edit of a canvas already at its shape with the monk and the cuju placed
on it (`python tools/cover_ref.py art/store` writes `ref_*.png`):

    bash tools/edit_image.sh art/store/ref_landscape.png art/store/cover_landscape.png art/store/cover_landscape.txt

The pictures carry no text; the logo (`logo_en.png`, `logo_zh.png`, lettered by
`python tools/make_logo.py art/store`) is laid over them and each is cropped to 1920×1080,
800×1200 and 800×800 by `python tools/cover_final.py art/store en` (or `zh`), into `final/` (the store
now uses the key covers below).

Round 1 (`r1/*_fire.png`) edited the plain 4:3 hero picture: every cover came out 4:3, and a
"glowing golden-red ball" became a fireball. The prompts now describe the real ball (cream leather,
red cords, "not fire") and the ball is already on the canvas.

The landscape boss first came out with a topknot and brown skin (`r1/cover_landscape_topknot.png`);
`cover_landscape.png` is that cover edited with `cover_landscape_boss.txt` into a bald, grey-blue
fallen monk (`r1/cover_landscape_nobeads.png`, which drew only a brooch), then with
`cover_landscape_beads.txt` to hang a cold purple-black prayer bead necklace on him and round the
ball off again. Edit the picture that already has the part to recolour: the beadless one gave the
hero purple beads instead (`r1/cover_landscape_herobeads.png`).

Asking an edit to change the monk's pose does nothing, so the portrait and square canvases use a
kicking monk (`art/monk/rig/hero_kick_v1.png`, the A-pose edited with `hero_kick.txt`) with the
ball at his sole; the A-pose versions are `r1/cover_portrait_fists.png` and
`r1/cover_square_handball.png`. One purple wisp on the square cover had white eyes; they were
recoloured red by hand (an edit asked to do it deleted the wisp).

The store covers are now the horde covers (`cover_horde_{landscape,portrait,square}.png`, no
logo; the painted ones above stay as the WeChat share card's source): the gameplay instead of a
duel, the monk in the middle of a ring of monsters with his spells going off. They are a collage of
the game's own sprites with a vignette, built by `python tools/cover_horde_ref.py art/store`, then
finished by `cover_final.py` (logo on the landscape one only). Repaints of the collage with
`edit_image` either simplified the ring into two facing groups (which reads as a duel again) or
left it untouched, so the collage is the cover.

The preview videos open on the store covers too; the opening still was swapped without re-recording
by passing a copy of each finished video to `tools/store_video.py` with start 1.

Since 2026-10-16 the store covers are painted again (`cover_key_{landscape,portrait,square}.png`):
the collage read as grey-blue noise around a small monk at thumbnail size. The landscape one is
`cover_landscape.png` edited with `cover_key_landscape.txt` (the boss swapped for a horde charging
in, the ball bursting into it), then with `cover_key_landscape_ball.txt` (the first edit left the
ball in his hand). The portrait and square ones started as canvases at their shape with the monk
cut from the landscape cover pasted bottom left and the ball and horde top right, repainted into one
scene with `cover_key_merge.txt`. `cover_final.py` finishes them as before.

Since 2026-12-14 the Playgama covers are `cover_horde2_{landscape,portrait,square}.png`: the blobs read
as a children's game and are not in it. The landscape one is `cover_key_landscape.png` with cutouts of
the game's mob concept art (`art/monk/mobs/*/*_v*.png`, through `tools/cutout.py`) pasted over the blob
horde, back rows small and high, then repainted by `edit_image` into one picture; a second pass covered
the blobs it left with more cutouts. Asking the edit alone to turn the blobs into ghosts redrew the
blobs. The square is a collage of that cover's monk, ball and horde repainted with a short merge
prompt (the long `cover_key_merge.txt` failed on every key and, on the portrait, turned the ghosts
back into blobs); the portrait is a 2:3 crop of the square padded with sky and grass to 9:16 and
blended by one more edit.
