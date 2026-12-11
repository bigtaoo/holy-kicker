// The tags and their synergies (docs/cards.md): a top-level key of its own, spread into the theme table.
export const monkSynergyEn = {
  synergy: {
    title: 'Synergies',
    hint: 'Hold {a} or {b} cards of one tag to light its bonus',
    tag: {
      fire: 'Fire',
      thunder: 'Thunder',
      light: 'Light',
      arms: 'Arms',
      kungfu: 'Kung Fu',
      guard: 'Guardians',
    },
    two: '{tag} spells +{n}%',
    four: {
      fire: 'Enemies felled by fire burst into flame',
      thunder: 'Thunder hits stun small enemies {s}s',
      light: 'Standing still, light spells recharge {n}% faster',
      arms: 'Arms hit elites and bosses at full damage',
      kungfu: 'Holy Kick fills {n}% sooner, hits {m}% harder',
      guard: 'Summons +{n}% damage; their kills heal you',
    },
    lit: 'Synergy: {tag} {tier}',
  },
};
