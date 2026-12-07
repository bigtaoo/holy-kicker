import { Container, type Application } from 'pixi.js';
import { computeViewport, wantsUpright } from '../../game/viewport';
import type { Platform } from '../../platform/types';
import { LobbyScreen } from '../lobby/LobbyScreen';
import { touchOnly } from '../layout/media';
import { uiFrame, type Screen } from '../layout/uiLayout';
import { uprightCover } from '../layout/uprightCover';
import { ScreenWipe } from '../motion/screenWipe';
import { ArenaResultsScreen } from '../results/ArenaResultsScreen';
import { ChallengeResultsScreen } from '../results/ChallengeResultsScreen';
import { ResultsScreen } from '../results/ResultsScreen';
import { ResumeScreen } from '../results/ResumeScreen';

// The shell's screen (Shell.ts): the one on show over the run, the ink wipe to the next, its layout
// whenever the canvas changes size (the lobby's banner band kept clear like a safe-area inset), and
// the "turn upright" cover while a touch-only device is held sideways.

export class ScreenHost {
  /** Screens draw over the run. */
  readonly ui = new Container();
  private shown: Screen | null = null;
  private key = '';
  /** The ink wipe between screens; a screen that draws only its own nodes may stay up under its first half. */
  private readonly wipe: ScreenWipe;
  /** The "turn upright" cover while a touch-only device is held sideways, and the size it was drawn for. */
  private upright: { view: Container; key: string } | null = null;
  private readonly touchOnly = touchOnly();
  private bannerUp = false; // the lobby's banner is up: its band is kept clear like a safe-area inset

  constructor(private readonly app: Application, private readonly platform: Platform) {
    this.wipe = new ScreenWipe(this.ui, () => this.app.screen, (s) => s instanceof LobbyScreen || s instanceof ResultsScreen
      || s instanceof ChallengeResultsScreen || s instanceof ArenaResultsScreen || s instanceof ResumeScreen);
  }

  /** The screen on show; only set() changes it, with the banner, the layout and the wipe. */
  get screen(): Screen | null {
    return this.shown;
  }

  /** The screen lays out again on the next frame. */
  relayout(): void {
    this.key = '';
  }

  set(screen: Screen | null): void {
    // the banner goes up on the way into the lobby (not on each rebuild of it) and down on the way out
    const lobby = screen instanceof LobbyScreen;
    if (!lobby) {
      this.platform.banner.hide();
      this.bannerUp = false;
    } else if (!(this.shown instanceof LobbyScreen)) {
      void this.platform.banner.show().then((up) => {
        this.bannerUp = up && this.shown instanceof LobbyScreen;
        this.key = '';
      });
    }
    const prev = this.shown;
    this.shown = screen;
    if (screen) {
      this.ui.addChild(screen.view);
      this.key = '';
    }
    this.wipe.swap(prev, screen);
  }

  /** Lays the screen out once the canvas is `key` (its `width`x`height`) in a frame `wide()` or not. */
  layout(width: number, height: number, key: string, wide: () => boolean): void {
    if (!this.shown || key === this.key) return;
    this.key = key;
    const insets = this.platform.safeInsets();
    if (this.bannerUp) insets.bottom += this.platform.banner.height;
    this.shown.layout(uiFrame(computeViewport(width, height, wide()), insets));
  }

  /** Covers the game while the phone is on its side; `covered` runs as the cover goes up (a fight behind it waits on the pause panel). */
  coverSideways(width: number, height: number, key: string, covered: () => void): void {
    if (!wantsUpright(width, height, this.touchOnly)) {
      this.upright?.view.destroy({ children: true });
      this.upright = null;
      return;
    }
    if (!this.upright) covered();
    if (this.upright?.key !== key) {
      this.upright?.view.destroy({ children: true });
      this.upright = { view: uprightCover(uiFrame(computeViewport(width, height), this.platform.safeInsets())), key };
    }
    // over the run, the HUD and any toast added after it
    const stage = this.app.stage;
    if (stage.children[stage.children.length - 1] !== this.upright.view) stage.addChild(this.upright.view);
  }
}
