import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { afterAll, describe, expect, it } from 'vitest';
import { isMain } from '../../build/isMain.mjs';

// build/isMain.mjs, the main guard of the build scripts that tests also import (checkCycles,
// releaseSwitches, firstLoad, symbolicate): run through a linked folder it must still say yes,
// or a check gate exits 0 without checking.

const root = mkdtempSync(join(tmpdir(), 'hk-ismain-'));
const real = join(root, 'real');
const linked = join(root, 'linked');
mkdirSync(real);
const script = join(real, 'script.mjs');
writeFileSync(script, '');
symlinkSync(real, linked, 'junction');
const url = pathToFileURL(script).href;

afterAll(() => rmSync(root, { recursive: true, force: true }));

describe('isMain', () => {
  it('is true for the script itself', () => {
    expect(isMain(url, script)).toBe(true);
  });

  it('is true when node was started through a junction or symlink', () => {
    expect(isMain(url, join(linked, 'script.mjs'))).toBe(true);
  });

  it('is false for another script or no argv[1]', () => {
    expect(isMain(url, join(real, 'other.mjs'))).toBe(false);
    expect(isMain(url, undefined)).toBe(false);
    expect(isMain(url, '')).toBe(false);
  });
});
