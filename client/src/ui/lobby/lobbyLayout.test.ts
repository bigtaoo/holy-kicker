import { describe, expect, it } from 'vitest';
import { computeViewport } from '../../game/viewport';
import { BADGE_HALF, EVENT_H, EVENT_PLAY_GAP, isWide, pathForm, PLAY_H, PLAY_W, playSpots, RAIL_HIT, RAIL_R, RAIL_TEXT_W, tabCells,
  TOP_H } from './lobbyLayout';
import { ARCH, FLAT, PATH_W } from './stagePath';
import { uiFrame } from '../layout/uiLayout';

/** The chapter card's width and height (chapterCard.ts) and a monk's half width at his tallest. */
const CARD_W = 900;
const CARD_H = 420;
const MONK_HALF = 330;

describe('lobby layout', () => {
  it('keeps the portrait Play tab stacked down the middle', () => {
    for (const [w, h] of [[390, 844], [1600, 900]]) {
      const f = uiFrame(computeViewport(w, h));
      expect(isWide(f.w, f.h)).toBe(false);
      const at = playSpots(f.w, f.h, CARD_H, true);
      expect(at.card).toEqual({ x: f.w / 2, y: TOP_H + 140 });
      expect(at.figureH).toBeLessThanOrEqual(440);
      expect(at.rails[0].map((s) => s.x)).toEqual([157, 157]);
      expect(at.rails[1].map((s) => s.x)).toEqual([f.w - 157, f.w - 157]);
      expect(at.rails[0][0].y).toBe(TOP_H + 140 + CARD_H + 50 + RAIL_R);
      // the relic head stays clear of the rails' labels (the gift's 'Tomorrow' sat on 'Relic: ...')
      expect(at.feet.x - at.relicW / 2).toBeGreaterThan(at.rails[0][0].x + RAIL_TEXT_W / 2);
      expect(at.feet.x + at.relicW / 2).toBeLessThan(at.rails[1][0].x - RAIL_TEXT_W / 2);
      // room for 'Relic: Cuju Ball' at 48 between the rails' labels
      expect(at.relicW).toBeGreaterThan(440);
    }
  });

  it('spreads a landscape Play tab out without overlaps', () => {
    for (const [w, h] of [[1600, 900], [1440, 900], [1100, 574], [1024, 768]]) {
      const f = uiFrame(computeViewport(w, h, true));
      expect(isWide(f.w, f.h)).toBe(true);
      for (const switched of [false, true]) {
        const at = playSpots(f.w, f.h, CARD_H, switched);
        // the card left of the monk, inside the frame, and the switch over it
        expect(at.card.x - CARD_W / 2).toBeGreaterThan(0);
        expect(at.card.x + CARD_W / 2).toBeLessThan(at.feet.x - MONK_HALF);
        expect(at.card.y).toBeGreaterThan(TOP_H);
        expect(at.card.y + CARD_H).toBeLessThan(at.play.y);
        if (switched) expect(at.trackSwitch.y).toBeLessThan(at.card.y);
        // the monk taller than portrait's, his head under the top bar, PLAY under him
        expect(at.figureH).toBeGreaterThan(440);
        expect(at.feet.y - at.figureH).toBeGreaterThan(TOP_H);
        expect(at.play.x).toBe(f.w / 2);
        // the rails right of the monk and PLAY, inside the frame
        const xs = at.rails.flat().map((s) => s.x);
        expect(Math.min(...xs) - RAIL_R).toBeGreaterThan(Math.max(at.feet.x + MONK_HALF, at.play.x + PLAY_W / 2));
        expect(Math.max(...xs) + RAIL_R).toBeLessThan(f.w);
        expect(at.feet.x + at.relicW / 2).toBeLessThan(Math.min(...xs) - RAIL_TEXT_W / 2);
        expect(at.relicW).toBeGreaterThan(900);
      }
    }
  });

  it('fits the event card under the chapter card, clear of the rails, the monk and PLAY', () => {
    for (const [w, h, wide] of [[390, 844, false], [1600, 900, false], [1600, 900, true], [1440, 900, true], [1100, 574, true], [1024, 768,
      true]] as const) {
      const f = uiFrame(computeViewport(w, h, wide));
      for (const switched of [false, true]) {
        const at = playSpots(f.w, f.h, CARD_H, switched, true);
        const top = at.event.y - EVENT_H / 2;
        const bottom = at.event.y + EVENT_H / 2;
        expect(top).toBeGreaterThan(at.card.y + CARD_H);
        expect(at.event.x - at.event.w / 2).toBeGreaterThan(0);
        expect(at.event.x + at.event.w / 2).toBeLessThan(f.w);
        // the monk's head under it, PLAY further down
        expect(bottom).toBeLessThan(at.play.y);
        if (isWide(f.w, f.h)) {
          expect(at.event.x + at.event.w / 2).toBeLessThan(at.feet.x - MONK_HALF);
          // its foot is level with PLAY's top: a clear gap between them, not edge to edge
          expect(at.play.x - PLAY_W / 2 - (at.event.x + at.event.w / 2)).toBeGreaterThanOrEqual(EVENT_PLAY_GAP);
        } else {
          expect(bottom).toBeLessThan(at.feet.y - at.figureH);
          // between the rail buttons either side, clear of their tap circles (lobbyRail.ts), and over
          // the band of their labels, which taps also reach
          expect(at.event.x - at.event.w / 2).toBeGreaterThan(at.rails[0][0].x + RAIL_HIT);
          expect(at.event.x + at.event.w / 2).toBeLessThan(at.rails[1][0].x - RAIL_HIT);
          expect(bottom).toBeLessThan(at.rails[0][0].y + RAIL_R);
        }
      }
    }
  });

  it('keeps the tall stage path between the switch and PLAY, clear of the monk', () => {
    for (const [w, h, wide] of [[375, 812, false], [390, 844, false], [1280, 575, true], [1280, 800, true], [1024, 768, true]] as const) {
      const f = uiFrame(computeViewport(w, h, wide));
      for (const switched of [false, true]) {
        for (const event of [false, true]) {
          expect(pathForm(f.w, f.h, switched, event)).toBe(ARCH);
          const at = playSpots(f.w, f.h, ARCH.h, switched, event, true);
          expect(at.card.y).toBeGreaterThan(switched ? at.trackSwitch.y : TOP_H);
          if (isWide(f.w, f.h)) {
            expect(at.card.x + PATH_W / 2).toBeLessThan(at.feet.x - MONK_HALF);
            expect(at.card.y + ARCH.h).toBeLessThanOrEqual(at.play.y - PLAY_H / 2 - 30);
          } else expect(at.card.y + ARCH.h).toBeLessThan(at.feet.y - at.figureH);
          if (event) expect(at.event.y - EVENT_H / 2).toBeGreaterThan(at.card.y + ARCH.h);
        }
      }
    }
  });

  it('keeps the technique badge off the lower rail label beside the tall stage path', () => {
    for (let h = 1700; h <= 2500; h += 25) {
      for (const card of [ARCH, FLAT]) {
        const at = playSpots(1080, h, card.h, true, false, true);
        const [badge, name] = [at.feet.y + at.badgeDy, at.rails[1][1].y + RAIL_R + 40];
        expect(Math.abs(badge - name), `${h}`).toBeGreaterThanOrEqual(BADGE_HALF + 34);
        // beside him still: about over his feet, and no higher than his chest
        expect(at.badgeDy).toBeLessThanOrEqual(-50);
        expect(at.badgeDy).toBeGreaterThan(-290);
      }
    }
    // without the path it stands where it always has
    expect(playSpots(1080, 2338, 420, true).badgeDy).toBe(-150);
  });

  it('presses the stage path flat on a short phone over the banner ad, so the monk and the rails keep their room', () => {
    for (const [w, h] of [[360, 640], [375, 667]]) {
      const f = uiFrame(computeViewport(w, h), { top: 0, bottom: 50 });
      for (const event of [false, true]) {
        expect(pathForm(f.w, f.h, true, event)).toBe(FLAT);
        const at = playSpots(f.w, f.h, FLAT.h, true, event, true);
        const over = event ? at.event.y + EVENT_H / 2 : at.card.y + FLAT.h;
        expect(over).toBeLessThanOrEqual(at.feet.y - at.figureH);
        if (!event) expect(at.figureH).toBeGreaterThan(240);
        // the lower rail button's label (lobbyRail.ts) over PLAY
        expect(at.rails[0][1].y + RAIL_R + 64).toBeLessThanOrEqual(at.play.y - PLAY_H / 2);
      }
    }
  });

  it('shares a portrait tab bar out and centres a landscape one', () => {
    expect(tabCells(1080, 1920, 5)).toEqual({ x0: 108, tw: 216 });
    const f = uiFrame(computeViewport(1600, 900, true));
    const { x0, tw } = tabCells(f.w, f.h, 5);
    expect(tw).toBeGreaterThan(216);
    expect(x0 + 2 * tw).toBeCloseTo(f.w / 2);
    expect(x0 - tw / 2).toBeGreaterThan(0);
  });
});
