import { readFileSync } from 'node:fs';
import { Script } from 'node:vm';
import { describe, expect, it } from 'vitest';

// /dash is served as text (build.mjs loads .html raw), so nothing compiles its script: a bare
// apostrophe in a section's single-quoted hint once left the whole page blank for weeks.

describe('the operator dashboard', () => {
  it('has a script that parses', () => {
    const html = readFileSync(new URL('./dash.html', import.meta.url), 'utf8');
    const code = [...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]).join('\n');
    expect(code.length).toBeGreaterThan(1000);
    expect(() => new Script(code)).not.toThrow();
  });
});
