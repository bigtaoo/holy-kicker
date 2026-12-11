import type { Table } from '../../index';
import type { monkSynergyEn } from './en';

// The tags and their synergies (docs/cards.md): a top-level key of its own, spread into the theme table.
export const monkSynergyFr: Table<typeof monkSynergyEn> = {
  synergy: {
    title: 'Affinités',
    hint: "Réunis {a} ou {b} cartes d'un signe pour son bonus",
    tag: {
      fire: 'Feu',
      thunder: 'Tonnerre',
      light: 'Lumière',
      arms: 'Armes',
      kungfu: 'Kung-fu',
      guard: 'Gardiens',
    },
    two: 'Sorts {tag} +{n}%',
    four: {
      fire: "Les ennemis abattus par le feu s'embrasent",
      thunder: 'Le tonnerre étourdit les petits ennemis {s}s',
      light: 'Immobile, les sorts de lumière rechargent {n}% plus vite',
      arms: 'Les armes frappent élites et boss à pleins dégâts',
      kungfu: 'Le Coup de pied sacré charge {n}% plus vite, frappe {m}% plus fort',
      guard: 'Invocations +{n}% de dégâts ; leurs victimes te soignent',
    },
    lit: 'Affinité : {tag} {tier}',
  },
};
