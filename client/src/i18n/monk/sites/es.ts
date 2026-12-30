import type { Table } from '../../index';
import type { monkSitesEn } from './en';

// Holy Kicker's wayside sites and curse steles in Spanish: the same keys as monk/sites/en.ts.
export const monkSitesEs: Table<typeof monkSitesEn> = {
  site: {
    name: { merchant: 'Mercader errante', blood: 'Altar de sangre', bell: 'Campana de prueba', stele: 'Estela maldita' },
    sign: {
      sutra: 'Sutra',
      medicine: 'Medicina',
      coin: 'Moneda',
      elite: 'Caza de élite',
      merchant: 'Mercader',
      blood: 'Altar de sangre',
      bell: 'Campana',
      stele: 'Estela maldita',
      mark: 'Patio embrujado',
      hall: 'La sala',
    },
    title: { merchant: 'Mercader errante', blood: 'Altar de sangre', stele: 'Estela maldita' },
    near: { merchant: 'Un mercader espera cerca', blood: 'Un altar de sangre se alza cerca', bell: 'Una campana de prueba cuelga cerca',
      stele: 'Una estela maldita surge cerca' },
    ware: {
      tea: { name: 'Té curativo', desc: 'Cura el {n}% de tu salud' },
      wine: { name: 'Vino de patada', desc: 'Llena tu Patada sagrada' },
      reroll: { name: 'Cambio extra', desc: 'Un cambio de cartas más' },
    },
    price: 'Cuesta {n} cobre',
    paid: 'Se descuenta del cobre de esta partida',
    full: 'Tu salud está al máximo',
    give: { name: 'Dar sangre', desc: 'Pierde el {n}% de tu salud', more: 'y elige una carta', moreMany: 'y elige {n} cartas' },
    walk: { name: 'Seguir', desc: 'No tomar nada' },
    curse: {
      iron: { name: 'Carne de hierro', desc: 'Enemigos con {n}% más salud' },
      fangs: { name: 'Colmillos', desc: 'Los golpes te dañan un {n}% más' },
      swarm: { name: 'Enjambre', desc: '{n}% más enemigos' },
      restless: { name: 'Muertos inquietos', desc: 'Enemigos un {n}% más rápidos' },
      wither: { name: 'Marchitez', desc: 'Tu curación se reduce a la mitad' },
      marked: { name: 'Marcado', desc: 'Las élites tienen un poder más' },
    },
    pay: '+{n} cobre por oleada desde ahora',
    trial: { fell: 'Derrota a {n} enemigos', unhit: 'No recibas golpes', won: '¡Prueba superada!', lost: 'Prueba fallida' },
    results: { wayside: 'Camino: cobre {n}', curses: 'Maldiciones: cobre +{n}' },
  },
};
