import { Container, Graphics } from 'pixi.js';
import { formatAmount, t } from '../../i18n';
import { BALANCE } from '../../meta/balance';
import { bountyPercent, daysLeft, eventNow, eventWaiting, isOn, lanternTrack, type EventDef } from '../../meta/events';
import type { SaveData } from '../../meta/save';
import { iconSprite, type IconSheet } from '../hud/buildBar';
import { EVENT_H } from '../lobby/lobbyLayout';
import { badge } from '../widgets/badges';
import { playTap } from '../widgets/button';
import { COLORS } from '../widgets/colors';
import { panel } from '../widgets/panel';
import { fit, label } from '../widgets/text';
import { eventDaysLine, lanternGlyph } from './economyBits';

// The Play tab's event card (meta/events.ts) under the chapter card: the event that runs, its
// name, and for a lantern track the lanterns against the last step and the days left (once it
// ended, that rewards still wait). A lantern track opens its panel (eventPanel.ts); a bounty only
// says what it pays and for how long. Null while no event shows or before the first run.

export interface EventCardActions {
  open: () => void;
  toast(text: string): void;
}

/** The card `w` wide for `save` at `now`, centred on its origin; null while none shows. */
export function eventCard(save: SaveData, list: readonly EventDef[], now: number, w: number, icons: IconSheet, a: EventCardActions):
  | Container
  | null {
  if (!save.firstRunDone) return null;
  const track = lanternTrack(save, now, list);
  if (track) {
    const waiting = eventWaiting(track.p).length;
    const on = isOn(track.e, now);
    // after the end the card stays only while rewards wait
    if (!on && waiting === 0) return null;
    const steps = BALANCE.events.templates.lanterns.steps;
    const n = daysLeft(track.e, now);
    const line = on
      ? t('event.card', { lanterns: `${formatAmount(track.p.points)}/${formatAmount(steps[steps.length - 1].at)}`,
        days: n > 0 ? t('event.left', { n }) : t('event.lastShort') })
      : t('event.claimShort');
    return card(w, lanternGlyph(96), t('event.lanterns.name'), line, waiting, a.open);
  }
  const bounty = eventNow(list, now, 'bounty');
  if (!bounty) return null;
  return card(w, iconSprite(icons, 'copper', 84), t('event.bounty.name'),
    t('event.bounty.line', { n: bountyPercent(list, now, 'copper') - 100 }), 0, () => a.toast(eventDaysLine(bounty, now)));
}

/** The lacquer strip: the picture on the left, the name over the line, a badge with what waits. */
function card(W: number, picture: Container | null, name: string, line: string, waiting: number, onTap: () => void): Container {
  const c = new Container();
  c.label = 'event';
  const lit = waiting > 0;
  c.addChild(panel(W, EVENT_H, COLORS.panel, 24));
  if (lit) c.addChild(new Graphics().roundRect(-W / 2, -EVENT_H / 2, W, EVENT_H, 24).stroke({ color: COLORS.saffron, width: 8 }));
  const left = -W / 2 + 70;
  if (picture) {
    picture.x = left;
    c.addChild(picture);
  }
  const textX = left + 70;
  const textW = W / 2 - 24 - textX;
  const title = fit(label(name, 48, COLORS.saffron), textW);
  const sub = fit(label(line, 48, lit ? COLORS.gold : COLORS.text), textW);
  title.anchor.set(0, 0.5);
  sub.anchor.set(0, 0.5);
  title.position.set(textX, -28);
  sub.position.set(textX, 30);
  c.addChild(title, sub);
  if (lit) c.addChild(badge(W / 2 - 14, -EVENT_H / 2 + 14, waiting));
  c.eventMode = 'static';
  c.cursor = 'pointer';
  c.on('pointertap', () => {
    playTap();
    onTap();
  });
  return c;
}
