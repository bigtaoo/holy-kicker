import { CanvasTextMetrics, Container, Graphics, type Text } from 'pixi.js';
import type { CardKind } from '@hk/engine';
import { t } from '../../i18n';
import { evolvedIcon, iconSprite, type IconSheet } from '../hud/buildBar';
import { balancedWidth, splitsWord } from './balancedWrap';
import { swashUnder } from '../widgets/brushSwash';
import { swashWipe } from '../widgets/swashShape';
import { CARDS_TOP, cardStage } from './cardStage';
import { cardHand } from './cardHand';
import { keyWakes, moveWakes, nudgeAfter, nudgeOn } from './cardNudge';
import { cardPose, cardsSettled, headingPose, lightAt, rimPoints, shadeIn } from './cardGate';
import { CARD_INK, PAPER_CARDS, cardBands, cardShadow, cardSheen, iconDisc, pairBadge, paperFace, smallCard } from './cardDress';
import { motionInstant } from '../motion/policy';
import { cardKey } from './cardKeys';
import { focusMark, keyChip, suggestTag } from './cardFocus';
import { playPick } from './cardPick';
import { cardSpots, cardsInRow, cardWidth } from '../hud/hudLayout';
import { spot } from '../layout/spots';
import type { CardText } from './cardText';
import { chipRow, CHIP_H } from '../hud/tagGlyph';
import type { FrameName } from '../widgets/frames';
import type { UiFrame } from '../layout/uiLayout';
import { RIBBON, TEMPLE } from '../widgets/palette';
import { COLORS } from '../widgets/colors';
import { backdrop, isFramed, panel } from '../widgets/panel';
import { fit, label } from '../widgets/text';

// The level-up or shrine choice: three large cards stacked down the middle of the portrait screen, one
// thumb tap each, or side by side across a landscape run's frame (hudLayout.ts). Each card shows the item's
// icon on a disc (aged paper on the monk's, its kind's colour on the corgi's; with what it evolves with small
// on the corner), the name, "New!" or the level step, and its effect lines.
// Shrine blessings wear an icon of their own (SHRINE_ICON); a card whose sheet lacks its icon keeps a drawn
// shape. The cards rise in grey and only take taps once a gold line has run round their rims (cardGate.ts).
// On a desktop the keys pick too (cardKeys.ts): each card wears its number, and a gold ring shows the one
// Enter takes. A player who does nothing for a while is shown a hand tapping the suggested card
// (cardNudge.ts); in a new player's first runs that card also wears a "Top pick" tag from the start. The
// shade, the heading and then the cards come in as one choreography, each card lighting up on its own
// (cardGate.ts); each wears its kind's colour behind the icon and the name, and an evolution a gold sheen
// (cardDress.ts). The keys, the focus and the tag are drawn in cardFocus.ts; the card taken is sealed while
// the others fall away (cardPick.ts), and its icon flies off to the build strip (RunHud).

const CARD_W = 960;
const CARD_H = 330;
const GAP = 44;
const ICON_R = 92;
const PAIR_R = 36;
const CARD_RADIUS = 28;
/** A locked card is drawn this grey. */
const LOCKED_TINT = 0x8a8a8a;

/** The tint from locked grey (0) to full colour (1). */
function mixGrey(light: number): number {
  const lo = LOCKED_TINT & 0xff;
  const v = Math.round(lo + (0xff - lo) * Math.max(0, Math.min(1, light)));
  return (v << 16) | (v << 8) | v;
}

/** A shrine's disc on the corgi's cards: temple lacquer, deeper than the danger red. */
const SHRINE_RED = 0xb04a42;

/** Each kind's colour: the monk's ribbons (palette.ts), the corgi's discs as they were. */
export const KIND_COLOR: Record<CardKind, number> = PAPER_CARDS ? RIBBON : {
  relic: COLORS.saffron,
  spell: COLORS.slate,
  passive: COLORS.jade,
  shrine: SHRINE_RED,
  evolve: COLORS.gold,
};
/** An evolution is a gold card: a warm panel with a bright rim. */
const GOLD_PANEL = 0x5a4216;
/** Each kind's lacquer frame (frames.ts): only an evolution has one (the monk's cards are paper,
 *  the corgi loads no frames); the others keep the plain panel. */
const KIND_FRAME: Record<CardKind, FrameName | undefined> = {
  relic: undefined,
  spell: undefined,
  passive: undefined,
  shrine: undefined,
  evolve: 'card_evolve',
};
const GOLD_RIM = COLORS.gold;

function shape(kind: CardKind): Graphics {
  const g = iconDisc(kind, ICON_R, KIND_COLOR[kind]);
  if (kind === 'relic') {
    // the cuju: a ball with two seams
    g.circle(0, 0, ICON_R * 0.55).fill(0xfff2d8).stroke({ color: COLORS.outline, width: 6 });
    g.moveTo(-ICON_R * 0.55, 0).lineTo(ICON_R * 0.55, 0).moveTo(0, -ICON_R * 0.55).lineTo(0, ICON_R * 0.55)
      .stroke({ color: COLORS.outline, width: 5 });
  } else if (kind === 'spell') {
    g.star(0, 0, 5, ICON_R * 0.62, ICON_R * 0.28).fill(0xffffff).stroke({ color: COLORS.outline, width: 6 });
  } else if (kind === 'evolve') {
    // a rising arrow over a burst
    const r = ICON_R * 0.62;
    g.star(0, 0, 8, r, r * 0.62).fill(0xfff2d8).stroke({ color: COLORS.outline, width: 6 });
    g.poly([0, -r * 0.7, r * 0.42, -r * 0.1, r * 0.16, -r * 0.1, r * 0.16, r * 0.55, -r * 0.16, r * 0.55, -r * 0.16, -r * 0.1, -r * 0.42,
      -r * 0.1])
      .fill(COLORS.saffron).stroke({ color: COLORS.outline, width: 5 });
  } else if (kind === 'shrine') {
    // an incense flame
    const r = ICON_R * 0.6;
    g.poly([0, -r, r * 0.55, r * 0.15, 0, r * 0.7, -r * 0.55, r * 0.15]).fill(0xfff2d8).stroke({ color: COLORS.outline, width: 6 });
  } else {
    const r = ICON_R * 0.55;
    g.poly([0, -r, r, 0, 0, r, -r, 0]).fill(0xffffff).stroke({ color: COLORS.outline, width: 6 });
  }
  return g;
}

function icon(text: CardText, icons: IconSheet): Container {
  const art = text.icon && (text.kind === 'evolve' ? evolvedIcon : iconSprite)(icons, text.icon, ICON_R * 1.5);
  if (!art) return shape(text.kind);
  const c = new Container();
  c.addChild(iconDisc(text.kind, ICON_R, KIND_COLOR[text.kind]), art);
  if (text.kind === 'evolve') {
    // the rising arrow of the evolution, on the upper right
    const r = PAIR_R;
    const arrow = new Graphics().circle(0, 0, r).fill(GOLD_RIM).stroke({ color: COLORS.outline, width: 6 })
      .poly([0, -r * 0.6, r * 0.5, 0, r * 0.18, 0, r * 0.18, r * 0.55, -r * 0.18, r * 0.55, -r * 0.18, 0, -r * 0.5, 0])
      .fill(COLORS.saffron).stroke({ color: COLORS.outline, width: 4 });
    arrow.position.set(ICON_R * 0.72, -ICON_R * 0.72);
    c.addChild(arrow);
  }
  // what it evolves with, along the lower right of the disc
  text.pairs.slice(0, 2).forEach((id, i) => {
    const pair = new Container();
    pair.position.set(ICON_R * 0.78 - i * PAIR_R * 1.7, ICON_R * 0.78);
    pair.addChild(pairBadge(PAIR_R));
    const small = iconSprite(icons, id, PAIR_R * 1.5);
    if (small) pair.addChild(small);
    c.addChild(pair);
  });
  return c;
}

/** Where the name and the effect lines start on a card `w` wide, right of the icon disc, and how wide they run. */
const textX = (w: number) => -w / 2 + 80 + ICON_R * 2;
/** The icon disc's middle, from the middle of a card `w` wide. */
const iconX = (w: number) => -w / 2 + 40 + ICON_R;
const textW = (w: number) => w / 2 - textX(w) - 36;
/** The effect lines' top, under the name, and the room kept below them. */
const LINES_TOP = 122;
const LINES_BOTTOM = 40;
const LINE_GAP = 8;
const LINE_H = 58;
/** The least room between a row's text and the chips at its end. */
const CHIP_SPACE = 24;

/**
 * Up to three effect lines, at 48 and wrapped to the card's text column rather than squeezed: a new
 * item's one-sentence description runs to two rows in some languages. A stack too tall for any
 * card height the screen allows still shrinks, never below 40.
 */
function effectLines(text: CardText, wrapW: number, note = true): { block: Container; h: number } {
  const block = new Container();
  let y = 0;
  const rows = text.lines.slice(0, 3).map((line) => ({ line, ink: CARD_INK.text }));
  // the teaching note is quieter than the effects, so the card's own news reads first
  if (note && text.note && rows.length < 3) rows.push({ line: text.note, ink: CARD_INK.tag });
  // the last row's width, for the chips to sit at its end
  let last = { w: wrapW, y: 0 };
  for (const { line, ink } of rows) {
    const l = label(line, 48, ink, { align: 'left', wordWrap: true, wordWrapWidth: wrapW, breakWords: true, lineHeight: LINE_H });
    // no lone short word on the last row, and no word split to avoid one (balancedWrap.ts)
    const wrapAt = (w: number) => {
      l.style.wordWrapWidth = w;
      const m = CanvasTextMetrics.measureText(line, l.style, undefined, true);
      return splitsWord(line, m.lines) ? null : m.lineWidths;
    };
    l.style.wordWrapWidth = balancedWidth(wrapW, wrapAt);
    l.anchor.set(0, 0);
    l.y = y;
    block.addChild(l);
    const widths = CanvasTextMetrics.measureText(line, l.style, undefined, true).lineWidths;
    last = { w: widths[widths.length - 1] ?? wrapW, y: y + l.height - LINE_H / 2 };
    y += l.height + LINE_GAP;
  }
  // the card's tags last, each glyph with the build's count once it is taken (tagGlyph.ts): at the end
  // of the last row when they fit beside it, so a short card keeps its text at 48; else a row of their own
  if (text.tags && text.tags.length > 0) {
    const chips = chipRow(text.tags, wrapW);
    if (rows.length > 0 && last.w + CHIP_SPACE + chips.width <= wrapW) {
      chips.view.position.set(wrapW - chips.width, last.y);
      y += (CHIP_H - LINE_H) / 2;
    } else {
      chips.view.y = y + CHIP_H / 2 + 4;
      y += CHIP_H + 4 + LINE_GAP;
    }
    block.addChild(chips.view);
  }
  return { block, h: Math.max(0, y - LINE_GAP) };
}

/** The tag's own row, when it goes under the name. */
const TAG_ROW = 64;
/** The heading's swash starts wiping in this long after the panel opens, as the heading drops in. */
const SWASH_AT = 0.05;

/** The tag's right margin: a paper card keeps it clear of the key in the corner of its red rule. */
const TAG_RIGHT = PAPER_CARDS ? 68 : 36;

/**
 * A card's name and tag ("New!", "Lv.2 → 3") on a card `w` wide, and where its effect lines start.
 * The tag keeps its size and the name takes the rest of the row; on a card too narrow for the name
 * at 48 beside the tag (a landscape row), the tag drops to its own row under the name; `under`
 * drops it anyway, so a row's cards all keep their tags alike.
 */
function cardHead(text: CardText, w: number, under = false): { name: Text; tag: Text; below: boolean; linesTop: number } {
  const room = textW(w);
  const tag = fit(label(text.tag, 48, text.fresh ? CARD_INK.fresh : CARD_INK.tag), room * 0.45);
  const name = label(text.name, 60, CARD_INK.text);
  const beside = room - tag.width - 28 - (TAG_RIGHT - 36);
  const below = under || name.width * 48 / 60 > beside;
  // under its tag or not, the name keeps clear of the corner ornament the tag keeps clear of
  fit(name, below ? room - (TAG_RIGHT - 36) : beside);
  return { name, tag, below, linesTop: LINES_TOP + (below ? TAG_ROW : 0) };
}

function card(text: CardText, head: ReturnType<typeof cardHead>, lines: Container, w: number, h: number, icons: IconSheet,
  onTap: () => void, locked: () => boolean, small: boolean): { c: Container; art: Container } {
  const c = new Container();
  const gold = text.kind === 'evolve';
  const back = PAPER_CARDS
    ? paperFace(text.kind, w, h, CARD_RADIUS, iconX(w), small)
    : panel(w, h, gold ? GOLD_PANEL : COLORS.panel, CARD_RADIUS, KIND_FRAME[text.kind]);
  if (gold && !PAPER_CARDS && !isFramed(back))
    back.roundRect(-w / 2 + 14, -h / 2 + 14, w - 28, h - 28, 20).stroke({ color: GOLD_RIM, width: 6 });
  const art = icon(text, icons);
  art.position.set(iconX(w), 0);
  const x = textX(w);
  c.addChild(back, art);
  // the paper's drop shadow is apart from the slip, so a tap just below the card never picks it
  if (PAPER_CARDS) c.addChildAt(cardShadow(w, h, CARD_RADIUS), 0);
  if (!PAPER_CARDS) c.addChildAt(cardBands(KIND_COLOR[text.kind], w, h, x, -h / 2 + 70), 1);
  const { name, tag } = head;
  name.anchor.set(0, 0.5);
  name.position.set(x, -h / 2 + 70);
  if (head.below) {
    tag.anchor.set(0, 0.5);
    tag.position.set(x, -h / 2 + 70 + TAG_ROW);
  } else {
    tag.anchor.set(1, 0.5);
    tag.position.set(w / 2 - TAG_RIGHT, -h / 2 + 70);
  }
  lines.position.set(x, -h / 2 + head.linesTop);
  c.addChild(name, tag, lines);
  c.eventMode = 'static';
  c.cursor = 'pointer';
  let down = false;
  c.on('pointerdown', () => {
    // a touch that starts while the card is locked never counts, even if it lifts later
    if (locked()) return;
    down = true;
    c.scale.set(0.97);
  });
  const reset = () => {
    down = false;
    c.scale.set(1);
  };
  c.on('pointerupoutside', reset);
  c.on('pointerleave', reset);
  c.on('pointerup', () => {
    const fire = down;
    reset();
    if (fire) onTap();
  });
  return { c, art };
}

export interface CardPanel {
  view: Container;
  /** Poses the cards `age` seconds after the choice opened. */
  update(age: number): void;
  /** A key went down (cardKeys.ts); ignored on touch screens and while the cards are locked. */
  key(code: string, repeat: boolean): void;
  /** Card `index` was taken: it is sealed (cardPick.ts), the rest fall away, then the panel destroys itself. */
  pick(index: number): void;
  /** Where card `index`'s icon disc sits in the panel's view, and the icon's size there; null for no such card. */
  iconSpot(index: number): { x: number; y: number; size: number } | null;
  /** Card `index`'s own icon goes blank, as a copy of it leaves for the build strip. */
  hideIcon(index: number): void;
  /** The cards' lower edge at rest, in the panel's view (the hand's actions sit under it, cardActionRow.ts). */
  bottom: number;
}

/** Seconds the pick plays out; a banner waits for it (RunHud). */
export { PICK_TIME } from '../widgets/sealTimeline';

/** Where the hand's fingertip taps, from the middle of a card `w` wide: low on the icon, so the hand
 *  hangs over the icons below rather than the level line or the next card's name. */
const handX = (w: number) => -w / 2 + 40 + ICON_R * 0.6;
const HAND_DOWN = 0;

/**
 * The card nudge's state, kept by the caller across layouts: the card to suggest, whether the
 * player did anything yet, and whether the card wears the tag (a new player's first runs).
 */
export interface CardNudgeState {
  suggest: number;
  touched: boolean;
  tagged: boolean;
  /** The hand comes sooner (nudgeAfter). */
  soon?: boolean;
}

/**
 * The modal choice over the run under `title`; `onPick` gets the card's index. `keys` holds the
 * highlighted card on a desktop (kept by the caller across layouts), null on a touch screen;
 * `nudge` the hand's state (cardNudge.ts), null for no hand; `room` is kept free under the cards.
 */
export function cardPanel(
  f: UiFrame,
  title: string,
  texts: readonly CardText[],
  icons: IconSheet,
  onPick: (index: number) => void,
  keys: { focus: number } | null = null,
  nudge: CardNudgeState | null = null,
  room = 0,
): CardPanel {
  const view = new Container();
  const shade = backdrop(f.w, f.h, PAPER_CARDS ? 0.78 : 0.7, PAPER_CARDS ? TEMPLE.nightDeep : 0x000000);
  view.addChild(shade);
  // a landscape frame too short for the column and too narrow for the row narrows the cards to fit
  // the row, their lines wrapping into the height the row leaves free
  const columnH = CARDS_TOP + texts.length * (CARD_H + GAP) - GAP + 60;
  const cardW = cardWidth(f, texts.length, CARD_W, GAP, columnH);
  // one height for all the cards: the tallest effect lines, within what the screen leaves
  const blocks = texts.map((text) => effectLines(text, textW(cardW)));
  const row = cardsInRow(f, texts.length, cardW, GAP);
  let heads = texts.map((text) => cardHead(text, cardW));
  // a row reads as one: when one card's tag drops under its name, every card's does
  if (row && heads.some((h) => h.below) && !heads.every((h) => h.below)) {
    for (const h of heads) {
      h.name.destroy();
      h.tag.destroy();
    }
    heads = texts.map((text) => cardHead(text, cardW, true));
  }
  const want = Math.max(CARD_H, ...blocks.map((b, i) => heads[i].linesTop + b.h + LINES_BOTTOM));
  // a row of paper cards stands taller, centred with the heading (cardStage.ts)
  const { cardH, top } = cardStage(f.h - room, row, texts.length, cardW, want, CARD_H, GAP, PAPER_CARDS);
  for (const [i, b] of blocks.entries()) {
    const fitsIn = cardH - heads[i].linesTop - LINES_BOTTOM;
    if (b.h <= fitsIn) continue;
    // the teaching note goes before the effects shrink: the medallion's small icon names the pair too
    const bare = texts[i].note ? effectLines(texts[i], textW(cardW), false) : b;
    if (bare !== b) {
      b.block.destroy({ children: true });
      blocks[i] = bare;
    }
    if (bare.h > fitsIn) bare.block.scale.set(Math.max(40 / 48, fitsIn / bare.h));
  }
  // goldLeaf on the lacquer swash, the bible's heading colour on lacquer (art-direction.md); saffron stays the action's
  const heading = label(title, 96, PAPER_CARDS ? TEMPLE.goldLeaf : COLORS.saffron, { stroke: { color: COLORS.outline, width: 10 } });
  fit(heading, f.w - 80);
  heading.position.set(f.w / 2, top - 190);
  // the lit lacquer: the deep one sinks into the night shade behind the heading
  const swash = PAPER_CARDS ? swashUnder(heading, f.w - 40, TEMPLE.lacquerLit) : null;
  if (swash) view.addChild(swash.view);
  const hint = label(t('card.pickOne'), 52, PAPER_CARDS ? TEMPLE.cream : COLORS.text);
  hint.position.set(f.w / 2, top - 90);
  view.addChild(heading, hint);
  const headingY = heading.y;
  const hintY = hint.y;
  // each card takes taps from its own light-up on (cardGate.ts lightAt)
  const locks = texts.map(() => true);
  if (keys && keys.focus >= texts.length) keys.focus = 0;
  const spots = cardSpots(f, texts.length, cardW, cardH, GAP, top);
  const cards = texts.map((text, i) => {
    const { c: body, art } = card(text, heads[i], blocks[i].block, cardW, cardH, icons, () => onPick(i), () => locks[i],
      smallCard(cardW, f.scale));
    const sheen = text.kind === 'evolve' ? cardSheen(cardW, cardH) : null;
    if (sheen) body.addChild(sheen.view);
    const rim = new Graphics();
    // the deal poses `c`; the focus lifts `lift` inside it (cardFocus.ts)
    const lift = new Container();
    const focus = focusMark(lift, cardW, cardH, CARD_RADIUS);
    lift.addChild(focus.ring, body, rim);
    const c = new Container();
    c.addChild(lift);
    if (i === 0) spot('card', body);
    if (keys) {
      body.addChild(keyChip(i + 1, cardW, cardH));
      // the mouse moves the highlight too, so keys and mouse never disagree
      body.on('pointerover', () => {
        keys.focus = i;
        showFocus();
      });
    }
    if (nudge?.tagged && nudge.suggest === i) body.addChild(suggestTag(textX(cardW), cardH));
    view.addChild(c);
    return { c, lift, body, art, sheen, rim, focus, ...spots[i] };
  });
  const showFocus = () => {
    // once a card is taken the focus stays where the pick left it (a late pointerover moves nothing)
    if (taken) return;
    cards.forEach(({ focus }, i) => focus.set(!!keys && !locks[i] && keys.focus === i));
  };
  const hand = nudge && cards[nudge.suggest] ? cardHand() : null;
  if (hand && nudge) {
    // the fingertip rests on the card's lower left, by the icon, clear of the name and the level step
    hand.view.position.set(cards[nudge.suggest].x + handX(cardW), cards[nudge.suggest].y + HAND_DOWN);
    hand.view.visible = false;
    view.addChild(hand.view);
    view.on('pointerdown', () => (nudge.touched = true));
    let from: { x: number; y: number } | null = null;
    view.on('pointermove', (e) => {
      const at = view.toLocal(e.global);
      if (moveWakes(from, at)) nudge.touched = true;
      from ??= { x: at.x, y: at.y };
    });
  }
  let settled = false;
  let taken = false;
  // risen from just under the screen's bottom edge; under ?still and reduced motion all lies in place at
  // once, the cards still taking taps only from their light-up on
  const instant = motionInstant();
  const update = (age: number) => {
    if (taken) return;
    for (const [i, { sheen }] of cards.entries()) sheen?.update(instant || locks[i] ? null : age - lightAt(i));
    if (hand && nudge) {
      const on = nudgeOn(age, nudge.touched, nudge.soon);
      if (on && !hand.view.visible && keys) {
        keys.focus = nudge.suggest;
        showFocus();
      }
      hand.view.visible = on;
      if (on) hand.update(age - nudgeAfter(nudge.soon));
    }
    if (settled) return;
    settled = cardsSettled(age, cards.length);
    const at = instant ? Infinity : age;
    shade.alpha = shadeIn(at);
    const h = headingPose(at);
    const n = headingPose(at, true);
    heading.position.y = headingY + h.y;
    heading.alpha = h.alpha;
    if (swash) {
      // no fade: the wipe is its entrance
      swash.view.position.y = headingY + h.y;
      swash.reveal(swashWipe(at - SWASH_AT));
    }
    hint.position.y = hintY + n.y;
    hint.alpha = n.alpha;
    cards.forEach(({ c, body, rim, x, y }, i) => {
      const pose = cardPose(age, i, f.h + cardH / 2 + 40 - y);
      const deal = instant ? cardPose(Infinity, i) : pose;
      locks[i] = pose.locked;
      c.position.set(x, y + deal.y);
      c.alpha = deal.alpha;
      c.rotation = deal.rotation;
      c.scale.set(pose.scale);
      body.tint = mixGrey(pose.light);
      rim.clear();
      if (pose.rimAlpha > 0 && pose.rim > 0) {
        rim.poly(rimPoints(cardW, cardH, CARD_RADIUS, pose.rim), false)
          .stroke({ color: GOLD_RIM, width: 10, alpha: pose.rimAlpha, cap: 'round', join: 'round' });
      }
    });
    showFocus();
  };
  const key = (code: string, repeat: boolean) => {
    if (nudge && keyWakes(repeat)) nudge.touched = true;
    if (!keys || locks[0]) return;
    const k = cardKey(code, repeat, keys.focus, cards.length);
    // a card still dark takes neither the highlight nor a pick (cardGate.ts lightAt)
    if (k && 'focus' in k) {
      if (locks[k.focus]) return;
      keys.focus = k.focus;
      showFocus();
    } else if (k && !locks[k.pick]) onPick(k.pick);
  };
  const pick = (index: number) => {
    if (taken || !cards[index]) return;
    taken = true;
    locks.fill(true);
    if (hand) hand.view.visible = false;
    // the card taken keeps its lift where it stands; the edge goes, as the seal takes its place
    for (const { focus } of cards) focus.freeze();
    playPick(view, cards, index, cardW, cardH, CARD_RADIUS);
  };
  const iconSpot = (index: number) => {
    const cd = cards[index];
    if (!cd) return null;
    // the card's own pop (or press) scale and the focus lift both size and move the icon
    const pop = cd.c.scale.x;
    const s = cd.lift.scale.x * pop;
    return { x: cd.c.x + iconX(cardW) * s, y: cd.c.y + cd.lift.y * pop, size: ICON_R * 1.5 * s };
  };
  const hideIcon = (index: number) => {
    const cd = cards[index];
    if (cd) cd.art.visible = false;
  };
  update(0);
  return { view, update, key, pick, iconSpot, hideIcon, bottom: Math.max(...spots.map((p) => p.y)) + cardH / 2 };
}
