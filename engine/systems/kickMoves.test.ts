import { describe, expect, it } from 'vitest';
import { DEFAULT_RUN, type RunConfig } from '../config';
import type { MonkId } from '../content';
import { Engine } from '../Engine';
import type { SimEvent } from '../events';
import type { PlayerCommand } from '../input';
import { KICK, killFill, MONK_KICK } from '../kick';
import { toFp } from '../math/fixed';
import { newElite, newMob } from '../state';
import { downMob } from './combat';
import { hurtPlayer } from './players';

// Each monk's own Holy Kick and charge (kick.ts MONK_KICK, systems/kickMoves.ts).

const LEFT = 32768;
const cmd = (tick: number, kick = false, moveMag = 0, moveBrad = 0): PlayerCommand => ({
  owner: 0,
  tick,
  moveBrad,
  moveMag,
  ...(kick ? { kick } : {}),
});

/** A sandbox run as `monk` with no mobs of its own. */
function sandbox(monk: MonkId): Engine {
  const run: RunConfig = { ...DEFAULT_RUN, seed: 3, mobs: 0, elite: false, boss: false, monk };
  return new Engine(run);
}

describe('monk kicks', () => {
  it('fills each monk his own way', () => {
    const kicker = sandbox('kicker').state.players[0];
    expect(killFill(kicker, kicker.x, kicker.y, true)).toBe(MONK_KICK.critFill);
    expect(killFill(kicker, kicker.x, kicker.y, false)).toBe(1);
    const fat = sandbox('fat').state.players[0];
    expect(killFill(fat, fat.x + MONK_KICK.near - 1000, fat.y, false)).toBe(MONK_KICK.nearFill);
    expect(killFill(fat, fat.x + MONK_KICK.near + 1000, fat.y, true)).toBe(1);
    const novice = sandbox('novice').state.players[0];
    expect(killFill(novice, novice.x, novice.y, true)).toBe(1);
  });

  it('fills the kill of a mob next to the fat monk twice', () => {
    const e = sandbox('fat');
    const p = e.state.players[0];
    e.state.mobs.push(newMob(p.x + toFp(100), p.y, 1), newMob(p.x + toFp(900), p.y, 1));
    const events: SimEvent[] = [];
    downMob(e.state, events, 0, p, false);
    expect(p.charge).toBe(MONK_KICK.nearFill);
    downMob(e.state, events, 1, p, false);
    expect(p.charge).toBe(MONK_KICK.nearFill + 1);
  });

  it('fills the running novice, never the standing one', () => {
    const e = sandbox('novice');
    const p = e.state.players[0];
    for (let k = 0; k < 30; k++) e.step([cmd(e.nextTick)]);
    expect(p.charge).toBe(0);
    for (let k = 0; k < 60; k++) e.step([cmd(e.nextTick, false, 255)]);
    expect(p.charge).toBeGreaterThan(0);
    expect(p.charge).toBe(Math.min(KICK.full, Math.trunc(p.travel / MONK_KICK.runStep)));
  });

  it('bumps every mob around the fat monk out in a ring', () => {
    const e = sandbox('fat');
    const s = e.state;
    const p = s.players[0];
    const r = toFp(200);
    s.mobs.push(newMob(p.x + r, p.y, 1), newMob(p.x - r, p.y, 1), newMob(p.x, p.y + r, 1), newMob(p.x, p.y - r, 1));
    s.mobs.push(newMob(p.x + toFp(500), p.y + toFp(500), 1e9));
    s.elites.push(newElite(p.x + toFp(150), p.y + toFp(150), 1, 1e9));
    p.charge = KICK.full;
    const events = e.step([cmd(e.nextTick, true)]);
    const ring = events.find((v) => v.type === 'kickRing');
    expect(ring && ring.type === 'kickRing' && ring.n).toBe(4);
    expect(p.charge).toBe(0);
    expect(s.flyers.length).toBeGreaterThanOrEqual(4);
    const out = s.flyers.slice(0, 4).map((f) => [Math.sign(f.vx), Math.sign(f.vy)]);
    expect(out).toEqual([[1, 0], [-1, 0], [0, 1], [0, -1]]);
    expect(s.flyers[0].range).toBe(MONK_KICK.ringRange);
    // the sandbox keeps its elite's health (combat.ts damage): the blow and the stun show it was struck
    expect(events.some((v) => v.type === 'hit' && v.kind === 'elite')).toBe(true);
    expect(s.elites[0].stun).toBeGreaterThan(0);
    expect(s.mobs[4].hp).toBe(1e9);
  });

  it('keeps the fat monk charged when no mob is near', () => {
    const e = sandbox('fat');
    const p = e.state.players[0];
    e.state.mobs.push(newMob(p.x + toFp(900), p.y, 1));
    p.charge = KICK.full;
    const events = e.step([cmd(e.nextTick, true)]);
    expect(events.some((v) => v.type === 'kickRing')).toBe(false);
    expect(p.charge).toBe(KICK.full);
  });

  it('flies the novice through the horde, untouchable, pushing it aside', () => {
    const e = sandbox('novice');
    const s = e.state;
    const p = s.players[0];
    const x0 = p.x;
    s.mobs.push(newMob(p.x + toFp(250), p.y, 1e9), newMob(p.x + toFp(500), p.y, 1e9), newMob(p.x + toFp(500), p.y + toFp(600), 1e9));
    p.charge = KICK.full;
    const all = [...e.step([cmd(e.nextTick, true)])];
    const dash = all.find((v) => v.type === 'kickDash');
    expect(dash && dash.type === 'kickDash' && dash.dx > 0 && dash.dy === 0).toBe(true);
    expect(p.charge).toBe(0);
    expect(p.dash).toBeDefined();
    const hp = p.hp;
    hurtPlayer(s, all, 0, 50);
    expect(p.hp).toBe(hp);
    for (let k = 0; k < MONK_KICK.dashTicks + 2 && p.dash; k++) all.push(...e.step([cmd(e.nextTick)]));
    const end = all.find((v) => v.type === 'kickDashEnd');
    expect(end && end.type === 'kickDashEnd' && end.hits).toBe(2);
    expect(end && end.type === 'kickDashEnd' && end.stopped).toBe(false);
    expect(p.dash).toBeUndefined();
    expect(p.x - x0).toBeGreaterThan(MONK_KICK.dashRange - toFp(50));
    expect(s.mobs[0].hp).toBeLessThan(1e9);
    expect(Math.abs(s.mobs[0].y - p.y)).toBeGreaterThan(MONK_KICK.dashPush / 2);
    expect(s.mobs[2].hp).toBe(1e9);
  });

  it('flies the way the novice runs, and an elite stops him', () => {
    const e = sandbox('novice');
    const s = e.state;
    const p = s.players[0];
    s.elites.push(newElite(p.x - toFp(400), p.y, 1, 1e9));
    p.charge = KICK.full;
    const all = [...e.step([cmd(e.nextTick, true, 255, LEFT)])];
    const dash = all.find((v) => v.type === 'kickDash');
    expect(dash && dash.type === 'kickDash' && dash.dx < 0).toBe(true);
    for (let k = 0; k < MONK_KICK.dashTicks + 2 && p.dash; k++) all.push(...e.step([cmd(e.nextTick, false, 255, LEFT)]));
    const end = all.find((v) => v.type === 'kickDashEnd');
    expect(end && end.type === 'kickDashEnd' && end.stopped).toBe(true);
    expect(all.some((v) => v.type === 'hit' && v.kind === 'elite')).toBe(true);
  });
});
