import type { Table } from '../../index';
import type { monkSitesEn } from './en';

// Holy Kicker's wayside sites and curse steles in Thai: the same keys as monk/sites/en.ts.
export const monkSitesTh: Table<typeof monkSitesEn> = {
  site: {
    name: { merchant: 'พ่อค้าเร่', blood: 'แท่นบูชาเลือด', bell: 'ระฆังทดสอบ', stele: 'ศิลาคำสาป' },
    sign: {
      sutra: 'พระสูตร',
      medicine: 'ยา',
      coin: 'เหรียญ',
      elite: 'ล่าอีลีท',
      merchant: 'พ่อค้า',
      blood: 'แท่นบูชาเลือด',
      bell: 'ระฆังทดสอบ',
      stele: 'ศิลาคำสาป',
      mark: 'ลานผีสิง',
      hall: 'โถงใหญ่',
    },
    title: { merchant: 'พ่อค้าเร่', blood: 'แท่นบูชาเลือด', stele: 'ศิลาคำสาป' },
    near: { merchant: 'มีพ่อค้ารออยู่ใกล้ๆ', blood: 'มีแท่นบูชาเลือดอยู่ใกล้ๆ', bell: 'มีระฆังทดสอบแขวนอยู่ใกล้ๆ', stele: 'ศิลาคำสาปผุดขึ้นใกล้ๆ' },
    ware: {
      tea: { name: 'ชาสมาน', desc: 'ฟื้นพลังชีวิต {n}%' },
      wine: { name: 'สุราลูกเตะ', desc: 'ลูกเตะศักดิ์สิทธิ์เต็มทันที' },
      reroll: { name: 'สุ่มใหม่สำรอง', desc: 'สุ่มการ์ดใหม่เพิ่ม 1 ครั้ง' },
    },
    price: 'ราคา {n} ทองแดง',
    paid: 'หักจากทองแดงของรอบนี้',
    full: 'พลังชีวิตเต็มแล้ว',
    give: { name: 'ถวายเลือด', desc: 'เสียพลังชีวิต {n}%', more: 'แล้วเลือกการ์ด', moreMany: 'แล้วเลือกการ์ด {n} ใบ' },
    walk: { name: 'เดินผ่าน', desc: 'ไม่รับอะไร' },
    curse: {
      iron: { name: 'เนื้อเหล็ก', desc: 'ศัตรูพลังชีวิต +{n}%' },
      fangs: { name: 'เขี้ยวคม', desc: 'โดนตีแรงขึ้น {n}%' },
      swarm: { name: 'ฝูงชน', desc: 'ศัตรูเพิ่ม {n}%' },
      restless: { name: 'วิญญาณกระสับกระส่าย', desc: 'ศัตรูเร็วขึ้น {n}%' },
      wither: { name: 'เหี่ยวเฉา', desc: 'การฟื้นฟูลดครึ่งหนึ่ง' },
      marked: { name: 'ตราประทับ', desc: 'ศัตรูชั้นยอดมีพลังเพิ่มหนึ่งอย่าง' },
    },
    pay: 'ต่อจากนี้ +{n} ทองแดงทุกระลอก',
    trial: { fell: 'ปราบศัตรู {n} ตัว', unhit: 'อย่าโดนโจมตี', won: 'ผ่านการทดสอบ!', lost: 'ไม่ผ่านการทดสอบ' },
    results: { wayside: 'ระหว่างทาง: ทองแดง {n}', curses: 'คำสาป: ทองแดง +{n}' },
  },
};
