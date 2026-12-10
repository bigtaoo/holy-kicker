import { describe, expect, it } from 'vitest';
import { newSave } from '../../meta/save';
import { KICK_HINT, kickSpot, newKickHint, seeKick, stepKickHint } from './kickHint';

describe('kick hint', () => {
  it('waits for the first charge, then for a free line', () => {
    let h = stepKickHint(newKickHint(), 1, true);
    expect(h.phase).toBe('off');
    h = seeKick(h, 'ready');
    expect(h.phase).toBe('armed');
    h = stepKickHint(h, 1, false);
    expect(h.phase).toBe('armed');
    h = stepKickHint(h, 1, true);
    expect(h.phase).toBe('up');
  });

  it('ends on the first kick, even one sent before it showed', () => {
    expect(seeKick(seeKick(newKickHint(), 'ready'), 'kicked').phase).toBe('done');
    expect(seeKick(newKickHint(), 'kicked').phase).toBe('done');
    // a later charge does not bring it back
    expect(seeKick(seeKick(newKickHint(), 'kicked'), 'ready').phase).toBe('done');
  });

  it('times out after KICK_HINT.secs on screen, the time under cards left out', () => {
    let h = stepKickHint(seeKick(newKickHint(), 'ready'), 0, true);
    h = stepKickHint(h, KICK_HINT.secs - 1, true);
    h = stepKickHint(h, 5, false);
    expect(h.phase).toBe('up');
    h = stepKickHint(h, 1, true);
    expect(h.phase).toBe('done');
  });

  it('stays up until the kick when told to (the kickhint spot arm)', () => {
    let h = stepKickHint(seeKick(newKickHint(), 'ready'), 0, true, true);
    h = stepKickHint(h, KICK_HINT.secs * 10, true, true);
    expect(h.phase).toBe('up');
    expect(seeKick(h, 'kicked').phase).toBe('done');
  });

  it('reads the spot arm from the save, and only that arm', () => {
    expect(kickSpot({ ...newSave(), arms: { kickhint: 'spot' } })).toBe(true);
    expect(kickSpot({ ...newSave(), arms: { kickhint: 'control' } })).toBe(false);
    expect(kickSpot(newSave())).toBe(false);
  });
});
