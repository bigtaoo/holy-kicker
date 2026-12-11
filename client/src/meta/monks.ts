import type { MonkId } from '@hk/engine';
import { MONK_IDS } from '@hk/engine/content';
import { BALANCE } from './balance';
import type { SaveData } from './save';
import { monkOpen } from './unlocks';

// The monks (docs/content.md "Monks"): the kicker is everyone's from the start, the fat monk
// and the novice are bought once with jade (BALANCE.monks) in the lobby's monk panel, once their
// chapter is cleared (BALANCE.unlocks.monks); the one
// chosen plays every run (Shell passes it to the engine as RunConfig.monk).

export function ownsMonk(save: Pick<SaveData, 'monks'>, id: MonkId): boolean {
  return (save.monks & (1 << MONK_IDS.indexOf(id))) !== 0;
}

export function monkPrice(id: MonkId): number {
  return BALANCE.monks[id];
}

/** Buys and picks monk `id`; null when it is owned already, still locked or the jade is short. */
export function buyMonk(save: SaveData, id: MonkId): SaveData | null {
  if (ownsMonk(save, id) || !monkOpen(save, id) || save.jade < monkPrice(id)) return null;
  return { ...save, jade: save.jade - monkPrice(id), monks: save.monks | (1 << MONK_IDS.indexOf(id)), monk: id };
}

/** Plays as an owned monk from the next run on. */
export function chooseMonk(save: SaveData, id: MonkId): SaveData {
  return ownsMonk(save, id) ? { ...save, monk: id } : save;
}

/** A monk open to buy and not owned yet that the jade would buy: the lobby marks the monk button. */
export function monkAffordable(save: SaveData): boolean {
  return MONK_IDS.some((id) => !ownsMonk(save, id) && monkOpen(save, id) && save.jade >= monkPrice(id));
}
