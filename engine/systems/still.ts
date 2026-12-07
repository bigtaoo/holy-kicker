// Whether a mob holds its ground this tick: each map's mobs have their own ways (planted, frozen,
// staring...). Its own module so the horde step and combat can ask without importing every map
// system through horde.ts.
import { type Mob, underground } from '../state';
import { bogStill } from './bog';
import { frozen } from './frost';
import { marketStill } from './market';
import { peakStill } from './peak';
import { templeStill } from './temple';

/** Whether mob `m` holds its ground this tick (underground, planted, staring, frozen...): the horde step leaves it where it is, and so do pushes like Wrath's. */
export function mobStill(m: Mob): boolean {
  return underground(m) || templeStill(m) || bogStill(m) || frozen(m) || marketStill(m) || peakStill(m);
}
