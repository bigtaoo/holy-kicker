import { Container, Graphics } from 'pixi.js';
import { t } from '../../i18n';
import { bannerY, hudRows, isWideFrame, subtitleY } from './hudLayout';
import { PLATE_TIME, plateOffset } from './hudMotion';
import { motionInstant } from '../motion/policy';
import { outCubic } from '../motion/ease';
import { RECORD_BURST } from './recordBurst';
import { RecordBurstView } from './recordBurstView';
import type { StoryLine } from './story';
import type { UiFrame } from '../layout/uiLayout';
import { uiSound } from '../widgets/uiSound';
import { BOSS_WARN, waveBanner, type WaveBanner } from './waveBanner';
import { COLORS } from '../widgets/colors';
import { fit, label } from '../widgets/text';

/** Which warning a wave's banner carries. */
export type WaveWarning = 'boss' | 'elite' | null;

// What the HUD announces (RunHud): the banner over the monk's head when a wave starts or a line is
// said, a story line under his feet (waveBanner.ts), a boss's name plate sliding in at the right edge on a boss wave, and the
// stamp for an elite defeated. The banner lives in the HUD's overlay and waits out a panel unseen;
// the plate and the stamp live in the HUD's effects layer. None of it stops the run.

/** Seconds a banner stays (longer with a story line to read), the last of them fading. */
const BANNER_TIME = 2;
const STORY_TIME = 4;
const BANNER_FADE = 0.5;
/** Seconds the stamp stays, the last of them fading, and its slam down from big. */
const STAMP_TIME = 1.8;
const STAMP_FADE = 0.4;
const STAMP_FROM = 1.7;
const STAMP_SLAM = 0.14;
const STAMP_SIZE = 84;
/** The plate's ink, and its widest. */
const PLATE_INK = 0x3a1030;
const PLATE_W = 560;
const MONK = 'story.monk';

interface Banner {
  lines: [string, number][];
  story: StoryLine | null;
  t: number;
  record: boolean;
  age: number;
  boss: boolean;
}

export class HudBanner {
  private banner: Banner | null = null;
  private drawn: WaveBanner | null = null;
  /** Where the banner is drawn now: the overlay, or null under a panel. */
  private parent: Container | null = null;
  private frame: UiFrame | null = null;
  /** The last update's `held`: a banner drawn meanwhile stays hidden until it shows. */
  private held = false;
  private plate: { view: Container; w: number; h: number; age: number; placed: boolean } | null = null;
  private stampView: { view: Container; burst: RecordBurstView; age: number } | null = null;

  constructor(private readonly fx: Container) {}

  /** A banner is up, seen or waiting. */
  get up(): boolean {
    return this.banner !== null;
  }

  /** A banner's lines stand where a landscape frame has its boss bar, which steps aside until they fade. */
  get overBar(): boolean {
    const b = this.banner;
    return !!b && b.lines.length > 0 && !!this.drawn?.box.visible && !!this.frame && isWideFrame(this.frame) && b.t > BANNER_FADE;
  }

  /**
   * The wave number, for elite and boss waves a warning (by kind, never by its words, which a language can
   * share), and around a boss its line of the story; `cheer` (passing the last run's fall) under the number,
   * and `chest` that the wave cleared earned one.
   */
  announce(wave: number, warning: WaveWarning, story: StoryLine | null, cheer: string | null, record: boolean, chest: boolean): void {
    const lines: [string, number][] = [[t('run.waveStart', { wave }), 96]];
    if (cheer) lines.push([cheer, record ? 88 : 72]);
    if (chest) lines.push([t('run.chestEarned'), 64], [t('run.chestLater'), 48]);
    if (warning) lines.push([t(warning === 'boss' ? 'run.boss' : 'run.elite'), 64]);
    const boss = warning === 'boss';
    const time = Math.max(story ? STORY_TIME : BANNER_TIME, record ? RECORD_BURST.length : 0);
    this.show({ lines, story, t: time, record: record && !!cheer, age: 0, boss });
    // the boss speaks its line, but for the mute twins, whose line is the monk's
    if (boss) this.showPlate(!story ? null : t(story.who === MONK ? 'boss.twins' : story.who));
  }

  /** One line, and a smaller one under it. */
  say(line: string, under: string | null = null): void {
    const lines: [string, number][] = under === null ? [[line, 72]] : [[line, 72], [under, 56]];
    this.show({ lines, story: null, t: BANNER_TIME, record: false, age: 0, boss: false });
  }

  speak(story: StoryLine): void {
    this.show({ lines: [], story, t: STORY_TIME, record: false, age: 0, boss: false });
  }

  /** A stamp slammed down where the banner goes, rays turning behind it: an elite defeated. */
  stamp(line: string): void {
    this.stampView?.view.destroy({ children: true });
    this.stampView = null;
    const f = this.frame;
    if (!f) return;
    const words = fit(label(line, STAMP_SIZE, COLORS.gold, { stroke: { color: COLORS.outline, width: 12 } }), f.w - 160);
    const burst = new RecordBurstView(words);
    const view = new Container();
    view.addChild(burst.view);
    view.position.set(f.w / 2, bannerY(f, STAMP_SIZE / 2, STAMP_SIZE / 2));
    view.rotation = -0.06;
    view.eventMode = 'none';
    this.fx.addChild(view);
    this.stampView = { view, burst, age: 0 };
    this.poseStamp();
    uiSound('stamp');
  }

  /** Draws the banner into `parent` (the overlay, just emptied) for frame `f`; null keeps it unseen under a panel. */
  draw(parent: Container | null, f: UiFrame): void {
    this.frame = f;
    this.parent = parent;
    this.drawn = null; // the overlay destroyed it
    if (parent && this.banner) this.drawBanner(parent, f);
  }

  /** A new layout: the plate and the stamp go (they are short), the banner is drawn again by draw. */
  relayout(): void {
    this.plate?.view.destroy({ children: true });
    this.plate = null;
    this.stampView?.view.destroy({ children: true });
    this.stampView = null;
  }

  /** Moves everything on; `held` keeps the banner waiting (the card choice), `covered` hides the plate and the stamp under a panel. */
  update(dt: number, held: boolean, covered: boolean): void {
    // the plate waits out a panel unseen, as the banner does
    if (this.plate) this.plate.view.visible = !covered;
    if (!covered) this.updatePlate(dt);
    const s = this.stampView;
    if (s) {
      s.age += dt;
      if (s.age >= STAMP_TIME) {
        s.view.destroy({ children: true });
        this.stampView = null;
      } else {
        s.view.visible = !covered;
        this.poseStamp();
      }
    }
    const b = this.banner;
    // a held banner keeps its slam for when it shows
    this.held = held;
    if (this.drawn) this.drawn.box.visible = !held;
    if (!b || held) return;
    b.t -= dt;
    b.age += dt;
    const d = this.drawn;
    d?.burst?.update(b.age);
    if (b.t <= 0) {
      this.banner = null;
      d?.box.destroy({ children: true });
      this.drawn = null;
    } else if (d) d.box.alpha = Math.min(1, b.t / BANNER_FADE) * d.update(b.age);
  }

  private show(banner: Banner): void {
    this.banner = banner;
    this.drawn?.box.destroy({ children: true });
    this.drawn = null;
    if (this.parent && this.frame && !this.parent.destroyed) this.drawBanner(this.parent, this.frame);
  }

  private drawBanner(parent: Container, f: UiFrame): void {
    const b = this.banner!;
    const d = (this.drawn = waveBanner(f.w, b.lines, b.story, b.record, b.age, b.boss));
    d.box.position.set(f.w / 2, bannerY(f, d.up, d.down));
    if (d.story) d.story.y = subtitleY(f) - d.box.y;
    d.box.alpha = Math.min(1, b.t / BANNER_FADE) * d.update(b.age);
    d.box.visible = !this.held;
    parent.addChild(d.box);
  }

  private poseStamp(): void {
    const s = this.stampView!;
    const age = motionInstant() ? 1 : s.age;
    s.view.scale.set(STAMP_FROM + (1 - STAMP_FROM) * outCubic(Math.min(1, age / STAMP_SLAM)));
    s.view.alpha = Math.min(1, (STAMP_TIME - s.age) / STAMP_FADE);
    s.burst.update(age);
  }

  /** The boss's name on a slanted plate at the right edge, clear of the middle and the boss bar. */
  private showPlate(name: string | null): void {
    this.plate?.view.destroy({ children: true });
    this.plate = null;
    const f = this.frame;
    if (!f) return;
    const w = Math.min(PLATE_W, f.w * 0.42);
    const view = new Container();
    const warn = fit(label(t('run.boss'), 48, BOSS_WARN, { stroke: { color: COLORS.outline, width: 8 } }), w - 90);
    warn.anchor.set(1, 0.5);
    warn.position.set(-40, name ? -34 : 0);
    const h = name ? 150 : 96;
    view.addChild(new Graphics()
      .poly([-w, -h / 2, 0, -h / 2, 0, h / 2, -w + 40, h / 2])
      .fill({ color: PLATE_INK, alpha: 0.92 })
      .stroke({ color: COLORS.outline, width: 6 })
      .rect(-w + 8, -h / 2 + 8, w - 8, 8)
      .fill(BOSS_WARN), warn);
    if (name) {
      const who = fit(label(name, 60, COLORS.text, { stroke: { color: COLORS.outline, width: 8 } }), w - 90);
      who.anchor.set(1, 0.5);
      who.position.set(-40, 30);
      view.addChild(who);
    }
    view.position.set(f.w, hudRows(f).plateY);
    view.eventMode = 'none';
    this.fx.addChild(view);
    this.plate = { view, w, h, age: 0, placed: false };
    this.updatePlate(0);
  }

  private updatePlate(dt: number): void {
    const p = this.plate;
    if (!p || !this.frame) return;
    p.age += dt;
    const off = motionInstant() ? (p.age < PLATE_TIME ? 0 : null) : plateOffset(p.age);
    if (off === null) {
      p.view.destroy({ children: true });
      this.plate = null;
      return;
    }
    p.view.x = this.frame.w + p.w * off;
    if (!p.placed && this.drawn) this.placePlate(p, this.drawn.box);
  }

  /** Where the banner reaches the plate's side (a narrow frame), the plate goes under the banner instead of over it. */
  private placePlate(p: NonNullable<HudBanner['plate']>, box: Container): void {
    p.placed = true;
    const f = this.frame!;
    const b = box.getLocalBounds();
    if (f.w / 2 + b.maxX > f.w - p.w) p.view.y = Math.max(p.view.y, box.y + b.maxY + p.h / 2 + 24);
  }
}
