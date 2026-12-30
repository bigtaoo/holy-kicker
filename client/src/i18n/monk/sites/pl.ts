import type { Table } from '../../index';
import type { monkSitesEn } from './en';

// Holy Kicker's wayside sites and curse steles in Polish: the same keys as monk/sites/en.ts.
export const monkSitesPl: Table<typeof monkSitesEn> = {
  site: {
    name: { merchant: 'Wędrowny kupiec', blood: 'Ołtarz krwi', bell: 'Dzwon próby', stele: 'Przeklęta stela' },
    sign: {
      sutra: 'Sutra',
      medicine: 'Lekarstwo',
      coin: 'Moneta',
      elite: 'Łowy na elitę',
      merchant: 'Kupiec',
      blood: 'Ołtarz krwi',
      bell: 'Dzwon próby',
      stele: 'Przeklęta stela',
      mark: 'Nawiedzony dziedziniec',
      hall: 'Sala',
    },
    title: { merchant: 'Wędrowny kupiec', blood: 'Ołtarz krwi', stele: 'Przeklęta stela' },
    near: { merchant: 'W pobliżu czeka kupiec', blood: 'W pobliżu stoi ołtarz krwi', bell: 'W pobliżu wisi dzwon próby',
      stele: 'W pobliżu wyrasta przeklęta stela' },
    ware: {
      tea: { name: 'Lecznicza herbata', desc: 'Leczy {n}% zdrowia' },
      wine: { name: 'Wino kopniaka', desc: 'Napełnia Święty kopniak' },
      reroll: { name: 'Zapasowe losowanie', desc: 'Jedno losowanie kart więcej' },
    },
    price: 'Kosztuje {n} miedzi',
    paid: 'Płacisz miedzią z tej rozgrywki',
    full: 'Masz pełne zdrowie',
    give: { name: 'Oddaj krew', desc: 'Strać {n}% zdrowia', more: 'potem wybierz kartę', moreMany: 'potem wybierz {n} karty' },
    walk: { name: 'Idź dalej', desc: 'Nic nie bierz' },
    curse: {
      iron: { name: 'Żelazne ciało', desc: 'Wrogowie mają {n}% więcej zdrowia' },
      fangs: { name: 'Ostre kły', desc: 'Ciosy ranią cię o {n}% mocniej' },
      swarm: { name: 'Rój', desc: '{n}% więcej wrogów' },
      restless: { name: 'Niespokojni zmarli', desc: 'Wrogowie szybsi o {n}%' },
      wither: { name: 'Uwiąd', desc: 'Twoje leczenie jest o połowę słabsze' },
      marked: { name: 'Naznaczony', desc: 'Elity mają jedną moc więcej' },
    },
    pay: '+{n} miedzi za falę od teraz',
    trial: { fell: 'Pokonaj {n} wrogów', unhit: 'Nie daj się trafić', won: 'Próba zaliczona!', lost: 'Próba nieudana' },
    results: { wayside: 'Po drodze: miedź {n}', curses: 'Klątwy: miedź +{n}' },
  },
};
