// The wave tick and a wave's start (the rules: waves.ts): the horde grows, the elite, pack, rush
// or boss comes, and the wave ends on time or on its kills. Kept apart from waves.ts, whose
// tables and health curves the mob systems read, so it can spawn their mobs without a cycle.
import { curseHorde, curseHp } from './curses';
import { walledRun } from '../walls';
import { ACTS, ELITE, extraKind, PACE, tempKind, WAVES, type EliteKind, type MobKind } from '../config';
import type { SimEvent } from '../events';
import { body, newElite, newMob, type SimState } from '../state';
import { SIGN_YARD } from '../doors';
import { arm } from './affixes';
import { mosquitoRing, mosquitoWave } from './bog';
import { newBoss } from './boss';
import { openShrine, payBet } from './build';
import { coinYard, frail } from './coinYard';
import { recast } from './combat';
import { sweepGems } from './drops';
import { comeBack, packPoint, ringPoint, spawnPoint } from './horde';
import { pairUp, pairWave, peddlerComes, peddlerWave } from './market';
import { resetMob } from './marsh';
import { hallTick } from './hallStep';
import { retire, rushBoss, rushNext } from './rush';
import { setHeld, setStep } from './setPiece';
import { ratTide, ratWave } from './temple';
import { hallWave, stageRun, yardWave } from '../stage';
import { burstHorde, waveQuota, yardHorde, yardOver, yardTick } from './yardStep';
import { bossOf, chapterElite, chapterPack, eliteKinds, hordeSize, isBossWave, isEliteWave, isMidBoss, isPackWave, isShrineWave, midBossOf,
  newEliteOf, runMobHp, runNewcomer, rushOf, twinHp, waveFoeHp, yardElites } from './waves';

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
  // in a swarm yard the pack's kind is the horde
  const coin = coinYard(s);
  const outside = coin ? tempKind : extraKind;
  const health = (kind: MobKind) => {
    const hp = curseHp(s, runMobHp(s.config, wave, kind));
    return coin && kind === k.kind ? frail(hp) : hp;
  };
  let extra = 0;
  let packed = 0;
  const base = curseHorde(s, hordeSize(hallWave(s.config, wave) ? wave - 1 : wave, s.config.chapter));
  const horde = s.yard ? yardHorde(s, wave, base) : base;
  // a stage's yard may hold fewer than the one before: the rest of them rest on
  // those resting for a set piece still on the field come back as it is over
  let room = s.yard?.set ? 0 : stageRun(s.config) ? horde - s.mobs.filter((m) => m.hp > 0 && !outside(m.kind)).length : s.mobs.length;
  for (let i = 0; i < s.mobs.length; i++) {
    const m = s.mobs[i];
    if (outside(m.kind)) extra++;
    if (m.kind === k.kind) packed++;
    // the mobs that rested out the boss fight come back
    if (m.hp === 0 && !tempKind(m.kind) && (outside(m.kind) || room-- > 0)) {
      recast(s, m, i);
      m.hp = health(m.kind);
      resetMob(s, m);
      comeBack(s, p, m);
    }
  }
  if (s.yard) s.yard.quota = waveQuota(s, wave, base) - setHeld(s, wave);
  // a first run's opening packs: the first pack's angle, or -1
  const packed1 = wave === 1 && s.config.firstRun && !walledRun(s.config) ? s.ai.int(65536) : -1;
  for (let n = s.mobs.length - extra; n < horde; n++) {
    const kind = coin ? k.kind : runNewcomer(s.config, wave, n);
    const m = newMob(0, 0, health(kind), kind);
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
      newMob(at.x + s.ai.range(-r, r), at.y + s.ai.range(-r, r), health(k.kind), k.kind),
    );
  }
  if (hallWave(s.config, wave)) return;
  const more = eliteSign(s, wave);
  if (isEliteWave(wave, last) && s.elites.length <= (more === 'came' ? 1 : 0)) {
    const { chapter, hard, mutator } = s.config;
    const kinds = stageRun(s.config) ? yardElites(chapter, wave, last, mutator) : eliteKinds(chapter, wave, last, hard, mutator);
    for (const kind of kinds) eliteIn(s, kind);
  }
  if (more === 'comes') s.yard!.stage!.hunt = eliteIn(s, chapterElite(s.config.chapter));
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

/** An elite of `kind` comes in; its id. */
function eliteIn(s: SimState, kind: EliteKind): number {
  const p = s.players[0];
  const e = newEliteOf(s, kind);
  spawnPoint(s, p.x, p.y, e);
  arm(s, e, false);
  s.elites.push(e);
  return e.id;
}

/**
 * Behind an Elite door one elite more comes on the yard's SIGN_YARD.eliteWave, beside those the waves
 * bring: whether it comes on `wave`, or has come before.
 */
function eliteSign(s: SimState, wave: number): 'comes' | 'came' | null {
  const w = yardWave(wave) - SIGN_YARD.eliteWave;
  if (s.yard?.stage?.sign !== 'elite' || w < 0) return null;
  return w === 0 ? 'comes' : 'came';
}

function nextWave(s: SimState, events: SimEvent[]): void {
  beginWave(s, s.wave + 1);
  events.push({ type: 'wave', wave: s.wave });
}

function win(s: SimState, events: SimEvent[]): void {
  s.outcome = 'won';
  for (const p of s.players) payBet(p);
  events.push({ type: 'cleared' });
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
  if (s.yard?.stage && hallWave(s.config, s.wave)) {
    if (hallTick(s, s.yard.stage, events)) {
      burstHorde(s, events);
      win(s, events);
    }
    return;
  }
  if (s.yard) setStep(s, s.yard, events);
  if (isMidBoss(s.wave, last) && (s.elites.length > 0 || (s.boss && s.boss.phase !== 'down'))) return;
  if (s.wave === last) {
    if (s.boss && s.boss.phase !== 'down') return;
    if (s.rush.length > 0) {
      if (!s.boss || s.boss.t >= ACTS.rushAfter) rushNext(s, events);
      return;
    }
    win(s, events);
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
