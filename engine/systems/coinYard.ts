// The swarm yard behind a Coin door (doors.ts SIGN_YARD.coin): the map's pack kind takes the horde's
// place, frail, and every one of them leaves more than a horde mob's gem. The mobs keep
// their places in s.mobs and change kind while they rest between two yards.
import { MIX, tempKind } from '../config';
import { SIGN_YARD, type SignId } from '../doors';
import type { SimEvent } from '../events';
import type { StageRun } from '../stage';
import type { Mob, SimState } from '../state';
import { MOB_GEM } from './combat';
import { curseHp } from './curses';
import { dropGem } from './drops';
import { chapterPack, fewKind, gemShare, runMobHp, runNewcomer } from './waves';

/** Whether the hero is in a swarm yard. */
export function coinYard(s: SimState): boolean {
  return s.yard?.stage?.sign === 'coin';
}

/**
 * The horde at rest between two yards changes kind: into the swarm yard's as he enters one, back into
 * the wave's as he leaves one (`from`).
 */
export function castYard(s: SimState, st: StageRun, from: SignId | null): void {
  if (st.sign !== 'coin' && from !== 'coin') return;
  const pack = chapterPack(s.config.chapter).kind;
  s.mobs.forEach((m, i) => {
    if (m.hp === 0 && !tempKind(m.kind)) m.kind = st.sign === 'coin' ? pack : runNewcomer(s.config, s.wave + 1, i);
  });
}

/** The health a swarm yard's mob comes in with, `hp` being its kind's (the curse on it included). */
export function frail(hp: number): number {
  return Math.max(1, Math.trunc((hp * SIGN_YARD.coin.hp) / 100));
}

/** What mob `m`, down, leaves on top of its kind's own gem to make it SIGN_YARD.coin.gems percent of a horde mob's. */
export function coinGem(s: SimState, m: Mob, x: number, y: number): void {
  const share = gemShare(s.config, s.wave);
  const owed = Math.trunc((share * SIGN_YARD.coin.gems) / 100) - (fewKind(m.kind) ? MIX.swarmGemPercent : share);
  const gems = Math.trunc(owed / 100) + (s.drop.chance(owed % 100, 100) ? 1 : 0);
  if (gems > 0) dropGem(s, x, y, MOB_GEM * gems);
}

/** The tick's kills in a swarm yard: its mobs count for the wave whatever their kind, leave their gems and come back frail. */
export function coinKills(s: SimState, events: readonly SimEvent[]): void {
  const { kind } = chapterPack(s.config.chapter);
  for (const e of events) {
    if (e.type !== 'mobDown') continue;
    const m = s.mobs[e.index];
    if (m?.kind !== kind) continue;
    if (fewKind(kind)) s.waveKills++;
    coinGem(s, m, e.x, e.y);
    m.hp = Math.min(m.hp, frail(curseHp(s, runMobHp(s.config, s.wave, kind))));
  }
}
