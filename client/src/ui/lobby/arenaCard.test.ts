import { Text, type Container } from 'pixi.js';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { loadLocale, LOCALES, setLocale, t } from '../../i18n';
import { newSave, type SaveData } from '../../meta/save';
import { installHeadless } from '../../testkit/headless';
import { BoardUi } from '../challenge/boardUi';
import { arenaCard } from './arenaCard';
import { chapterCard, type ChapterCardDeps } from './chapterCard';

// The arena's card in every language. Its Ranks once lay over the end of the best's line and of the
// description's first line. The layout sweep plays offline, where the card has no Ranks, so it is judged here.

/** A save that never played the arena, one with a common best, and one with a best as long as it gets. */
const BESTS = { new: { waves: 0, tenths: 0 }, long: { waves: 88, tenths: 17856 }, longest: { waves: 128, tenths: 61545 } };
/** The card's inner width, in design units. */
const INNER_W = 840;

beforeAll(() => installHeadless());
afterEach(() => setLocale('en'));

function deps(patch: Partial<SaveData>, online = true): ChapterCardDeps {
  return {
    save: { ...newSave(), chapter: 6, cleared: 5, arena: true, ...patch },
    icons: new Map(),
    boards: new BoardUi(online ? vi.fn(() => new Promise<never>(() => {})) : null, () => {}),
    selectChapter: vi.fn(),
    chooseTrack: vi.fn(),
    chooseArena: vi.fn(),
    progressChest: vi.fn(),
    toast: vi.fn(),
  };
}

const textsOf = (c: Container): Text[] => (c instanceof Text ? [c] : c.children.flatMap(textsOf));

/** The card's child that is or holds the text `s`. */
function part(card: Container, s: string): Container {
  const found = card.children.find((c) => textsOf(c).some((x) => x.text === s));
  if (!found) throw new Error(`no "${s}" on the card`);
  return found;
}

/** The names of the texts whose boxes meet the box of `other`. */
function meeting(texts: Text[], other: Container): string[] {
  const o = other.getBounds();
  return texts.filter((x) => {
    const b = x.getBounds();
    return b.minX < o.maxX && b.maxX > o.minX && b.minY < o.maxY && b.maxY > o.minY;
  }).map((x) => x.text);
}

describe('the arena card', () => {
  it.each(LOCALES)('keeps its lines off the Ranks button and each other, inside the card (%s)', async (locale) => {
    expect(await loadLocale(locale)).toBe(true);
    setLocale(locale);
    for (const [name, arenaBest] of Object.entries(BESTS)) {
      const card = arenaCard(deps({ arenaBest }));
      const ranks = part(card, t('board.button'));
      const lines = textsOf(card).filter((x) => x.parent === card);
      const pay = card.children[card.children.length - 1];
      expect(lines, name).toHaveLength(3); // the title, the best's line, the description
      expect(meeting(lines, ranks), name).toEqual([]);
      expect(meeting(lines, pay), name).toEqual([]);
      for (const x of lines) {
        const b = x.getBounds();
        expect(Math.max(-b.minX, b.maxX), `${name}: ${x.text}`).toBeLessThanOrEqual(INNER_W / 2 + 1);
      }
      expect(pay.getBounds().maxY, name).toBeLessThan(card.getBounds().maxY - 10);
      // no taller than ever: on a short phone a taller card pushes the side buttons' labels onto PLAY
      expect(card.getBounds().maxY, name).toBeLessThan(440);
    }
  });

  it('keeps a best that has the room in the middle, at full size', () => {
    const card = arenaCard(deps({ arenaBest: BESTS.new }));
    const status = part(card, t('lobby.notPlayed'));
    expect([status.x, status.scale.x]).toEqual([0, 1]);
  });

  it('has its Ranks where the chapter card has its own', () => {
    const at = (card: Container) => part(card, t('board.button')).position;
    const arena = at(arenaCard(deps({})));
    const chapter = at(chapterCard(deps({ arena: false }), 5, true));
    expect([arena.x, arena.y]).toEqual([chapter.x, chapter.y]);
  });

  it('has no Ranks offline, and every line in the middle', () => {
    const card = arenaCard(deps({ arenaBest: BESTS.long }, false));
    expect(textsOf(card).map((x) => x.text)).not.toContain(t('board.button'));
    expect(textsOf(card).filter((x) => x.parent === card).map((x) => x.x)).toEqual([0, 0, 0]);
  });
});
