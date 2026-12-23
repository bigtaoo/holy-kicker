// The wave tick and a wave's start (the rules: waves.ts): the horde grows, the elite, pack, rush
import { curseHorde, curseHp } from './curses';
// or boss comes, and the wave ends on time or on its kills. Kept apart from waves.ts, whose
// tables and health curves the mob systems read, so it can spawn their mobs without a cycle.
import { walledRun } from '../walls';
import { ACTS, type BossKind, ELITE, extraKind, PACE, tempKind, WAVES } from '../config';
import type { SimEvent } from '../events';
import { body, newElite, newMob, type SimState } from '../state';
import { arm } from './affixes';
import { mosquitoRing, mosquitoWave } from './bog';
import { newBoss } from './boss';
import { openShrine, payBet } from './build';
import { recast } from './combat';
import { sweepGems } from './drops';
import { comeBack, packPoint, ringPoint, spawnPoint } from './horde';
import { nightDown } from './nightBoss';
import { pairUp, pairWave, peddlerComes, peddlerWave } from './market';
import { resetMob } from './marsh';
import { ratTide, ratWave } from './temple';
import { hordeOf, waveQuota, yardOver, yardTick } from './yardStep';
import { bossOf, chapterPack, eliteKinds, foeHp, hordeSize, isBossWave, isEliteWave, isMidBoss, isPackWave, isShrineWave, midBossOf, mobHp,
  newcomer, newEliteOf, rushOf, twinHp, waveFoeHp } from './waves';

/** The boss on the field gives way to a new one: a night boss that never fell takes its puppets and pillars with it. */
function retire(s: SimState): void {
  if (s.boss?.night && s.boss.phase !== 'down') nightDown(s, s.boss);
}

/** A rush boss of kind `kind` comes in on the ring around the hero, `lead` with ACTS.rushLeadPercent of its health. */
function rushBoss(s: SimState, kind: BossKind, lead: boolean): void {
  retire(s);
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
      m.hp = curseHp(s, mobHp(wave, m.kind, s.config.chapter, s.config.hard));
      resetMob(s, m);
      comeBack(s, p, m);
    }
  }
  const base = curseHorde(s, hordeSize(wave, s.config.chapter));
  const horde = s.yard ? hordeOf(base) : base;
  if (s.yard) s.yard.quota = waveQuota(base, s.config.wide === true);
  // a first run's opening packs: the first pack's angle, or -1
  const packed1 = wave === 1 && s.config.firstRun && !walledRun(s.config) ? s.ai.int(65536) : -1;
  for (let n = s.mobs.length - extra; n < horde; n++) {
    const kind = newcomer(s.config.chapter, wave, n);
    const m = newMob(0, 0, curseHp(s, mobHp(wave, kind, s.config.chapter, s.config.hard)), kind);
    resetMob(s, m);
    // the first wave's start in view (WAVES.openingRing), in a first run as a few packs to mow
    // through (WAVES.openingPacks); the rest from just outside it
    if (wave === 1 && packed1 >= 0)
      packPoint(s.ai, p.x, p.y, m, n, packed1, WAVES.openingPacks, WAVES.openingRingMin, WAVES.openingRingMax, WAVES.openingPackSpread);
    else if (wave === 1 && !walledRun(s.config)) ringPoint(s.ai, p.x, p.y, m, WAVES.openingRingMin, WAVES.openingRingMax);
    else comeBack(s, p, m);
    s.mobs.push(m);
  }
  // a pack comes bunched from one side
  const pack = isPackWave(s.config.chapter, wave, last) ? Math.max(0, Math.min(k.size, k.max - packed)) : 0;
  const at = body(0, 0);
  if (pack > 0) comeBack(s, p, at);
  for (let j = 0; j < pack; j++) {
    const r = k.spread;
    s.mobs.push(
      newMob(at.x + s.ai.range(-r, r), at.y + s.ai.range(-r, r), curseHp(s, mobHp(wave, k.kind, s.config.chapter, s.config.hard)), k.kind),
    );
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
    const kind = midBossOf(s.config.chapter, wave);
    retire(s);
    s.boss = newBoss(at.x, at.y, waveFoeHp(bossOf(kind, true).hp, s.config.chapter, wave, s.config.hard), true, kind);
    arm(s, s.boss, true);
  } else if (isMidBoss(wave, last)) {
    // the twins come from opposite sides of the hero (inside walls, each through a gate)
    const hp = twinHp(s.config.chapter, wave, s.config.hard);
    const a = newElite(0, 0, s.nextId++, hp);
    spawnPoint(s, p.x, p.y, a);
    const b = newElite(2 * p.x - a.x, 2 * p.y - a.y, s.nextId++, hp, ELITE.cooldown + WAVES.twinDelay);
    if (walledRun(s.config)) spawnPoint(s, p.x, p.y, b);
    s.elites.push(a, b);
  } else if (isBossWave(wave, last) && !s.boss) {
    // the chapter's boss, or the first of its rush with the rest to follow
    const [first, ...rest] = rushOf(s.config.chapter);
    s.rush = rest;
    rushBoss(s, first, rest.length > 0);
  }
}

function nextWave(s: SimState, events: SimEvent[]): void {
  beginWave(s, s.wave + 1);
  events.push({ type: 'wave', wave: s.wave });
}

export function waveSystem(s: SimState, events: SimEvent[]): void {
  const last = s.config.waves;
  if (last === 0 || s.outcome !== 'playing') return;
  if (s.players.every((p) => p.dead)) {
    s.outcome = 'lost';
    return;
  }
  if (s.yard) {
    const step = yardTick(s, s.yard, events);
    if (step === 'next') nextWave(s, events);
    if (step !== 'fight') return;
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
  if (s.yard) {
    if (yardOver(s, s.yard, events)) nextWave(s, events);
    return;
  }
  if (s.waveT < WAVES.ticks || holds(s)) return;
  // the gems the wave left on the field fly in before the next one starts
  sweepGems(s);
  nextWave(s, events);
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
  return s.waveKills * 100 < curseHorde(s, hordeSize(s.wave, c.chapter)) * PACE.gatePercent;
}
