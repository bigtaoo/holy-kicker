import { Container, Rectangle } from 'pixi.js';
import type { SpellId } from '@hk/engine';
import { t } from '../../i18n';
import type { SaveData } from '../../meta/save';
import { chooseTechnique, openTechniques, runTechnique } from '../../meta/techniques';
import type { IconSheet } from '../hud/buildBar';
import type { CodexStart } from './codexTab';
import { isWideFrame } from '../hud/hudLayout';
import { TECHNIQUE_CARD_H, TECHNIQUE_SLIP_H, techniqueCard, techniqueSlip } from './techniqueCard';
import { COLORS } from '../widgets/colors';
import { backdrop, panel } from '../widgets/panel';
import { button } from '../widgets/button';
import { fit, label } from '../widgets/text';

// The technique on the Play tab (docs/mastery.md "Techniques"): its talisman slip beside the monk,
// shown once a technique is open. In landscape "Technique" stands over it and the spell's name under
// it; a portrait frame has no room between the monk and the rails for words at UI size, so there it
// is the slip alone, the same slip as the picker's and the results' cards. A tap opens a panel of
// the open techniques and None; a tap there takes one for the next run and closes it. Kept apart
// from the relic row (playCard.ts) so the two change on their own.

/** The badge's slip: drawn this wide, then scaled. */
const SLIP_W = 180;
const SLIP_SCALE = 0.7;
/** The badge's centre from the monk's feet: beside his knees, clear of his arms and the rails (its height: PlaySpots.badgeDy). */
const DX = 330;
const DX_PORTRAIT = 220;
const NAME_W = 320;
const TILE_W = 300;
/** The gap between tiles, room for the chosen one's halo. */
const TILE_GAP = 36;

export interface TechniqueDeps {
  save(): SaveData;
  change(save: SaveData): void;
  relayout(): void;
  icons(): IconSheet;
}

export class TechniqueUi {
  private open = false;

  constructor(private readonly deps: TechniqueDeps) {}

  /** The badge beside the monk whose feet stand at `feet`, `dy` from them, labelled when `wide`; none while no technique is open. */
  badge(feet: { x: number; y: number }, dy: number, wide: boolean): Container[] {
    const save = this.deps.save();
    if (openTechniques(save).length === 0) return [];
    const chosen = runTechnique(save);
    const c = new Container();
    c.label = 'technique';
    c.position.set(feet.x + (wide ? DX : DX_PORTRAIT), feet.y + dy);
    const slip = techniqueSlip(this.deps.icons(), chosen, SLIP_W, 'none', !!chosen);
    slip.scale.set(SLIP_SCALE);
    c.addChild(slip);
    const half = (TECHNIQUE_SLIP_H * SLIP_SCALE) / 2;
    let hit = new Rectangle(-SLIP_W * SLIP_SCALE / 2, -half, SLIP_W * SLIP_SCALE, 2 * half);
    if (wide) {
      const stroke = { stroke: { color: COLORS.outline, width: 10 } };
      const head = fit(label(t('technique.label'), 48, COLORS.text, stroke), NAME_W);
      head.y = -half - 44;
      const name = fit(label(chosen ? t(`spell.${chosen}.name`) : t('technique.none'), 48, chosen ? COLORS.gold : COLORS.dim, stroke),
        NAME_W);
      name.y = half + 44;
      c.addChild(head, name);
      hit = new Rectangle(-NAME_W / 2, head.y - 30, NAME_W, name.y - head.y + 60);
    }
    c.eventMode = 'static';
    c.cursor = 'pointer';
    c.hitArea = hit;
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
    const boxH = 230 + rows * (TECHNIQUE_CARD_H + TILE_GAP) + 150;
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
      tile.position.set((k - (inRow - 1) / 2) * (TILE_W + TILE_GAP),
        -boxH / 2 + 230 + r * (TECHNIQUE_CARD_H + TILE_GAP) + TECHNIQUE_CARD_H / 2);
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
    return techniqueCard(this.deps.icons(), id, TILE_W, { chosen: on, onTap: () => {
      this.deps.change(chooseTechnique(this.deps.save(), id));
      this.close();
    } });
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
