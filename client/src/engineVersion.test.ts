import { ENGINE_VERSION as ENGINE } from '@hk/engine';
import { describe, expect, it } from 'vitest';
import { ENGINE_VERSION } from './engineVersion';

describe('ENGINE_VERSION', () => {
  it('is the engine’s own, stamped in at build time', () => {
    expect(ENGINE_VERSION).toBe(ENGINE);
  });
});
