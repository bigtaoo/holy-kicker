import { Container } from 'pixi.js';
import { t, type Key } from '../../i18n';
import { BALANCE } from '../../meta/balance';
import { arenaOpen, showsArena } from '../../meta/arena';
import { gritBonus } from '../../meta/loadout';
import { hardOpenAt, isCleared, playableChapters, track } from '../../meta/progress';
import type { SaveData } from '../../meta/save';
import { stagesLive } from '../../meta/stagesLive';
import { trialChapter, trialMutator, trialOpen, trialStage } from '../../meta/trial';
import type { BoardUi } from '../challenge/boardUi';
import { lockIcon, type IconSheet } from '../hud/buildBar';
import { cardLinesLayout, CHESTS_TOP } from './chapterCardLayout';
import { chapterArrows, chapterTitle } from './chapterHead';
import { chestRow } from './chestRow';
import { chestsWaitingIn } from '../../meta/progressChests';
import { reachedWave } from '../shell/run/runSummary';
import { clearUnlocks, nextBlessing, starTotal } from '../../meta/unlocks';
import { sutraName } from '../cards/cardText';
import { heldInscriptions } from '../../meta/inscriptions';
import { inscriptionName } from '../gear/inscriptionText';
import { CARD, CARD_STROKE } from './playCard';
import { stageName } from './stagePath';
import { statLines } from '../gear/statText';
import { starRow } from '../widgets/stars';
import { badge } from '../widgets/badges';
import { COLORS } from '../widgets/colors';
import { button } from '../widgets/button';
import { fit, label } from '../widgets/text';
import { panel } from '../widgets/panel';

// The Play tab's chapter card (lobbyPlayTab.ts): its name between the chapter arrows, its
// stars or how far it went, its five chests, and the normal / hard / arena switch over it once a
// chapter is cleared (the arena's own card: arenaCard.ts) (a chapter's hard mode opens with its three stars). Under the stars, a line
// or two: the grit on the first uncleared chapter, what clearing it unlocks, and on a cleared
// chapter still short of three stars the next star blessing (docs/unlocks.md), on the hard track
// this season's trial (meta/trial.ts), and the inscriptions it still holds (docs/mastery.md Part 3). Chests waiting
// elsewhere badge the way to them: an arrow with the count on its side, the other track's button
// with that track's, so the badges add up to the results screen's count (meta/waiting.ts).

export interface ChapterCardDeps {
  save: SaveData;
  icons: IconSheet;
  boards: BoardUi;
  selectChapter(chapter: number): void;
  chooseTrack(hard: boolean): void;
  /** Shows the arena on the card (meta/arena.ts). */
  chooseArena(): void;
  progressChest(chapter: number, hard: boolean, index: number): void;
  toast(text: string): void;
}

/** Whether the card has the normal / hard switch over it (from the first clear on). */
export function hasTrackSwitch(save: SaveData): boolean {
  return save.cleared > 0;
}

/** How a hard mode still locked opens: by the chapter's three stars, or by enough of its stages' (meta/stagesLive.ts). */
const hardLockedText = () =>
  stagesLive()
    ? t('lobby.hardLockedStages', { n: BALANCE.stages.hardStars, of: BALANCE.stages.perChapter * 3 })
    : t('lobby.hardLocked');

/** Normal, hard and (once open) the arena side by side, the shown one lit, the tracks not shown
 *  badged with the chests waiting on them; a hard mode still locked shows a lock and says how to open it. */
export function trackSwitch(d: ChapterCardDeps): Container {
  const row = new Container();
  const open = hardOpenAt(d.save, d.save.chapter);
  const arena = showsArena(d.save);
  const three = arenaOpen(d.save);
  const [w, step] = three ? [280, 295] : [300, 320];
  ([[false, 'lobby.normal'], [true, 'lobby.hard']] as const).forEach(([hard, key], i) => {
    const on = !arena && d.save.hard === hard;
    const locked = hard && !open;
    const b = button(t(key), w, 90, () => {
      if (locked) d.toast(hardLockedText());
      else if (!on) d.chooseTrack(hard);
    }, { fill: on ? (hard ? COLORS.danger : COLORS.saffron) : COLORS.panelLocked, size: 52, textFill: on ? COLORS.text : COLORS.dim });
    b.x = (i - (three ? 1 : 0.5)) * step;
    if (locked) {
      const l = lockIcon(d.icons, 48);
      l.position.set(w / 2 - 20, -30);
      b.addChild(l);
    }
    if (!on) b.addChild(badge(w / 2 - 10, -40, chestsWaitingIn(d.save, hard)));
    row.addChild(b);
  });
  if (three) {
    const b = button(t('arena.title'), w, 90, () => void (arena || d.chooseArena()), { fill: arena ? COLORS.jade : COLORS.panelLocked,
      size: 52, textFill: arena ? COLORS.text : COLORS.dim });
    b.x = step;
    row.addChild(b);
  }
  return row;
}

/** The chapter card for chapter `n`, top at 0. */
export function chapterCard(d: ChapterCardDeps, n: number, open: boolean): Container {
  const { save } = d;
  const card = new Container();
  const hard = save.hard;
  const ranks = open ? d.boards.button(n, hard) : null;
  // a line fit() wrapped takes two rows: each line its own height, the chests under the last
  const lines = cardLines(save, n, open).map(([text, fill]) => fit(label(text, 48, fill), 840));
  const layout = cardLinesLayout(lines.map((l) => l.height), ranks !== null);
  const shift = layout.chests - CHESTS_TOP;
  const back = panel(900, 370 + shift, CARD.fill);
  back.y = (370 + shift) / 2;
  card.addChild(back);
  const progress = track(save, hard);
  const title = chapterTitle(n, hard);
  // a cleared chapter shows its stars; otherwise the wave the best run reached (the save keeps
  // waves cleared, the chests count those; the leaderboard and the HUD name the wave reached)
  const best = progress.best[n - 1] ?? 0;
  if (open && isCleared(save, n, hard)) {
    const stars = starRow(progress.stars[n - 1] ?? 1, 70, CARD.starOff);
    stars.y = 150;
    card.addChild(stars);
  } else {
    const status = label(
      !open ?
        t('lobby.unlockAtChapter', { n: n - 1 })
        : best > 0
        ? t('lobby.best', { wave: reachedWave(best, BALANCE.waves) })
        : t('lobby.notPlayed'),
      48,
      open ? CARD.quiet : COLORS.danger,
      open ? {} : CARD_STROKE,
    );
    status.y = 155;
    card.addChild(status);
  }
  if (ranks) {
    // under the › arrow, with a gap: it is a smaller button than the arrow (boardPanel.ts)
    ranks.position.set(340, 160);
    card.addChild(ranks);
  }
  const chests = chestRow(save, n, d.icons, (i) => d.progressChest(n, hard, i));
  chests.y = layout.chests;
  card.addChild(title, chests);
  lines.forEach((l, i) => {
    l.y = layout.ys[i];
    card.addChild(l);
  });
  const arrows = chapterArrows({
    chapter: n,
    playable: playableChapters(save),
    waiting: (dir) => (dir < 0 ? chestsWaitingIn(save, hard, 1, n - 1) : chestsWaitingIn(save, hard, n + 1)),
    select: (c) => d.selectChapter(c),
  });
  if (arrows.length > 0) card.addChild(...arrows);
  return card;
}

/** The stage path's foot on the hard track: the season trial's next stage and its twist, short enough to stay at full
 *  size; null before the trial opens. */
export function trialFoot(save: SaveData): string | null {
  if (!trialOpen(save)) return null;
  const now = Date.now();
  const stage = stageName(trialChapter(save), trialStage(save, now) - 1, true);
  return `${t('trial.tab')} ${stage} · ${t(`mutator.${trialMutator(save, now)}` as Key)}`;
}

/** The card's lines under the stars, each its text and colour. */
function cardLines(save: SaveData, n: number, open: boolean): [string, number][] {
  if (!open) return [];
  const out: [string, number][] = [];
  const grit = gritBonus(save, n);
  if (Object.keys(grit).length > 0)
    out.push([t('lobby.grit', { n: save.grit, attack: grit.attack ?? 0, hp: grit.maxHp ?? 0 }), CARD.accent]);
  if (save.hard) {
    // the season trial plays on the hard track: which chapter and what twist, this season
    if (trialOpen(save))
      out.push([t('trial.card', { n: trialChapter(save), mutator: t(`mutator.${trialMutator(save, Date.now())}` as Key) }), CARD.quiet]);
    return out;
  }
  if (n > save.cleared) {
    const names = clearUnlocks(n).flatMap((u) =>
      u.kind === 'relic'
        ? [t(`relic.${u.id}.name`)]
        : u.kind === 'sutra'
        ? [sutraName(u.id)]
        : u.kind === 'monk'
        ? [t(`monk.${u.id}.name`)]
        : []
    );
    if (names.length > 0) out.push([t('lobby.clearFor', { list: names.join(t('common.listSep')) }), CARD.accent]);
  } else if ((save.stars[n - 1] ?? 0) < 3) {
    const b = nextBlessing(save);
    if (b)
      out.push([t('lobby.nextBlessing', { have: starTotal(save), need: b.stars, stats: statLines({ [b.stat]: b.n }).join('') }),
        CARD.accent]);
  }
  // the inscriptions its clear and its three stars still hold, from the first clear on (a first
  // lobby has enough to read)
  const held = save.cleared > 0 ? heldInscriptions(save, n) : [];
  if (held.length > 0) out.push([t('inscribe.held', { list: held.map(inscriptionName).join(t('common.listSep')) }), CARD.quiet]);
  return out;
}
