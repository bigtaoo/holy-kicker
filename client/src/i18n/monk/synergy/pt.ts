import type { Table } from '../../index';
import type { monkSynergyEn } from './en';

// The tags and their synergies (docs/cards.md): a top-level key of its own, spread into the theme table.
export const monkSynergyPt: Table<typeof monkSynergyEn> = {
  synergy: {
    title: 'Sinergias',
    hint: 'Junte {a} ou {b} cartas de um sinal para o bônus',
    tag: {
      fire: 'Fogo',
      thunder: 'Trovão',
      light: 'Luz',
      arms: 'Armas',
      kungfu: 'Kung-fu',
      guard: 'Guardiões',
    },
    two: 'Magias de {tag} +{n}%',
    four: {
      fire: 'Inimigos abatidos por fogo explodem em chamas',
      thunder: 'O trovão atordoa inimigos pequenos por {s}s',
      light: 'Parado, magias de luz recarregam {n}% mais rápido',
      arms: 'Armas acertam elites e chefes com dano total',
      kungfu: 'O Chute sagrado carrega {n}% mais cedo e bate {m}% mais forte',
      guard: 'Invocações +{n}% de dano; suas vítimas curam você',
    },
    lit: 'Sinergia: {tag} {tier}',
  },
};
