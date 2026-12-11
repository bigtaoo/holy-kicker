import { Container, Graphics, type Text } from 'pixi.js';
import { getLocale, t, type Key } from '../i18n';
import { motionInstant } from '../ui/motion/policy';
import { COLORS } from '../ui/widgets/colors';
import { fit, label } from '../ui/widgets/text';
import { meter } from '../ui/widgets/meter';

// A boss's health bar across the top of the play area, just under the experience beads in portrait (the
// build strip fades while it shows, so the wave counter's lines below never meet it; hudLayout.ts), under the
// build strip on a landscape frame: the name over a violet fill, drawn as the lobby's meter. The chapter boss has one; the mid-boss
// twins share one. A boss that comes in at full health fills the bar up from empty; a hit flashes
// it white (FLASH_GAP frames apart at least) and the lost health drains behind the fill as a white trail.
// A night boss's bar (engine night.ts) also says when blows cannot get through (grey, a padlock at its
// left end: the softshell in its shell) and when they count double (a pulsing white rim: stuck, flipped, winded).

/** A cold violet, the enemies' side of the palette. */
const VIOLET = 0xa064f0;
const BAR_W = 760;
const BAR_H = 28;
/** The bar's top edge in HUD units (ui/layout/uiLayout.ts); its name sits above it, clear of the HUD's rows. */
export const BOSS_BAR_TOP = 150;
export const BOSS_BAR_H = BAR_H;
/** A long name ("Black Carp King, Empowered" in some languages) shrinks to this width. */
const NAME_W = 960;
/** A hit's flash: its alpha, how much it fades each frame, and the frames between two at least. */
const FLASH = 0.45;
const FLASH_FADE = 0.09;
const FLASH_GAP = 6;
/** The grey a locked bar turns, and how fast an open one's rim pulses (per second). */
const LOCKED_TINT = 0x8a8a96;
const PULSE = 5;

export class BossBar {
  /** Screen-space, placed by the game in play-area units. */
  readonly view = new Container();
  private readonly gauge = meter(BAR_W, 0, VIOLET, BAR_H);
  private readonly hit = new Graphics().roundRect(-BAR_W / 2, -BAR_H / 2, BAR_W, BAR_H, 10).fill(0xffffff);
  private readonly label: Text;
  private key: Key;
  /** The language the name was read in: a switch in the pause menu reads it again. */
  private locale = getLocale();
  /** The share shown last (0 before any, so the first fills up from empty), and frames since the last flash. */
  private share = 0;
  private sinceHit = FLASH_GAP;
  private readonly lock = padlock();
  private readonly rim = new Graphics().roundRect(-BAR_W / 2 - 8, -BAR_H / 2 - 8, BAR_W + 16, BAR_H + 16, 16).stroke({ color: 0xffffff,
    width: 6 });
  private pulse = 0;

  constructor(key: Key) {
    this.key = key;
    const title = (this.label = label(t(key), 48, COLORS.text, { stroke: { color: COLORS.outline, width: 8 } }));
    title.anchor.set(0.5, 1);
    title.y = -BAR_H / 2 - 10;
    fit(title, NAME_W);
    this.hit.alpha = 0;
    this.lock.position.set(-BAR_W / 2 - 34, 0);
    this.lock.visible = false;
    this.rim.alpha = 0;
    this.view.addChild(this.gauge.view, title, this.hit, this.rim, this.lock);
  }

  /** A night boss's state: `locked` while no blow gets through, `open` while blows count more; `dt` in seconds. */
  state(locked: boolean, open: boolean, dt: number): void {
    this.gauge.view.tint = locked ? LOCKED_TINT : 0xffffff;
    this.lock.visible = locked;
    this.pulse = open ? this.pulse + dt : 0;
    this.rim.alpha = open ? (motionInstant() ? 0.8 : 0.45 + 0.45 * Math.abs(Math.sin(this.pulse * PULSE))) : 0;
  }

  rename(key: Key): void {
    if (key === this.key && this.locale === getLocale()) return;
    this.key = key;
    this.locale = getLocale();
    this.label.text = t(key);
    fit(this.label, NAME_W);
  }

  set(hp: number, maxHp: number): void {
    this.rename(this.key);
    const share = Math.max(0, Math.min(1, hp / Math.max(1, maxHp)));
    // full health after an emptier bar is a new boss (or its next phase): it fills up from empty
    if (share >= 1 && this.share < 0.999) {
      this.gauge.set(0, { snap: true });
      this.hit.alpha = 0; // the last boss's hit flash does not carry over
      this.sinceHit = FLASH_GAP;
    }
    this.sinceHit++;
    if (share < this.share - 0.001 && this.sinceHit >= FLASH_GAP && !motionInstant()) {
      this.hit.alpha = FLASH;
      this.sinceHit = 0;
    } else if (this.hit.alpha > 0) this.hit.alpha = Math.max(0, this.hit.alpha - FLASH_FADE);
    this.share = share;
    this.gauge.set(share);
  }

  /** Keeps the bar centred across the top of the play area (its width in pixels; the HUD's scale). */
  layout(playW: number, scale: number): void {
    this.view.scale.set(scale);
    this.view.position.set(playW / 2, (BOSS_BAR_TOP + BAR_H / 2) * scale);
  }
}

/** A small padlock, drawn flat with the HUD's outline, centred on (0, 0). */
function padlock(): Graphics {
  const g = new Graphics();
  g.roundRect(-11, -24, 22, 26, 11).stroke({ color: COLORS.outline, width: 12 });
  g.roundRect(-11, -24, 22, 26, 11).stroke({ color: 0xd8d8e0, width: 5 });
  g.roundRect(-20, -6, 40, 30, 6).fill(0xd8d8e0).stroke({ color: COLORS.outline, width: 5 });
  g.circle(0, 8, 4).fill(COLORS.outline);
  return g;
}
