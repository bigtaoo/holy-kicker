import type { Table } from '../../index';
import type { monkSitesEn } from './en';

// Holy Kicker's wayside sites and curse steles in German: the same keys as monk/sites/en.ts.
export const monkSitesDe: Table<typeof monkSitesEn> = {
  site: {
    name: { merchant: 'Wanderhändler', blood: 'Blutaltar', bell: 'Prüfungsglocke', stele: 'Fluchstele' },
    sign: {
      sutra: 'Sutra',
      medicine: 'Medizin',
      coin: 'Münze',
      elite: 'Elitejagd',
      merchant: 'Händler',
      blood: 'Blutaltar',
      bell: 'Prüfungsglocke',
      stele: 'Fluchstele',
      mark: 'Spukhof',
      hall: 'Die Halle',
    },
    title: { merchant: 'Wanderhändler', blood: 'Blutaltar', stele: 'Fluchstele' },
    near: { merchant: 'Ein Händler wartet in der Nähe', blood: 'Ein Blutaltar steht in der Nähe',
      bell: 'Eine Prüfungsglocke hängt in der Nähe', stele: 'Eine Fluchstele erhebt sich' },
    ware: {
      tea: { name: 'Heiltee', desc: 'Heilt {n}% deiner Gesundheit' },
      wine: { name: 'Trittwein', desc: 'Füllt deinen Heiligen Tritt' },
      reroll: { name: 'Extra-Neuwurf', desc: 'Ein Karten-Neuwurf mehr' },
    },
    price: 'Kostet {n} Kupfer',
    paid: 'Bezahlt vom Kupfer dieses Laufs',
    full: 'Deine Gesundheit ist voll',
    give: { name: 'Blut geben', desc: 'Verliere {n}% Gesundheit', more: 'dann wähle eine Karte', moreMany: 'dann wähle {n} Karten' },
    walk: { name: 'Weitergehen', desc: 'Nichts nehmen' },
    curse: {
      iron: { name: 'Eisenhaut', desc: 'Gegner haben {n}% mehr Leben' },
      fangs: { name: 'Scharfe Zähne', desc: 'Treffer schaden dir {n}% mehr' },
      swarm: { name: 'Schwarm', desc: '{n}% mehr Gegner' },
      restless: { name: 'Ruhelose Tote', desc: 'Gegner sind {n}% schneller' },
      wither: { name: 'Welken', desc: 'Deine Heilung ist halbiert' },
      marked: { name: 'Gezeichnet', desc: 'Elite haben eine Kraft mehr' },
    },
    pay: '+{n} Kupfer pro Welle ab jetzt',
    trial: { fell: 'Besiege {n} Gegner', unhit: 'Nimm keinen Treffer', won: 'Prüfung bestanden!', lost: 'Prüfung verloren' },
    results: { wayside: 'Wegrand: Kupfer {n}', curses: 'Flüche: Kupfer +{n}' },
  },
};
