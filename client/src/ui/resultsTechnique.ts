import { Container, Graphics, Rectangle } from 'pixi.js';
import type { SpellId } from '@hk/engine';
import { t } from '../i18n';
import { iconSprite, type IconSheet } from './buildBar';
import type { Part } from './resultsParts';
import { COLORS, fit, label } from './widgets';

// The first run's lesson on its results (docs/mastery.md "Techniques"): "Choose a technique to
// start with" over two cards, the two spells that run raised highest. The chosen one glows in
// saffron; a tap on the other takes it. The next run starts with the chosen spell at level 1.

const CARD_H = 230;
const CARD_GAP = 30;
const TOP = 80;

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
  lesson.cards.forEach((id, i) => {
    const on = id === chosen;
    const card = new Container();
    card.position.set(-width / 2 + i * (cardW + CARD_GAP), TOP);
    card.addChild(new Graphics().roundRect(0, 0, cardW, CARD_H, 28)
      .fill({ color: on ? COLORS.saffron : COLORS.outline, alpha: on ? 0.3 : 0.35 })
      .stroke({ color: on ? COLORS.gold : COLORS.dim, width: on ? 8 : 4 }));
    const icon = iconSprite(icons, id, 120);
    if (icon) {
      icon.position.set(cardW / 2, 85);
      card.addChild(icon);
    }
    const name = fit(label(t(`spell.${id}.name`), 48, on ? COLORS.gold : COLORS.text, { stroke: { color: COLORS.outline, width: 6 } }), cardW - 40);
    name.position.set(cardW / 2, 185);
    card.addChild(name);
    card.eventMode = 'static';
    card.cursor = 'pointer';
    card.hitArea = new Rectangle(0, 0, cardW, CARD_H);
    card.on('pointertap', () => {
      if (!on) lesson.pick(id);
    });
    c.addChild(card);
  });
  const line = fit(label(t('technique.line'), 48, COLORS.dim), width);
  line.anchor.set(0.5, 0);
  line.y = TOP + CARD_H + 20;
  c.addChild(line);
  return [c, line.y + line.height];
}
