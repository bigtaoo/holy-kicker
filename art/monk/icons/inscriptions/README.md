# Inscription seals (2026-12-06)

One icon per inscription (docs/mastery.md Part 3), for the gear tab's sockets, its picker and the
results card that opens one. Drawn in code, not generated: `python tools/inscription_icons.py`
lays each spell's or passive's build icon (`client/public/art/icons/icons.png`, the frame of the
same name) on a slip of talisman paper with a vermilion seal stamp in its corner, the
seal-and-talisman motif of `docs/art-direction.md`. It writes the 256 px sources here and the
128 px sheet to `client/public/art/icons/seals.{png,json}` (frames `ins_<id>`, 35 KB palette PNG,
loaded with the build icons by `client/src/art.ts`). Rerun it after a build icon changes.

The corgi theme is frozen (docs/reskin.md "Frozen") and has no seals; its build would need a sheet
of its own before it ships again.
