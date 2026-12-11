import type { Table } from '../../index';
import type { monkSynergyEn } from './en';

// The tags and their synergies (docs/cards.md): a top-level key of its own, spread into the theme table.
export const monkSynergyVi: Table<typeof monkSynergyEn> = {
  synergy: {
    title: 'Cộng Hưởng',
    hint: 'Gom {a} hoặc {b} thẻ cùng dấu để nhận thưởng',
    tag: {
      fire: 'Lửa',
      thunder: 'Sấm',
      light: 'Phật Quang',
      arms: 'Pháp Khí',
      kungfu: 'Võ Công',
      guard: 'Hộ Pháp',
    },
    two: 'Phép {tag} +{n}%',
    four: {
      fire: 'Địch bị lửa hạ sẽ bùng cháy',
      thunder: 'Sấm làm choáng địch nhỏ {s}s',
      light: 'Khi đứng yên, phép Phật Quang hồi nhanh hơn {n}%',
      arms: 'Pháp khí đánh tinh anh và trùm đủ sát thương',
      kungfu: 'Cú đá thánh nạp nhanh hơn {n}%, mạnh hơn {m}%',
      guard: 'Triệu hồi +{n}% sát thương; hạ địch hồi máu cho bạn',
    },
    lit: 'Cộng hưởng: {tag} {tier}',
  },
};
