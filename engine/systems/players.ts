import { BALL, HARD, HERO, HURT, ladder, LADDER, rampChapter, TEMPLE, ZEN, type MobKind } from '../config';
import { curseHurt } from './curses';
import { siteCard } from './variety';
import { fixedHand } from '../content';
import { frostChill } from './affixMoves';
import { burst, chill, frozen, snowballBlow } from './frost';
import type { HurtSource, SimEvent } from '../events';
import { MAG_FULL, type PlayerCommand } from '../input';
import { dist, dist2, FP } from '../math/fixed';
import { cosB, sinB, TRIG_ONE } from '../math/trig';
import { playerOf, underground, type Player, type SimState } from '../state';
import { bowlLevel, flagOf, pickCard, relicCooldown, relicLevel, relicPct, stat } from './build';
import { FORM } from '../forms';
import { bowlInAir, throwBowl } from './bowl';
import { bigTarget, bossIndex, kickTarget, launchBall, markOf, nearestTarget, targetAt } from './combat';
import { spawnPoint } from './horde';
import { CLEAR, clearOf } from '../obstacles';
import { keepIn, walledRun } from '../walls';
import { dashStep } from './kickMoves';
import { runFill } from '../kick';
import { curveWave, runHurt } from '../stage';
import { breakBell, pickBlast } from './spells';
import { fishStart, tap } from './fish';
import { blowShare } from './waves';
import { staffStart, sweep } from './staff';
import { holyKick } from './holyKick';
import { ban, reroll, skip } from './cardActions';
import { groundMove, groundStill, groundTop, stageChase, stageMove } from './running';

// The hero: moves with the stick (easing into and out of a run), auto-kicks the cuju at the
// nearest enemy (the boss first) or swings the staff when one comes close (systems/staff.ts) or taps the
// wooden fish (systems/fish.ts) or throws the alms bowl (systems/bowl.ts) (prayer beads circle him:
// systems/beads.ts), and loses health when something reaches him (at most one
// blow per hurt cooldown; a Golden Bell takes the blow instead). Kick and hurt are one-shot actions; hurt interrupts a kick before
// its foot meets the ball. At 0 health he is down until a revive; the sandbox (waves 0) only
// flinches. Standing still for ZEN.enter puts him in Zen: relic attacks started then hit harder
// (relicPct in systems/build.ts).

export function applyInput(s: SimState, events: SimEvent[], cmds: readonly PlayerCommand[]): void {
  for (const c of cmds) {
    const p = playerOf(s, c.owner);
    if (!p) continue;
    p.moveBrad = c.moveBrad & 65535;
    p.moveMag = Math.max(0, Math.min(MAG_FULL, c.moveMag | 0));
    if (c.revive && p.dead && p.revives > 0) revive(s, events, p);
    if (c.ban !== undefined) ban(s, events, p, c.ban | 0);
    else if (c.reroll) reroll(s, events, p, !!c.ad);
    else if (c.skip) skip(s, events, p);
    else if (c.pick !== undefined && p.offer[c.pick | 0]) {
      const blast = p.hand;
      if (fixedHand(p.offer[0].kind) && p.offer[0].kind !== 'shrine') siteCard(s, events, p, c.pick | 0);
      else pickCard(s, events, p, c.pick | 0);
      if (blast) pickBlast(s, events, p);
    }
    if (c.kick) holyKick(s, events, p);
  }
}

/** Back on his feet at full health, briefly untouchable, with the nearby horde sent away. */
function revive(s: SimState, events: SimEvent[], p: Player): void {
  p.revives--;
  p.dead = false;
  p.hp = p.maxHp;
  p.hurtCd = HERO.reviveGuard;
  const r2 = HERO.reviveClear * HERO.reviveClear;
  for (const m of s.mobs) if (dist2(m.x - p.x, m.y - p.y) < r2) spawnPoint(s, p.x, p.y, m);
  if (s.outcome === 'lost') s.outcome = 'playing';
  events.push({ type: 'revive', owner: p.owner });
}

export function movePlayers(s: SimState, events: SimEvent[]): void {
  const ease = s.config.heroEase;
  for (const p of s.players) {
    p.px = p.x;
    p.py = p.y;
    if (p.dead) {
      p.vx = p.vy = 0;
      p.moving = false;
      p.still = 0;
      if (s.ground) groundStill(s, p);
      if (s.yard?.stage) stageMove(s.yard.stage, p, 0);
      continue;
    }
    if (p.dash) {
      // the novice's Flying Kick carries him instead of his legs
      dashStep(s, events, p);
      if (walledRun(s.config)) keepIn(s.config, p);
      clearOf(s, p, CLEAR.hero);
      p.moving = true;
      p.live++;
      p.moved++;
      p.travel += dist(p.vx, p.vy);
      p.still = 0;
      continue;
    }
    // a frost child's breath slows him (systems/frost.ts), a mask dancer's strike too (systems/running.ts)
    let top = Math.trunc((Math.trunc((HERO.speed * (100 + stat(p, 'speed'))) / 100) * chill(s, p)) / 100);
    if (s.variety) top = Math.trunc((top * frostChill(s, p)) / 100);
    if (s.ground) top = groundTop(s, p, top);
    const speed = Math.trunc((p.moveMag * top) / MAG_FULL);
    const cos = cosB(p.moveBrad);
    const tx = Math.trunc((cos * speed) / TRIG_ONE);
    const ty = Math.trunc((sinB(p.moveBrad) * speed) / TRIG_ONE);
    p.vx += Math.trunc(((tx - p.vx) * ease) / 1000);
    p.vy += Math.trunc(((ty - p.vy) * ease) / 1000);
    p.x += p.vx;
    p.y += p.vy;
    if (walledRun(s.config)) keepIn(s.config, p);
    clearOf(s, p, CLEAR.hero);
    if (s.ground) groundMove(s, p, top);
    if (s.yard?.stage) stageMove(s.yard.stage, p, top);
    p.moving = p.moveMag > HERO.moveMag;
    p.live++;
    if (p.moving) p.moved++;
    const step = dist(p.vx, p.vy);
    p.travel += step;
    if (p.moving) runFill(s, events, p, step);
    // Stillness: standing still charges the relic, moving drops it at once
    const was = p.still;
    p.still = p.moving ? 0 : Math.min(ZEN.enter, p.still + 1);
    if (p.still === ZEN.enter && was < ZEN.enter) events.push({ type: 'zen', owner: p.owner });
    if (p.action === 'none' && p.moveMag > 0 && cos !== 0) p.facing = cos < 0 ? -1 : 1;
  }
}

/** What a hurt of `value` takes on wave `wave` of chapter `chapter` (LADDER.hurt, HARD.hurt more in hard mode, ramped in over the run). */
export function chapterHurt(chapter: number, value: number, wave: number, hard = false): number {
  const pct = rampChapter(ladder(LADDER.hurt, chapter, hard, HARD.hurt), wave);
  return Math.trunc((value * pct) / 100);
}

export function hurtPlayer(s: SimState, events: SimEvent[], owner: number, value: number, src: HurtSource = 'mob', x = 0, y = 0): void {
  const p = playerOf(s, owner);
  if (!p || p.dead || p.hurtCd > 0) return;
  if (breakBell(s, events, p)) return;
  // Focus keeps the hero untouchable a little longer
  p.hurtCd = Math.trunc((HERO.hurtCooldown * (100 + stat(p, 'guard'))) / 100);
  p.action = 'hurt';
  p.actionT = 0;
  const blow = Math.trunc((value * runHurt(s.config, s.wave)) / 100);
  const dealt = s.config.waves > 0 ? Math.min(p.hp, curseHurt(s, Math.trunc((blow * stageChase(s, p)) / 100))) : 0;
  p.hp -= dealt;
  p.lowest = Math.min(p.lowest, Math.trunc((p.hp * 100) / p.maxHp));
  events.push({ type: 'hurt', owner, value: dealt, src, x, y });
  if (p.hp > 0) return;
  p.dead = true;
  p.action = 'none';
  events.push({ type: 'heroDown', owner });
}

/** Kick timing: start a kick at a target in range, launch the ball when the foot connects. */
export function kickSystem(s: SimState, events: SimEvent[]): void {
  for (const p of s.players) {
    if (p.dead) continue;
    if (p.kickCd > 0) p.kickCd--;
    if (p.hurtCd > 0) p.hurtCd--;
    if (p.action !== 'none') {
      p.actionT++;
      if (p.action === 'kick' && !p.struck && p.actionT >= HERO.strikeAt) {
        p.struck = true;
        if (p.relicId === 'staff') sweep(s, events, p);
        else if (p.relicId === 'fish') tap(s, events, p);
        else if (p.relicId === 'bowl') throwBowl(s, p);
        else strike(s, p);
      }
      if (p.actionT >= (p.action === 'kick' ? HERO.kickTicks : HERO.hurtTicks)) p.action = 'none';
    }
    // the prayer beads turn by themselves (systems/beads.ts)
    if (p.relicId === 'beads' || p.kickCd > 0 || p.action !== 'none') continue;
    // one alms bowl in the air at a time (systems/bowl.ts)
    if (p.relicId === 'bowl' && bowlInAir(s, p)) continue;
    const near = kickTarget(s, p, attackRange(p));
    // the cuju also goes off for a boss or an elite as far as its lock reaches
    const t = near < 0 && p.relicId === 'ball' ? bigTarget(s, p, BALL.lockRange) : near;
    if (t < 0) continue;
    const dx = targetAt(s, t)!.x - p.x;
    if (dx !== 0) p.facing = dx < 0 ? -1 : 1;
    p.action = 'kick';
    p.actionT = 0;
    p.struck = false;
    p.kickCd = relicCooldown(p);
    events.push({ type: 'kick', owner: p.owner, dir: p.facing });
  }
}

/** How close a target has to be for the relic to go off. */
function attackRange(p: Player): number {
  if (p.relicId === 'staff') return staffStart(p);
  if (p.relicId === 'fish') return fishStart(p);
  if (p.relicId === 'bowl') return bowlLevel(p).reach;
  return HERO.kickRange;
}

/**
 * The foot meets the ball: launch it from the foot at the target, or straight ahead; a boss or
 * an elite within BALL.lockRange and on screen comes first, and the ball flies at it through the horde.
 */
function strike(s: SimState, p: Player): void {
  const big = bigTarget(s, p, BALL.lockRange);
  const t = big >= 0 ? big : kickTarget(s, p, HERO.strikeRange);
  const fx = p.x + p.facing * HERO.footOffset;
  const target = t >= 0 ? targetAt(s, t)! : null;
  const r = relicLevel(p);
  const b = launchBall(
    s,
    p.owner,
    fx,
    p.y,
    target ? target.x : fx + p.facing * 100 * FP,
    target ? target.y : p.y,
    r.hits,
    relicPct(p, r.damage),
    p.awakened,
    big >= 0 ? markOf(s, big) : 0,
  );
  if (flagOf(p) === 'heavy') b.heavy = FORM.heavyKnock;
}

/**
 * Anything touching a player hurts them, by what it is; the horde hits harder in later waves,
 * and a mob's blow harder for every other mob pressing in on him (HURT.crowdPercent), so
 * standing in the middle of the horde costs more than brushing past it.
 */
export function contactSystem(s: SimState, events: SimEvent[]): void {
  for (const p of s.players) {
    if (p.dead) continue;
    const t = nearestTarget(s, p.x, p.y, HERO.hurtDist);
    if (t < 0) continue;
    const mob = () => mobHurt(s);
    const value = t < s.mobs.length
      ? mobBlow(s.mobs[t].kind, mob)
      : t < bossIndex(s)
      ? HURT.elite
      : HURT.boss;
    if (t >= s.mobs.length) {
      const big = t < bossIndex(s) ? s.elites[t - s.mobs.length] : s.boss;
      hurtPlayer(s, events, p.owner, value, t < bossIndex(s) ? 'elite' : 'boss', big?.x ?? p.x, big?.y ?? p.y);
      continue;
    }
    const press = pressing(s, p);
    const m = s.mobs[t];
    const blow = m.kind === 'snowball' ? snowballBlow(m, value) : value;
    // a snowball bursts on a hero it can hit, not on one still untouchable from the last blow
    const open = p.hurtCd === 0;
    hurtPlayer(s, events, p.owner, Math.trunc((blow * (100 + HURT.crowdPercent * press)) / 100),
      press >= HURT.crowdSource ? 'crowd' : 'mob', m.x, m.y);
    if (m.kind === 'snowball' && open) burst(s, m, p, events);
  }
}

/** A horde mob's blow this wave; a mob of chapter 1's bigger opening horde hits for its share (blowShare). */
export function mobHurt(s: SimState): number {
  return Math.max(1,
    Math.trunc(
      ((HURT.mob + Math.trunc(curveWave(s.config, s.wave) / 10) * HURT.mobPerTenWaves) * blowShare(s.config, s.wave)) / 100,
    ));
}

/**
 * What a horde mob of `kind` hits for: wisps, shards, rats and mosquitoes little, a tomb beast more, the rest
 * `mob()` (a snowball more as it rolls).
 */
function mobBlow(kind: MobKind, mob: () => number): number {
  if (kind === 'swarm' || kind === 'shard' || kind === 'rat' || kind === 'mosquito') return HURT.swarm;
  return kind === 'beast' ? Math.trunc((mob() * TEMPLE.beast.hurtPercent) / 100) : mob();
}

/** Mobs pressing in on p (within HURT.crowdDist) besides the one that hits, up to HURT.crowdMax. */
function pressing(s: SimState, p: Player): number {
  const r2 = HURT.crowdDist * HURT.crowdDist;
  let n = -1;
  for (const m of s.mobs) {
    if (m.hp > 0 && !underground(m) && !frozen(m) && dist2(m.x - p.x, m.y - p.y) < r2 && ++n === HURT.crowdMax) break;
  }
  return Math.max(0, n);
}
