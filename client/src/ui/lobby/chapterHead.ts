import type { Container } from 'pixi.js';
import { t } from '../../i18n';
import { chapterName } from '../../i18n/chapterName';
import { badge } from '../widgets/badges';
import { button } from '../widgets/button';
import { COLORS } from '../widgets/colors';
import { fit, label } from '../widgets/text';
import { CARD_STROKE } from './playCard';

// The head of a chapter's card, shared by the wave chapters' card (chapterCard.ts) and the stage
// path's (stagePathView.ts): the chapter's name between the arrows to the chapters beside it.

export interface ChapterHead {
  chapter: number;
  /** How many chapters the player can look through. */
  playable: number;
  /** The chests waiting in the chapters on that side, which badge its arrow. */
  waiting(dir: -1 | 1): number;
  select(chapter: number): void;
}

/** The chapter's name, in the danger red in hard mode. */
export function chapterTitle(chapter: number, hard: boolean): Container {
  const name = chapterName(chapter);
  // one line only: a second would cover the line under it, so a long name shrinks instead
  const title = fit(
    label(hard ? t('lobby.hardTitle', { n: chapter, name }) : t('lobby.chapterTitle', { n: chapter, name }), 64,
      hard ? COLORS.danger : COLORS.text, CARD_STROKE),
    640,
    100,
  );
  title.y = 70;
  return title;
}

/** The chapter arrows: through the cleared chapters and the first uncleared one; once there is more
 *  than one, both stand, the one with nowhere to go faded, so the title stays centred between them. */
export function chapterArrows(d: ChapterHead): Container[] {
  if (d.playable < 2) return [];
  return ([-1, 1] as const).map((dir) => {
    const target = d.chapter + dir;
    const can = target >= 1 && target <= d.playable;
    const b = button(dir < 0 ? '‹' : '›', 90, 100, () => {
      if (can) d.select(target);
    }, { fill: COLORS.panelLocked, size: 80 });
    b.position.set(dir * 385, 70);
    if (!can) b.alpha = 0.3;
    else b.addChild(badge(dir * 30, -50, d.waiting(dir)));
    return b;
  });
}
