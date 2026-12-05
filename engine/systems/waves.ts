import {
  ACTS, actRule, BOSS, CHAPTERS, CARP, CHAPTER_BOSSES, DEMON, ELITE_PAIRS, EMPOWERED_JUDGE, DOOR_GOD, EMPOWERED_WITCH, JUDGE, CHAPTER_ELITES, CHAPTER_MOBS, CHAPTER_PACKS, ELITE, EMPOWERED, EMPOWERED_CARP, extraKind, HARD, HORDE, ladder, LADDER, mapOf, MOB_KINDS, PACE, SHRINE,
  rampChapter, tempKind, TOAD_KING, WAVES, WITCH, WOLF_LEADER, type BossKind, type EliteKind, type MobKind, type Pack,
} from '../config';
import type { SimEvent } from '../events';
import { MUTATORS, type MutatorId } from '../mutators';
import { body, newElite, newMob, underground, type SimState } from '../state';
import { arm } from './affixes';
import { newBoss } from './boss';
import { openShrine, payBet } from './build';
import { sweepGems } from './drops';
import { comeBack, packPoint, ringPoint, spawnPoint } from './horde';
import { arenaRun } from '../arena';
import { resetMob } from './marsh';
import { recast } from './combat';
import { ratTide, ratWave } from './temple';
import { mosquitoRing, mosquitoWave } from './bog';
import { pairUp, pairWave, peddlerComes, peddlerWave } from './market';

// The chapter's waves (docs/design.md "Chapters"): each lasts WAVES.ticks; the horde grows
// at the start of every wave (the map's kinds joining it, CHAPTER_MOBS, and wisp or wolf
// packs on pack waves, CHAPTER_PACKS), the map's elite comes every fifth wave (the last of
// them brings the previous map's elite along), and the boss waves last until their boss
// falls: the mid-bosses (WAVES.midBosses) are two elites, the twin big jiangshi, in chapter 1
// and the previous chapter's boss empowered after it, and the last wave has the map's boss
// (CHAPTER_BOSSES); the chapter's place on the ladder sets health and hurt (LADDER), unless the run ends on a mid-boss wave. Elites and mid-bosses grow tougher wave by wave (waveFoeHp). The last boss falling wins the run;
// every hero down loses it until a revive. Every wave's end sweeps the field's gems to the hero
// (sweepGems). Shrine waves open with the shrine cards. The
// sandbox (config.waves 0) skips all of this.

/** Horde size on wave `wave` of chapter `chapter` (chapter 1 opens with WAVES.openingHorde). */
export function hordeSize(wave: number, chapter = 1): number {
  const n = waveHorde(wave);
  return chapter === 1 ? Math.max(n, WAVES.openingHorde) : n;
}

/** The wave's own horde size: min(max, base + step * (wave - 1)). */
function waveHorde(wave: number): number {
  return Math.min(WAVES.hordeMax, WAVES.hordeBase + WAVES.hordeStep * (wave - 1));
}

/**
 * The wave's own horde as a percent of the horde on the field: below 100 while chapter 1's
 * opening horde is bigger. The crowd is that much weaker per mob, so it is no harder than the
 * wave's own horde and brings the levels no faster: its mobs have that share of their health
 * (mobHp), of their contact blow (contactSystem) and of the gems (downMob).
 */
export function openingShare(wave: number, chapter: number): number {
  if (wave < 1) return 100;
  return Math.trunc((waveHorde(wave) * 100) / hordeSize(wave, chapter));
}

/**
 * Health of a mob of `kind` that joins or comes back on wave `wave` of chapter `chapter`; the
 * sandbox (wave 0) horde has 1.
 */
export function mobHp(wave: number, kind: MobKind = 'chaser', chapter = 1, hard = false): number {
  const n = wave - 1;
  const hp = wave > 0 ? HORDE.hp + Math.trunc((HORDE.hpStep * n + HORDE.hpSquare * n * n) / 1000) : 1;
  const share = fewKind(kind) ? 100 : openingShare(wave, chapter);
  return Math.max(1, Math.trunc((hp * MOB_KINDS[kind].hpPercent * chapterHp(chapter, wave, hard) * share) / 1000000));
}

/** The small kinds that come many at once (wisps, ice shards, effigy scraps, rats, mosquitoes), outside the horde's count. */
export function fewKind(kind: MobKind): boolean {
  return kind === 'swarm' || kind === 'shard' || kind === 'scrap' || kind === 'rat' || kind === 'mosquito';
}

/** Mob health percent of chapter `chapter` on wave `wave` (LADDER.hp, HARD.hp more in hard mode, ramped in over the run). */
export function chapterHp(chapter: number, wave: number, hard = false): number {
  return rampChapter(ladder(LADDER.hp, chapter, hard, HARD.hp), wave);
}

/** Health `hp` of an elite or boss of chapter `chapter`: LADDER.foe percent of it, HARD.foe more in hard mode. */
export function foeHp(hp: number, chapter: number, hard: boolean): number {
  return Math.trunc((hp * ladder(LADDER.foe, chapter, hard, HARD.foe)) / 100);
}

/** The kind of the n-th mob (0-based) of the horde, joining on wave `wave` of chapter `chapter`. */
export function newcomer(chapter: number, wave: number, n: number): MobKind {
  const rules = CHAPTER_MOBS[mapOf(chapter) - 1];
  for (const r of rules) if (wave >= r.from && n % r.every === r.every - 1) return r.kind;
  // from act 2 the next map's newcomers join too, ACTS.mixDelay waves after their own start
  if (actRule(chapter, ACTS.mix)) {
    for (const r of CHAPTER_MOBS[mapOf(chapter + 1) - 1]) {
      if (wave >= r.from + ACTS.mixDelay && n % r.every === r.every - 1) return r.kind;
    }
  }
  return 'chaser';
}

/**
 * Health `hp` of an elite or mid-boss coming on wave `wave` (WAVES.foeHpPerWave percent per
 * wave off WAVES.foeHpWave), then the chapter's (foeHp).
 */
export function waveFoeHp(hp: number, chapter: number, wave: number, hard: boolean): number {
  return foeHp(Math.trunc((hp * (100 + WAVES.foeHpPerWave * (wave - WAVES.foeHpWave))) / 100), chapter, hard);
}

/** Health of each mid-boss twin on wave `wave`. */
export function twinHp(chapter: number, wave: number, hard: boolean): number {
  return waveFoeHp(WAVES.twinHp, chapter, wave, hard);
}

/** The elite of chapter `chapter`'s map (CHAPTER_ELITES). */
export function chapterElite(chapter: number): EliteKind {
  return CHAPTER_ELITES[mapOf(chapter) - 1];
}

/** The boss of chapter `chapter`'s map (CHAPTER_BOSSES). */
export function chapterBoss(chapter: number): BossKind {
  return CHAPTER_BOSSES[mapOf(chapter) - 1];
}

/**
 * The elites coming on elite wave `wave`: the map's, and on the last one the previous
 * map's too; hard mode adds a second of the first, the elites mutator more of it.
 */
export function eliteKinds(chapter: number, wave: number, last: number, hard = false, mutator: MutatorId | null = null): EliteKind[] {
  let kinds: EliteKind[];
  // map 5 has none of its own: earlier ones, one on the first elite wave, then the pairs in turn (ELITE_PAIRS)
  const k = Math.trunc(wave / WAVES.eliteEvery) - 1;
  const map = mapOf(chapter);
  if (map === 5) kinds = [...ELITE_PAIRS[k <= 0 ? 0 : 1 + ((k - 1) % (ELITE_PAIRS.length - 1))]];
  else {
    kinds = [chapterElite(chapter)];
    if (map > 1 && !isEliteWave(wave + WAVES.eliteEvery, last)) kinds.push(chapterElite(chapter - 1));
  }
  if (actRule(chapter, ACTS.pairs)) kinds.push(kinds[0]);
  if (hard) kinds.push(kinds[0]);
  if (mutator === 'elites') for (let i = 0; i < MUTATORS.elites.more; i++) kinds.push(kinds[0]);
  return kinds;
}

/** Chapter `chapter`'s packs, its map's (CHAPTER_PACKS). */
export function chapterPack(chapter: number): Pack {
  return CHAPTER_PACKS[mapOf(chapter) - 1];
}

/** Pack waves bring a pack of the chapter's pack mobs (never a boss wave). */
export function isPackWave(chapter: number, wave: number, last: number): boolean {
  const k = chapterPack(chapter);
  return wave >= k.from && (wave - k.from) % k.every === 0 && !isBossWave(wave, last);
}

/** The boss of kind `kind` with its health, empowered for a mid-boss. */
function bossOf(kind: BossKind, empowered: boolean): { hp: number } {
  if (kind === 'carp') return empowered ? EMPOWERED_CARP : CARP;
  if (kind === 'witch') return empowered ? EMPOWERED_WITCH : WITCH;
  if (kind === 'judge') return empowered ? EMPOWERED_JUDGE : JUDGE;
  if (kind === 'demon') return DEMON;
  return empowered ? EMPOWERED : BOSS;
}

function newEliteOf(s: SimState, kind: EliteKind) {
  const hp = (n: number) => waveFoeHp(n, s.config.chapter, s.wave, s.config.hard);
  if (kind === 'toadKing') return newElite(0, 0, s.nextId++, hp(TOAD_KING.hp), TOAD_KING.cooldown, kind);
  if (kind === 'wolfLeader') return newElite(0, 0, s.nextId++, hp(WOLF_LEADER.hp), ELITE.cooldown, kind);
  if (kind === 'doorGod') return newElite(0, 0, s.nextId++, hp(DOOR_GOD.hp), DOOR_GOD.cooldown, kind);
  return newElite(0, 0, s.nextId++, hp(ELITE.hp));
}

export function isBossWave(wave: number, last: number): boolean {
  return wave === last || isMidBoss(wave, last);
}

/**
 * A mid-boss wave: the twins or the empowered abbot (a chapter shorter than it has none). A run
 * whose last wave is a mid-boss wave (the 20-wave daily challenge) ends on its mid-boss, not the chapter boss.
 */
export function isMidBoss(wave: number, last: number): boolean {
  return WAVES.midBosses.includes(wave) && wave <= last;
}

/**
 * The bosses of chapter `chapter`'s last wave, in the order they come (ACTS.rush): its map's
 * alone before act 4; then the next map's (the abbot instead of the Inner Demon) and its own,
 * and on the last chapter every map's, the Inner Demon last.
 */
export function rushOf(chapter: number): BossKind[] {
  const own = chapterBoss(chapter);
  if (!actRule(chapter, ACTS.rush)) return [own];
  if (chapter >= CHAPTERS) return [...CHAPTER_BOSSES];
  const next = chapterBoss(chapter + 1);
  return [next === 'demon' ? CHAPTER_BOSSES[0] : next, own];
}

/** A rush boss of kind `kind` comes in on the ring around the hero, `lead` with ACTS.rushLeadPercent of its health. */
function rushBoss(s: SimState, kind: BossKind, lead: boolean): void {
  const p = s.players[0];
  const at = body(0, 0);
  spawnPoint(s, p.x, p.y, at);
  const hp = foeHp(bossOf(kind, false).hp, s.config.chapter, s.config.hard);
  s.boss = newBoss(at.x, at.y, Math.trunc((hp * (lead ? ACTS.rushLeadPercent : 100)) / 100), false, kind);
  arm(s, s.boss, true);
}

/** The next boss of the rush comes (the one before has fallen ACTS.rushAfter ago). */
export function rushNext(s: SimState, events: SimEvent[]): void {
  const kind = s.rush.shift();
  if (!kind) return;
  rushBoss(s, kind, s.rush.length > 0);
  events.push({ type: 'bossNext', kind });
}

/** The mid-boss (the twins or the empowered boss) or the chapter boss is standing. */
export function bossUp(s: SimState): boolean {
  const last = s.config.waves;
  if (!isBossWave(s.wave, last)) return false;
  return (s.boss !== null && s.boss.phase !== 'down') || (s.wave === last && s.rush.length > 0) || (isMidBoss(s.wave, last) && s.elites.length > 0);
}

/** A boss stands and the standing horde is still above WAVES.bossHordePercent of the wave's. */
export function bossThins(s: SimState): boolean {
  if (!bossUp(s)) return false;
  let standing = 0;
  for (const m of s.mobs) if (!underground(m)) standing++;
  return standing * 100 > hordeSize(s.wave, s.config.chapter) * WAVES.bossHordePercent;
}

/** Shrine waves open with the shrine cards (never the last wave). */
export function isShrineWave(wave: number, last: number): boolean {
  return wave >= SHRINE.first && (wave - SHRINE.first) % SHRINE.every === 0 && wave < last;
}

export function isEliteWave(wave: number, last: number): boolean {
  return wave % WAVES.eliteEvery === 0 && !isBossWave(wave, last);
}

/** Starts wave `wave`: the horde grows to its size, and its elite or boss arrives. */
export function beginWave(s: SimState, wave: number): void {
  const last = s.config.waves;
  const p = s.players[0];
  s.wave = wave;
  s.waveT = 0;
  s.waveKills = 0;
  // newcomers come from just outside the view, like respawns (an emerger waits under the
  // ground there, to rise next to the hero later); packs and summons are on top
  const k = chapterPack(s.config.chapter);
  let extra = 0;
  let packed = 0;
  for (let i = 0; i < s.mobs.length; i++) {
    const m = s.mobs[i];
    if (extraKind(m.kind)) extra++;
    if (m.kind === k.kind) packed++;
    // the mobs that rested out the boss fight come back
    if (m.hp === 0 && !tempKind(m.kind)) {
      recast(s, m, i);
      m.hp = mobHp(wave, m.kind, s.config.chapter, s.config.hard);
      resetMob(s, m);
      comeBack(s, p, m);
    }
  }
  // a first run's opening packs: the first pack's angle, or -1
  const packed1 = wave === 1 && s.config.firstRun && !arenaRun(s.config) ? s.ai.int(65536) : -1;
  for (let n = s.mobs.length - extra; n < hordeSize(wave, s.config.chapter); n++) {
    const kind = newcomer(s.config.chapter, wave, n);
    const m = newMob(0, 0, mobHp(wave, kind, s.config.chapter, s.config.hard), kind);
    resetMob(s, m);
    // the first wave's start in view (WAVES.openingRing), in a first run as a few packs to mow
    // through (WAVES.openingPacks); the rest from just outside it
    if (wave === 1 && packed1 >= 0) packPoint(s.ai, p.x, p.y, m, n, packed1, WAVES.openingPacks, WAVES.openingRingMin, WAVES.openingRingMax, WAVES.openingPackSpread);
    else if (wave === 1 && !arenaRun(s.config)) ringPoint(s.ai, p.x, p.y, m, WAVES.openingRingMin, WAVES.openingRingMax);
    else comeBack(s, p, m);
    s.mobs.push(m);
  }
  // a pack comes bunched from one side
  const pack = isPackWave(s.config.chapter, wave, last) ? Math.max(0, Math.min(k.size, k.max - packed)) : 0;
  const at = body(0, 0);
  if (pack > 0) comeBack(s, p, at);
  for (let j = 0; j < pack; j++) {
    const r = k.spread;
    s.mobs.push(newMob(at.x + s.ai.range(-r, r), at.y + s.ai.range(-r, r), mobHp(wave, k.kind, s.config.chapter, s.config.hard), k.kind));
  }
  if (isEliteWave(wave, last) && s.elites.length === 0) {
    for (const kind of eliteKinds(s.config.chapter, wave, last, s.config.hard, s.config.mutator ?? null)) {
      const e = newEliteOf(s, kind);
      spawnPoint(s, p.x, p.y, e);
      arm(s, e, false);
      s.elites.push(e);
    }
  }
  if (isMidBoss(wave, last) && s.config.chapter >= 2) {
    // the previous chapter's boss, empowered (the demon, on the temple map from chapter 6, as it is)
    spawnPoint(s, p.x, p.y, at);
    const kind = chapterBoss(s.config.chapter - 1);
    s.boss = newBoss(at.x, at.y, waveFoeHp(bossOf(kind, true).hp, s.config.chapter, wave, s.config.hard), true, kind);
    arm(s, s.boss, true);
  } else if (isMidBoss(wave, last)) {
    // the twins come from opposite sides of the hero (in the arena, each through a gate)
    const hp = twinHp(s.config.chapter, wave, s.config.hard);
    const a = newElite(0, 0, s.nextId++, hp);
    spawnPoint(s, p.x, p.y, a);
    const b = newElite(2 * p.x - a.x, 2 * p.y - a.y, s.nextId++, hp, ELITE.cooldown + WAVES.twinDelay);
    if (arenaRun(s.config)) spawnPoint(s, p.x, p.y, b);
    s.elites.push(a, b);
  } else if (isBossWave(wave, last) && !s.boss) {
    // the chapter's boss, or the first of its rush with the rest to follow
    const [first, ...rest] = rushOf(s.config.chapter);
    s.rush = rest;
    rushBoss(s, first, rest.length > 0);
  }
}

export function waveSystem(s: SimState, events: SimEvent[]): void {
  const last = s.config.waves;
  if (last === 0 || s.outcome !== 'playing') return;
  if (s.players.every((p) => p.dead)) {
    s.outcome = 'lost';
    return;
  }
  s.waveT++;
  if (isMidBoss(s.wave, last) && (s.elites.length > 0 || (s.boss && s.boss.phase !== 'down'))) return;
  if (s.wave === last) {
    if (s.boss && s.boss.phase !== 'down') return;
    if (s.rush.length > 0) {
      if (!s.boss || s.boss.t >= ACTS.rushAfter) rushNext(s, events);
      return;
    }
    s.outcome = 'won';
    for (const p of s.players) payBet(p);
    events.push({ type: 'cleared' });
    return;
  }
  if (s.waveT < WAVES.ticks || holds(s)) return;
  // the gems the wave left on the field fly in before the next one starts
  sweepGems(s);
  beginWave(s, s.wave + 1);
  events.push({ type: 'wave', wave: s.wave });
  if (ratWave(s, s.wave)) ratTide(s, s.players[0], events);
  if (mosquitoWave(s, s.wave)) mosquitoRing(s, s.players[0], events);
  if (pairWave(s, s.wave)) pairUp(s, s.players[0], events);
  if (peddlerWave(s, s.wave)) peddlerComes(s, s.players[0], events);
  if (isShrineWave(s.wave, last)) openShrine(s);
}

/**
 * A wave of a normal chapter from PACE.from waits on its kills: until the horde has been
 * felled PACE.gatePercent percent over, up to PACE.gateTicks.
 */
export function holds(s: SimState): boolean {
  const c = s.config;
  if (c.hard || c.chapter < PACE.from || s.waveT >= PACE.gateTicks) return false;
  return s.waveKills * 100 < hordeSize(s.wave, c.chapter) * PACE.gatePercent;
}

/** Sets a run up so its next tick begins wave `wave` (a replay or a dev start from there). */
export function startAt(s: SimState, wave: number): void {
  s.wave = wave - 1;
  s.waveT = PACE.gateTicks - 1;
}
