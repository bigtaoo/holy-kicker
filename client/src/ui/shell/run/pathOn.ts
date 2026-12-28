import { liveStage } from '../../../game/scene';
import { stagesLive } from '../../../meta/stagesLive';
import { firstPick, pathOf } from '../../lobby/stagePath';
import type { SettleKit } from './runEnds';

/**
 * Plays on in `chapter` the way the player's path goes now (meta/stagesLive.ts): its open field, or the stage its
 * path would pick. For a run kept from before the yard stages were turned on or off, whose results lead on in
 * the other form.
 */
export function playPath(h: SettleKit['host'], chapter: number, from: 'again' | 'next'): void {
  if (!stagesLive()) return h.play(chapter, undefined, from);
  const { hard } = h.save();
  const stage = (firstPick(pathOf(h.save(), chapter, hard)) ?? 0) + 1;
  Object.assign(h.scene, liveStage(chapter, stage, hard));
  h.play(chapter, undefined, from, 'yard');
}
