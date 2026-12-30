import type { Table } from '../../index';
import type { monkSitesEn } from './en';

// Holy Kicker's wayside sites and curse steles in Vietnamese: the same keys as monk/sites/en.ts.
export const monkSitesVi: Table<typeof monkSitesEn> = {
  site: {
    name: { merchant: 'Thương nhân lang thang', blood: 'Bàn thờ máu', bell: 'Chuông thử thách', stele: 'Bia nguyền rủa' },
    sign: {
      sutra: 'Kinh Phật',
      medicine: 'Thuốc',
      coin: 'Đồng xu',
      elite: 'Săn tinh anh',
      merchant: 'Thương nhân',
      blood: 'Bàn thờ máu',
      bell: 'Chuông thử thách',
      stele: 'Bia nguyền rủa',
      mark: 'Sân ma ám',
      hall: 'Đại điện',
    },
    title: { merchant: 'Thương nhân lang thang', blood: 'Bàn thờ máu', stele: 'Bia nguyền rủa' },
    near: { merchant: 'Có thương nhân chờ gần đây', blood: 'Có bàn thờ máu gần đây', bell: 'Có chuông thử thách gần đây',
      stele: 'Bia nguyền rủa trồi lên gần đây' },
    ware: {
      tea: { name: 'Trà chữa thương', desc: 'Hồi {n}% máu' },
      wine: { name: 'Rượu cú đá', desc: 'Nạp đầy Cú đá thánh' },
      reroll: { name: 'Đổi thêm', desc: 'Thêm một lần đổi thẻ' },
    },
    price: 'Giá {n} đồng',
    paid: 'Trừ vào đồng của lượt này',
    full: 'Máu đang đầy',
    give: { name: 'Hiến máu', desc: 'Mất {n}% máu', more: 'rồi chọn một thẻ', moreMany: 'rồi chọn {n} thẻ' },
    walk: { name: 'Đi tiếp', desc: 'Không lấy gì' },
    curse: {
      iron: { name: 'Da sắt', desc: 'Kẻ địch thêm {n}% máu' },
      fangs: { name: 'Nanh sắc', desc: 'Đòn đánh gây thêm {n}%' },
      swarm: { name: 'Bầy đàn', desc: 'Thêm {n}% kẻ địch' },
      restless: { name: 'Vong hồn bồn chồn', desc: 'Kẻ địch nhanh hơn {n}%' },
      wither: { name: 'Héo úa', desc: 'Hồi máu giảm một nửa' },
      marked: { name: 'Bị đánh dấu', desc: 'Tinh anh có thêm một sức mạnh' },
    },
    pay: '+{n} đồng mỗi đợt từ giờ',
    trial: { fell: 'Hạ {n} kẻ địch', unhit: 'Đừng để trúng đòn', won: 'Thử thách thành công!', lost: 'Thử thách thất bại' },
    results: { wayside: 'Dọc đường: đồng {n}', curses: 'Lời nguyền: đồng +{n}' },
  },
};
