import type { Table } from '../../index';
import type { monkSynergyEn } from './en';

// The tags and their synergies (docs/cards.md): a top-level key of its own, spread into the theme table.
export const monkSynergyDe: Table<typeof monkSynergyEn> = {
  synergy: {
    title: 'Synergien',
    hint: 'Sammle {a} oder {b} Karten eines Zeichens für seinen Bonus',
    tag: {
      fire: 'Feuer',
      thunder: 'Donner',
      light: 'Licht',
      arms: 'Waffen',
      kungfu: 'Kung-Fu',
      guard: 'Wächter',
    },
    two: '{tag}-Zauber +{n}%',
    four: {
      fire: 'Durch Feuer gefällte Feinde gehen in Flammen auf',
      thunder: 'Donnertreffer betäuben kleine Feinde {s}s',
      light: 'Im Stillstand laden Licht-Zauber {n}% schneller',
      arms: 'Waffen treffen Elites und Bosse mit vollem Schaden',
      kungfu: 'Heiliger Tritt lädt {n}% schneller, trifft {m}% härter',
      guard: 'Beschwörungen +{n}% Schaden; ihre Opfer heilen dich',
    },
    lit: 'Synergie: {tag} {tier}',
  },
};
