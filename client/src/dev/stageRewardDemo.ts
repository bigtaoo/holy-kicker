import type { StageReward } from '../ui/hud/stageStrip';

// Dev only: a stand-in for what a won stage pays, so its strip (ui/hud/stageStrip.ts) can be looked at before
// the stages pay anything. Round made-up numbers, not a proposal: the pay module's take their place.

const DEMO: readonly StageReward[] = [
  { stars: 3, copper: 100, chest: null, drops: [] },
  { stars: 2, copper: 100, chest: null, drops: [{ item: 'robe', tier: 1 }] },
  { stars: 1, copper: 1000, chest: { copper: 100, jade: 10 }, drops: [{ item: 'robe', tier: 2 }, { item: 'robe', tier: 1 }] },
  { stars: 3, copper: 1000, chest: { copper: 1000, jade: 100 }, drops: [] },
];

/** What a won stage `stage` of its chapter is shown to pay. */
export const demoStageReward = (stage: number): StageReward => DEMO[(stage - 1) % DEMO.length];
