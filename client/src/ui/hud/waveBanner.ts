import { Container, Graphics } from 'pixi.js';
import { t } from '../../i18n';
import { bannerPose } from './hudMotion';
import { motionInstant } from '../motion/policy';
import { RecordBurstView } from './recordBurstView';
import type { StoryLine } from './story';
import { COLORS } from '../widgets/colors';
import { fit, label } from '../widgets/text';

// The banner across the middle of a run (RunHud.announce): its lines top down, the first (the
// wave) white and big, the rest saffron, and under the monk a story line with who says it. It slams
// in from big over an ink stroke brushed behind the wave (hudMotion.ts bannerPose); a boss wave's
// ink and warning are red-purple.

/** The ink behind a wave, and behind a boss wave, and a boss wave's warning line. */
const INK = 0x1c2a3a;
const BOSS_INK = 0x5a1640;
export const BOSS_WARN = 0xff5f9e;

export interface WaveBanner {
  box: Container;
  burst: RecordBurstView | null;
  /** How far its lines reach over and under the first one's middle (the box's origin). */
  up: number;
  down: number;
  /** The story line with who says it, its top at its origin; the caller places it (hudLayout.ts subtitleY). */
  story: Container | null;
  /**
   * Poses the banner `age` seconds after it came up (the slam and the ink; the cheer's burst has
   * its own) and returns its alpha coming in, for the caller to fade out by.
   */
  update(age: number): number;
}

/** An age by which the slam and the ink are done (what ?still shows). */
const SETTLED = 2;

/**
 * The banner for a frame `w` wide; with `record` the second line is the new-record burst, `age`
 * seconds in; `boss` turns the ink and the last line red-purple.
 */
export function waveBanner(w: number, lines: readonly [string, number][], story: StoryLine | null, record: boolean, age: number,
  boss = false): WaveBanner {
  const box = new Container();
  const ink = new Graphics();
  box.addChild(ink);
  let burst: RecordBurstView | null = null;
  let y = 0;
  let inkW = 0;
  let inkH = 0;
  let down = 0;
  for (const [i, [text, size]] of lines.entries()) {
    const warn = boss && i === lines.length - 1 && i > 0;
    const color = size > 90 ? COLORS.text : warn ? BOSS_WARN : COLORS.saffron;
    const l = fit(label(text, size, color, { stroke: { color: COLORS.outline, width: 10 } }), w - 80);
    if (i === 0) {
      inkW = Math.min(w - 40, l.width + 160);
      inkH = size * 1.25;
    }
    if (i === 1 && record) {
      // the new record: the cheer line pops in over turning rays and a burst of sparks
      burst = new RecordBurstView(l);
      burst.view.y = y;
      burst.update(age);
      box.addChildAt(burst.view, 1);
    } else {
      l.y = y;
      box.addChild(l);
    }
    down = y + size / 2;
    y += size + 24;
  }
  let said: Container | null = null;
  if (story) {
    said = new Container();
    const who = label(t(story.who), 48, COLORS.saffron, { stroke: { color: COLORS.outline, width: 8 } });
    who.y = 24;
    const say = label(t('story.quote', { text: t(story.say) }), 52, COLORS.text, {
      stroke: { color: COLORS.outline, width: 8 },
      wordWrap: true,
      wordWrapWidth: w - 160,
      breakWords: true,
    });
    say.anchor.set(0.5, 0);
    say.y = who.y + 44;
    said.addChild(who, say);
    box.addChild(said);
  }
  box.eventMode = 'none';
  let drawn = -1;
  const update = (a: number) => {
    const pose = bannerPose(motionInstant() ? SETTLED : a);
    box.scale.set(pose.scale);
    // the ink is redrawn only while it is being brushed on
    if (inkW > 0 && pose.ink !== drawn) {
      drawn = pose.ink;
      ink.clear();
      if (pose.ink > 0) brush(ink, inkW * pose.ink, inkW, inkH, boss ? BOSS_INK : INK);
    }
    return pose.alpha;
  };
  box.alpha = update(age);
  return { box, burst, up: (lines[0]?.[1] ?? 0) / 2, down, story: said, update };
}

/** A brush stroke `full` wide and `h` high, drawn from its left end to `len`: a slanted body with a ragged tail. */
function brush(g: Graphics, len: number, full: number, h: number, color: number): void {
  const x0 = -full / 2;
  const x1 = x0 + len;
  const top = -h / 2 + 4;
  const bot = h / 2 + 4;
  const slant = h * 0.25;
  // the tail narrows where the stroke ran dry
  const dry = Math.min(len, 60);
  g.poly([x0 + slant, top, x1 - dry * 0.3, top + 6, x1, top + h * 0.45, x1 - dry, bot - 4, x0, bot]).fill({ color, alpha: 0.82 });
  g.poly([x0 + slant + 20, top - 8, x0 + Math.min(len, full * 0.55), top - 2, x0 + slant + 30, top + 4]).fill({ color, alpha: 0.6 });
}
