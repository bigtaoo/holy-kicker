// Types for coverage.mjs, which engine/vitest.config.ts imports.

/** Per-test timeout for every workspace's tests, in ms. */
export const TEST_TIMEOUT: number;

export function coverage(name: string, include: string[]): import('vitest/node').CoverageOptions;
