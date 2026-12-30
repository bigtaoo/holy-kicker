// Holy Kicker's wayside sites and curse steles (engine 67, docs/run-variety.md) in English, the
// source of monk/sites/*.ts and corgi/sites.ts: spread into the theme table under `site`.
export const monkSitesEn = {
  site: {
    name: { merchant: 'Wandering Merchant', blood: 'Blood Altar', bell: 'Trial Bell', stele: 'Curse Stele' },
    /** Over a yard's door (docs/yard-design.md "Doors"), short: what waits behind it. */
    sign: {
      sutra: 'Sutra',
      medicine: 'Medicine',
      coin: 'Coin',
      elite: 'Elite Hunt',
      merchant: 'Merchant',
      blood: 'Blood Altar',
      bell: 'Trial Bell',
      stele: 'Curse Stele',
      mark: 'Haunted Yard',
      hall: 'The Hall',
    },
    /** The offer's title over a site's cards. */
    title: { merchant: 'Wandering merchant', blood: 'Blood altar', stele: 'Curse stele' },
    /** Said when one appears. */
    near: {
      merchant: 'A merchant waits nearby',
      blood: 'A blood altar stands nearby',
      bell: 'A trial bell hangs nearby',
      stele: 'A curse stele rises nearby',
    },
    ware: {
      tea: { name: 'Healing Tea', desc: 'Heal {n}% of your health' },
      wine: { name: 'Kick Wine', desc: 'Fill your Holy Kick' },
      reroll: { name: 'Spare Reroll', desc: 'One more card reroll' },
    },
    price: 'Costs {n} copper',
    /** Under the merchant's title: the wares are settled with the run's pay, not out of the purse. */
    paid: "Paid from this run's copper",
    /** On the tea, for a hero it would not heal. */
    full: 'You are at full health',
    give: { name: 'Give Blood', desc: 'Lose {n}% of your health', more: 'then pick a card', moreMany: 'then pick {n} cards' },
    walk: { name: 'Walk On', desc: 'Take nothing' },
    curse: {
      iron: { name: 'Iron Flesh', desc: 'Enemies have {n}% more health' },
      fangs: { name: 'Sharp Fangs', desc: 'Blows hurt you {n}% more' },
      swarm: { name: 'Swarm', desc: '{n}% more enemies' },
      restless: { name: 'Restless Dead', desc: 'Enemies move {n}% faster' },
      wither: { name: 'Withering', desc: 'Your healing is halved' },
      marked: { name: 'Marked', desc: 'Elites carry one more power' },
    },
    pay: '+{n} copper a wave from now on',
    trial: {
      fell: 'Defeat {n} enemies',
      unhit: 'Take no hit',
      won: 'Trial won!',
      lost: 'Trial failed',
    },
    results: { wayside: 'Wayside: copper {n}', curses: 'Curses: copper +{n}' },
  },
};
