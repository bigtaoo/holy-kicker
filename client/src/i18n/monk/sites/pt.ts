import type { Table } from '../../index';
import type { monkSitesEn } from './en';

// Holy Kicker's wayside sites and curse steles in Portuguese: the same keys as monk/sites/en.ts.
export const monkSitesPt: Table<typeof monkSitesEn> = {
  site: {
    name: { merchant: 'Mercador errante', blood: 'Altar de sangue', bell: 'Sino da prova', stele: 'Estela amaldiçoada' },
    sign: {
      sutra: 'Sutra',
      medicine: 'Remédio',
      coin: 'Moeda',
      elite: 'Caça à elite',
      merchant: 'Mercador',
      blood: 'Altar de sangue',
      bell: 'Sino da prova',
      stele: 'Estela maldita',
      mark: 'Pátio assombrado',
      hall: 'O salão',
    },
    title: { merchant: 'Mercador errante', blood: 'Altar de sangue', stele: 'Estela amaldiçoada' },
    near: { merchant: 'Um mercador espera por perto', blood: 'Um altar de sangue ergue-se por perto',
      bell: 'Um sino da prova pende por perto', stele: 'Uma estela amaldiçoada surge por perto' },
    ware: {
      tea: { name: 'Chá curativo', desc: 'Cura {n}% da sua vida' },
      wine: { name: 'Vinho do chute', desc: 'Enche o seu Chute sagrado' },
      reroll: { name: 'Troca extra', desc: 'Mais uma troca de cartas' },
    },
    price: 'Custa {n} cobre',
    paid: 'Sai do cobre desta partida',
    full: 'Sua vida está cheia',
    give: { name: 'Dar sangue', desc: 'Perca {n}% da sua vida', more: 'e escolha uma carta', moreMany: 'e escolha {n} cartas' },
    walk: { name: 'Seguir', desc: 'Não levar nada' },
    curse: {
      iron: { name: 'Carne de ferro', desc: 'Inimigos com {n}% mais vida' },
      fangs: { name: 'Presas afiadas', desc: 'Golpes ferem você {n}% mais' },
      swarm: { name: 'Enxame', desc: '{n}% mais inimigos' },
      restless: { name: 'Mortos inquietos', desc: 'Inimigos {n}% mais rápidos' },
      wither: { name: 'Definhar', desc: 'Sua cura cai pela metade' },
      marked: { name: 'Marcado', desc: 'Elites têm um poder a mais' },
    },
    pay: '+{n} cobre por onda a partir de agora',
    trial: { fell: 'Derrote {n} inimigos', unhit: 'Não leve golpes', won: 'Prova vencida!', lost: 'Prova perdida' },
    results: { wayside: 'Caminho: cobre {n}', curses: 'Maldições: cobre +{n}' },
  },
};
