import type { Table } from '../../index';
import type { monkSitesEn } from './en';

// Holy Kicker's wayside sites and curse steles in Russian: the same keys as monk/sites/en.ts.
export const monkSitesRu: Table<typeof monkSitesEn> = {
  site: {
    name: { merchant: 'Странствующий торговец', blood: 'Алтарь крови', bell: 'Колокол испытания', stele: 'Проклятая стела' },
    sign: {
      sutra: 'Сутра',
      medicine: 'Лекарство',
      coin: 'Монета',
      elite: 'Охота на элиту',
      merchant: 'Торговец',
      blood: 'Алтарь крови',
      bell: 'Колокол',
      stele: 'Проклятая стела',
      mark: 'Проклятый двор',
      hall: 'Зал',
    },
    title: { merchant: 'Странствующий торговец', blood: 'Алтарь крови', stele: 'Проклятая стела' },
    near: { merchant: 'Рядом ждёт торговец', blood: 'Рядом стоит алтарь крови', bell: 'Рядом висит колокол испытания',
      stele: 'Рядом встаёт проклятая стела' },
    ware: {
      tea: { name: 'Целебный чай', desc: 'Лечит {n}% здоровья' },
      wine: { name: 'Вино пинка', desc: 'Заполняет Святой пинок' },
      reroll: { name: 'Запасная замена', desc: 'Ещё одна замена карт' },
    },
    price: 'Стоит {n} меди',
    paid: 'Вычтется из меди за этот забег',
    full: 'Здоровье уже полное',
    give: { name: 'Отдать кровь', desc: 'Потеряй {n}% здоровья', more: 'и выбери карту', moreMany: 'и выбери {n} карты' },
    walk: { name: 'Пройти мимо', desc: 'Ничего не брать' },
    curse: {
      iron: { name: 'Железная плоть', desc: 'У врагов на {n}% больше здоровья' },
      fangs: { name: 'Острые клыки', desc: 'Удары по тебе сильнее на {n}%' },
      swarm: { name: 'Рой', desc: 'Врагов на {n}% больше' },
      restless: { name: 'Беспокойные мёртвые', desc: 'Враги быстрее на {n}%' },
      wither: { name: 'Увядание', desc: 'Твоё лечение вдвое слабее' },
      marked: { name: 'Метка', desc: 'У элиты на одну силу больше' },
    },
    pay: '+{n} меди за волну отныне',
    trial: { fell: 'Победи {n} врагов', unhit: 'Не пропусти удар', won: 'Испытание пройдено!', lost: 'Испытание провалено' },
    results: { wayside: 'В пути: медь {n}', curses: 'Проклятия: медь +{n}' },
  },
};
