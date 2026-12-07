import { Container } from 'pixi.js';
import type { SpellId } from '@hk/engine';
import { t } from '../../i18n';
import type { IconSheet } from '../hud/buildBar';
import type { Part } from './resultsParts';
import { TECHNIQUE_CARD_H, techniqueCard } from '../lobby/techniqueCard';
import { COLORS } from '../widgets/colors';
import { fit, label } from '../widgets/text';

// The first run's lesson on its results (docs/mastery.md "Techniques"): "Choose a technique to
// start with" over two cards (techniqueCard.ts), the two spells that run raised highest. The chosen
// one wears a seal; a tap on the other stamps it instead. The next run starts with the chosen spell
// at level 1.

const CARD_GAP = 30;
/** The cards' top edge below the part's, clear of the title and of the chosen card's halo. */
const TOP = 90;

/** The card just tapped, so the results built again for it stamp its seal down rather than lay it there. */
let stamped: SpellId | null = null;

/** What the results know about the lesson: its two cards, the one chosen now, and how to take the other. */
export interface LessonChoice {
  cards: readonly [SpellId, SpellId];
  chosen(): SpellId | null;
  pick(id: SpellId): void;
}

/** The lesson's title, its two cards and one line on what it does, `width` wide. */
export function lessonPart(lesson: LessonChoice, icons: IconSheet, width: number): Part {
  const c = new Container();
  const title = fit(label(t('technique.choose'), 52, COLORS.gold, { stroke: { color: COLORS.outline, width: 6 } }), width);
  title.y = 32;
  c.addChild(title);
  const cardW = (width - CARD_GAP) / 2;
  const chosen = lesson.chosen();
  const stamp = stamped;
  stamped = null;
  lesson.cards.forEach((id, i) => {
    const on = id === chosen;
    const card = techniqueCard(icons, id, cardW, { chosen: on, stamp: on && id === stamp, onTap: () => {
      if (on) return;
      stamped = id;
      lesson.pick(id);
    } });
    card.position.set(-width / 2 + cardW / 2 + i * (cardW + CARD_GAP), TOP + TECHNIQUE_CARD_H / 2);
    c.addChild(card);
  });
  const line = fit(label(t('technique.line'), 48, COLORS.dim), width);
  line.anchor.set(0.5, 0);
  line.y = TOP + TECHNIQUE_CARD_H + 30;
  c.addChild(line);
  return [c, line.y + line.height];
}
