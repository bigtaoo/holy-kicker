import { loadPic } from '../../art';
import type { Art } from '../../game/artTypes';
import { liveStage, type SceneOptions } from '../../game/scene';
import { dropRun, loadLeftRun, type SavedRun } from '../../meta/resume';
import type { SaveData } from '../../meta/save';
import { stagesLive } from '../../meta/stagesLive';
import { isTrialRun } from '../../meta/trialRun';
import type { Backend } from '../../net/backend';
import { stageProps } from '../../net/stageProps';
import type { Platform, Portal } from '../../platform/types';
import { hallWave } from '@hk/engine/stage';
import { yardCount } from '@hk/engine/yard';
import type { Device } from '@hk/protocol';
import type { Screen } from '../layout/uiLayout';
import { stageName } from '../lobby/stagePath';
import { ResumeScreen, type ResumeInfo } from '../results/ResumeScreen';
import { TitleScreen } from '../title/TitleScreen';
import type { LobbyArtLoad } from './lobbyArtLoad';
import type { RunPick } from './run/runFlow';

// The shell's (Shell.ts) first screen: the resume offer for a run left unfinished, straight into a run
// (a new save's first run, ?direct), the title screen (?title only), or the lobby.

const RESUME_FROM_WAVE = 3; // the first wave a run left unfinished must have reached to be offered again on the next launch

/** What the first screen needs from the shell. */
export interface OpeningHost {
  readonly platform: Platform;
  readonly scene: SceneOptions;
  readonly art: Art;
  readonly net: Backend;
  readonly device: Device;
  readonly portal: Portal;
  readonly lobbyArt: LobbyArtLoad;
  save(): SaveData;
  setScreen(screen: Screen): void;
  play(chapter: number, left?: SavedRun, from?: null, pick?: RunPick): Promise<void>;
  showLobby(): void;
  /** Settles `left` like a give-up in the run. */
  giveUp(left: SavedRun): void;
  /** The title screen is up: `played` settles once its PLAY has started the first run. */
  titled(played: Promise<void>): void;
}

/** The first screen, settled once it is up (`direct`, ?direct: no lobby). */
export async function firstScreen(h: OpeningHost, direct: boolean): Promise<void> {
  h.portal.loaded(); // before the first run's gameplayStart: CrazyGames ignores one sent while loading
  let left = direct ? null : await loadLeftRun(h.platform.storage);
  // a run left in its first waves is not worth a question: it starts over; a stage is
  // offered, and paid as one, even when the player has been sent back to the open field since (meta/stagesLive.ts)
  if (left && left.state.wave < RESUME_FROM_WAVE) {
    dropRun(h.platform.storage);
    left = null;
  }
  const save = h.save();
  if (left) offerResume(h, left);
  // a new save goes straight into its first run: a new player belongs in the game at once
  else if (h.scene.title) showTitle(h);
  else if (direct && h.scene.yard) await h.play(h.scene.stage?.chapter ?? 1, undefined, null, 'yard');
  else if (direct) await h.play(h.scene.chapter || save.chapter, undefined, null, h.scene.arena ? 'arena' : null);
  else if (!save.firstRunDone) await playFirst(h);
  else {
    await h.lobbyArt.ready();
    h.showLobby();
  }
}

/** A new save's first run: with the stages in the lobby its own stage 1-1 (docs/yard-design.md section 10), else the open field's. */
function playFirst(h: OpeningHost): Promise<void> {
  // ?chapter=N still opens on that chapter's open field
  if (!stagesLive() || h.scene.chapter) return h.play(h.scene.chapter || h.save().chapter);
  Object.assign(h.scene, liveStage(1, 1));
  return h.play(1, undefined, null, 'yard');
}

/** The title screen, told to the backend (`title`; one left there sends its `leave` from `title`). */
function showTitle(h: OpeningHost): void {
  h.net.track('title');
  const logo = loadPic('art/ui/logo.png').catch(() => null);
  let played = () => {};
  h.titled(new Promise((r) => (played = r)));
  h.setScreen(
    new TitleScreen({ hero: h.art.hero, cuju: h.art.cuju }, logo, () => void playTitled(h).then(played), h.device === 'desktop'),
  );
}

/** The title's PLAY: ?title shows it over any save, and one past its first run plays its chapter. */
function playTitled(h: OpeningHost): Promise<void> {
  return h.save().firstRunDone ? h.play(h.scene.chapter || h.save().chapter) : playFirst(h);
}

/** The last run was left unfinished: go on with it, or give it up (settled like a give-up in the run). */
export function offerResume(h: OpeningHost, left: SavedRun): void {
  const { config: c, outcome, players } = left.state;
  const giveUp = () => h.giveUp(left);
  // a stage goes on, or settles, as the one it is: its results' buttons play from the scene
  const inStage = c.yard === 'five' && c.stage !== undefined;
  // but the season trial's stage is not the path's: it goes on, or settles, as the trial (runFlow.ts reads it off the config)
  const trial = isTrialRun(c);
  const onPath = inStage && !trial;
  if (onPath) Object.assign(h.scene, liveStage(c.chapter, c.stage!, c.hard));
  // won (kept in the moment before its results), or fallen with no revive left, there is nothing to go on with
  if (outcome === 'won' || (outcome === 'lost' && players[0].revives === 0)) return giveUp();
  const run: ResumeInfo = { chapter: c.chapter, hard: c.hard, wave: left.state.wave, waves: c.waves, trial };
  if (inStage) {
    run.stage = { name: stageName(c.chapter, c.stage! - 1, c.hard), n: left.state.yard?.n ?? 1, total: yardCount(c),
      hall: hallWave(c, left.state.wave) };
  }
  h.setScreen(
    new ResumeScreen(run, { resume: () => {
      h.net.track('run_resume', { chapter: c.chapter, hard: c.hard, wave: Math.max(1, left.state.wave), ...stageProps(left.state),
        ...(trial && { trial: true }) });
      void (onPath ? h.play(c.chapter, left, null, 'yard') : h.play(c.chapter, left));
    }, giveUp }, h.lobbyArt.ready().then(() => h.lobbyArt.bakeMenu()), h.device === 'desktop'),
  );
}
