import { describe, expect, it } from 'vitest';
import { t } from '../../../../i18n';
import { BALANCE } from '../../../../meta/balance';
import { formGoal, formName } from '../../../gear/formText';
import { buttonNear, lobbyRig, reload, tapAt, words } from '../../../../testkit/lobbyRig';
import { findTap, type ShellRig } from '../../../../testkit/testShell';

const [R1, R2, R3] = BALANCE.mastery.ranks;

/** Taps the chosen relic's badge on the Play tab, which opens its forms. */
async function openForms(rig: ShellRig, relic: string): Promise<void> {
  const badge = findTap(rig.app.stage, `relic_${relic}`);
  if (!badge) throw new Error(`no ${relic} badge`);
  tapAt(rig.app.stage, badge);
  await rig.tick(2);
}

describe('relic forms, tapped through', { timeout: 30_000 }, () => {
  it('shows the locked forms with the waves that open them', async () => {
    const rig = await lobbyRig({ relic: 'ball' });
    await openForms(rig, 'ball');
    const shown = words(rig);
    expect(shown).toContain(t('mastery.title', { relic: t('relic.ball.name') }));
    expect(shown).toContain(t('mastery.using'));
    expect(shown).toContain(formGoal('ball', 1));
    expect(shown).toContain(formGoal('ball', 2));
    expect(shown).not.toContain(t('mastery.use'));
    expect(rig.faults).toEqual([]);
  });

  it('plays an opened form, named in the relic row and kept after a reload', async () => {
    const rig = await lobbyRig({ relic: 'ball', mastery: { ball: R2, staff: 0, fish: 0, beads: 0, bowl: 0 } });
    await openForms(rig, 'ball');
    tapAt(rig.app.stage, buttonNear(rig, t('mastery.use'), formName('ball', 2)));
    await rig.tick(2);
    expect(rig.store.load().forms.ball).toBe(2);
    tapAt(rig.app.stage, findTap(rig.app.stage, t('common.back'))!);
    await rig.tick(2);
    expect(words(rig).some((w) => w.includes(`${t('relic.ball.name')} · ${formName('ball', 2)}`))).toBe(true);
    const again = await reload(rig);
    expect(again.store.load().forms.ball).toBe(2);
    expect([...rig.faults, ...again.faults]).toEqual([]);
  });

  it('says a mastered relic is mastered', async () => {
    const rig = await lobbyRig({ relic: 'ball', mastery: { ball: R3 + 7, staff: R1, fish: 0, beads: 0, bowl: 0 } });
    await openForms(rig, 'ball');
    expect(words(rig)).toContain(t('mastery.mastered', { waves: R3 + 7 }));
    expect(words(rig)).toContain(t('mastery.rank', { n: 3 }));
    expect(rig.faults).toEqual([]);
  });
});
