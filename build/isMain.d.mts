// Types for isMain.mjs, which client/src/buildIsMain.test.ts imports.

/** True when the module at `moduleUrl` (pass `import.meta.url`) is the script node was started with. */
export function isMain(moduleUrl: string, argv1?: string): boolean;
