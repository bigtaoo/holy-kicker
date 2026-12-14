import { DROPS, HERO, SHRINE, ZEN, type RunConfig } from '../config';
import { curseHeal } from './curses';
import { BEADS_AWAKENED, BEADS_LEVELS, BOWL_AWAKENED, BOWL_LEVELS, EVOLVE_PAIR, FIRST_RUN_DEALS, FIRST_RUN_PICK, FISH_AWAKENED, FISH_LEVELS,
  MAX_LEVEL, MONK_LEAN, RELIC_AWAKENED, RELIC_IDS, SPELL_EVOLVED, STAFF_AWAKENED, STAFF_LEVELS, MAX_PASSIVES, MAX_SPELLS, OFFER_SIZE,
  NEW_CARDS, OPENING_DEAL, PAIR_DEAL, PASSIVE_IDS, PASSIVES, RELIC_LEVELS, SHRINE_IDS, SPELL_CAST, SPELL_IDS, SPELL_LEVELS, SUTRA_IDS,
  xpToNext, type BeadsRing, type Card, type PassiveId, type RelicId, type SpellId, type SpellLevel, type Stat,
  type SutraId } from '../content';
import type { SimEvent } from '../events';
import { BALL_FORMS, BEADS_FORMS, BOWL_FORMS, FISH_FORMS, formFlag, formRow, STAFF_FORMS, type FormFlag } from '../forms';
import { pullGems } from './drops';
import { cardMonk, dealtTo, passiveSlots } from '../monkCards';
import { inscribed, inscribedRow, inscriptionOf, INSCRIPTION } from '../inscriptions';
import { TICK_RATE } from '../math/fixed';
import type { Player, SimState, SpellSlot } from '../state';

// The hero's build in a run (docs/content.md "Build in a run"). Experience fills levels; each
// level-up deals OFFER_SIZE cards from what can still grow (the relic, owned spells and
// passives below max level, new ones while a slot is free) and the sim stands still until
// the player picks one. An evolution that is ready (docs/content.md) is always dealt first,
// so the player sees it on the very next level-up. Passives are a modifier stack: a stat is the sum of its passives'
// levels times their per-level value, read where it applies. Only chapters level up; the
// sandbox just counts experience.

/** Regen is counted in 1 / REGEN_UNIT health points. */
const REGEN_UNIT = 1000 * TICK_RATE;

export function stat(p: Player, which: Stat): number {
  let v = p.bonus[which] ?? 0;
  for (const slot of p.passives) {
    const def = PASSIVES[slot.id];
    if (def.stat === which) v += def.perLevel * slot.level;
    if (def.also?.stat === which) v += def.also.perLevel * slot.level;
  }
  return v;
}

/** Experience for the player, grown by the xp stat; the fraction left over carries to the next gain. */
export function gainXp(p: Player, value: number): void {
  p.xpPart += value * (100 + stat(p, 'xp'));
  const whole = Math.trunc(p.xpPart / 100);
  p.xpPart -= whole * 100;
  p.xp += whole;
}

/** The radius in which resting gems fly to the player. */
export function magnetOf(p: Player): number {
  return Math.trunc((DROPS.magnet * (100 + stat(p, 'magnet'))) / 100);
}

/** A spell's lifetime grown by the duration stat. */
export function lasting(p: Player, life: number): number {
  return Math.trunc((life * (100 + stat(p, 'duration'))) / 100);
}

/** Max health with the stat stack applied. */
export function maxHpOf(p: Player): number {
  return Math.trunc((HERO.hp * (100 + stat(p, 'maxHp'))) / 100);
}

/** The cuju's numbers at the player's relic level (also read for a staff's level-ups). */
/** Stood still long enough for Zen (config.ts ZEN). */
export function inZen(p: Player): boolean {
  return p.still >= ZEN.enter;
}

/** A relic attack's damage percent `pct`, charged up when it starts in Zen. */
export function relicPct(p: Player, pct: number): number {
  return inZen(p) ? Math.trunc((pct * ZEN.damage) / 100) : pct;
}

export function relicLevel(p: Player) {
  return p.form ? formRow(BALL_FORMS[p.form - 1], p.relic, p.awakened) : p.awakened ? RELIC_AWAKENED : RELIC_LEVELS[p.relic - 1];
}

export function staffLevel(p: Player) {
  return p.form ? formRow(STAFF_FORMS[p.form - 1], p.relic, p.awakened) : p.awakened ? STAFF_AWAKENED : STAFF_LEVELS[p.relic - 1];
}

export function fishLevel(p: Player) {
  return p.form ? formRow(FISH_FORMS[p.form - 1], p.relic, p.awakened) : p.awakened ? FISH_AWAKENED : FISH_LEVELS[p.relic - 1];
}

/** The prayer beads' rings: one per level row, two awakened. */
export function beadsRings(p: Player): readonly BeadsRing[] {
  if (p.form) return formRow(BEADS_FORMS[p.form - 1], p.relic, p.awakened);
  return p.awakened ? BEADS_AWAKENED : [BEADS_LEVELS[p.relic - 1]];
}

export function bowlLevel(p: Player) {
  return p.form ? formRow(BOWL_FORMS[p.form - 1], p.relic, p.awakened) : p.awakened ? BOWL_AWAKENED : BOWL_LEVELS[p.relic - 1];
}

/** The player's relic form's behaviour flag (forms.ts), null for the base relic. */
export function flagOf(p: Player): FormFlag | null {
  return formFlag(p.relicId, p.form);
}

/** Ticks between two attacks of the player's relic (the beads never stop, so never asked). */
export function relicCooldown(p: Player): number {
  if (p.relicId === 'staff') return staffLevel(p).cooldown;
  if (p.relicId === 'fish') return fishLevel(p).cooldown;
  if (p.relicId === 'bowl') return bowlLevel(p).cooldown;
  return relicLevel(p).cooldown;
}

/** The numbers a spell slot casts with: its level's row, or the evolved one. */
export function slotStats(slot: SpellSlot): SpellLevel {
  const l = slot.evolved ? SPELL_EVOLVED[slot.id] : spellLevel(slot.id, slot.level);
  return slot.ins ? inscribedRow(slot.id, l) : l;
}

/** Whether run config `c` carries the inscription of spell or passive `id`. */
function takesInscription(c: RunConfig, id: SpellId | PassiveId): boolean {
  const ins = inscriptionOf(id);
  return ins !== null && (c.inscriptions ?? []).includes(ins);
}

function hasPassive(p: Player, id: PassiveId): boolean {
  return p.passives.some((ps) => ps.id === id);
}

/** Evolutions (and the awakening) that are ready: maxed, paired passive owned, not yet taken. */
export function evolutions(p: Player): Card[] {
  const ready: Card[] = [];
  if (p.relic === MAX_LEVEL && !p.awakened && hasPassive(p, EVOLVE_PAIR[p.relicId])) ready.push({ kind: 'evolve', id: p.relicId });
  for (const sp of p.spells) {
    if (sp.level === MAX_LEVEL && !sp.evolved && hasPassive(p, EVOLVE_PAIR[sp.id])) ready.push({ kind: 'evolve', id: sp.id });
  }
  return ready;
}

/** Spells and passives behind a sutra stay out of the pool until the run has it; engine 65's never come on a first run. */
function offered(id: string, sutras: readonly SutraId[], first = false): boolean {
  if (first && NEW_CARDS.includes(id)) return false;
  return !SUTRA_IDS.includes(id as SutraId) || sutras.includes(id as SutraId);
}

/** The run's whole pool for p (cardPool with the run's sutras and first-run rule). */
function runPool(s: SimState, p: Player): Card[] {
  return cardPool(p, s.config.sutras, !!s.config.firstRun);
}

/** The technique a run with config `c` actually starts with, or null when the engine ignores it. */
export function techniqueOf(c: RunConfig): SpellId | null {
  const id = c.technique;
  return id && !c.firstRun && SPELL_IDS.includes(id) && offered(id, c.sutras) ? id : null;
}

/**
 * Seeds a hero's technique (RunConfig.technique, docs/mastery.md "Techniques"): its spell in a
 * slot at level 1 from the start. Never on a first run, nor a sutra's spell without its sutra.
 * The technique is the first level-up's card, so the hero starts at level 2 and that level-up
 * is skipped: the bots won clearly more often with a free pick on top (docs/mastery.md "Part 1 as built").
 */
export function startTechnique(p: Player, c: RunConfig): void {
  const id = techniqueOf(c);
  if (!id) return;
  p.spells.push({ id, level: 1, cd: SPELL_CAST.first, evolved: false, ...(takesInscription(c, id) ? { ins: true as const } : {}) });
  p.level = 2;
}

/**
 * The cards that can still be picked, in a fixed order (the deal draws from it). A first run (`first`) never
 * deals engine 65's cards (content.ts NEW_CARDS): its first deals and its pool stay as they were.
 */
export function cardPool(p: Player, sutras: readonly SutraId[] = [], first = false): Card[] {
  const pool: Card[] = [];
  if (p.relic < MAX_LEVEL) pool.push({ kind: 'relic', id: p.relicId });
  for (const sp of p.spells) if (sp.level < MAX_LEVEL) pool.push({ kind: 'spell', id: sp.id });
  if (p.spells.length < MAX_SPELLS) {
    for (const id of SPELL_IDS) if (offered(id, sutras, first) && !p.spells.some((sp) => sp.id === id)) pool.push({ kind: 'spell', id });
  }
  for (const ps of p.passives) if (ps.level < MAX_LEVEL) pool.push({ kind: 'passive', id: ps.id });
  // a monk card goes to its monk alone and takes no passive slot (monkCards.ts)
  const open = passiveSlots(p.passives) < MAX_PASSIVES;
  for (const id of PASSIVE_IDS) {
    if ((open || cardMonk(id) !== null) && offered(id, sutras, first) && dealtTo(id, p.monk) && !p.passives.some((ps) => ps.id === id)) {
      pool.push({ kind: 'passive', id });
    }
  }
  return p.banned.length > 0 ? pool.filter((c) => !banned(p, c)) : pool;
}

/** A spell or passive card the player banned this run (systems/cardActions.ts). */
function banned(p: Player, c: Card): boolean {
  return (c.kind === 'spell' || c.kind === 'passive') && p.banned.includes(c.id);
}

/**
 * Ready evolutions first, then distinct cards from the pool (a partial shuffle), OFFER_SIZE in
 * all (FIRST_RUN_PICK.offer for the first run's hand-picked one, `hand`); the first level-ups
 * deal from the opening spells only (OPENING_DEAL).
 */
export function deal(s: SimState, p: Player, hand = false): Card[] {
  const size = hand ? FIRST_RUN_PICK.offer : OFFER_SIZE;
  const first = evolutions(p).slice(0, size);
  const fixed = firstRunCard(s, p);
  if (fixed && first.length < size) first.push(fixed);
  const pool = dealPool(s, p).filter((c) => !(fixed && c.kind === fixed.kind && c.id === fixed.id));
  const n = Math.min(size - first.length, pool.length);
  const tickets = s.config.firstRun ? pool : pool.concat(pool.flatMap((c) => (pairs(p, c) ? Array<Card>(PAIR_DEAL - 1).fill(c) : [])));
  // a partial shuffle over the tickets, a card drawn twice counted once (a first run: the plain shuffle, as engine 64)
  const dealt: Card[] = [];
  for (let i = 0; dealt.length < n; i++) {
    const j = i + s.cards.int(tickets.length - i);
    const t = tickets[i];
    tickets[i] = tickets[j];
    tickets[j] = t;
    // an extra ticket is the same object as its card, so includes finds it
    if (!dealt.includes(tickets[i])) dealt.push(tickets[i]);
  }
  return first.concat(dealt);
}

/** Card `c` is a new passive that would evolve a spell `p` holds, or the relic (PAIR_DEAL). */
function pairs(p: Player, c: Card): boolean {
  if (c.kind !== 'passive' || p.passives.some((ps) => ps.id === c.id)) return false;
  return EVOLVE_PAIR[p.relicId] === c.id || p.spells.some((sp) => !sp.evolved && EVOLVE_PAIR[sp.id] === c.id);
}

/** What this level-up deals from: the opening spells on the first ones, else the whole pool. */
export function dealPool(s: SimState, p: Player): Card[] {
  return p.level <= 1 + OPENING_DEAL.deals ? openingPool(s, p) : runPool(s, p);
}

/** A first run's first level-up the player picks by hand (FIRST_RUN_PICK); a level is reached once, so it comes once. */
function firstPick(s: SimState, p: Player): boolean {
  return !!s.config.firstRun && p.level === FIRST_RUN_PICK.level;
}

/** In a first run's first level-ups, the card FIRST_RUN_DEALS has for this one, if it can still be taken; else null. */
function firstRunCard(s: SimState, p: Player): Card | null {
  const card = s.config.firstRun ? FIRST_RUN_DEALS[p.level - 2] : undefined;
  if (!card) return null;
  return runPool(s, p).some((c) => c.kind === card.kind && c.id === card.id) ? card : null;
}

/**
 * The spells the opening deals from: OPENING_DEAL's, then the monk's lean spells outside the sutras
 * (content.ts MONK_LEAN), so his lean comes before his slots fill: without it the fat monk's bot took
 * the Golden Bell in 40 % of runs against 32 % for the others. The sutras' spells stay out: the
 * novice's Lotus Steps in the opening cost him wins (docs/kick.md "Engine 63 changes").
 */
export function openingSpells(p: Player): SpellId[] {
  const lean = MONK_LEAN[p.monk].filter((id): id is SpellId => SPELL_IDS.includes(id as SpellId) && !SUTRA_IDS.includes(id as SutraId));
  return [...OPENING_DEAL.spells, ...lean.filter((id) => !OPENING_DEAL.spells.includes(id))];
}

/** The opening spells not yet owned; the whole pool if they cannot fill an offer. */
function openingPool(s: SimState, p: Player): Card[] {
  const spells = openingSpells(p).filter((id) => offered(id, [], !!s.config.firstRun));
  const pool: Card[] = spells.filter((id) => !p.spells.some((sp) => sp.id === id) && !p.banned.includes(id)).map((id) => ({
    kind: 'spell',
    id,
  }));
  return pool.length >= OFFER_SIZE && p.spells.length < MAX_SPELLS ? pool : runPool(s, p);
}

/** Levels up while the experience allows and no offer is open; one offer at a time. */
function levelUp(s: SimState, events: SimEvent[], p: Player): void {
  while (p.offer.length === 0 && p.xp >= xpToNext(p.level)) {
    p.xp -= xpToNext(p.level);
    p.level++;
    p.hand = firstPick(s, p);
    p.offer = deal(s, p, p.hand);
    events.push({ type: 'levelUp', owner: p.owner, level: p.level });
    if (inscribed(p, 'karma')) pullGems(s, p, p.x, p.y, INSCRIPTION.karmaPull);
  }
}

/** Takes card `index` of the open offer; anything else is ignored. */
export function pickCard(s: SimState, events: SimEvent[], p: Player, index: number): void {
  const card = p.offer[index];
  if (!card) return;
  p.offer = [];
  p.hand = false;
  if (card.kind === 'shrine') shrineCard(s, p, card.id);
  else if (card.kind === 'relic') p.relic++;
  else if (card.kind === 'evolve') evolve(p, card.id);
  else if (card.kind === 'spell') {
    const slot = p.spells.find((sp) => sp.id === card.id);
    if (slot) slot.level++;
    else {
      p.spells.push({ id: card.id as SpellId, level: 1, cd: SPELL_CAST.first, evolved: false });
      if (takesInscription(s.config, card.id as SpellId)) p.spells[p.spells.length - 1].ins = true;
    }
  } else {
    const slot = p.passives.find((ps) => ps.id === card.id);
    if (slot) slot.level++;
    else {
      p.passives.push({ id: card.id as PassiveId, level: 1 });
      if (takesInscription(s.config, card.id as PassiveId)) p.passives[p.passives.length - 1].ins = true;
    }
    // more max health comes filled
    const max = maxHpOf(p);
    p.hp += max - p.maxHp;
    p.maxHp = max;
  }
  events.push({ type: 'pick', owner: p.owner, kind: card.kind, id: card.id });
  handDone(s, events, p);
}

/** After a hand is picked or passed: the next level-up if the experience allows, and the pick guard. */
export function handDone(s: SimState, events: SimEvent[], p: Player): void {
  levelUp(s, events, p);
  // the pick took the thumb off the stick: the horde gets no free blow while it comes back
  if (p.offer.length === 0) p.hurtCd = Math.max(p.hurtCd, HERO.pickGuard);
}

function evolve(p: Player, id: string): void {
  if (RELIC_IDS.includes(id as RelicId)) {
    p.awakened = true;
    return;
  }
  const slot = p.spells.find((sp) => sp.id === id);
  if (!slot) return;
  slot.evolved = true;
  // the evolved form casts soon, so the pick shows at once
  slot.cd = Math.min(slot.cd, SPELL_CAST.first);
}

/**
 * A shrine: each hero who is up gets its paid offering counted and the three shrine cards;
 * the sim stands still until they pick, like a level-up.
 */
export function openShrine(s: SimState): void {
  for (const p of s.players) {
    if (p.dead) continue;
    payBet(p);
    p.hand = false;
    p.offer = SHRINE_IDS.map((id): Card => ({ kind: 'shrine', id }));
  }
}

/** An offering that stands is won by a hero who is up at the next shrine or the win. */
export function payBet(p: Player): void {
  if (!p.bet || p.dead) return;
  p.bet = false;
  p.offerings++;
}

function shrineCard(s: SimState, p: Player, id: string): void {
  if (id === 'heal') p.hp = Math.min(p.maxHp, p.hp + curseHeal(s, Math.trunc((p.maxHp * SHRINE.healPercent) / 100)));
  else if (id === 'insight') p.offer = deal(s, p);
  else p.bet = true;
}

/** Regeneration and level-ups, after the tick's pickups. */
export function buildSystem(s: SimState, events: SimEvent[]): void {
  if (s.config.waves === 0) return;
  for (const p of s.players) {
    if (p.dead) continue;
    const regen = stat(p, 'regen');
    if (regen > 0 && p.hp < p.maxHp) {
      p.regen += p.maxHp * regen;
      const gained = Math.trunc(p.regen / REGEN_UNIT);
      p.regen -= gained * REGEN_UNIT;
      p.hp = Math.min(p.maxHp, p.hp + curseHeal(s, gained));
    }
    levelUp(s, events, p);
  }
}

/** True while some player still has to pick a card. */
export function choosing(s: SimState): boolean {
  return s.players.some((p) => p.offer.length > 0);
}

export function spellLevel(id: SpellId, level: number) {
  return SPELL_LEVELS[id][level - 1];
}
