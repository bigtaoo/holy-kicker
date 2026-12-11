import type { Table } from '../../index';
import type { monkSynergyEn } from './en';

// The tags and their synergies (docs/cards.md): a top-level key of its own, spread into the theme table.
export const monkSynergyIt: Table<typeof monkSynergyEn> = {
  synergy: {
    title: 'Sinergie',
    hint: 'Raccogli {a} o {b} carte di un segno per il suo bonus',
    tag: {
      fire: 'Fuoco',
      thunder: 'Tuono',
      light: 'Luce',
      arms: 'Armi',
      kungfu: 'Kung fu',
      guard: 'Guardiani',
    },
    two: 'Incantesimi di {tag} +{n}%',
    four: {
      fire: 'I nemici abbattuti dal fuoco prendono fuoco',
      thunder: 'Il tuono stordisce i nemici piccoli per {s}s',
      light: 'Da fermo, gli incantesimi di luce si ricaricano il {n}% prima',
      arms: 'Le armi colpiscono élite e boss a danno pieno',
      kungfu: 'Il Calcio sacro si carica il {n}% prima e colpisce il {m}% più forte',
      guard: 'Evocazioni +{n}% danni; le loro vittime ti curano',
    },
    lit: 'Sinergia: {tag} {tier}',
  },
};
