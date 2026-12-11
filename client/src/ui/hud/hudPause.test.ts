import type { Container } from 'pixi.js';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { t } from '../../i18n';
import type { UiFrame } from '../layout/uiLayout';
import type { languagePanel } from '../panels/languagePanel';
import { HudPause, type PauseHost } from './hudPause';
import type { pauseBuild } from './pauseBuild';
import type { pausePanel } from './pausePanel';
import type { ReportOutcome, RunActions } from './runActions';

// The panels are stood in for: the test reads what HudPause hands them and taps their callbacks.
const panels = vi.hoisted(() => ({ pause: [] as Parameters<typeof pausePanel>[], language: [] as Parameters<typeof languagePanel>[] }));
vi.mock('./pausePanel', () => ({
  GIVE_UP_WAIT: 3,
  pausePanel: (...args: Parameters<typeof pausePanel>) => {
    panels.pause.push(args);
    return { kind: 'pause' };
  },
}));
const builds = vi.hoisted(() => [] as Parameters<typeof pauseBuild>[]);
vi.mock('./pauseBuild', () => ({
  pauseBuild: (...args: Parameters<typeof pauseBuild>) => {
    builds.push(args);
    return { kind: 'build' };
  },
}));
vi.mock('../panels/languagePanel', () => ({
  languagePanel: (...args: Parameters<typeof languagePanel>) => {
    panels.language.push(args);
    return { kind: 'language' };
  },
}));

const frame = { w: 1080, h: 1920 } as UiFrame;

function setup(report: RunActions['report'] = null, review?: RunActions['review']) {
  const actions = {
    pause: vi.fn(),
    resume: vi.fn(),
    setFast: vi.fn(),
    giveUp: vi.fn(),
    revive: vi.fn(),
    pick: vi.fn(),
    cardAct: vi.fn(),
    adReroll: null,
    setLanguage: vi.fn(() => Promise.resolve()),
    report,
    switches: null,
    review,
  } satisfies RunActions;
  let alive = true;
  const host = { redraw: vi.fn(), rebuild: vi.fn(), alive: () => alive } satisfies PauseHost;
  const pause = new HudPause(actions, true, host);
  const overlay = { addChild: vi.fn() };
  const draw = () => {
    overlay.addChild.mockClear();
    pause.draw(frame, overlay as unknown as Container, false);
    return panels.pause.at(-1)!;
  };
  return { actions, host, pause, overlay, draw, kill: () => (alive = false) };
}

beforeEach(() => {
  panels.pause.length = 0;
  panels.language.length = 0;
  builds.length = 0;
});

describe('HudPause', () => {
  it('pauses and resumes the run, and resume on the panel closes it', () => {
    const { actions, host, pause, draw } = setup();
    pause.set(true);
    expect(pause.shown).toBe(true);
    expect(actions.pause).toHaveBeenCalledOnce();
    const [, , opts, , on] = draw();
    expect(opts).toEqual({ keys: true, report: null, confirming: false, tabs: false });
    on.resume();
    expect(pause.shown).toBe(false);
    expect(actions.resume).toHaveBeenCalledOnce();
    expect(host.redraw).toHaveBeenCalled();
  });

  it('gives up only on a second tap while armed, and the arming runs out', () => {
    const { actions, pause, draw } = setup();
    pause.set(true);
    draw()[4].giveUp();
    expect(actions.giveUp).not.toHaveBeenCalled();
    expect(draw()[2].confirming).toBe(true);
    expect(pause.update(1)).toBe(false);
    expect(pause.update(2.5)).toBe(true);
    expect(draw()[2].confirming).toBe(false);
    expect(pause.update(5)).toBe(false);
    draw()[4].giveUp();
    draw()[4].giveUp();
    expect(actions.giveUp).toHaveBeenCalledOnce();
  });

  it('closing and reopening the panel disarms the give-up', () => {
    const { actions, pause, draw } = setup();
    pause.set(true);
    draw()[4].giveUp();
    pause.set(false);
    pause.set(true);
    draw()[4].giveUp();
    expect(actions.giveUp).not.toHaveBeenCalled();
  });

  it('opens the language picker over the panel; Escape closes it, other keys are swallowed', () => {
    const { host, pause, overlay, draw } = setup();
    pause.set(true);
    expect(pause.languageKey('back')).toBeNull();
    draw()[4].languages();
    draw();
    expect(overlay.addChild).toHaveBeenCalledTimes(2);
    expect(pause.languageKey('ok')).toBe('ignored');
    host.redraw.mockClear();
    expect(pause.languageKey('back')).toBe('closed');
    expect(host.redraw).toHaveBeenCalledOnce();
    draw();
    expect(overlay.addChild).toHaveBeenCalledTimes(1);
  });

  it('a language picked switches, redraws, then rebuilds once the table is in', async () => {
    const { actions, host, pause, draw } = setup();
    pause.set(true);
    draw()[4].languages();
    draw();
    const [, , pick, cancel] = panels.language.at(-1)!;
    pick('de');
    expect(actions.setLanguage).toHaveBeenCalledWith('de');
    await Promise.resolve();
    await Promise.resolve();
    expect(host.rebuild).toHaveBeenCalledOnce();
    expect(pause.languageKey('back')).toBeNull();
    draw()[4].languages();
    cancel();
    expect(pause.languageKey('back')).toBeNull();
  });

  it('a report shows busy, then how it went; a cancelled one goes back to ready', async () => {
    let finish!: (o: ReportOutcome) => void;
    const report = vi.fn(() => new Promise<ReportOutcome>((r) => (finish = r)));
    const { pause, draw } = setup(report);
    pause.set(true);
    expect(draw()[2].report).toEqual({ text: t('run.report'), busy: false, note: null });
    draw()[4].report();
    expect(draw()[2].report).toEqual({ text: t('report.sending'), busy: true, note: null });
    draw()[4].report(); // a second tap while busy sends nothing
    expect(report).toHaveBeenCalledOnce();
    finish('sent');
    await Promise.resolve();
    expect(draw()[2].report!.note).toEqual({ text: t('report.sent'), ok: true });

    draw()[4].report();
    finish('failed');
    await Promise.resolve();
    expect(draw()[2].report!.note).toEqual({ text: t('report.failed'), ok: false });
    pause.set(false);
    pause.set(true);
    expect(draw()[2].report!.note).toBeNull();

    draw()[4].report();
    finish('cancelled');
    await Promise.resolve();
    expect(draw()[2].report).toEqual({ text: t('run.report'), busy: false, note: null });
  });

  it('a report that comes back after the HUD is gone changes nothing', async () => {
    let finish!: (o: ReportOutcome) => void;
    const { host, pause, draw, kill } = setup(() => new Promise<ReportOutcome>((r) => (finish = r)));
    pause.set(true);
    draw()[4].report();
    // reopening the panel while the report is out keeps it busy
    pause.set(false);
    pause.set(true);
    expect(draw()[2].report!.busy).toBe(true);
    kill();
    host.redraw.mockClear();
    finish('sent');
    await Promise.resolve();
    expect(host.redraw).not.toHaveBeenCalled();
    expect(draw()[2].report!.busy).toBe(true);
  });

  it('shows the Build tab only with a review, back to Pause on reopening', () => {
    const review = { rows: [], passives: [], synergies: [], total: 0, kills: 0 };
    const { pause, draw, overlay, host } = setup(null, () => review);
    pause.set(true);
    const [, , opts, , on] = draw();
    expect(opts.tabs).toBe(true);
    on.tab!(1);
    expect(host.redraw).toHaveBeenCalled();
    const before = panels.pause.length;
    pause.draw(frame, overlay as unknown as Container, false);
    expect(panels.pause.length).toBe(before);
    expect(builds.at(-1)![2]).toBe(review);
    builds.at(-1)![5].tab(0);
    expect(draw()[2].tabs).toBe(true);
    on.tab!(1);
    pause.set(false);
    pause.set(true);
    expect(draw()[2].tabs).toBe(true);
    // the Build tab's resume closes the panel
    on.tab!(1);
    pause.draw(frame, overlay as unknown as Container, false);
    builds.at(-1)![5].resume();
    expect(pause.shown).toBe(false);
  });
});
