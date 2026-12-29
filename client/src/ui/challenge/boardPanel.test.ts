import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { boardId, endlessBoardId } from '@hk/protocol';
import { setLocale } from '../../i18n';
import { setStagesLive } from '../../meta/stagesLive';
import { installHeadless } from '../../testkit/headless';
import { findTap, tap } from '../../testkit/testShell';
import { resultOf } from './boardPanel';
import { BoardUi } from './boardUi';

// A board row's result: a clear shows its bare time to a tenth, a loss the wave it fell on.

describe('board result', () => {
  it('shows a clear as minutes, seconds and the tenth that splits runs within a second', () => {
    expect(resultOf({ won: true, wave: 50, tenths: 7629 })).toBe('12:42.9');
    expect(resultOf({ won: true, wave: 50, tenths: 7631 })).toBe('12:43.1');
    expect(resultOf({ won: true, wave: 50, tenths: 600 })).toBe('1:00.0');
  });

  it('shows a loss as its wave', () => {
    setLocale('en');
    expect(resultOf({ won: false, wave: 34, tenths: 9000 })).toBe('Wave 34');
  });
});

describe('the button of a chapter', () => {
  beforeAll(() => installHeadless());

  it.each([[false, false, 'c4'], [true, false, 'c4h'], [false, true, 's4'], [true, true, 's4h']])('hard %s, stages %s: asks for %s',
    (hard, stages, id) => {
      const fetchBoard = vi.fn(() => new Promise<never>(() => {}));
      const b = new BoardUi(fetchBoard, () => {}).button(4, hard, stages)!;
      tap(findTap(b, 'board.button') ?? b);
      expect(fetchBoard).toHaveBeenCalledWith(id);
    });

  it('is not there offline', () => {
    expect(new BoardUi(null, () => {}).button(4, false, true)).toBeNull();
  });
});

describe('the button of the Arena card', () => {
  beforeAll(() => installHeadless());
  afterEach(() => setStagesLive(false));

  it.each([[false, boardId(1, false, 'monk', true)], [true, endlessBoardId('monk')]])('with the yard stages %s asks for %s', (live, id) => {
    setStagesLive(live);
    const fetchBoard = vi.fn(() => new Promise<never>(() => {}));
    const b = new BoardUi(fetchBoard, () => {}).arenaButton()!;
    tap(findTap(b, 'board.button') ?? b);
    expect(fetchBoard).toHaveBeenCalledWith(id);
  });
});
