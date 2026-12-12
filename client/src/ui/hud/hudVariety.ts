import { Container, Graphics, type Text } from 'pixi.js';
import type { CurseId, Variety } from '@hk/engine';
import { VARIETY } from '@hk/engine/variety';
import { t } from '../../i18n';
import type { UiFrame } from '../layout/uiLayout';
import { COLORS } from '../widgets/colors';
import { TEMPLE } from '../widgets/palette';
import { fit, label } from '../widgets/text';
import { hudRows, sideX } from './hudLayout';

// Run variety on the HUD (docs/run-variety.md, engine 67): a bell's trial as a lacquer bar under the
// experience beads (the boss bar's row, which the trial never shares: it waits while a boss stands;
// an elite's bar pushes it down), its time running out as the gold drains and a fell trial's count
// beside it; and the curses held as vermilion seals stacked over the kick ring. Both are the temple's
// warm colours, never the enemy's cold ones.

const BAR_W = 640;
const BAR_H = 88;
/** How far an elite's bar pushes the trial down. */
const UNDER_BAR = 150;
const SEAL = 34;
const SEAL_GAP = 84;
/** The seals' column: over the kick ring's corner (hudKick.ts). */
const SEALS_X = 150;
const SEALS_BOTTOM = 360;

/** A curse's glyph on its seal, in cream. */
function glyph(g: Graphics, id: CurseId): void {
  const c = { color: TEMPLE.paper, width: 6 };
  const r = SEAL * 0.55;
  if (id === 'iron') g.rect(-r * 0.7, -r * 0.4, r * 1.4, r).fill(TEMPLE.paper);
  else if (id === 'fangs')
    g.poly([-r, -r * 0.5, -r * 0.4, -r * 0.5, -r * 0.7, r * 0.6]).poly([r * 0.4, -r * 0.5, r, -r * 0.5, r * 0.7, r * 0.6]).fill(
      TEMPLE.paper,
    );
  else if (id === 'swarm') {
    for (const [x, y] of [[-r * 0.6, r * 0.4], [r * 0.6, r * 0.4], [0, -r * 0.5]]) g.circle(x, y, r * 0.3).fill(TEMPLE.paper);
  } else if (id === 'restless') g.moveTo(-r, r * 0.3).lineTo(-r * 0.35, -r * 0.4).lineTo(r * 0.35, r * 0.4).lineTo(r, -r * 0.3).stroke(c);
  else if (id === 'wither') g.moveTo(-r * 0.7, -r * 0.5).lineTo(0, r * 0.6).lineTo(r * 0.7, -r * 0.5).stroke(c);
  else g.moveTo(-r * 0.7, -r * 0.7).lineTo(r * 0.7, r * 0.7).moveTo(r * 0.7, -r * 0.7).lineTo(-r * 0.7, r * 0.7).stroke(c);
}

export class HudVariety {
  private bar: Container | null = null;
  private fill: Graphics | null = null;
  private count: Text | null = null;
  private name: Text | null = null;
  private seals: Container | null = null;
  private frame: UiFrame | null = null;
  private trialKey = '';
  private curseKey = '';

  /** Rebuilt with every layout, added to `parent`. */
  build(parent: Container, f: UiFrame): void {
    this.frame = f;
    this.trialKey = this.curseKey = '';
    const bar = (this.bar = new Container());
    bar.eventMode = 'none';
    bar.visible = false;
    bar.addChild(
      new Graphics().roundRect(-BAR_W / 2, 0, BAR_W, BAR_H, 18).fill(TEMPLE.lacquerDeep).stroke({ color: COLORS.outline, width: 6 }),
    );
    bar.addChild(this.fill = new Graphics());
    this.count = label('', 48, TEMPLE.paper);
    this.count.position.set(BAR_W / 2 - 80, BAR_H / 2 - 6);
    this.name = label('', 48, TEMPLE.paper);
    bar.addChild(this.count, this.name);
    this.seals = new Container();
    this.seals.eventMode = 'none';
    this.seals.position.set(sideX(f, f.w - SEALS_X), f.h - SEALS_BOTTOM);
    parent.addChild(bar, this.seals);
  }

  /** Every frame: the run's variety, and whether a boss's or an elite's bar is up. */
  update(v: Variety | undefined, bossUp: boolean, barUp: boolean): void {
    const bar = this.bar;
    const f = this.frame;
    if (!bar || !f) return;
    const trial = v?.trial ?? null;
    bar.visible = !!trial && !bossUp;
    if (trial && bar.visible) {
      const fell = trial.kind === 'fell';
      if (this.trialKey !== trial.kind) {
        this.trialKey = trial.kind;
        const name = this.name!;
        name.text = fell ? t('site.trial.fell', { n: VARIETY.trial.kills }) : t('site.trial.unhit');
        fit(name, BAR_W - (fell ? 220 : 60));
        name.position.set(fell ? -80 : 0, BAR_H / 2 - 6);
      }
      bar.position.set(f.w / 2, hudRows(f).bossTop + (barUp ? UNDER_BAR : 0));
      const full = fell ? VARIETY.trial.fellTicks : VARIETY.trial.unhitTicks;
      const w = Math.max(0, (BAR_W - 24) * trial.left / full);
      this.fill!.clear().roundRect(-BAR_W / 2 + 12, BAR_H - 22, w, 12, 6).fill(TEMPLE.goldLeaf);
      this.count!.visible = fell;
      if (fell) this.count!.text = `${Math.min(trial.felled, VARIETY.trial.kills)}/${VARIETY.trial.kills}`;
    } else if (!trial) this.trialKey = '';
    const key = v?.curses.map((c) => c.id).join() ?? '';
    if (key !== this.curseKey) {
      this.curseKey = key;
      this.drawSeals(key ? key.split(',') as CurseId[] : []);
    }
  }

  /** Whether the trial's bar is showing (it takes the build strip's row on a portrait frame). */
  get shown(): boolean {
    return !!this.bar?.visible;
  }

  private drawSeals(ids: readonly CurseId[]): void {
    const seals = this.seals!;
    seals.removeChildren().forEach((c) => c.destroy({ children: true }));
    ids.forEach((id, i) => {
      const g = new Graphics().circle(4, 5, SEAL).fill({ color: COLORS.outline, alpha: 0.4 });
      g.circle(0, 0, SEAL).fill(TEMPLE.vermilion).stroke({ color: COLORS.outline, width: 6 });
      glyph(g, id);
      g.y = -i * SEAL_GAP;
      seals.addChild(g);
    });
  }
}
