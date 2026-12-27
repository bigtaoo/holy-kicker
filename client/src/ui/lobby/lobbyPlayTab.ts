import type { Container } from 'pixi.js';
import { t } from '../../i18n';
import { playableChapters } from '../../meta/progress';
import type { SaveData } from '../../meta/save';
import { stageChestsIn } from '../../meta/stageClear';
import { stagesLive } from '../../meta/stagesLive';
import type { IconSheet } from '../hud/buildBar';
import type { BoardUi } from '../challenge/boardUi';
import type { ChallengeUi } from '../challenge/challengeUi';
import type { EconomyUi } from '../economy/lobbyEconomy';
import type { PatrolLook } from '../economy/economyPanels';
import { spot } from '../layout/spots';
import { arenaCard, showsArena } from './arenaCard';
import { chapterCard, hasTrackSwitch, trackSwitch, trialFoot, type ChapterCardDeps } from './chapterCard';
import type { LobbyActions } from './lobbyActions';
import { eventWidth, isWide, pathForm, PLAY_H, PLAY_W, playSpots } from './lobbyLayout';
import { playButton, type PlayButton } from './lobbyPlay';
import { LobbyFigure } from './lobbyStage';
import { relicRow } from './playCard';
import { pathOf, pickOf, stageName } from './stagePath';
import { pickMoved, stagePathCard } from './stagePathView';
import type { TechniqueUi } from './techniqueRow';

// The lobby's Play tab (docs/design.md "Lobby layout"): the chapter (or arena) card, the monk on
// stage with the relic row at his feet, PLAY under them and the round buttons on the two rails.

export interface PlayTabDeps {
  save: SaveData;
  icons: IconSheet;
  actions: LobbyActions;
  boards: BoardUi;
  challenge: ChallengeUi;
  econ: EconomyUi;
  techniques: TechniqueUi;
  patrolLook: () => PatrolLook;
  toast(text: string): void;
  /** Draws the lobby again where it stands. */
  relayout(): void;
  /** The stage the player picked on the path, null for the one it offers; a lobby made anew starts without one. */
  stage: { picked: number | null };
  /** Opens the relic's form panel. */
  forms(): void;
}

/** What the Play tab drew that the lobby updates each frame. */
export interface PlayTab {
  figure: LobbyFigure;
  /** The rig the monk was drawn with: a new one redraws him. */
  figureRig: unknown;
  /** How tall the monk stands, which the Gear tab keeps. */
  figureH: number;
  play: PlayButton | null;
}

export function playTab(view: Container, w: number, h: number, d: PlayTabDeps): PlayTab {
  const n = d.save.chapter, open = n <= playableChapters(d.save);
  const deps: ChapterCardDeps = {
    save: d.save,
    icons: d.icons,
    boards: d.boards,
    selectChapter: (c) => d.actions.selectChapter(c),
    chooseTrack: (on) => d.actions.chooseTrack(on),
    chooseArena: () => d.actions.chooseArena(),
    progressChest: (c, hard, i) => d.econ.progressChest(c, hard, i),
    toast: (text) => d.toast(text),
  };
  const switched = hasTrackSwitch(d.save);
  const arena = showsArena(d.save);
  // the chapter as its five yard stages, once they are played (meta/stagesLive.ts)
  const path = stagesLive() && !arena ? pathOf(d.save, n, d.save.hard) : null;
  const picked = path ? pickOf(path, d.stage.picked) : null;
  // the event card (eventCard.ts) under the chapter card, when an event shows: the monk stands a little shorter
  const event = arena ? null : d.econ.eventCard(eventWidth(w, h));
  const form = pathForm(w, h, switched, event !== null);
  const card = path ?
    stagePathCard({
      icons: d.icons,
      form,
      path,
      picked,
      note: path.hard ? trialFoot(d.save) : null,
      ranks: open ? d.boards.button(n, path.hard, true) : null,
      playable: playableChapters(d.save),
      waiting: (dir) => (dir < 0 ? stageChestsIn(d.save, path.hard, 1, n - 1) : stageChestsIn(d.save, path.hard, n + 1)),
      select: (c) => d.actions.selectChapter(c),
      pick: (i) => {
        d.stage.picked = i;
        pickMoved();
        d.relayout();
      },
      openChest: (i) => d.econ.stageChest(n, path.hard, i),
      toast: (text) => d.toast(text),
    })
    : arena
    ? arenaCard(deps)
    : chapterCard(deps, n, open);
  const at = playSpots(w, h, path ? form.h : card.height, switched, event !== null, path !== null);
  if (switched) {
    const sw = trackSwitch(deps);
    sw.position.set(at.trackSwitch.x, at.trackSwitch.y);
    view.addChild(sw);
  }
  card.position.set(at.card.x, at.card.y);
  view.addChild(card);
  if (event) {
    event.position.set(at.event.x, at.event.y);
    view.addChild(event);
  }

  // PLAY, the one loud button, stands over the tab bar; the relic row and the monk above it
  const look = d.patrolLook();
  const figure = new LobbyFigure(look.rig, at.figureH);
  figure.view.position.set(at.feet.x, at.feet.y);
  const relics = relicRow(d.save, d.icons, (id) => d.actions.selectRelic(id), at.relicW, () => d.forms());
  relics.position.set(at.feet.x, at.feet.y + 5);
  view.addChild(figure.view, relics, ...d.techniques.badge(at.feet, at.badgeDy, isWide(w, h)));
  let play: PlayButton | null = null;
  if (open || arena) {
    const word = path && picked !== null ? `${t('lobby.play')} ${stageName(n, picked, path.hard)}` : t('lobby.play');
    play = playButton(word, PLAY_W, PLAY_H, () => {
      if (arena) d.actions.playArena();
      else if (path && picked !== null) d.actions.playStage(n, picked + 1, path.hard);
      else d.actions.play(n);
    });
    play.view.position.set(at.play.x, at.play.y);
    play.view.label = 'play'; // tests tell it from the Play tab, which reads the same in Chinese
    view.addChild(spot('play', play.view));
  }

  // the side things on two rails: Patrol and Tasks, then the challenge and the gift
  const rails = [[d.econ.patrolRail(), d.econ.tasksRail()], [open ? d.challenge.rail() : null, d.econ.giftRail()]];
  rails.forEach((items, r) => items.filter((c): c is Container => c !== null).forEach((c, i) => {
    c.position.set(at.rails[r][i].x, at.rails[r][i].y);
    view.addChild(c);
  }));
  return { figure, figureRig: look.rig, figureH: at.figureH, play };
}
