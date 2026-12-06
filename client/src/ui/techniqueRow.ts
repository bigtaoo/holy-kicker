import { Container, Graphics, Rectangle } from 'pixi.js';
import type { SpellId } from '@hk/engine';
import { t } from '../i18n';
import type { SaveData } from '../meta/save';
import { chooseTechnique, openTechniques, runTechnique } from '../meta/techniques';
import { iconSprite, type IconSheet } from './buildBar';
import type { CodexStart } from './codexTab';
import { isWideFrame } from './hudLayout';
import { BADGE } from './playCard';
import { COLORS, backdrop, button, fit, label, panel } from './widgets';

// The technique on the Play tab (docs/mastery.md "Techniques"): a square badge beside the monk,
// "Technique" over it and the spell's name under it, shown once a technique is open. A tap opens a
// panel of the open techniques and None; a tap there takes one for the next run and closes it.
// Kept apart from the relic row (playCard.ts) so the two change on their own.

const BADGE_S = 130;
/** The badge's centre from the monk's feet: beside his knees, clear of his arms and the rails. */
const AT = { dx: 330, dy: -150 };
const NAME_W = 320;
const TILE_W = 300;
const TILE_H = 240;
const TILE_GAP = 20;

export interface TechniqueDeps {
  save(): SaveData;
  change(save: SaveData): void;
  relayout(): void;
  icons(): IconSheet;
}

/** The badge's square with the spell's icon (an empty square for none). */
function square(icons: IconSheet, id: SpellId | null, size: number, on: boolean): Container {
  const c = new Container();
  c.addChild(new Graphics().roundRect(-size / 2, -size / 2, size, size, 26).fill(on ? BADGE.fill : BADGE.off)
    .stroke({ color: on ? COLORS.saffron : COLORS.outline, width: on ? 10 : 6 }));
  const icon = id && iconSprite(icons, id, size * 0.8);
  if (icon) c.addChild(icon);
  return c;
}

export class TechniqueUi {
  private open = false;

  constructor(private readonly deps: TechniqueDeps) {}

  /** The badge beside the monk whose feet stand at `feet`, or none while no technique is open. */
  badge(feet: { x: number; y: number }): Container[] {
    const save = this.deps.save();
    if (openTechniques(save).length === 0) return [];
    const chosen = runTechnique(save);
    const c = new Container();
    c.label = 'technique';
    c.position.set(feet.x + AT.dx, feet.y + AT.dy);
    const stroke = { stroke: { color: COLORS.outline, width: 10 } };
    const head = fit(label(t('technique.label'), 48, COLORS.text, stroke), NAME_W);
    head.y = -BADGE_S / 2 - 44;
    const name = fit(label(chosen ? t(`spell.${chosen}.name`) : t('technique.none'), 48, chosen ? COLORS.gold : COLORS.dim, stroke), NAME_W);
    name.y = BADGE_S / 2 + 44;
    c.addChild(head, square(this.deps.icons(), chosen, BADGE_S, !!chosen), name);
    c.eventMode = 'static';
    c.cursor = 'pointer';
    c.hitArea = new Rectangle(-NAME_W / 2, head.y - 30, NAME_W, name.y - head.y + 60);
    c.on('pointertap', () => {
      this.open = true;
      this.deps.relayout();
    });
    return [c];
  }

  /** The picker over a `w` x `h` lobby while it is open, else null. */
  overlay(w: number, h: number): Container | null {
    if (!this.open) return null;
    const save = this.deps.save();
    const chosen = runTechnique(save);
    const ids: (SpellId | null)[] = [...openTechniques(save), null];
    const cols = isWideFrame({ w, h }) ? 4 : 3;
    const rows = Math.ceil(ids.length / cols);
    const boxW = cols * TILE_W + (cols - 1) * TILE_GAP + 80;
    const boxH = 230 + rows * (TILE_H + TILE_GAP) + 150;
    const view = new Container();
    view.addChild(backdrop(w, h));
    const box = new Container();
    box.position.set(w / 2, h / 2);
    box.scale.set(Math.min(1, (h - 80) / boxH));
    box.addChild(panel(boxW, boxH));
    const title = fit(label(t('technique.label'), 64), boxW - 80);
    title.y = -boxH / 2 + 75;
    const line = fit(label(t('technique.line'), 48, COLORS.dim), boxW - 80);
    line.y = -boxH / 2 + 160;
    box.addChild(title, line);
    ids.forEach((id, i) => {
      const tile = this.tile(id, id === chosen);
      const r = Math.floor(i / cols), k = i % cols;
      const inRow = Math.min(cols, ids.length - r * cols);
      tile.position.set((k - (inRow - 1) / 2) * (TILE_W + TILE_GAP), -boxH / 2 + 230 + r * (TILE_H + TILE_GAP) + TILE_H / 2);
      box.addChild(tile);
    });
    const back = button(t('common.back'), 400, 110, () => this.close(), { fill: COLORS.panelLocked });
    back.y = boxH / 2 - 85;
    box.addChild(back);
    view.addChild(box);
    return view;
  }

  /** One technique (or none) to pick, `on` while it is the chosen one. */
  private tile(id: SpellId | null, on: boolean): Container {
    const c = new Container();
    c.addChild(new Graphics().roundRect(-TILE_W / 2, -TILE_H / 2, TILE_W, TILE_H, 26)
      .fill({ color: on ? COLORS.saffron : COLORS.outline, alpha: on ? 0.3 : 0.35 })
      .stroke({ color: on ? COLORS.gold : COLORS.dim, width: on ? 8 : 4 }));
    const icon = square(this.deps.icons(), id, 120, id !== null);
    icon.y = -30;
    const name = fit(label(id ? t(`spell.${id}.name`) : t('technique.none'), 48, on ? COLORS.gold : COLORS.text, { stroke: { color: COLORS.outline, width: 6 } }), TILE_W - 24);
    name.y = TILE_H / 2 - 45;
    c.addChild(icon, name);
    c.eventMode = 'static';
    c.cursor = 'pointer';
    c.hitArea = new Rectangle(-TILE_W / 2, -TILE_H / 2, TILE_W, TILE_H);
    c.on('pointertap', () => {
      this.deps.change(chooseTechnique(this.deps.save(), id));
      this.close();
    });
    return c;
  }

  /** What the Codex's spell detail needs for its "Start with it" button. */
  codexStart(): CodexStart {
    const save = this.deps.save();
    return { open: openTechniques(save), chosen: runTechnique(save), pick: (id) => {
      this.deps.change(chooseTechnique(this.deps.save(), id));
      this.deps.relayout();
    } };
  }

  private close(): void {
    this.open = false;
    this.deps.relayout();
  }
}
