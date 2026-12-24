import { CHAPTERS } from '@hk/engine/chapters';
import { SUTRA_IDS } from '@hk/engine';
import { expect, it } from 'vitest';
import { stageKit } from './stageKit';

it('brings every chapter the gear its stages were tuned with, and chapter 1 none', async () => {
  expect(await stageKit(1)).toEqual({ bonus: {}, sutras: [] });
  let attack = 0;
  for (let c = 2; c <= CHAPTERS; c++) {
    const kit = await stageKit(c);
    expect(kit.bonus.attack, `chapter ${c}`).toBeGreaterThanOrEqual(attack);
    attack = kit.bonus.attack!;
    expect(SUTRA_IDS).toEqual(expect.arrayContaining([...kit.sutras]));
  }
});
