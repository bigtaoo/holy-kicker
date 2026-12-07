import { describe, expect, it } from 'vitest';
import { CARDS_TOP, ROW_TALL, cardStage } from './cardStage';

const MIN = 330;
const GAP = 44;

describe('card stage', () => {
  it('keeps a column just tall enough for its lines, under the wave counter', () => {
    // a 9:16 phone's frame: three short cards, the stack starts at the highest top
    expect(cardStage(1920, false, 3, 960, 300, MIN, GAP)).toEqual({ cardH: MIN, top: CARDS_TOP });
    // a taller phone centres the stack lower down
    const tall = cardStage(2338, false, 3, 960, 360, MIN, GAP);
    expect(tall.cardH).toBe(360);
    expect(tall.top).toBe(2338 / 2 - (3 * 360 + 2 * GAP) / 2 + 60);
    // lines too long for the screen: the cards share what is left
    expect(cardStage(1920, false, 3, 960, 900, MIN, GAP).cardH).toBe(Math.floor((1920 - CARDS_TOP - 60 - 2 * GAP) / 3));
  });

  it('stands a row of cards taller and centres it with its heading on a landscape frame', () => {
    const { cardH, top } = cardStage(1440, true, 3, 794, 400, MIN, GAP);
    expect(cardH).toBe(Math.round(ROW_TALL * 794));
    // the heading's band (250) over the cards, centred: as much room above as below
    const above = top - 250;
    const below = 1440 - (top + cardH);
    expect(Math.abs(above - below)).toBeLessThanOrEqual(1);
  });

  it('lets a row grow to its lines, within the room under the build strip', () => {
    expect(cardStage(1440, true, 3, 794, 600, MIN, GAP).cardH).toBe(600);
    const full = cardStage(1440, true, 3, 794, 2000, MIN, GAP);
    expect(full.top).toBe(500);
    expect(full.top + full.cardH).toBe(1440 - 60);
  });

  it('keeps the flat cards of a row (not tall) just tall enough for their lines, as before', () => {
    expect(cardStage(1440, true, 3, 794, 400, MIN, GAP, false)).toEqual({ cardH: 400, top: Math.max(CARDS_TOP, 720 - 200 + 60) });
    expect(cardStage(1440, true, 3, 794, 2000, MIN, GAP, false).cardH).toBe(1440 - CARDS_TOP - 60);
  });
});
