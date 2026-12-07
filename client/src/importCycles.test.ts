import { describe, expect, it } from 'vitest';
import { cycles, importsOf } from '../../build/checkCycles.mjs';

// build/checkCycles.mjs, the import-cycle gate of `npm run check` (engine/README.md "Module
// structure"): which imports count, and which loops it finds.

const of = (text: string, options?: { types?: boolean; lazy?: boolean }) => importsOf(text, 'a.ts', options);

describe('importsOf', () => {
  it('counts value imports, side-effect imports and re-exports', () => {
    expect(of("import { a } from './a';")).toEqual(['./a']);
    expect(of("import d, { type T } from './d';")).toEqual(['./d']);
    expect(of("import { type T, v } from './v';")).toEqual(['./v']);
    expect(of("import * as ns from './ns';")).toEqual(['./ns']);
    expect(of("import './side';")).toEqual(['./side']);
    expect(of("export { a } from './a';")).toEqual(['./a']);
    expect(of("export * from './all';")).toEqual(['./all']);
  });

  it('leaves out type-only imports unless asked', () => {
    const text = [
      "import type { T } from './t';",
      "import { type U, type V } from './u';",
      "export type { W } from './w';",
      "export { type X } from './x';",
    ].join('\n');
    expect(of(text)).toEqual([]);
    expect(of(text, { types: true })).toEqual(['./t', './u', './w', './x']);
  });

  it('leaves out dynamic imports unless asked', () => {
    const text = "export async function later() { return import('./late'); }";
    expect(of(text)).toEqual([]);
    expect(of(text, { lazy: true })).toEqual(['./late']);
  });

  it('keeps only relative specifiers', () => {
    expect(of("import { Application } from 'pixi.js';\nimport { a } from '../a';")).toEqual(['../a']);
  });
});

describe('cycles', () => {
  const graph = (edges: Record<string, string[]>) => new Map(Object.entries(edges));

  it('finds nothing in a one-way graph', () => {
    expect(cycles(graph({ a: ['b', 'c'], b: ['c'], c: [] }))).toEqual([]);
  });

  it('finds a loop through three modules, sorted, and leaves the rest out', () => {
    expect(cycles(graph({ a: ['b'], b: ['c'], c: ['a', 'd'], d: [] }))).toEqual([['a', 'b', 'c']]);
  });

  it('finds a module importing itself', () => {
    expect(cycles(graph({ a: ['a'], b: ['a'] }))).toEqual([['a']]);
  });

  it('lists the bigger component first', () => {
    const found = cycles(graph({ x: ['y'], y: ['x'], a: ['b'], b: ['c'], c: ['a'] }));
    expect(found).toEqual([['a', 'b', 'c'], ['x', 'y']]);
  });

  it('follows a component reached late through an edge into it', () => {
    expect(cycles(graph({ a: ['b'], b: ['c'], c: ['b'] }))).toEqual([['b', 'c']]);
  });
});
