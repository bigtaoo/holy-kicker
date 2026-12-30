import type { Table } from '../../index';
import type { monkSitesEn } from './en';

// Holy Kicker's wayside sites and curse steles in Indonesian: the same keys as monk/sites/en.ts.
export const monkSitesId: Table<typeof monkSitesEn> = {
  site: {
    name: { merchant: 'Pedagang kelana', blood: 'Altar darah', bell: 'Lonceng ujian', stele: 'Prasasti kutukan' },
    sign: {
      sutra: 'Sutra',
      medicine: 'Obat',
      coin: 'Koin',
      elite: 'Buru Elit',
      merchant: 'Pedagang',
      blood: 'Altar darah',
      bell: 'Lonceng ujian',
      stele: 'Prasasti kutukan',
      mark: 'Halaman angker',
      hall: 'Aula',
    },
    title: { merchant: 'Pedagang kelana', blood: 'Altar darah', stele: 'Prasasti kutukan' },
    near: { merchant: 'Seorang pedagang menunggu di dekat sini', blood: 'Altar darah berdiri di dekat sini',
      bell: 'Lonceng ujian tergantung di dekat sini', stele: 'Prasasti kutukan muncul di dekat sini' },
    ware: {
      tea: { name: 'Teh penyembuh', desc: 'Pulihkan {n}% nyawa' },
      wine: { name: 'Arak tendangan', desc: 'Isi penuh Tendangan Suci' },
      reroll: { name: 'Kocok ulang cadangan', desc: 'Satu kocok ulang kartu lagi' },
    },
    price: 'Harga {n} tembaga',
    paid: 'Dipotong dari tembaga permainan ini',
    full: 'Nyawamu sudah penuh',
    give: { name: 'Beri darah', desc: 'Kehilangan {n}% nyawa', more: 'lalu pilih kartu', moreMany: 'lalu pilih {n} kartu' },
    walk: { name: 'Lewati', desc: 'Tidak ambil apa pun' },
    curse: {
      iron: { name: 'Daging besi', desc: 'Nyawa musuh +{n}%' },
      fangs: { name: 'Taring tajam', desc: 'Serangan melukaimu {n}% lebih' },
      swarm: { name: 'Kawanan', desc: 'Musuh {n}% lebih banyak' },
      restless: { name: 'Arwah gelisah', desc: 'Musuh {n}% lebih cepat' },
      wither: { name: 'Layu', desc: 'Penyembuhanmu jadi separuh' },
      marked: { name: 'Ditandai', desc: 'Elite punya satu kekuatan lagi' },
    },
    pay: '+{n} tembaga per gelombang mulai sekarang',
    trial: { fell: 'Kalahkan {n} musuh', unhit: 'Jangan terkena serangan', won: 'Ujian berhasil!', lost: 'Ujian gagal' },
    results: { wayside: 'Di jalan: tembaga {n}', curses: 'Kutukan: tembaga +{n}' },
  },
};
