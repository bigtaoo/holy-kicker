import type { Container } from 'pixi.js';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { cardPanel } from '../cards/cardPanel';
import type { CardText } from '../cards/cardText';
import type { UiFrame } from '../layout/uiLayout';
import type { ActTaps } from './cardActionRow';
import type { AdState, HandActs } from './cardActs';
import { HudOffer } from './hudOffer';
import type { RerollAd } from './runActions';
import { double } from '../../testkit/double';

// The card panel and the action row are stood in for: the test reads what HudOffer hands them and
// taps their callbacks, the way a player's tap would.
interface Row {
  bottom: number;
  acts: HandActs;
  ad: AdState;
  banning: boolean;
  taps: ActTaps;
}
const drawn = vi.hoisted(() => ({ panels: [] as { args: Parameters<typeof cardPanel> }[], rows: [] as Row[] }));
vi.mock('../cards/cardPanel', () => ({
  PICK_TIME: 0.5,
  cardPanel: (...args: Parameters<typeof cardPanel>) => {
    const panel = { view: { kind: 'panel' }, bottom: 1400, update: vi.fn(), key: vi.fn(), pick: vi.fn(), iconSpot: () => null,
      hideIcon: vi.fn(), args };
    drawn.panels.push(panel);
    return panel;
  },
}));
vi.mock('./cardActionRow', () => ({
  ACT_ROOM: 120,
  cardActionRow: (_f: UiFrame, bottom: number, acts: HandActs, ad: AdState, banning: boolean, taps: ActTaps) => {
    drawn.rows.push({ bottom, acts, ad, banning, taps });
    return { view: { kind: 'row' }, spinner: null };
  },
}));
vi.mock('../widgets/uiSound', () => ({ uiSound: vi.fn() }));

const frame = { w: 1080, h: 1920 } as UiFrame;
const cards = [{ kind: 'spell' }, { kind: 'passive' }, { kind: 'relic' }] as CardText[];
const hand: HandActs = { rerolls: 2, adRerolls: 2, bans: 2, skips: 3, heal: 10 };

function setup(adReroll: RerollAd | null = null) {
  const act = vi.fn();
  const pick = vi.fn();
  const overlay = double<Container>({ addChild: vi.fn() });
  const layers = { fx: double<Container>({ addChild: vi.fn() }), top: { addChild: vi.fn() } as unknown as Container };
  const offer: HudOffer = new HudOffer(layers, {} as never, () => false, () => null, pick, { act, adReroll,
    redraw: () => offer.draw(frame, overlay) });
  const row = () => drawn.rows[drawn.rows.length - 1];
  const panel = () => drawn.panels[drawn.panels.length - 1];
  return { offer, act, pick, overlay, row, panel };
}

describe('HudOffer card actions', () => {
  beforeEach(() => {
    drawn.panels.length = 0;
    drawn.rows.length = 0;
  });

  it('leaves room under a hand with actions and draws the row at its lower edge', () => {
    const { offer, overlay, row, panel } = setup();
    offer.show('Level up', cards, 0, false, false, hand);
    offer.draw(frame, overlay);
    expect(panel().args[7]).toBe(120);
    expect(row()).toMatchObject({ bottom: 1400, ad: 'none', banning: false });
  });

  it('draws no row on a shrine or a first run (no hand)', () => {
    const { offer, overlay, panel } = setup();
    offer.show('Shrine', cards, 0, false, false, null);
    offer.draw(frame, overlay);
    expect(panel().args[7]).toBe(0);
    expect(drawn.rows).toHaveLength(0);
  });

  it('sends a free reroll once, then waits for the next hand', () => {
    const { offer, overlay, act, pick, row } = setup();
    offer.show('Level up', cards, 0, false, false, hand);
    offer.draw(frame, overlay);
    row().taps.reroll(false);
    row().taps.reroll(false);
    expect(act).toHaveBeenCalledTimes(1);
    expect(act).toHaveBeenCalledWith({ reroll: true });
    // a card tapped meanwhile is not taken
    offer.draw(frame, overlay);
    drawn.panels[drawn.panels.length - 1].args[4](0);
    expect(pick).not.toHaveBeenCalled();
  });

  it('arms the ban: a spell or passive tapped is banned, the relic is not; cancel disarms', () => {
    const { offer, overlay, act, pick, row, panel } = setup();
    offer.show('Level up', cards, 0, false, false, hand);
    offer.draw(frame, overlay);
    row().taps.ban();
    expect(row().banning).toBe(true);
    panel().args[4](2);
    expect(act).not.toHaveBeenCalled();
    row().taps.cancel();
    expect(row().banning).toBe(false);
    row().taps.ban();
    panel().args[4](1);
    expect(act).toHaveBeenCalledWith({ ban: 1 });
    expect(pick).not.toHaveBeenCalled();
  });

  it('skips', () => {
    const { offer, overlay, act, row } = setup();
    offer.show('Level up', cards, 0, false, false, hand);
    offer.draw(frame, overlay);
    row().taps.skip();
    expect(act).toHaveBeenCalledWith({ skip: true });
  });

  it('asks the host for the ad reroll once the free ones are spent, and rerolls only on a paid ad', async () => {
    let paid = false;
    const ad = { ready: vi.fn(() => Promise.resolve(true)), play: vi.fn(() => Promise.resolve(paid)) };
    const { offer, overlay, act, row } = setup(ad);
    offer.show('Level up', cards, 0, false, false, { ...hand, rerolls: 0 });
    offer.draw(frame, overlay);
    expect(row().ad).toBe('asking');
    await Promise.resolve();
    await Promise.resolve();
    expect(ad.ready).toHaveBeenCalledTimes(1);
    expect(row().ad).toBe('ready');
    row().taps.reroll(true);
    expect(row().ad).toBe('playing');
    await vi.waitFor(() => expect(row().ad).toBe('ready'));
    expect(act).not.toHaveBeenCalled();
    paid = true;
    row().taps.reroll(true);
    await vi.waitFor(() => expect(act).toHaveBeenCalledWith({ reroll: true, ad: true }));
  });

  it('never asks the host while free rerolls are left, nor without an ad reroll', () => {
    const ad = { ready: vi.fn(() => Promise.resolve(true)), play: vi.fn(() => Promise.resolve(true)) };
    setup(ad).offer.show('Level up', cards, 0, false, false, hand);
    expect(ad.ready).not.toHaveBeenCalled();
    const { offer, overlay, row } = setup(null);
    offer.show('Level up', cards, 0, false, false, { ...hand, rerolls: 0 });
    offer.draw(frame, overlay);
    expect(row().ad).toBe('none');
  });

  it('drops an ad answer for a hand that is gone', async () => {
    let answer!: (ok: boolean) => void;
    const ad = { ready: vi.fn(() => new Promise<boolean>((r) => (answer = r))), play: vi.fn(() => Promise.resolve(true)) };
    const { offer, overlay, row } = setup(ad);
    offer.show('Level up', cards, 0, false, false, { ...hand, rerolls: 0 });
    offer.show('Level up', cards, 0, false, false, { ...hand, rerolls: 1 });
    offer.draw(frame, overlay);
    answer(true);
    await Promise.resolve();
    await Promise.resolve();
    expect(row().ad).toBe('none');
  });
});
