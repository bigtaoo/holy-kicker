// Where the title screen's pieces stand (ui/title/TitleScreen.ts): pure, so it is tested without
// Pixi. Portrait: the logo high, the monk kicking in the middle, PLAY low within the thumb's reach.
// Landscape: the logo, the tagline and PLAY in a column on the left, the monk on the right. Both
// sit under the temple's eave across the top, its lanterns hanging at the two ends.

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface TitleLayout {
  wide: boolean;
  /** The eave across the top: its depth and how far its tips curl up. */
  eave: { depth: number; curl: number };
  /** The lanterns' centres and their size (w, h). */
  lanterns: { x: number; y: number }[];
  lantern: { w: number; h: number };
  /** The logo's centre and width (its height follows the picture). */
  logo: { x: number; y: number; w: number };
  /** The tagline's centre and the widest it may run. */
  tagline: { x: number; y: number; maxW: number };
  /** PLAY's centre and size. */
  play: Box;
  /** The monk's feet and height. */
  hero: { x: number; y: number; h: number };
  moon: { x: number; y: number; r: number };
  /** Where the courtyard's flagstones begin. */
  horizon: number;
}

/** The logo picture's height over its width (art/logo/logo.py: 1200 x 721). */
export const LOGO_ASPECT = 721 / 1200;
const TAGLINE_SIZE = 48;
const EAVE = { depth: 56, curl: 70 };
const LANTERN = { w: 84, h: 112 };

export function titleLayout(w: number, h: number): TitleLayout {
  const wide = w > h;
  const lanternY = EAVE.depth + 40 + LANTERN.h / 2;
  const lanterns = [{ x: 64, y: lanternY }, { x: w - 64, y: lanternY }];
  if (!wide) {
    const logoW = Math.min(860, w - 220);
    const logoY = EAVE.depth + 70 + (logoW * LOGO_ASPECT) / 2;
    const taglineY = logoY + (logoW * LOGO_ASPECT) / 2 + 50;
    const playH = 170;
    const playY = h - Math.max(250, h * 0.13);
    const heroFeet = playY - playH / 2 - 110;
    const heroH = Math.min(600, heroFeet - taglineY - 80);
    return {
      wide,
      eave: EAVE,
      lanterns,
      lantern: LANTERN,
      logo: { x: w / 2, y: logoY, w: logoW },
      tagline: { x: w / 2, y: taglineY, maxW: w - 160 },
      play: { x: w / 2, y: playY, w: 640, h: playH },
      hero: { x: w / 2 - 40, y: heroFeet, h: heroH },
      moon: { x: w * 0.72, y: heroFeet - heroH * 0.78, r: 110 },
      horizon: heroFeet - 40,
    };
  }
  const colX = w * 0.32;
  const logoW = Math.min(1200, w * 0.42);
  const logoY = h * 0.34;
  const taglineY = logoY + (logoW * LOGO_ASPECT) / 2 + 60;
  const playH = 180;
  const heroFeet = h * 0.86;
  const heroH = Math.min(760, heroFeet - EAVE.depth - 140);
  return {
    wide,
    eave: EAVE,
    lanterns,
    lantern: LANTERN,
    logo: { x: colX, y: logoY, w: logoW },
    tagline: { x: colX, y: taglineY, maxW: logoW },
    play: { x: colX, y: Math.min(h - playH, taglineY + 90 + playH / 2 + 60), w: 680, h: playH },
    hero: { x: w * 0.72, y: heroFeet, h: heroH },
    moon: { x: w * 0.78, y: heroFeet - heroH * 0.8, r: 150 },
    horizon: heroFeet - 50,
  };
}

/** The tagline's box, `TAGLINE_SIZE` text one line tall. */
export function taglineBox(l: TitleLayout): Box {
  return { x: l.tagline.x, y: l.tagline.y, w: l.tagline.maxW, h: TAGLINE_SIZE * 1.3 };
}

/** The logo's box. */
export function logoBox(l: TitleLayout): Box {
  return { x: l.logo.x, y: l.logo.y, w: l.logo.w, h: l.logo.w * LOGO_ASPECT };
}

/** The monk's box: as wide as half his height (his kick reaches out), feet at the bottom. */
export function heroBox(l: TitleLayout): Box {
  return { x: l.hero.x, y: l.hero.y - l.hero.h / 2, w: l.hero.h * 0.6, h: l.hero.h };
}

/** Whether two centred boxes overlap. */
export function overlaps(a: Box, b: Box): boolean {
  return Math.abs(a.x - b.x) * 2 < a.w + b.w && Math.abs(a.y - b.y) * 2 < a.h + b.h;
}

/** `count` stars over the sky above `bottom`, the same every time: [x, y, radius, phase][] (a hash, no Math.random). */
export function titleStars(w: number, bottom: number, count: number): [number, number, number, number][] {
  const out: [number, number, number, number][] = [];
  for (let i = 0; i < count; i++) {
    const a = hash(i * 3 + 1);
    const b = hash(i * 3 + 2);
    const c = hash(i * 3 + 3);
    out.push([a * w, b * bottom, 2 + 3 * c * c, c * Math.PI * 2]);
  }
  return out;
}

/** 0 to 1 from an integer, scattered. */
function hash(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

/** A star's brightness `time` seconds in: a slow twinkle between 0.35 and 1. */
export function twinkle(time: number, phase: number): number {
  return 0.675 + 0.325 * Math.sin(time * 1.7 + phase);
}

/** How many seconds between two kicks, and where in the kick clip the foot meets the ball. */
export const KICK_EVERY = 2.6;
export const KICK_CONTACT = 0.14;
/** Seconds the kicked ball flies before it is gone. */
export const BALL_FLIGHT = 0.9;

/**
 * The kicked ball `time` seconds after the foot met it, from `from` towards the upper right:
 * its offset, turn and alpha; null once it is gone.
 */
export function ballFlight(time: number, reach: number): { x: number; y: number; turn: number; alpha: number } | null {
  if (time < 0 || time >= BALL_FLIGHT) return null;
  const k = time / BALL_FLIGHT;
  return {
    x: reach * k,
    // up fast and easing off: the start of an arc that leaves the screen
    y: -reach * 0.55 * (1 - (1 - k) ** 2),
    turn: k * Math.PI * 4,
    alpha: k < 0.75 ? 1 : 1 - (k - 0.75) / 0.25,
  };
}
