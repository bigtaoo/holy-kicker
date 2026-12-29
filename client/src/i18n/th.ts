import type { en } from './en';
import type { Table } from './index';
import { runTh } from './run/th';
import { metaTh } from './meta/th';
import { optionsTh } from './options/th';

// Thai.
export const th: Table<typeof en> = {
  lang: { name: 'ไทย' },
  boot: {
    healthAdvice: 'ปฏิเสธเกมที่เป็นอันตรายและเกมละเมิดลิขสิทธิ์\nปกป้องตัวเองและระวังการหลอกลวง\nเล่นแต่พอดี การเล่นมากเกินไปทำร้ายสุขภาพ\nจัดเวลาให้ดี และใช้ชีวิตอย่างมีสุขภาพดี',
  },
  gate: {
    stop: 'เกมเวอร์ชันนี้มีปัญหา\nกลับมาใหม่อีกสักพักนะ',
    reload: 'เกมมีเวอร์ชันใหม่แล้ว',
    reloadNow: 'โหลดใหม่',
  },
  common: {
    continue: 'ไปต่อ',
    back: 'กลับ',
    listSep: ', ',
    locked: 'ล็อกอยู่',
    keyEnter: 'Enter',
    keyEsc: 'Esc',
    rotate: 'กรุณาหมุนโทรศัพท์เป็นแนวตั้ง',
  },
  lobby: {
    clearFor: 'ผ่านเพื่อปลดล็อก: {list}',
    nextBlessing: '★ {have}/{need}: {stats} ทุกรอบ',
    level: 'Lv.{level}',
    play: 'เล่น',
    best: 'ดีที่สุด: เวฟ {wave}',
    notPlayed: 'ยังไม่เคยเล่น',
    cleared: 'ผ่านแล้ว',
    grit: 'ใจสู้ ×{n}: ATK +{attack}%, HP +{hp}%',
    normal: 'ปกติ',
    hard: 'ยาก',
    hardTitle: 'ยาก {n}: {name}',
    starRule: 'ผ่าน · ไม่ฟื้นคืนชีพ · พลังชีวิต {n}%+',
    stageLocked: 'ผ่าน {stage} ก่อน',
    trialStages: 'ด่านที่ผ่านในซีซันนี้: {n}/{total}',
  },
  arena: {
    title: 'สนามประลอง',
    about: 'คลื่นศัตรูไม่รู้จบในกำแพง ศัตรูบุกเข้ามาทางประตู และฟื้นคืนชีพไม่ได้',
    best: 'ดีที่สุด: คลื่น {wave} · {time}',
    perMinute: '+{n} ต่อนาทีที่รอด',
    wave: 'สนามประลอง · คลื่น {wave}',
    survived: 'รอดได้ {time}',
  },
  monk: {
    playing: 'กำลังเล่น',
    joined: '{name} มาร่วมทีมแล้ว!',
    kicker: { stats: 'โอกาสคริ +{crit}%, ฟื้นฟู {regen}% พลังชีวิต/วิ' },
    fat: { stats: 'พลังชีวิต +{hp}%, ความเร็ว −{speed}%' },
    novice: { stats: 'ความเร็ว +{speed}%, XP +{xp}%' },
    own: 'การ์ดเฉพาะ: {name} — {desc}',
    cardOnly: 'เฉพาะ{monk}',
    codexOnly: '{name} ({monk})',
  },
  tab: {
    shop: 'ร้านค้า',
    gear: 'อุปกรณ์',
    play: 'เล่น',
    codex: 'สารานุกรม',
    unlockLevel: 'ปลดล็อกที่ Lv.{level}',
    unlockFirstRun: 'ปลดล็อกหลังเล่นรอบแรก',
  },
  ...runTh,
  ...metaTh,
  ...optionsTh,
};
