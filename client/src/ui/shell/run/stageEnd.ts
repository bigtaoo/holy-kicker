import type { SimState } from '@hk/engine';
import { demoStageReward } from '../../../dev/stageRewardDemo';
import type { StagePick } from '../../../game/scene';
import { runStars } from '../../../meta/progress';
import type { SaveData } from '../../../meta/save';
import { clearStage } from '../../../meta/stageClear';
import { stageCleared, stageNumber, stageTrack } from '../../../meta/stages';
import { tenthsOf } from '../../hud/clearTime';
import type { StageReward } from '../../hud/stageStrip';
import type { RunHost } from './runFlow';

// What a won yard stage leaves behind (docs/yard-design.md section 9), called once per run by runFlow.ts, for the
// strip in the hall and for the results after a chapter's fifth stage alike.

/** The time the run's clock runs against: the stage's best, 0 for one cleared without a time, null (no clock) before its first clear. */
export function stageBest(save: SaveData, at: StagePick): number | null {
  const n = stageNumber(at.chapter, at.stage), hard = !!at.hard;
  return stageCleared(save, n, hard) ? stageTrack(save, hard).times[n - 1] : null;
}

/**
 * Keeps the stage `at` won in `s` and says what the strip shows for it. A link's stage (?direct&yard=8-3) plays with
 * gear of its own and keeps nothing.
 *
 * The pay goes in here: meta/stagePay.ts works out copper, drops and grit from this run and the save as it was before
 * the clear, they join `clear.save` in the one commit below, and what they were takes the made-up reward's place.
 */
export function endStage(h: RunHost, s: SimState, at: StagePick): StageReward | null {
  // nothing pays a stage yet: a development build shows made-up rewards, any other none, so it ends on the results
  const shown = import.meta.env.DEV ? demoStageReward(at.stage) : null;
  if (!at.live) return shown;
  const p = s.players[0];
  const stars = runStars(true, p.revives < s.config.revives, p.lowest);
  const clear = clearStage(h.save(), { chapter: at.chapter, stage: at.stage, hard: !!at.hard, stars, tenths: tenthsOf(s.tick) });
  h.commit(clear.save);
  return shown && { ...shown, stars, opens: clear.opens };
}
