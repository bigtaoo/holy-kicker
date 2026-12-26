import type { Application } from 'pixi.js';
import { loadMonkArt } from '../../art';
import { visit } from '../../meta/back';
import { rollDay } from '../../meta/daily';
import { wornDye } from '../../meta/dyes';
import { fixPatrolClock, startPatrol } from '../../meta/patrol';
import type { Art } from '../../game/artTypes';
import { freeRig, previewRig, wornRig } from '../../game/dyedRig';
import type { QualityMode } from '../../game/quality';
import { THEME } from '../../theme';
import type { SaveData } from '../../meta/save';
import type { PacedAds } from '../../platform/adPacing';
import type { Platform } from '../../platform/types';
import type { Sound } from '../../audio/Sound';
import type { Backend } from '../../net/backend';
import type { OfferPlace } from '@hk/protocol';
import { ARENA } from '@hk/engine/arena';
import { chooseArena } from '../../meta/arena';
import { trialChapter } from '../../meta/trial';
import { chooseTrack, selectChapter } from '../../meta/progress';
import { LobbyScreen, type LobbyActions } from '../lobby/LobbyScreen';
import { noted } from '../challenge/boardUi';
import type { ChallengeFlow } from '../challenge/challengeFlow';
import type { PlayerName } from '../challenge/playerName';
import type { ReplayView } from '../challenge/replayWatch';
import { codesOffered, redeemCode } from '../panels/giftCode';
import type { SettingsActions } from '../panels/settingsPanel';
import { storedSettings } from '../panels/storedSettings';
import { deviceOffline, systemReducedMotion, touchOnly, watchNetwork } from '../layout/media';
import type { ReminderBook } from './reminders';
import type { RunPick } from './run/runFlow';

// The lobby as the shell (Shell.ts) opens it, and its routes as the shell wires them: its runs, its settings, its saves, its ads
// and boards, and the challenge tile.

export interface ShellLobbyHost {
  app: Application;
  platform: Platform;
  art: Art;
  sound: Sound;
  names: PlayerName;
  net: Backend;
  ads: PacedAds;
  challenge: ChallengeFlow;
  privacy: SettingsActions['privacy'];
  reminders: ReminderBook | null;
  /** Deletes the player's data and starts afresh (net/forgetMe.ts); null where there is no backend. */
  forget: (() => Promise<boolean>) | null;
  save(): SaveData;
  commit(save: SaveData): void;
  /** Keeps `save` and draws the lobby again with it. */
  relobby(save: SaveData): void;
  play(chapter: number, c?: RunPick): void;
  playStage(chapter: number, stage: number, hard: boolean): void;
  /** Draws the lobby again on its settings panel (after a language change). */
  settingsAgain(): void;
  setQuality(mode: QualityMode): void;
  watchReplay(v: ReplayView): void;
  rewarded(at: OfferPlace): Promise<boolean>;
  /** Whether the cloud save's last pass failed with the device online (the server out of reach). */
  syncStalled(): boolean;
}

/**
 * The lobby, the day rolled over first: a new day's counters, the patrol once it opens, and a return gift after
 * days away (meta/back.ts).
 */
export function lobbyScreen(h: ShellLobbyHost): LobbyScreen {
  const now = Date.now();
  const save = visit(startPatrol(fixPatrolClock(rollDay(h.save(), now), now), now), now);
  if (save !== h.save()) h.commit(save);
  // a renamed or newly signed-in portal account reaches the boards from here
  h.names.sync(h.save());
  loadMonkArt(h.platform, h.art, h.save().monk).catch(() => undefined); // the patrol panel shows the chosen monk
  h.challenge.refresh();
  h.reminders?.sync(now);
  const { art } = h;
  return new LobbyScreen(h.save(), h.names, lobbyActions(h), art.icons, h.app.renderer, art.lobby,
    () => ({ rig: wornRig(art, h.save().monk, wornDye(h.save(), h.save().monk)?.id ?? null), art: art.patrol, icons: art.icons }));
}

function lobbyActions(h: ShellLobbyHost): LobbyActions {
  const { platform, net, names } = h;
  return {
    play: (chapter) => h.play(chapter),
    playStage: (chapter, stage, hard) => h.playStage(chapter, stage, hard),
    playArena: () => h.play(ARENA.chapter, 'arena'),
    playTrial: () => h.play(trialChapter(h.save()), 'trial'),
    chooseArena: () => h.relobby(chooseArena(h.save())),
    selectChapter: (chapter) => h.relobby(selectChapter(h.save(), chapter)),
    chooseTrack: (hard) => h.relobby(chooseTrack(h.save(), hard)),
    selectRelic: (relic) => h.relobby({ ...h.save(), relic }),
    settings: storedSettings(platform.storage, h.sound, {
      setLanguage: () => h.settingsAgain(),
      setQuality: (quality) => h.setQuality(quality),
      privacy: h.privacy,
      copyId: platform.copyText?.bind(platform),
      account: platform.portal,
      adPrivacy: platform.adPrivacy,
      reminders: h.reminders ?? undefined,
      canVibrate: !!platform.vibrate,
      version: __HK_BUILD__,
      tester: () => h.save().tester,
      markTester: () => h.commit({ ...h.save(), tester: true }),
      // the control and accessibility choices go to the save, which follows the player (meta/prefs.ts)
      prefs: {
        get: () => h.save().prefs,
        set: (patch) => h.commit({ ...h.save(), prefs: { ...h.save().prefs, ...patch, at: Date.now() } }),
      },
      input: platform.input,
      touch: touchOnly(),
      systemReduced: systemReducedMotion,
      // the slip promises a catch-up, so only where a backend syncs (not on a backend-blocked host)
      offline: net.online ? deviceOffline : undefined,
      onNetwork: net.online ? watchNetwork : undefined,
      stalled: net.online ? () => h.syncStalled() : undefined,
      forget: h.privacy && h.forget ? h.forget : undefined,
    }),
    redeem: codesOffered(platform, net) ? () => redeemCode(platform, net, () => h.save()) : undefined,
    commit: (save) => h.commit(save),
    adAvailable: () => h.ads.rewardedAvailable(),
    rewarded: (at) => h.rewarded(at),
    // a leaderboard with why the player's latest run is not on it; runs waiting go again before it is read
    board: net.online && names.ranked() ?
      async (id) => {
        await net.resendBoards(); // first, so the board read after it has them and says which still wait
        const r = await net.board(id);
        return r && noted(r, h.privacy ? !h.privacy.boards() : false, net.boardQueued(id));
      } :
      null, // no guests on account hosts
    challenge: () =>
      h.challenge.lobby(h.save(), names.ranked(), (c, chapter) => h.play(chapter, c), (v) => h.watchReplay(v), (save) => h.relobby(save)),
    track: (e, p) => net.track(e, p),
    store: platform.store,
    // the dye shop's preview: the monk's art loaded (he may not be the one played), then dyed
    dyeLook: THEME === 'corgi' ? null : {
      rig: async (monk, dye) => {
        await loadMonkArt(platform, h.art, monk);
        return previewRig(h.art, monk, dye);
      },
      free: (_monk, rig) => freeRig(h.art, rig),
    },
  };
}
