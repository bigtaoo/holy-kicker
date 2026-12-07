import { Container, Graphics } from 'pixi.js';
import { anySocketOpen, openInscriptions, socketOpen } from '../../meta/inscriptions';
import type { SaveData } from '../../meta/save';
import { iconSprite, type IconSheet } from '../hud/buildBar';
import { COLORS } from '../widgets/colors';
import { playTap } from '../widgets/button';

// A gear slot's socket as a small round seal (docs/mastery.md Part 3), on the paper doll's
// badges and beside an item panel's picture; no words, so the slot's labels keep their room.
// Closed (the worn item below Fine): a dark disc. Open and empty: a gold ring. Holding one: its
// seal on a gold rim. Tapping it opens the picker, closed or not (the picker says how it opens).

/** Whether the gear tab shows sockets at all: once an inscription or a socket is open. */
export function showsSockets(save: SaveData): boolean {
  return openInscriptions(save).length > 0 || anySocketOpen(save);
}

/** Socket `i`'s seal, radius `r`, centred on its origin. */
export function socketSeal(save: SaveData, i: number, icons: IconSheet, r: number, onTap: () => void): Container {
  const c = new Container();
  const open = socketOpen(save, i);
  const held = open ? save.inscriptions[i] ?? null : null;
  const g = new Graphics()
    .circle(0, 5, r).fill({ color: 0x000000, alpha: 0.35 })
    .circle(0, 0, r).fill(open ? COLORS.panel : COLORS.panelLocked).stroke({ color: COLORS.outline, width: 6 });
  if (open) g.circle(0, 0, r - 7).stroke({ color: held ? COLORS.gold : COLORS.saffron, width: held ? 6 : 4 });
  else g.circle(0, 0, r * 0.28).fill(COLORS.outline);
  c.addChild(g);
  if (held) {
    const seal = iconSprite(icons, `ins_${held}`, r * 1.7);
    if (seal) c.addChild(seal);
  }
  c.eventMode = 'static';
  c.cursor = 'pointer';
  // a little larger than drawn: a finger finds it beside the slot's own badge
  c.hitArea = { contains: (x: number, y: number) => x * x + y * y <= (r + 14) ** 2 };
  c.on('pointertap', (e) => {
    e.stopPropagation();
    playTap();
    onTap();
  });
  return c;
}
