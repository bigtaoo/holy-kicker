import { Container, Graphics } from 'pixi.js';
import { t } from '../../i18n';
import { HANDS, MOTIONS, STICKS, VISIONS, type Motion, type Prefs, type Vision } from '../../meta/prefs';
import { TIER_PALETTES, dangerColor, dangerShapes } from '../layout/vision';
import { COLORS } from '../widgets/colors';
import { fit, label } from '../widgets/text';
import { choices, heading, redrawing, settingsPage, type PageRows } from './optionRows';

// The accessibility page (docs/design.md "Accessibility"), from the settings' entry grid: the
// colour vision, with a strip that shows what it changes (the enemies' eyes, the threat rim, a
// ground decal and the eight gear colours), the reduced motion (the system's, on or off, with what
// the device asks for), and on a touch screen the joystick and the hand. Each tap goes to the save
// and the page draws itself again.

export interface AccessActions {
  prefs: { get(): Prefs; set(patch: Partial<Prefs>): void };
  /** The device's own reduce-motion wish (prefers-reduced-motion), shown under the motion choices. */
  systemReduced(): boolean;
  /** A touch screen: the joystick and hand rows show. */
  touch: boolean;
  back: () => void;
}

const ROW_W = 760;
/** A portrait page's rows: wider than a landscape column, so the three vision names stay full size. */
const PORTRAIT_W = 860;
const GAP = 100;
const MOTION_KEY: Record<Motion, 'access.system' | 'access.on' | 'access.off'> = { system: 'access.system', reduce: 'access.on',
  full: 'access.off' };

/** The things the vision changes, drawn in its colours: eyes, a rim, a decal, the gear tiers. */
export function visionSample(v: Vision, width: number): Container {
  const strip = new Container();
  const danger = dangerColor(v);
  const shapes = dangerShapes(v);
  const g = new Graphics();
  let x = -width / 2 + 50;
  // a mob's face with its two eyes
  g.circle(x, 0, 44).fill(0x3c4a5a).stroke({ color: COLORS.outline, width: 6 });
  g.circle(x - 15, -6, 9).fill(danger).circle(x + 15, -6, 9).fill(danger);
  x += 130;
  // the threat rim, doubled where the vision asks for a shape cue
  g.circle(x, 0, 40).fill(0x4a3c66).stroke({ color: danger, width: 8 });
  if (shapes) g.circle(x, 0, 52).stroke({ color: danger, width: 4 });
  x += 140;
  // a ground decal, striped where the vision asks for a shape cue
  g.ellipse(x, 0, 60, 34).fill({ color: danger, alpha: 0.35 }).stroke({ color: danger, width: 6 });
  if (shapes) {
    for (let i = -2; i <= 2; i++) g.moveTo(x + i * 20 - 12, 22).lineTo(x + i * 20 + 12, -22).stroke({ color: danger, width: 5 });
  }
  x += 100;
  // the gear tiers, common to legendary
  const tiers = TIER_PALETTES[v];
  const span = width / 2 - x - 10;
  const step = span / tiers.length;
  tiers.forEach((c, i) => {
    g.roundRect(x + i * step + 4, -34, step - 8, 68, 10).fill(c).stroke({ color: COLORS.outline, width: 5 });
  });
  strip.addChild(g);
  return strip;
}

export function accessPanel(w: number, h: number, a: AccessActions): Container {
  const wide = w > h;
  const width = wide ? 2 * ROW_W + GAP + 100 : PORTRAIT_W + 100;
  return redrawing((again) => {
    const p = a.prefs.get();
    const set = (patch: Partial<Prefs>) => {
      a.prefs.set(patch);
      again();
    };
    const vision = (rows: PageRows, rowW: number) => {
      rows.add(heading(t('access.vision'), rowW), 90);
      // each button as wide as its name asks (red–green and blue–yellow are long in English)
      const weights = VISIONS.map((v) => t(`access.${v}`).length + 4);
      rows.add(choices(VISIONS, (v) => t(`access.${v}`), p.vision, (v) => set({ vision: v }), rowW, 110, weights), 140);
      rows.add(fit(label(t('access.sample'), 48, COLORS.dim), rowW), 60);
      rows.add(visionSample(p.vision, rowW), 130);
    };
    const motion = (rows: PageRows, rowW: number) => {
      rows.add(heading(t('access.motion'), rowW), 90);
      rows.add(choices(MOTIONS, (m) => t(MOTION_KEY[m]), p.motion, (m) => set({ motion: m }), rowW), 140);
      rows.add(fit(label(t(a.systemReduced() ? 'access.deviceOn' : 'access.deviceOff'), 48, COLORS.dim), rowW), 70);
    };
    const touchPair = (rowW: number): [Container, Container][] => [
      [heading(t('access.stick'), rowW), choices(STICKS, (s) => t(`access.${s}`), p.stick, (s) => set({ stick: s }), rowW)],
      [heading(t('access.hand'), rowW), choices(HANDS, (s) => t(`access.${s}`), p.hand, (s) => set({ hand: s }), rowW)],
    ];
    return settingsPage(w, h, width, t('access.title'), (rows) => {
      if (!wide) {
        vision(rows, PORTRAIT_W);
        motion(rows, PORTRAIT_W);
        if (a.touch) {
          for (const [head, row] of touchPair(PORTRAIT_W)) {
            rows.add(head, 90);
            rows.add(row, 140);
          }
        }
        return;
      }
      // landscape: the vision across the page, then the motion and the touch rows side by side
      vision(rows, 2 * ROW_W + GAP);
      const left = new Container();
      const right = new Container();
      const column = (box: Container): PageRows => {
        let y = 0;
        return { add: (c, step) => {
          c.y = y + step / 2;
          box.addChild(c);
          y += step;
        }, gap: (step) => (y += step) };
      };
      motion(column(left), ROW_W);
      if (a.touch) {
        const col = column(right);
        for (const [head, row] of touchPair(ROW_W)) {
          col.add(head, 90);
          col.add(row, 140);
        }
      }
      left.x = -(ROW_W + GAP) / 2;
      right.x = (ROW_W + GAP) / 2;
      if (!a.touch) left.x = 0;
      const pair = new Container();
      pair.addChild(left, right);
      rows.add(pair, 0);
      rows.gap(a.touch ? 460 : 300);
    }, a.back);
  });
}
