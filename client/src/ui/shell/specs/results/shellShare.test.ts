import { afterEach, describe, expect, it, vi } from 'vitest';
import { weeklyOf } from '../../../../../../server/src/challenge';
import { t } from '../../../../i18n';
import { API, boardServer } from '../../../../testkit/boardServer';
import { lobbyRig } from '../../../../testkit/lobbyRig';
import { clearedChapterOne, endRun, findTap, rawKeys, tap, tapNamed, tapWhenUp, type ShellRig } from '../../../../testkit/testShell';
import { cardDay, cardFile } from '../../../share/shareCard';

// The results' Share button on the real Shell (ui/share/, docs/live-ops.md "Share card"): a run's
// card in a preview, sent through the share sheet, saved, or its link copied, each counted and
// none rewarded; a host with no way to send it shows no button.

afterEach(() => vi.unstubAllGlobals());

const FILE = cardFile('holy-kicker', cardDay(new Date()));

/** A lost chapter run at wave 6 (5 cleared), up to its results with the parts all in. */
async function fall(rig: ShellRig): Promise<void> {
  await tapNamed(rig, 'play');
  await rig.until(() => rig.shell.place() === 'run');
  rig.shell.run!.engine.state.wave = 6;
  endRun(rig, 'lost');
  await rig.until(() => rig.shell.place() === 'results' || findTap(rig.app.stage, t('run.giveUp')) !== null);
  if (rig.shell.place() === 'run') tap(findTap(rig.app.stage, t('run.giveUp'))!);
  await rig.until(() => rig.shell.place() === 'results');
  await rig.tick(240);
}

/** Opens the preview from the card's Share button. */
async function preview(rig: ShellRig): Promise<void> {
  await tapNamed(rig, 'share');
  await rig.until(() => rig.texts().includes(t('shareCard.heading')));
}

describe('the share card', { timeout: 30000 }, () => {
  it('is not offered where the host can neither share, save nor link', async () => {
    const rig = await lobbyRig(clearedChapterOne());
    await fall(rig);
    expect(findTap(rig.app.stage, 'share')).toBeNull();
  });

  it("on a phone: the preview shows the run, Share hands the picture and the game's link to the share sheet, Back closes it", async () => {
    const rig = await lobbyRig(clearedChapterOne(), { share: true, links: true });
    await fall(rig);
    const track = vi.spyOn(rig.net, 'track');
    const before = rig.store.load();
    await preview(rig);
    const texts = rig.texts();
    expect(texts).toContain(t('shareCard.game'));
    expect(texts).toContain(t('results.fallen'));
    expect(texts).toContain(t('shareCard.kills'));
    // the link's site under the game's name, no text key
    expect(texts).toContain('game.test');
    expect(rawKeys(texts).filter((s) => s !== 'game.test')).toEqual([]);
    // the sheet leads on a phone (no download beside it), the link after it, then Back
    const ways = [t('shareCard.send'), t('shareCard.copy'), t('common.back')];
    expect(texts.filter((s) => ways.includes(s))).toEqual(ways);

    await tapWhenUp(rig, 'shareCard.send');
    await rig.until(() => rig.platform.calls.some((c) => c.startsWith('share ')));
    expect(rig.platform.calls).toContain(`share ${FILE} ${t('shareCard.text', { wave: 6 })} https://game.test/?from=card`);
    await rig.until(() => track.mock.calls.length > 0);
    expect(track).toHaveBeenCalledWith('share', { from: 'card', to: 'system', kind: 'chapter', ok: true });

    await tapWhenUp(rig, 'shareCard.copy');
    await rig.until(() => rig.texts().includes(t('shareCard.copied')));
    expect(rig.platform.calls).toContain(`copy ${t('shareCard.text', { wave: 6 })} https://game.test/?from=card`);

    await tapWhenUp(rig, 'common.back');
    await rig.until(() => !rig.texts().includes(t('shareCard.heading')));
    expect(rig.shell.place()).toBe('results');
    // nothing paid for it
    expect(rig.store.load()).toMatchObject({ jade: before.jade, copper: before.copper });
    expect(rig.faults).toEqual([]);
  });

  it('on a desktop: Save picture says it is saved; Escape closes the preview before it leaves the results', async () => {
    const rig = await lobbyRig(clearedChapterOne(), { share: true, device: 'desktop' });
    await fall(rig);
    await preview(rig);
    const texts = rig.texts();
    // a desktop saves the picture rather than sharing it; no link on this host, so no Copy link
    expect(texts).toContain(t('shareCard.save'));
    expect(texts).not.toContain(t('shareCard.send'));
    expect(texts).not.toContain(t('shareCard.copy'));
    rig.platform.press('Enter');
    await rig.until(() => rig.texts().includes(t('shareCard.saved')));
    expect(rig.platform.calls).toContain(`save ${FILE}`);
    rig.platform.press('Escape');
    await rig.tick(2);
    expect(rig.texts()).not.toContain(t('shareCard.heading'));
    expect(rig.shell.place()).toBe('results');
  });

  it("an arena run's results offer its card too", async () => {
    const rig = await lobbyRig({ ...clearedChapterOne(), arena: true }, { share: true });
    await tapNamed(rig, 'play');
    await rig.until(() => rig.shell.place() === 'run');
    expect(rig.shell.run!.engine.state.config.arena).toBe(true);
    rig.shell.run!.engine.state.wave = 9;
    endRun(rig, 'lost');
    await rig.until(() => rig.shell.place() === 'results');
    await rig.tick(120);
    await preview(rig);
    expect(rig.texts()).toContain(t('arena.title'));
    await tapWhenUp(rig, 'shareCard.send');
    await rig.until(() => rig.platform.calls.some((c) => c.startsWith('share ')));
    expect(rig.platform.calls).toContain(`share ${FILE} ${t('shareCard.text', { wave: 9 })}`);
  });

  it("a weekly run's card carries the dare to beat the week's best instead of the game's link", async () => {
    boardServer();
    const week = weeklyOf(Date.now());
    const rig = await lobbyRig({}, { api: API, links: true, share: true });
    await tapWhenUp(rig, 'challenge.tile');
    await tapWhenUp(rig, 'weekly.tab');
    await rig.until(() => rig.texts().includes(t('weekly.loadout')));
    await tapWhenUp(rig, 'lobby.play');
    await rig.until(() => rig.shell.place() === 'run');
    const s = rig.shell.run!.engine.state;
    s.wave = 4;
    s.tick = 4 * 10 * 30;
    endRun(rig, 'lost');
    await rig.until(() => rig.shell.place() === 'results');
    await rig.until(() => rig.texts().includes(t('weekly.newBest')));
    await rig.tick(120);
    await preview(rig);
    expect(rig.texts()).toContain(t('weekly.title'));
    await tapWhenUp(rig, 'shareCard.copy');
    await rig.until(() => rig.texts().includes(t('shareCard.copied')));
    expect(rig.platform.calls).toContain(`copy ${t('weekly.shareText', { wave: 4, url: `https://game.test/?w=${week.id}.3` })}`);
  });
});
