import type { Table } from '../../index';
import type { monkSynergyEn } from './en';

// The tags and their synergies (docs/cards.md): a top-level key of its own, spread into the theme table.
export const monkSynergyEs: Table<typeof monkSynergyEn> = {
  synergy: {
    title: 'Sinergias',
    hint: 'Reúne {a} o {b} cartas de un signo para su bonus',
    tag: {
      fire: 'Fuego',
      thunder: 'Trueno',
      light: 'Luz',
      arms: 'Armas',
      kungfu: 'Kung-fu',
      guard: 'Guardianes',
    },
    two: 'Hechizos de {tag} +{n}%',
    four: {
      fire: 'Los enemigos abatidos por fuego estallan en llamas',
      thunder: 'El trueno aturde a enemigos pequeños {s}s',
      light: 'Quieto, los hechizos de luz recargan un {n}% más rápido',
      arms: 'Las armas golpean a élites y jefes con daño completo',
      kungfu: 'La Patada sagrada carga un {n}% antes y pega un {m}% más',
      guard: 'Invocaciones +{n}% de daño; sus víctimas te curan',
    },
    lit: 'Sinergia: {tag} {tier}',
  },
};
