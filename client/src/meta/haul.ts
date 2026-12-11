import type { MonkId } from '@hk/engine';
import { MONK_IDS } from '@hk/engine/content';
import { grantDye } from './dyes';
import { addDrops, type Drop } from './gear';
import type { SaveData } from './save';

/** What a chest or a patrol pays: copper, jade and gear (and a welcome gift a monk, an event's last step a dye). */
export interface Haul {
  copper: number;
  jade: number;
  drops: Drop[];
  monk?: MonkId;
  /** Robe dyes (BALANCE.dyes.list indexes), each for every monk. */
  dyes?: number[];
}

export function payHaul(save: SaveData, haul: Haul): SaveData {
  const monks = haul.monk ? save.monks | (1 << MONK_IDS.indexOf(haul.monk)) : save.monks;
  let out: SaveData = { ...save, copper: save.copper + haul.copper, jade: save.jade + haul.jade, gear: addDrops(save.gear, haul.drops),
    monks };
  for (const d of haul.dyes ?? []) for (const monk of MONK_IDS) out = grantDye(out, monk, d);
  return out;
}
