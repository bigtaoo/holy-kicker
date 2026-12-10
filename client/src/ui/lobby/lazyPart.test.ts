import { describe, expect, it } from 'vitest';
import { LazyPart } from './lazyPart';

describe('LazyPart', () => {
  it('is null until loaded, then the module', async () => {
    let loads = 0;
    const part = new LazyPart(async () => {
      loads++;
      return { n: 7 };
    });
    expect(part.get()).toBeNull();
    const [a, b] = await Promise.all([part.ready(), part.ready()]);
    expect(a).toBe(b);
    expect(part.get()).toEqual({ n: 7 });
    expect(loads).toBe(1);
  });

  it('calls back once the module is there and returns it at once after that', async () => {
    const part = new LazyPart(async () => 'kit');
    let redraws = 0;
    expect(part.now(() => redraws++)).toBeNull();
    await part.ready();
    expect(redraws).toBe(1);
    expect(part.now(() => redraws++)).toBe('kit');
    expect(redraws).toBe(1);
  });

  it('tries again after a failed load', async () => {
    let fail = true;
    const part = new LazyPart(async () => {
      if (fail) throw new Error('404');
      return 1;
    });
    await expect(part.ready()).rejects.toThrow('404');
    expect(part.now(() => {})).toBeNull();
    await expect(part.ready()).rejects.toThrow('404');
    fail = false;
    await expect(part.ready()).resolves.toBe(1);
  });
});
