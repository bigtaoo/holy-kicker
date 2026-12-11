import { afterEach, describe, expect, it, vi } from 'vitest';
import { cardUrl, downloadFile, fromCard, sharesFiles, shareFile, type ShareNavigator } from './cardShare';
import { double } from '../../testkit/double';

// The share card's ways out of a browser: the share sheet where it takes a file, a download, and
// the game's page marked `?from=card`.

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const png = new Blob(['png'], { type: 'image/png' });
const file = (name: string) => double<File>({ name });

describe('the share sheet', () => {
  it('is used only where the browser says it can share a picture', () => {
    expect(sharesFiles(undefined, file)).toBe(false);
    expect(sharesFiles({ share: async () => {} }, file)).toBe(false);
    expect(sharesFiles({ share: async () => {}, canShare: () => false }, file)).toBe(false);
    expect(sharesFiles({ share: async () => {}, canShare: () => true }, file)).toBe(true);
    expect(sharesFiles({ share: async () => {}, canShare: () => true }, () => null)).toBe(false);
    const throws: ShareNavigator = { share: async () => {}, canShare: () => {
      throw new TypeError('files');
    } };
    expect(sharesFiles(throws, file)).toBe(false);
  });

  it('hands over the picture with its text; a closed sheet is false', async () => {
    const shared: ShareData[] = [];
    const nav: ShareNavigator = { share: async (d) => void shared.push(d) };
    expect(await shareFile(nav, png, 'holy-kicker-20261207.png', 'wave 9')).toBe(true);
    expect(shared[0].text).toBe('wave 9');
    expect(shared[0].files?.[0].name).toBe('holy-kicker-20261207.png');
    expect(await shareFile({ share: async () => {
      throw new DOMException('closed', 'AbortError');
    } }, png, 'a.png', '')).toBe(false);
  });
});

describe('the download', () => {
  it('clicks a hidden link to the picture and lets the address go after', () => {
    vi.useFakeTimers();
    const revoke = vi.fn();
    vi.stubGlobal('URL', { createObjectURL: () => 'blob:card', revokeObjectURL: revoke });
    const a = { href: '', download: '', style: { display: '' }, click: vi.fn(), remove: vi.fn() };
    const doc = { createElement: () => a, body: { appendChild: vi.fn() } } as unknown as Document;
    expect(downloadFile(png, 'holy-kicker-20261207.png', doc)).toBe(true);
    expect(a).toMatchObject({ href: 'blob:card', download: 'holy-kicker-20261207.png' });
    expect(a.click).toHaveBeenCalledOnce();
    expect(a.remove).toHaveBeenCalledOnce();
    expect(revoke).not.toHaveBeenCalled();
    vi.advanceTimersByTime(10_000);
    expect(revoke).toHaveBeenCalledWith('blob:card');
    a.click.mockImplementation(() => {
      throw new Error('blocked');
    });
    expect(downloadFile(png, 'a.png', doc)).toBe(false);
  });
});

describe('the card link', () => {
  it("is the game's page with only from=card", () => {
    expect(cardUrl('https://h.gamestao.com/')).toBe('https://h.gamestao.com/?from=card');
    expect(cardUrl('https://h.gamestao.com/?w=2026-49.3#x')).toBe('https://h.gamestao.com/?from=card');
  });

  it('is told from other queries', () => {
    expect(fromCard('?from=card')).toBe(true);
    expect(fromCard('?a=1&from=card&b=2')).toBe(true);
    expect(fromCard('?from=cards')).toBe(false);
    expect(fromCard('?xfrom=card')).toBe(false);
    expect(fromCard('')).toBe(false);
  });
});
