import type { Table } from '../../index';
import type { monkSynergyEn } from './en';

// The tags and their synergies (docs/cards.md): a top-level key of its own, spread into the theme table.
export const monkSynergyId: Table<typeof monkSynergyEn> = {
  synergy: {
    title: 'Sinergi',
    hint: 'Kumpulkan {a} atau {b} kartu satu tanda untuk bonusnya',
    tag: {
      fire: 'Api',
      thunder: 'Guntur',
      light: 'Cahaya',
      arms: 'Senjata',
      kungfu: 'Kungfu',
      guard: 'Pelindung',
    },
    two: 'Jurus {tag} +{n}%',
    four: {
      fire: 'Musuh yang tumbang oleh api meledak terbakar',
      thunder: 'Guntur membuat musuh kecil pingsan {s}d',
      light: 'Saat diam, jurus cahaya terisi {n}% lebih cepat',
      arms: 'Senjata mengenai elit dan bos dengan kerusakan penuh',
      kungfu: 'Tendangan Suci terisi {n}% lebih cepat, {m}% lebih kuat',
      guard: 'Panggilan +{n}% kerusakan; korbannya memulihkanmu',
    },
    lit: 'Sinergi: {tag} {tier}',
  },
};
