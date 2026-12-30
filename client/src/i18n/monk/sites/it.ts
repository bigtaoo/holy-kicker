import type { Table } from '../../index';
import type { monkSitesEn } from './en';

// Holy Kicker's wayside sites and curse steles in Italian: the same keys as monk/sites/en.ts.
export const monkSitesIt: Table<typeof monkSitesEn> = {
  site: {
    name: { merchant: 'Mercante errante', blood: 'Altare di sangue', bell: 'Campana della prova', stele: 'Stele maledetta' },
    sign: {
      sutra: 'Sutra',
      medicine: 'Medicina',
      coin: 'Moneta',
      elite: 'Caccia all’élite',
      merchant: 'Mercante',
      blood: 'Altare di sangue',
      bell: 'Campana',
      stele: 'Stele maledetta',
      mark: 'Corte stregata',
      hall: 'La sala',
    },
    title: { merchant: 'Mercante errante', blood: 'Altare di sangue', stele: 'Stele maledetta' },
    near: { merchant: 'Un mercante aspetta qui vicino', blood: 'Un altare di sangue si erge qui vicino',
      bell: 'Una campana della prova pende qui vicino', stele: 'Una stele maledetta sorge qui vicino' },
    ware: {
      tea: { name: 'Tè curativo', desc: 'Cura il {n}% della salute' },
      wine: { name: 'Vino del calcio', desc: 'Riempie il tuo Calcio sacro' },
      reroll: { name: 'Cambio extra', desc: 'Un cambio carte in più' },
    },
    price: 'Costa {n} rame',
    paid: 'Scalato dal rame di questa partita',
    full: 'La tua salute è al massimo',
    give: { name: 'Dona sangue', desc: 'Perdi il {n}% della salute', more: 'poi scegli una carta', moreMany: 'poi scegli {n} carte' },
    walk: { name: 'Prosegui', desc: 'Non prendere nulla' },
    curse: {
      iron: { name: 'Carne di ferro', desc: 'Nemici con il {n}% di salute in più' },
      fangs: { name: 'Zanne aguzze', desc: 'I colpi ti feriscono del {n}% in più' },
      swarm: { name: 'Sciame', desc: '{n}% di nemici in più' },
      restless: { name: 'Morti inquieti', desc: 'Nemici più veloci del {n}%' },
      wither: { name: 'Avvizzimento', desc: 'Le tue cure sono dimezzate' },
      marked: { name: 'Marchiato', desc: 'Le élite hanno un potere in più' },
    },
    pay: '+{n} rame a ondata da ora',
    trial: { fell: 'Sconfiggi {n} nemici', unhit: 'Non farti colpire', won: 'Prova superata!', lost: 'Prova fallita' },
    results: { wayside: 'Per strada: rame {n}', curses: 'Maledizioni: rame +{n}' },
  },
};
