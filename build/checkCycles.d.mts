// Types for checkCycles.mjs, which client/src/importCycles.test.ts imports.

/** The relative module specifiers a file loads while the modules load (see checkCycles.mjs). */
export function importsOf(
  text: string,
  fileName: string,
  options?: { types?: boolean; lazy?: boolean },
): string[];

/** Strongly connected components with more than one module, or a module importing itself. */
export function cycles(graph: Map<string, string[]>): string[][];
