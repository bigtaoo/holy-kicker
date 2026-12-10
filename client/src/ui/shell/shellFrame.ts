import type { Application } from 'pixi.js';
import { isBossWave } from '@hk/engine';
import { computeViewport, wideScreen } from '../../game/viewport';
import type { PacedAds } from '../../platform/adPacing';
import type { Platform } from '../../platform/types';
import type { Sound } from '../../audio/Sound';
import { LobbyScreen } from '../lobby/LobbyScreen';
import { publishSpots } from '../layout/spots';
import { uiFrame, type Screen } from '../layout/uiLayout';
import type { UpdatePrompt } from '../panels/updatePrompt';
import type { FocusNav } from './focusNav';
import type { RunFlow } from './run/runFlow';
import type { ScreenHost } from './screenHost';
import type { Place } from './shellReports';

// The shell's frame (Shell.tick): the screens laid out for the window, the sideways cover, the run
// or the screen on top updated, the interstitial's clock, the focus ring and the music.

/** What a frame works on, read from the shell. */
export interface FrameParts {
  readonly app: Application;
  readonly platform: Platform;
  readonly screens: ScreenHost;
  readonly runs: RunFlow | null;
  readonly updates: UpdatePrompt | null;
  readonly ads: PacedAds;
  readonly nav: FocusNav;
  readonly sound: Sound;
  /** The screen on top, read again after each step that may change it. */
  screen(): Screen | null;
  place(): Place;
}

export function shellFrame(f: FrameParts): void {
  const { app, platform, screens, runs } = f;
  const { width, height } = app.screen;
  const key = `${width}x${height}`;
  // a run's HUD (and a replay's) lays out in the frame the run plays in (a recording's too), and the
  // screens between runs (lobby, results) in the one the next run would play in
  screens.layout(width, height, key, () => {
    const run = runs?.game?.engine.state.config;
    return run ? run.wide === true : f.screen()?.runWide ?? wideScreen(width, height, platform.sideways === true);
  });
  const screen = f.screen();
  f.updates?.update(screen instanceof LobbyScreen && screen.idle, key,
    () => uiFrame(computeViewport(width, height), platform.safeInsets()));
  screens.coverSideways(width, height, key, () => runs?.hidden());
  publishSpots(f.place(), app.stage, app.canvas, width, height, performance.now());
  // only a run ticking on screen counts towards the next interstitial
  if (runs?.playing) f.ads.played(app.ticker.deltaMS);
  if (runs?.watch) runs.watch.update(app.ticker.deltaMS / 1000);
  else f.screen()?.update?.(app.ticker.deltaMS / 1000);
  f.nav.update(app.ticker.deltaMS / 1000);
  // the run has the battle music (the boss's on the mid-boss and boss waves, through to the results), every screen around it the lobby's
  const s = runs?.game?.engine.state;
  f.sound.flush(s ? (s.config.waves > 0 && isBossWave(s.wave, s.config.waves) ? 'boss' : 'battle') : 'lobby', app.ticker.deltaMS,
    runs?.game?.downCamBusy() ? 0.25 : 1);
}
