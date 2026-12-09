// A save of version 2 as the last build of that version wrote it (7853c37, the parent of 5dc075f, which
// raised the version): as version 1, plus gear at several tiers (the fish only merged to tier 2) and training.
// Made by fixtures/generator.txt at 7853c37: that build's newSave with a mid-journey
// player's values over it, read back through that build's parseSave. No player's data.
export const V2 = {
  version: 2,
  firstRunDone: true,
  level: 14,
  xp: 37,
  copper: 12345,
  jade: 321,
  chapter: 3,
  cleared: 3,
  best: [50, 50, 50, 37, 0],
  chests: [31, 31, 31, 3, 0],
  runs: 42,
  relic: 'fish',
  codex: ['ball', 'staff', 'fish'],
  gear: { pendant: [1, 0, 1, 1, 0], bracers: [2, 1, 1, 0, 0], robe: [3, 0, 1, 0, 0], sash: [1, 1, 0, 0, 0], sandals: [2, 0, 0, 0, 0],
    ball: [2, 1, 0, 0, 0], staff: [1, 0, 0, 0, 0], fish: [0, 1, 0, 0, 0], beads: [1, 0, 0, 0, 0], bowl: [1, 1, 0, 0, 0] },
  trained: 7,
};
