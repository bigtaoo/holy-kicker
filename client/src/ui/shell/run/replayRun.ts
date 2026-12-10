import type { Application, Container } from 'pixi.js';
import { Game, type Art } from '../../../game/Game';
import type { DragStick } from '../../../game/dragStick';
import type { LevelSettings } from '../../../game/quality';
import type { SceneOptions } from '../../../game/scene';
import { setupOf } from '../../../game/runSetup';
import { eventCue } from '../../../game/soundCues';
import type { Sound } from '../../../audio/Sound';
import type { Platform } from '../../../platform/types';
import { ReplayScreen, type ReplayView } from '../../challenge/replayWatch';

/** What watching a replay needs from the shell (Shell.ts). */
export interface ReplayRunHost {
  app: Application;
  platform: Platform;
  art: Art;
  scene: SceneOptions;
  stick: DragStick;
  sound: Sound;
  quality: LevelSettings | null;
  /** The UI layer, put back above the run view just added to the stage. */
  ui: Container;
  back(): void;
}

/** A weekly's top run in the run view (ui/challenge/replayWatch.ts), with its sounds; part of the run's chunk (runKit.ts). */
export function replayScreen(v: ReplayView, h: ReplayRunHost): ReplayScreen {
  return new ReplayScreen(v, { back: () => h.back(), game: (engine) => {
    const g = new Game(h.app, h.platform, h.art, { ...h.scene, autoplay: false, record: 0 }, h.stick, setupOf(engine.state.config), engine);
    if (h.quality) g.applyQuality(h.quality);
    g.onEvents = (events) => events.map((e) => eventCue(e, 0)).forEach((cue) => cue && h.sound.play(cue));
    h.app.stage.addChild(h.ui);
    return g;
  } }, h.art.icons);
}
