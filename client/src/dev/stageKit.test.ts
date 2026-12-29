import { CHAPTERS } from '@hk/engine/chapters';
import { SUTRA_IDS } from '@hk/engine';
import { expect, it } from 'vitest';
import { STAGE } from '@hk/engine/stage';
import { loadout } from '../meta/loadout';
import { newSave } from '../meta/save';
import { stageKit } from './stageKit';

it('brings every stage the gear it was tuned with, and the first of all what a new save holds', async () => {
  expect(await stageKit(1, 1)).toEqual({ bonus: loadout(newSave()).bonus, sutras: [] });
  let attack = 0;
  for (let c = 1; c <= CHAPTERS; c++) {
    // over a chapter he grows; from a stage to the next the middle of a few journeys may waver
    for (let k = 1; k <= STAGE.count; k++) {
      const kit = await stageKit(c, k);
      if (c + k > 2) expect(kit.bonus.attack, `stage ${c}-${k}`).toBeGreaterThan(0);
      expect(SUTRA_IDS).toEqual(expect.arrayContaining([...kit.sutras]));
    }
    const last = (await stageKit(c, STAGE.count)).bonus.attack!;
    expect(last, `chapter ${c}`).toBeGreaterThanOrEqual(attack);
    attack = last;
  }
  expect(await stageKit(CHAPTERS + 1, 1)).toEqual(await stageKit(CHAPTERS, STAGE.count));
});
