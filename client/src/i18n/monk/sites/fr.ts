import type { Table } from '../../index';
import type { monkSitesEn } from './en';

// Holy Kicker's wayside sites and curse steles in French: the same keys as monk/sites/en.ts.
export const monkSitesFr: Table<typeof monkSitesEn> = {
  site: {
    name: { merchant: 'Marchand errant', blood: 'Autel de sang', bell: 'Cloche d’épreuve', stele: 'Stèle maudite' },
    sign: {
      sutra: 'Sutra',
      medicine: 'Remède',
      coin: 'Pièce',
      elite: 'Chasse d’élite',
      merchant: 'Marchand',
      blood: 'Autel de sang',
      bell: 'Cloche',
      stele: 'Stèle maudite',
      mark: 'Cour hantée',
      hall: 'La salle',
    },
    title: { merchant: 'Marchand errant', blood: 'Autel de sang', stele: 'Stèle maudite' },
    near: { merchant: 'Un marchand attend tout près', blood: 'Un autel de sang se dresse tout près',
      bell: 'Une cloche d’épreuve pend tout près', stele: 'Une stèle maudite surgit tout près' },
    ware: {
      tea: { name: 'Thé guérisseur', desc: 'Soigne {n}% de ta santé' },
      wine: { name: 'Vin du coup', desc: 'Remplit ton Coup de pied sacré' },
      reroll: { name: 'Relance en plus', desc: 'Une relance de cartes de plus' },
    },
    price: 'Coûte {n} cuivre',
    paid: 'Pris sur le cuivre de cette partie',
    full: 'Ta santé est au maximum',
    give: { name: 'Donner son sang', desc: 'Perds {n}% de ta santé', more: 'puis choisis une carte', moreMany: 'puis choisis {n} cartes' },
    walk: { name: 'Passer', desc: 'Ne rien prendre' },
    curse: {
      iron: { name: 'Chair de fer', desc: 'Ennemis : +{n}% de santé' },
      fangs: { name: 'Crocs acérés', desc: 'Coups reçus : +{n}%' },
      swarm: { name: 'Nuée', desc: '{n}% d’ennemis en plus' },
      restless: { name: 'Morts sans repos', desc: 'Ennemis : +{n}% de vitesse' },
      wither: { name: 'Flétrissure', desc: 'Tes soins sont réduits de moitié' },
      marked: { name: 'Marqué', desc: 'Les élites ont un pouvoir de plus' },
    },
    pay: '+{n} cuivre par vague dès maintenant',
    trial: { fell: 'Vaincs {n} ennemis', unhit: 'Ne prends aucun coup', won: 'Épreuve réussie !', lost: 'Épreuve ratée' },
    results: { wayside: 'En chemin : cuivre {n}', curses: 'Malédictions : cuivre +{n}' },
  },
};
