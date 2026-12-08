import { Container, Graphics, Sprite, type Texture } from 'pixi.js';
import { TaoActor, type TaoAsset } from '../../game/tao/TaoActor';
import { t } from '../../i18n';
import { reducedMotion } from '../layout/media';
import { spot } from '../layout/spots';
import type { Screen, UiFrame } from '../layout/uiLayout';
import { breath } from '../lobby/lobbyAmbient';
import { button, keyCap, playTap } from '../widgets/button';
import { COLORS } from '../widgets/colors';
import { eave } from '../widgets/eave';
import { mixColor, TEMPLE } from '../widgets/palette';
import { panelKey } from '../widgets/panelKeys';
import { fit, label } from '../widgets/text';
import { BALL_FLIGHT, ballFlight, KICK_CONTACT, KICK_EVERY, logoBox, overlaps, taglineBox, titleLayout, titleStars, twinkle, type TitleLayout } from './titleLayout';

// The title screen a new save opens on (docs/art-direction.md section 15, step 7): the temple's
// eave across the top of a cold night with two red lanterns hanging from it, the logo, a line
// that says what the game is, and the monk under the moon kicking his ball out of the picture
// every few seconds: the Holy Kick is the game's own move, so it is the first thing a player
// sees. PLAY, carrying the ball, starts the first run. Where everything stands is titleLayout.ts.

/** How far past the frame the sky and the courtyard run, for screens wider or taller than it. */
const BLEED = 800;
/** The sky's colour at its top and at the horizon, where the night is a little lighter. */
const SKY_TOP = TEMPLE.nightDeep;
const SKY_LOW = mixColor(TEMPLE.night, 0x3a4378, 0.45);
/** The flagstones: the night's blue warmed a little by the lanterns. */
const STONE = mixColor(TEMPLE.night, TEMPLE.bronze, 0.14);
/** A temple hall far off against the sky: a little darker than the sky behind it. */
const HALL = mixColor(TEMPLE.nightDeep, 0x000000, 0.25);
const MOON = TEMPLE.paperLit;
const WARM = 0xfff3d0;

export interface TitleArt {
  hero: TaoAsset;
  cuju: Texture;
}

export class TitleScreen implements Screen {
  readonly view = new Container();
  private frame: UiFrame | null = null;
  private logo: Texture | null = null;
  private chosen = false;
  private clock = 0;
  private kickAt = -1;
  private nextKick = 1.2;
  private actor: TaoActor | null = null;
  private body: Container | null = null;
  private ball: Sprite | null = null;
  private ballFrom = { x: 0, y: 0, reach: 0 };
  private stars: { g: Graphics; phase: number }[] = [];
  private lanterns: Container[] = [];
  private readonly still = reducedMotion();

  constructor(
    private readonly art: TitleArt,
    logo: Promise<Texture | null>,
    private readonly onPlay: () => void,
    /** A desktop: Enter plays and the button shows it. */
    private readonly keys = false,
  ) {
    void logo.then((tex) => {
      this.logo = tex;
      if (tex && this.frame && !this.view.destroyed) this.layout(this.frame);
    });
  }

  layout(f: UiFrame): void {
    this.frame = f;
    this.view.removeChildren().forEach((c) => c.destroy({ children: true }));
    this.actor = null;
    this.stars = [];
    this.lanterns = [];
    this.view.position.set(f.x, f.y);
    this.view.scale.set(f.scale);
    const l = titleLayout(f.w, f.h);
    this.view.addChild(sky(f, l.horizon));
    const stars = new Container();
    // no star sits on the logo or the tagline, where it would read as a stray mark
    const clear = [logoBox(l), { ...taglineBox(l), h: taglineBox(l).h + 40 }];
    for (const [x, y, r, phase] of titleStars(f.w, l.horizon - 40, l.wide ? 90 : 60)) {
      if (clear.some((b) => overlaps(b, { x, y, w: 2 * r, h: 2 * r }))) continue;
      const g = new Graphics().circle(0, 0, r).fill(WARM);
      g.position.set(x, y);
      stars.addChild(g);
      this.stars.push({ g, phase });
    }
    this.view.addChild(stars, moon(l), halls(f, l), courtyard(f, l));
    this.view.addChild(this.hero(l));
    for (const at of l.lanterns) {
      const lantern = paperLantern(l.lantern.w, l.lantern.h, at.y);
      lantern.position.set(at.x, 0);
      this.lanterns.push(lantern);
      this.view.addChild(lantern);
    }
    // the beam runs from corner to corner, its tips sweeping up out of the frame
    const beam = eave(f.w, l.eave.depth, l.eave.curl, { fill: TEMPLE.lacquer, trim: TEMPLE.goldLeaf });
    this.view.addChild(new Graphics().rect(-BLEED, -BLEED, f.w + 2 * BLEED, BLEED).fill(TEMPLE.lacquerDeep), beam);
    if (this.logo) {
      const logo = new Sprite(this.logo);
      logo.anchor.set(0.5);
      logo.scale.set(l.logo.w / this.logo.width);
      logo.position.set(l.logo.x, l.logo.y);
      this.view.addChild(logo);
    }
    const tagline = fit(label(t('title.tagline'), 48, TEMPLE.cream), l.tagline.maxW);
    tagline.position.set(l.tagline.x, l.tagline.y);
    this.view.addChild(tagline);
    this.view.addChild(this.playButton(l));
    this.update(0);
  }

  update(dt: number): void {
    this.clock += dt;
    for (const s of this.stars) s.g.alpha = this.still ? 0.8 : twinkle(this.clock, s.phase);
    this.lanterns.forEach((c, i) => (c.rotation = this.still ? 0 : 0.035 * Math.sin(this.clock * 1.3 + i * 2.1)));
    const actor = this.actor;
    if (!actor || !this.body) return;
    if (this.clock >= this.nextKick) {
      actor.play('kick', true);
      this.kickAt = this.clock;
      this.nextKick += KICK_EVERY;
    } else if (actor.finished) actor.play('idle');
    actor.update(dt);
    const [sx, sy] = breath(this.clock);
    this.body.scale.set(sx, sy);
    const ball = this.ball;
    if (!ball) return;
    const at = this.kickAt < 0 ? null : ballFlight(this.clock - this.kickAt - KICK_CONTACT, this.ballFrom.reach);
    // before the foot meets it the ball waits at his toe; after its flight a new one is there again
    const resting = this.kickAt < 0 || this.clock - this.kickAt < KICK_CONTACT || this.clock - this.kickAt - KICK_CONTACT > BALL_FLIGHT + 0.4;
    ball.visible = resting || at !== null;
    ball.alpha = at ? at.alpha : 1;
    ball.position.set(this.ballFrom.x + (at?.x ?? 0), this.ballFrom.y + (at?.y ?? 0));
    ball.rotation = at?.turn ?? 0;
  }

  key(code: string, repeat: boolean): void {
    if (!this.keys || panelKey(code, repeat) !== 'ok') return;
    playTap();
    this.play();
  }

  destroy(): void {
    this.view.destroy({ children: true });
  }

  /** The monk: a warm pool of light, his shadow, and him; the ball at his toe. */
  private hero(l: TitleLayout): Container {
    const c = new Container();
    c.position.set(l.hero.x, l.hero.y);
    const h = l.hero.h;
    const glow = new Graphics();
    for (let i = 0; i < 28; i++) {
      const k = 1 - i / 28;
      glow.ellipse(0, -h * 0.42, h * 0.7 * k, h * 0.62 * k).fill({ color: WARM, alpha: 0.025 });
    }
    const shadow = new Graphics().ellipse(0, 0, h * 0.32, h * 0.07).fill({ color: COLORS.outline, alpha: 0.4 });
    const actor = new TaoActor(this.art.hero);
    const s = h / actor.height;
    // the rig faces left; he faces right, where the ball flies
    actor.view.scale.set(-s, s);
    actor.play('idle');
    const body = new Container();
    body.addChild(actor.view);
    const ball = new Sprite(this.art.cuju);
    ball.anchor.set(0.5);
    ball.scale.set((h * 0.13) / this.art.cuju.width);
    this.ballFrom = { x: h * 0.24, y: -h * 0.07, reach: h * 1.25 };
    c.addChild(glow, shadow, body, ball);
    this.actor = actor;
    this.body = body;
    this.ball = ball;
    return c;
  }

  private playButton(l: TitleLayout): Container {
    const ball = new Sprite(this.art.cuju);
    ball.anchor.set(0.5);
    ball.scale.set((l.play.h * 0.55) / this.art.cuju.width);
    const b = button(t('lobby.play'), l.play.w, l.play.h, () => this.play(), { size: 72, icon: ball });
    b.label = 'titlePlay';
    b.position.set(l.play.x, l.play.y);
    if (this.keys) keyCap(b, l.play.w, l.play.h, t('common.keyEnter'));
    return spot('titlePlay', b); // the smoke taps it: a new save opens here
  }

  private play(): void {
    if (this.chosen) return;
    this.chosen = true;
    this.onPlay();
  }
}

/** The night sky down to the horizon, lighter as it nears it, in bands (no gradient texture to keep alive). */
function sky(f: UiFrame, horizon: number): Graphics {
  const g = new Graphics().rect(-BLEED, -BLEED, f.w + 2 * BLEED, BLEED + 1).fill(SKY_TOP);
  const bands = 24;
  const step = horizon / bands;
  for (let i = 0; i < bands; i++) {
    g.rect(-BLEED, i * step, f.w + 2 * BLEED, step + 1).fill(mixColor(SKY_TOP, SKY_LOW, (i / (bands - 1)) ** 1.6));
  }
  return g;
}

/** The moon behind the monk's head, in a soft halo. */
function moon(l: TitleLayout): Graphics {
  const { x, y, r } = l.moon;
  const g = new Graphics();
  for (let i = 0; i < 16; i++) g.circle(x, y, r * (1.2 + i * 0.12)).fill({ color: MOON, alpha: 0.018 });
  g.circle(x, y, r).fill(MOON);
  // a few faint seas, so it reads as the moon and not a lamp
  g.circle(x - r * 0.3, y - r * 0.18, r * 0.22).fill({ color: TEMPLE.paper, alpha: 0.55 });
  g.circle(x + r * 0.28, y + r * 0.25, r * 0.16).fill({ color: TEMPLE.paper, alpha: 0.5 });
  g.circle(x + r * 0.1, y - r * 0.42, r * 0.1).fill({ color: TEMPLE.paper, alpha: 0.45 });
  return g;
}

/** Temple halls far off on the horizon: walls under upturned roofs, two tiers on the near one. */
function halls(f: UiFrame, l: TitleLayout): Container {
  const c = new Container();
  const wide = l.wide;
  // [centre x, roof width, wall height]
  const list: [number, number, number][] = wide
    ? [[f.w * 0.5, f.w * 0.24, 150], [f.w * 0.93, f.w * 0.16, 110], [f.w * 0.08, f.w * 0.14, 90]]
    : [[f.w * 0.2, f.w * 0.46, 170], [f.w * 0.92, f.w * 0.3, 110]];
  for (const [cx, w, wallH] of list) {
    const base = l.horizon + 4;
    const walls = new Graphics().rect(cx - w * 0.36, base - wallH, w * 0.72, wallH).fill(HALL);
    const roof = eave(w, 28, 34, { fill: HALL, trim: null, outline: 0 });
    roof.position.set(cx - w / 2, base - wallH - 28);
    const ridge = new Graphics().poly([cx - w * 0.38, base - wallH - 26, cx + w * 0.38, base - wallH - 26, cx + w * 0.22, base - wallH - 70, cx - w * 0.22, base - wallH - 70]).fill(HALL);
    c.addChild(walls, ridge, roof);
    if (wallH > 140) {
      // the upper tier
      const top = eave(w * 0.58, 22, 28, { fill: HALL, trim: null, outline: 0 });
      top.position.set(cx - w * 0.29, base - wallH - 92);
      const roofTop = new Graphics().poly([cx - w * 0.2, base - wallH - 90, cx + w * 0.2, base - wallH - 90, cx + w * 0.08, base - wallH - 128, cx - w * 0.08, base - wallH - 128]).fill(HALL);
      c.addChild(roofTop, top);
    }
    // a lit window or two: someone is still up
    const win = new Graphics();
    win.rect(cx - w * 0.08, base - wallH * 0.62, w * 0.05, wallH * 0.3).fill({ color: TEMPLE.goldLeaf, alpha: 0.5 });
    c.addChild(win);
  }
  return c;
}

/** The courtyard's flagstones from the horizon down, their joints narrowing towards it. */
function courtyard(f: UiFrame, l: TitleLayout): Graphics {
  const top = l.horizon;
  const bottom = f.h + BLEED;
  const g = new Graphics().rect(-BLEED, top, f.w + 2 * BLEED, bottom - top).fill(STONE);
  g.rect(-BLEED, top, f.w + 2 * BLEED, 6).fill({ color: TEMPLE.nightDeep, alpha: 0.6 });
  const joint = { color: TEMPLE.nightDeep, alpha: 0.45, width: 4 };
  for (let y = top + 18, gap = 18; y < f.h + 40; gap *= 1.45, y += gap) g.moveTo(-BLEED, y).lineTo(f.w + BLEED, y);
  g.stroke(joint);
  const vx = l.hero.x;
  for (let i = -12; i <= 12; i++) g.moveTo(vx + i * 60, top).lineTo(vx + i * 320, f.h + 40);
  g.stroke(joint);
  return g;
}

/** A red paper lantern `w` by `h` hanging on its cord from y 0, its middle `y` below; drawn about x 0. */
function paperLantern(w: number, h: number, y: number): Container {
  const c = new Container();
  const glow = new Graphics();
  for (let i = 0; i < 14; i++) glow.circle(0, y, w * (0.6 + i * 0.12)).fill({ color: 0xff9a4a, alpha: 0.03 });
  const g = new Graphics();
  g.moveTo(0, 0).lineTo(0, y - h / 2).stroke({ color: COLORS.outline, width: 5 });
  const cap = h * 0.12;
  g.roundRect(-w * 0.3, y - h / 2 - cap * 0.4, w * 0.6, cap, 4).fill(TEMPLE.goldLeaf).stroke({ color: COLORS.outline, width: 4 });
  g.roundRect(-w * 0.3, y + h / 2 - cap * 0.6, w * 0.6, cap, 4).fill(TEMPLE.goldLeaf).stroke({ color: COLORS.outline, width: 4 });
  g.ellipse(0, y, w / 2, h * 0.42).fill(TEMPLE.vermilion).stroke({ color: COLORS.outline, width: 5 });
  // the ribs, and the light inside showing through the paper
  g.ellipse(0, y, w * 0.24, h * 0.42).stroke({ color: TEMPLE.lacquerDeep, width: 3 });
  g.moveTo(0, y - h * 0.42).lineTo(0, y + h * 0.42).stroke({ color: TEMPLE.lacquerDeep, width: 3 });
  g.ellipse(0, y, w * 0.18, h * 0.26).fill({ color: 0xffb060, alpha: 0.45 });
  // the tassel
  g.moveTo(0, y + h / 2 + cap * 0.4).lineTo(0, y + h / 2 + h * 0.3).stroke({ color: TEMPLE.goldLeaf, width: 6, cap: 'round' });
  c.addChild(glow, g);
  return c;
}
