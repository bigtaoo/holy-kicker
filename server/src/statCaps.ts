import balance from '../../client/src/meta/balance.json';

// The most a ranked run's RunConfig.bonus may carry on each stat, from the same balance.json the
// client builds it from (client/src/meta/loadout.ts, challenge.ts challengeBonus), so a replay
// claiming more than any save can reach is refused (resim.ts). What feeds the bonus:
//   gear        every slot's best tier: its main stats at that tier and all its affixes (gear.ts itemStats)
//   training    every node of the line (training.ts trainNode; copper and revives are no engine stats)
//   blessings   every star blessing (unlocks.ts blessingBonus)
//   grit        the most tries' worth, on the first uncleared chapter (loadout.ts gritBonus)
//   novice      a new player's head start, on chapter 1 in normal mode only (loadout.ts noviceBonus)
// A chapter or stage run may carry all five; a challenge or arena run only the first three. The cap is no
// tighter per chapter than that: a player with everything can replay any chapter, and grit belongs
// to whichever chapter is the frontier. No source is negative, so neither is any stat.

/** A stat's most, by name; a stat absent here may not appear above 0. */
export type StatCaps = Readonly<Record<string, number>>;

type Sum = Record<string, number>;

const add = (into: Sum, stat: string, n: number) => {
  into[stat] = (into[stat] ?? 0) + n;
};

const sum = (...parts: Sum[]): Sum => {
  const out: Sum = {};
  for (const p of parts) for (const [stat, n] of Object.entries(p)) add(out, stat, n);
  return out;
};

/** Every slot at its best tier (the relic slot's numbers serve every relic). */
function gearCap(): Sum {
  const out: Sum = {};
  for (const item of Object.values(balance.gear.items) as unknown as { main: Record<string, number[]>; affixes: [string, number][] }[]) {
    let top = 0;
    for (const [stat, perTier] of Object.entries(item.main)) {
      add(out, stat, Math.max(...perTier));
      top = Math.max(top, perTier.length - 1);
    }
    // one affix per tier above the first
    for (const [stat, n] of item.affixes.slice(0, top)) add(out, stat, n);
  }
  return out;
}

/** The whole training line, as training.ts trainNode values each node. */
function trainingCap(): Sum {
  const t = balance.training;
  const out: Sum = {};
  for (let n = 1; n <= t.nodes; n++) {
    if (t.reviveNodes.includes(n)) continue;
    const [stat, base] = t.cycle[(n - 1) % t.cycle.length] as [string, number];
    add(out, stat, base * (1 + Math.floor((n - 1) / t.valueStep)));
  }
  return out;
}

function blessingCap(): Sum {
  const out: Sum = {};
  for (const b of balance.blessings) add(out, b.stat, b.n);
  return out;
}

function gritCap(): Sum {
  const out: Sum = {};
  for (const [stat, n] of Object.entries(balance.grit.bonus)) add(out, stat, n * balance.grit.max);
  return out;
}

/** What a challenge, arena or endless yard run can carry: gear, training and blessings. */
export const CHALLENGE_CAPS: StatCaps = Object.freeze(sum(gearCap(), trainingCap(), blessingCap()));
/** A chapter run past chapter 1 or in hard mode: the challenge's and the grit. */
export const CHAPTER_CAPS: StatCaps = Object.freeze(sum(CHALLENGE_CAPS, gritCap()));
/** Chapter 1 in normal mode: the novice's head start too. */
export const FIRST_CHAPTER_CAPS: StatCaps = Object.freeze(sum(CHAPTER_CAPS, balance.novice.bonus));

/** The caps of a chapter-board run of `chapter` in `hard` mode. */
export function chapterCaps(chapter: number, hard: boolean): StatCaps {
  return chapter === 1 && !hard ? FIRST_CHAPTER_CAPS : CHAPTER_CAPS;
}

/** Whether `stat` at `n` is within `caps`: a whole number from 0 to its cap. */
export function withinCap(caps: StatCaps, stat: string, n: unknown): boolean {
  return typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= (caps[stat] ?? 0);
}

/**
 * A run's level-up card actions as balance.json "cards" sets them (client runSetup.ts cardRulesOf): the only
 * rules a ranked run may carry.
 */
export const CARD_RULES = {
  rerolls: balance.cards.rerolls,
  adRerolls: balance.cards.adRerolls,
  bans: balance.cards.bans,
  skips: balance.cards.skips,
  skipHeal: balance.cards.skipHealPercent,
} as const;
