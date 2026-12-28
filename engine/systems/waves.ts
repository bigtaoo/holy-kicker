import { ACTS, actRule, BOSS, CHAPTERS, CARP, CHAPTER_BOSSES, DEMON, ELITE_PAIRS, EMPOWERED_JUDGE, DOOR_GOD, EMPOWERED_WITCH, JUDGE,
  CHAPTER_ELITES, CHAPTER_MOBS, CHAPTER_PACKS, ELITE, EMPOWERED, EMPOWERED_CARP, HARD, HORDE, isNight, NIGHT_TABLES, nightSlot, ladder,
  LADDER, mapOf, MOB_KINDS, PACE, SHRINE, rampChapter, TOAD_KING, WAVES, WITCH, WOLF_LEADER, YAKSHA, type BossKind, type EliteKind,
  type MobKind, type Pack, type RunConfig } from '../config';
import { endlessHealth } from '../endless';
import { MUTATORS, type MutatorId } from '../mutators';
import { newElite, underground, type SimState } from '../state';
import { YARD } from '../yard';
import { curveWave, hallWave, ofYard, runHp, runLadder, STAGE, stageHorde, stageRun } from '../stage';

// The chapter's waves (docs/design.md "Chapters"): each lasts WAVES.ticks; the horde grows
// at the start of every wave (the map's kinds joining it, CHAPTER_MOBS, and wisp or wolf
// packs on pack waves, CHAPTER_PACKS), the map's elite comes every fifth wave (the last of
// them brings the previous map's elite along), and the boss waves last until their boss
// falls: the mid-bosses (WAVES.midBosses) are two elites, the twin big jiangshi, in chapter 1
// and the previous chapter's boss empowered after it, and the last wave has the map's boss
// (CHAPTER_BOSSES); the chapter's place on the ladder sets health and hurt (LADDER), unless the run ends on a
// mid-boss wave. Elites and mid-bosses grow tougher wave by wave (waveFoeHp). The last boss falling wins the
// run;
// every hero down loses it until a revive. Every wave's end sweeps the field's gems to the hero
// (sweepGems). Shrine waves open with the shrine cards. The
// sandbox (config.waves 0) skips all of this. The wave tick and a wave's start live in waveStep.ts.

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

/** How many in a hundred of the horde mobs felled on wave `wave` of run `c` leave a gem: a crowded opening's share, a stage's own. */
export function gemShare(c: RunConfig, wave: number): number {
  if (hallWave(c, wave)) return STAGE.hall.gems;
  return stageHorde(c) ? ofYard(STAGE.horde.gems, wave) : openingShare(wave, c.chapter);
}

/** The share of its blow a horde mob hits for on wave `wave` of run `c`, in percent, as gemShare. */
export function blowShare(c: RunConfig, wave: number): number {
  return stageHorde(c) ? STAGE.horde.blow : openingShare(wave, c.chapter);
}

/**
 * Health of a mob of `kind` that joins or comes back on wave `wave` of chapter `chapter`; the
 * sandbox (wave 0) horde has 1.
 */
export function mobHp(wave: number, kind: MobKind = 'chaser', chapter = 1, hard = false): number {
  return kindHp(kind, wave, chapterHp(chapter, wave, hard), fewKind(kind) ? 100 : openingShare(wave, chapter));
}

/** Health of a mob of `kind` at wave `wave`, `ladderPct` percent for the chapter and `share` percent for a crowded opening. */
function kindHp(kind: MobKind, wave: number, ladderPct: number, share: number): number {
  const n = wave - 1;
  const hp = wave > 0 ? HORDE.hp + Math.trunc((HORDE.hpStep * n + HORDE.hpSquare * n * n) / 1000) : 1;
  return Math.max(1, Math.trunc((hp * MOB_KINDS[kind].hpPercent * ladderPct * share) / 1000000));
}

/** mobHp for run `c`: on a stage the 50 waves' curve pressed into its own (stage.ts), in an endless yard growing on (endless.ts). */
export function runMobHp(c: RunConfig, wave: number, kind: MobKind = 'chaser'): number {
  if (!stageRun(c)) return Math.trunc((mobHp(wave, kind, c.chapter, c.hard) * endlessHealth(c, wave)) / 100);
  return kindHp(kind, curveWave(c, wave), runHp(c, wave), fewKind(kind) || stageHorde(c) ? 100 : openingShare(wave, c.chapter));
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

/** The kind of the n-th mob of run `c`'s horde joining on its wave `wave`. */
export function runNewcomer(c: RunConfig, wave: number, n: number): MobKind {
  return newcomer(c.chapter, curveWave(c, wave), n);
}

/** Health `hp` of an elite or mid-boss of run `c` coming on wave `wave` of the chapters' curve. */
export function runFoeHp(c: RunConfig, hp: number, wave: number): number {
  if (!stageRun(c)) return Math.trunc((waveFoeHp(hp, c.chapter, wave, c.hard) * endlessHealth(c, wave)) / 100);
  const own = Math.trunc((hp * (100 + WAVES.foeHpPerWave * (wave - WAVES.foeHpWave))) / 100);
  return Math.trunc((own * runLadder(c, LADDER.foe, STAGE.share, HARD.foe)) / 100);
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

/** The mid-boss of wave `wave` of chapter `chapter`: its night boss (NIGHT_SLOTS) or the previous chapter's boss. */
export function midBossOf(chapter: number, wave: number): BossKind {
  return nightSlot(chapter, wave, WAVES.midBosses) ?? chapterBoss(chapter - 1);
}

/**
 * The elites coming on elite wave `wave`: the map's, and on the last one the previous
 * map's too; hard mode adds a second of the first, the elites mutator more of it.
 */
export function eliteKinds(chapter: number, wave: number, last: number, hard = false, mutator: MutatorId | null = null): EliteKind[] {
  let kinds: EliteKind[];
  // map 5: its yaksha alone on the first elite wave, then with an earlier one, the pairs in turn (ELITE_PAIRS)
  const k = Math.trunc(wave / WAVES.eliteEvery) - 1;
  const map = mapOf(chapter);
  if (map === 5) kinds = [...ELITE_PAIRS[k <= 0 ? 0 : 1 + ((k - 1) % (ELITE_PAIRS.length - 1))]];
  else {
    kinds = [chapterElite(chapter)];
    if (map > 1 && !isEliteWave(wave + WAVES.eliteEvery, last)) kinds.push(chapterElite(chapter - 1));
  }
  if (actRule(chapter, ACTS.pairs)) kinds.push(kinds[0]);
  if (hard) kinds.push(kinds[0]);
  if (mutator === 'elites') { for (let i = 0; i < MUTATORS.elites.more; i++) kinds.push(kinds[0]); }
  return kinds;
}

/** The elites coming on elite wave `wave` of a stage's yard: one, the first of the open field's, and with the elites mutator more of it. */
export function yardElites(chapter: number, wave: number, last: number, mutator: MutatorId | null = null): EliteKind[] {
  const [first] = eliteKinds(chapter, wave, last);
  return new Array<EliteKind>(1 + (mutator === 'elites' ? MUTATORS.elites.more : 0)).fill(first);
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

/** The boss of kind `kind` with its health, empowered for a mid-boss. Exported for `waveStep.ts`. */
export function bossOf(kind: BossKind, empowered: boolean): { hp: number } {
  if (kind === 'carp') return empowered ? EMPOWERED_CARP : CARP;
  if (kind === 'witch') return empowered ? EMPOWERED_WITCH : WITCH;
  if (kind === 'judge') return empowered ? EMPOWERED_JUDGE : JUDGE;
  if (kind === 'demon') return DEMON;
  if (isNight(kind)) return NIGHT_TABLES[kind];
  return empowered ? EMPOWERED : BOSS;
}

/** A fresh elite of kind `kind` for this run. Exported for `waveStep.ts` (the import-cycle split). */
export function newEliteOf(s: SimState, kind: EliteKind, wave = curveWave(s.config, s.wave), pct = 100) {
  const hp = (n: number) => Math.trunc((runFoeHp(s.config, n, wave) * pct) / 100);
  if (kind === 'toadKing') return newElite(0, 0, s.nextId++, hp(TOAD_KING.hp), TOAD_KING.cooldown, kind);
  if (kind === 'wolfLeader') return newElite(0, 0, s.nextId++, hp(WOLF_LEADER.hp), ELITE.cooldown, kind);
  if (kind === 'doorGod') return newElite(0, 0, s.nextId++, hp(DOOR_GOD.hp), DOOR_GOD.cooldown, kind);
  if (kind === 'yaksha') return newElite(0, 0, s.nextId++, hp(YAKSHA.hp), YAKSHA.cooldown, kind);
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

/** The mid-boss (the twins or the empowered boss) or the chapter boss is standing. */
export function bossUp(s: SimState): boolean {
  const last = s.config.waves;
  if (!isBossWave(s.wave, last)) return false;
  if (hallWave(s.config, s.wave)) return s.elites.length > 0 || s.rush.length > 0 || (s.boss !== null && s.boss.phase !== 'down');
  return (s.boss !== null && s.boss.phase !== 'down') || (s.wave === last && s.rush.length > 0) ||
    (isMidBoss(s.wave, last) && s.elites.length > 0);
}

/** A boss stands and the standing horde is still above WAVES.bossHordePercent of the wave's. */
export function bossThins(s: SimState): boolean {
  // a hall's own horde is already the lighter one
  if (!bossUp(s) || stageRun(s.config)) return false;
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

/** Sets a run up so its next tick begins wave `wave` (a replay or a dev start from there). */
export function startAt(s: SimState, wave: number): void {
  s.wave = wave - 1;
  s.waveT = PACE.gateTicks - 1;
  if (s.config.yard === 'five' && s.yard) s.yard.n = Math.max(1, Math.trunc((s.wave - 1) / YARD.waves) + 1);
}
