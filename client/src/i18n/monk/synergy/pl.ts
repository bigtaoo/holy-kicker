import type { Table } from '../../index';
import type { monkSynergyEn } from './en';

// The tags and their synergies (docs/cards.md): a top-level key of its own, spread into the theme table.
export const monkSynergyPl: Table<typeof monkSynergyEn> = {
  synergy: {
    title: 'Synergie',
    hint: 'Zbierz {a} lub {b} karty jednego znaku dla premii',
    tag: {
      fire: 'Ogień',
      thunder: 'Grom',
      light: 'Światło',
      arms: 'Broń',
      kungfu: 'Kung-fu',
      guard: 'Strażnicy',
    },
    two: 'Zaklęcia: {tag} +{n}%',
    four: {
      fire: 'Wrogowie powaleni ogniem stają w płomieniach',
      thunder: 'Grom ogłusza małych wrogów na {s}s',
      light: 'Gdy stoisz, zaklęcia światła ładują się {n}% szybciej',
      arms: 'Broń trafia elity i bossów z pełną siłą',
      kungfu: 'Święty kopniak ładuje się {n}% szybciej i bije {m}% mocniej',
      guard: 'Przywołańce +{n}% obrażeń; ich ofiary cię leczą',
    },
    lit: 'Synergia: {tag} {tier}',
  },
};
