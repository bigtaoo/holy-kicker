import { VOW_HASTE } from '../content';
import { curseHeal } from './curses';
import { TICK_RATE } from '../math/fixed';
import type { Mob, Player, SimState } from '../state';
import { BIG_SHARE, lit, sourceSpell, sourceTagged, summonSource, SYNERGY, TAGS } from '../synergy';
import { SRC_KICK } from '../tally';
import { inZen, stat } from './build';

// What the tags' synergies and the engine-65 passives do to a hit (docs/cards.md). combat.ts's damage()
// asks hitPercent for every hit, and the spell systems ask bigShare for what the elite and the boss take.
// Fire's burst lives in combat.ts itself (it deals damage, and this module must not import combat).

/**
 * The percent a hit of the current source deals on top of 100 for p: each lit tag of a spell (II) and
 * Lamp Oil for every spell, Temple Vow and Guardians IV for the summons, Kung Fu IV for the Holy Kick.
 */
export function hitBonus(s: SimState, p: Player): number {
  if (s.credit === SRC_KICK) return lit(p, 'kungfu', 2) ? SYNERGY.kungfuKickPercent : 0;
  const id = sourceSpell(s.credit);
  if (id === null) return 0;
  let bonus = stat(p, 'spell');
  for (const tag of TAGS[id]) if (lit(p, tag, 1)) bonus += SYNERGY.tagPercent;
  if (summonSource(s.credit)) bonus += stat(p, 'summon') + (lit(p, 'guard', 2) ? SYNERGY.guardPercent : 0);
  return bonus;
}

/** `pct` raised by hitBonus. */
export function hitPercent(s: SimState, p: Player, pct: number): number {
  const bonus = hitBonus(s, p);
  return bonus === 0 ? pct : Math.trunc((pct * (100 + bonus)) / 100);
}

/** The share, percent, of a spell hit the elite and the boss take from p's spells of the current source (synergy.ts BIG_SHARE). */
export function bigPercent(s: SimState, p: Player): number {
  let share = BIG_SHARE.base + stat(p, 'big');
  if (sourceTagged(s.credit, 'arms') && lit(p, 'arms', 2)) share = Math.max(share, BIG_SHARE.armsFull);
  return Math.min(BIG_SHARE.cap, share);
}

/** A spell hit's `pct` on target i: whole on a mob, bigPercent of it on the elite and the boss (from index s.mobs.length). */
export function bigShare(s: SimState, p: Player, i: number, pct: number): number {
  return i < s.mobs.length ? pct : Math.trunc((pct * bigPercent(s, p)) / 100);
}

/** Thunder IV: a thunder spell's hit stuns the mob that stands, at most once every SYNERGY.thunderStunEvery. Never an elite or a boss. */
export function thunderStun(s: SimState, p: Player, m: Mob): void {
  if (s.tick < m.shock || !sourceTagged(s.credit, 'thunder') || !lit(p, 'thunder', 2)) return;
  m.stun = Math.max(m.stun, SYNERGY.thunderStun);
  m.shock = s.tick + SYNERGY.thunderStunEvery;
}

/** True when a mob felled now by p bursts in fire (Fire IV: the hit came from a fire spell). */
export function firesBurst(s: SimState, p: Player): boolean {
  return sourceTagged(s.credit, 'fire') && lit(p, 'fire', 2);
}

/** Guardians IV: a mob a summon felled heals p, at most SYNERGY.guardHealCap per mille a second. */
export function guardHeal(s: SimState, p: Player): void {
  if (p.dead || !summonSource(s.credit) || !lit(p, 'guard', 2)) return;
  const sec = Math.trunc(s.tick / TICK_RATE);
  if (p.healSec !== sec) {
    p.healSec = sec;
    p.healGot = 0;
  }
  const give = Math.min(SYNERGY.guardHeal, SYNERGY.guardHealCap - p.healGot);
  if (give <= 0) return;
  p.healGot += give;
  p.hp = Math.min(p.maxHp, p.hp + curseHeal(s, Math.max(1, Math.trunc((p.maxHp * give) / 1000))));
}

/** Light IV: in Zen a light spell's cooldown runs this tick one extra step (SYNERGY.lightZenPercent of the ticks). */
export function zenStep(s: SimState, p: Player, light: boolean): number {
  if (!light || !inZen(p) || !lit(p, 'light', 2)) return 0;
  return (s.tick * SYNERGY.lightZenPercent) % 100 < SYNERGY.lightZenPercent ? 1 : 0;
}

/** Temple Vow: how much quicker, percent, p's summons strike. */
export function vowHaste(p: Player): number {
  const vow = p.passives.find((ps) => ps.id === 'vow');
  return vow ? vow.level * VOW_HASTE : 0;
}
