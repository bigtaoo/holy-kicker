import type { Table } from '../../index';
import type { monkSynergyEn } from './en';

// The tags and their synergies (docs/cards.md): a top-level key of its own, spread into the theme table.
export const monkSynergyTh: Table<typeof monkSynergyEn> = {
  synergy: {
    title: 'ซินเนอร์จี',
    hint: 'สะสมการ์ดสัญลักษณ์เดียวกัน {a} หรือ {b} ใบเพื่อรับโบนัส',
    tag: {
      fire: 'ไฟ',
      thunder: 'สายฟ้า',
      light: 'พุทธรัศมี',
      arms: 'อาวุธวิเศษ',
      kungfu: 'กังฟู',
      guard: 'ผู้พิทักษ์',
    },
    two: 'คาถา{tag} +{n}%',
    four: {
      fire: 'ศัตรูที่ล้มด้วยไฟจะลุกเป็นไฟ',
      thunder: 'สายฟ้าทำให้ศัตรูตัวเล็กมึน {s}วิ',
      light: 'เมื่อยืนนิ่ง คาถาพุทธรัศมีชาร์จเร็วขึ้น {n}%',
      arms: 'อาวุธวิเศษตีอีลีทและบอสเต็มแรง',
      kungfu: 'ลูกเตะศักดิ์สิทธิ์ชาร์จเร็วขึ้น {n}% แรงขึ้น {m}%',
      guard: 'ผู้ถูกอัญเชิญ +{n}% ความเสียหาย ฆ่าแล้วฟื้นเลือด',
    },
    lit: 'ซินเนอร์จี: {tag} {tier}',
  },
};
