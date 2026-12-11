import type { Table } from '../../index';
import type { monkSynergyEn } from './en';

// The tags and their synergies (docs/cards.md): a top-level key of its own, spread into the theme table.
export const monkSynergyTr: Table<typeof monkSynergyEn> = {
  synergy: {
    title: 'Sinerjiler',
    hint: 'Bir işaretten {a} ya da {b} kart topla, bonusunu aç',
    tag: {
      fire: 'Ateş',
      thunder: 'Yıldırım',
      light: 'Işık',
      arms: 'Silahlar',
      kungfu: 'Kung-fu',
      guard: 'Koruyucular',
    },
    two: '{tag} büyüleri +%{n}',
    four: {
      fire: 'Ateşle düşen düşmanlar alev alır',
      thunder: 'Yıldırım küçük düşmanları {s} sn sersemletir',
      light: 'Dururken ışık büyüleri %{n} daha hızlı dolar',
      arms: 'Silahlar seçkinlere ve patronlara tam hasar verir',
      kungfu: 'Kutsal Tekme %{n} daha hızlı dolar, %{m} daha sert vurur',
      guard: 'Çağrılar +%{n} hasar; kurbanları seni iyileştirir',
    },
    lit: 'Sinerji: {tag} {tier}',
  },
};
