// Types for engines.mjs, which server/src/oldEnginesGit.test.ts imports.

/** The working tree's ENGINE_VERSION. */
export function currentVersion(): number;

/** Each ENGINE_VERSION's last commit; the working tree's own is null. */
export function versionCommits(): Map<number, string | null>;

/** The engine/ directory of version `v` (the working tree's for the current one), or null when git does not have it. */
export function engineDir(v: number): string | null;
