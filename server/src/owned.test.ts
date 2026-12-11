import { describe, expect, it } from 'vitest';
import balance from '../../client/src/meta/balance.json';
import { holdingsOf, nearCap, NEAR_CAP, OWNED_SAVE_VERSION, unowned, type Holdings } from './owned';
import { CHALLENGE_CAPS, chapterCaps } from './statCaps';

// A save as the client writes it to the cloud: only the fields owned.ts reads, the rest left out.
const saveText = (over: Record<string, unknown> = {}) => JSON.stringify({ version: OWNED_SAVE_VERSION, ...over });
const held = (over: Record<string, unknown> = {}): Holdings => holdingsOf(saveText(over))!;

/** A ranked config as resim.ts has passed it: the starter relic and monk, nothing else. */
const config = (over: Record<string, unknown> = {}) => ({ seed: 5, relic: 'ball', monk: 'kicker', sutras: [], bonus: {}, ...over });

/** Tiers 0..n of one gear item owned once each. */
const tiers = (top: number) => Array.from({ length: 8 }, (_, t) => (t <= top ? 1 : 0));

const CH2 = { chapter: 2, hard: false };

describe('a cloud save read for its holdings', () => {
  it('is none for no save, broken JSON, a non-object or an older version', () => {
    expect(holdingsOf(null)).toBeNull();
    expect(holdingsOf('')).toBeNull();
    expect(holdingsOf('{')).toBeNull();
    expect(holdingsOf('[1]')).toBeNull();
    expect(holdingsOf('"save"')).toBeNull();
    expect(holdingsOf(JSON.stringify({ version: OWNED_SAVE_VERSION - 1 }))).toBeNull();
    expect(holdingsOf(JSON.stringify({}))).toBeNull();
  });

  it('reads a bare save as a new player: the first monk, nothing else', () => {
    const h = held();
    expect(h).toMatchObject({ cleared: 0, runs: 0, sutras: 0, trained: 0, monks: 1, lesson: null, codex: [], best: [], stars: [] });
    expect(Object.values(h.gear).flat().every((n) => n === 0)).toBe(true);
  });

  it('clamps what it reads to what a save can hold', () => {
    const h = held({ cleared: 999, stars: [9, -2, 'x'], trained: 1e9, monks: -1, runs: 2.7, gear: { pendant: [3, 'x', -1], nope: [1] },
      mastery: { ball: 40, staff: 'x' } });
    expect(h.cleared).toBe(balance.chapters);
    expect(h.stars).toEqual([3, 0, 0]);
    expect(h.trained).toBe(balance.training.nodes);
    expect(h.monks).toBe(1);
    expect(h.runs).toBe(2);
    expect(h.gear.pendant.slice(0, 3)).toEqual([3, 0, 0]);
    expect('nope' in h.gear).toBe(false);
    expect(h.mastery).toMatchObject({ ball: 40, staff: 0 });
  });
});

describe('a loadout held against a save', () => {
  it("passes the new player's own run", () => {
    expect(unowned(held(), config(), CH2)).toBeNull();
    expect(unowned(held(), config(), 'challenge')).toBeNull();
  });

  it('refuses a relic the save has not unlocked, and takes it once cleared or owned as gear', () => {
    expect(unowned(held(), config({ relic: 'staff' }), CH2)).toBe('relic');
    expect(unowned(held({ cleared: 1 }), config({ relic: 'staff' }), CH2)).toBeNull();
    expect(unowned(held({ gear: { staff: tiers(0) } }), config({ relic: 'staff' }), CH2)).toBeNull();
    expect(unowned(held(), config({ relic: 'sword' }), CH2)).toBe('relic');
  });

  it('refuses a monk the save does not own', () => {
    expect(unowned(held(), config({ monk: 'fat' }), CH2)).toBe('monk');
    expect(unowned(held({ monks: 0b011 }), config({ monk: 'fat' }), CH2)).toBeNull();
  });

  it('refuses a sutra, technique, form or inscription the save has not earned', () => {
    expect(unowned(held(), config({ sutras: ['lotus'] }), CH2)).toBe('sutras');
    expect(unowned(held(), config({ technique: 'bolt' }), CH2)).toBe('technique');
    expect(unowned(held({ lesson: 'bolt' }), config({ technique: 'bolt' }), CH2)).toBeNull();
    expect(unowned(held(), config({ form: 1 }), CH2)).toBe('form');
    expect(unowned(held({ mastery: { ball: balance.mastery.ranks[0] } }), config({ form: 1 }), CH2)).toBeNull();
    // cymbal opens with chapter 1, its socket with a worn item at the socket tier
    expect(unowned(held({ cleared: 1 }), config({ inscriptions: ['cymbal'] }), CH2)).toBe('inscriptions');
    const socketed = { cleared: 1, gear: { pendant: tiers(balance.inscriptions.socketTier) } };
    expect(unowned(held(socketed), config({ inscriptions: ['cymbal'] }), CH2)).toBeNull();
    expect(unowned(held(socketed), config({ inscriptions: ['cymbal', 'cymbal'] }), CH2)).toBe('inscriptions');
    expect(unowned(held({ ...socketed, cleared: 0 }), config({ inscriptions: ['cymbal'] }), CH2)).toBe('inscriptions');
  });

  it("takes the stats the save's gear gives, and no more", () => {
    const pendant = { gear: { pendant: tiers(0) } };
    const attack = balance.gear.items.pendant.main.attack[0];
    expect(unowned(held(pendant), config({ bonus: { attack } }), 'challenge')).toBeNull();
    expect(unowned(held(pendant), config({ bonus: { attack: attack + 1 } }), 'challenge')).toBe('stats');
    expect(unowned(held(), config({ bonus: { attack: 1 } }), 'challenge')).toBe('stats');
    expect(unowned(held(), config({ bonus: { nope: 1 } }), 'challenge')).toBe('stats');
  });

  it('allows a chapter run the grit, and chapter 1 in normal mode the head start, that the save may no longer show', () => {
    const grit = balance.grit.bonus.attack * balance.grit.max;
    expect(unowned(held(), config({ bonus: { attack: grit } }), CH2)).toBeNull();
    expect(unowned(held(), config({ bonus: { attack: grit + 1 } }), CH2)).toBe('stats');
    expect(unowned(held(), config({ bonus: { attack: grit } }), 'challenge')).toBe('stats');
    const head = grit + balance.novice.bonus.attack;
    expect(unowned(held(), config({ bonus: { attack: head } }), { chapter: 1, hard: false })).toBeNull();
    expect(unowned(held(), config({ bonus: { attack: head } }), { chapter: 1, hard: true })).toBe('stats');
  });
});

describe('a run no save vouched for', () => {
  it("is near the cap from NEAR_CAP of any stat's most for its kind of run", () => {
    const top = CHALLENGE_CAPS.attack;
    expect(nearCap(config({ bonus: { attack: Math.ceil(NEAR_CAP * top) } }), 'challenge')).toBe(true);
    expect(nearCap(config({ bonus: { attack: Math.ceil(NEAR_CAP * top) - 1 } }), 'challenge')).toBe(false);
    expect(nearCap(config(), 'challenge')).toBe(false);
    // a chapter's caps are higher by the grit and the head start
    const first = chapterCaps(1, false).attack;
    expect(nearCap(config({ bonus: { attack: first } }), { chapter: 1, hard: false })).toBe(true);
  });
});
