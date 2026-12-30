import type { Table } from '../../index';
import type { monkSitesEn } from './en';

// Holy Kicker's wayside sites and curse steles in Turkish: the same keys as monk/sites/en.ts.
export const monkSitesTr: Table<typeof monkSitesEn> = {
  site: {
    name: { merchant: 'Gezgin tüccar', blood: 'Kan sunağı', bell: 'Sınav çanı', stele: 'Lanet taşı' },
    sign: {
      sutra: 'Sutra',
      medicine: 'İlaç',
      coin: 'Sikke',
      elite: 'Seçkin Avı',
      merchant: 'Tüccar',
      blood: 'Kan sunağı',
      bell: 'Sınav çanı',
      stele: 'Lanet taşı',
      mark: 'Perili avlu',
      hall: 'Salon',
    },
    title: { merchant: 'Gezgin tüccar', blood: 'Kan sunağı', stele: 'Lanet taşı' },
    near: { merchant: 'Yakında bir tüccar bekliyor', blood: 'Yakında bir kan sunağı var', bell: 'Yakında bir sınav çanı asılı',
      stele: 'Yakında bir lanet taşı yükseldi' },
    ware: {
      tea: { name: 'Şifalı çay', desc: 'Canının %{n} kadarını iyileştirir' },
      wine: { name: 'Tekme şarabı', desc: 'Kutsal Tekmeni doldurur' },
      reroll: { name: 'Yedek yenileme', desc: 'Bir kart yenilemesi daha' },
    },
    price: '{n} bakır',
    paid: 'Bu turun bakırından düşülür',
    full: 'Canın zaten dolu',
    give: { name: 'Kan ver', desc: 'Canının %{n} kadarını kaybet', more: 'sonra bir kart seç', moreMany: 'sonra {n} kart seç' },
    walk: { name: 'Devam et', desc: 'Hiçbir şey alma' },
    curse: {
      iron: { name: 'Demir et', desc: 'Düşmanların canı %{n} fazla' },
      fangs: { name: 'Keskin dişler', desc: 'Aldığın darbeler %{n} fazla' },
      swarm: { name: 'Sürü', desc: '%{n} daha fazla düşman' },
      restless: { name: 'Huzursuz ölüler', desc: 'Düşmanlar %{n} daha hızlı' },
      wither: { name: 'Solgunluk', desc: 'İyileşmen yarıya iner' },
      marked: { name: 'Damgalı', desc: 'Elitlerin bir gücü daha olur' },
    },
    pay: 'Bundan sonra dalga başına +{n} bakır',
    trial: { fell: '{n} düşman yen', unhit: 'Hiç darbe alma', won: 'Sınav kazanıldı!', lost: 'Sınav kaybedildi' },
    results: { wayside: 'Yolda: bakır {n}', curses: 'Lanetler: bakır +{n}' },
  },
};
