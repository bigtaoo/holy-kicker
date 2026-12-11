/**
 * Typed test doubles. A test that hands code a stand-in built of just the members that code
 * reaches casts it once, here: every member given is checked against the real type (a bare
 * `as unknown as T` checks none, so a renamed method or a changed signature went unseen), and
 * nested objects may be partial too.
 */
import type { Container, Renderer } from 'pixi.js';

/** T with every member optional, objects and array items within it as well (functions are given whole). */
export type Part<T> = { [K in keyof T]?: PartOf<T[K]> };
type PartOf<V> = V extends (...args: never[]) => unknown ? V
  : V extends readonly (infer U)[] ? PartOf<U>[]
  : V extends object ? Part<V>
  : V;

/** A stand-in for T made of the members a test's code reaches; the ones given must match T's. */
export function double<T>(part: Part<T>): T {
  return part as T;
}

/** Runs a node's per-frame callback once, as the renderer would (none of ours reads the renderer). */
export function renderOnce(node: Container): void {
  node.onRender?.(double<Renderer>({}));
}

/** A node's text (any of Pixi's text kinds), or undefined when it shows none. */
export function textOf(node: Container | undefined): string | undefined {
  return node && 'text' in node && typeof node.text === 'string' ? node.text : undefined;
}
