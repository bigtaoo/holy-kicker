// ESLint over engine/, client/src, server/src and build/ (`npm run lint`), type-aware through each
// package's tsconfig (build/tsconfig.json for the .mjs scripts). Formatting is dprint's (dprint.json);
// the only layout rule here is the line width, for what dprint cannot wrap (comments).
//
// Phase 1 of S4 (docs/lint.md): every rule only warns and `npm run check` prints a report
// (build/lintReport.mjs) without failing. The fix batches go directory by directory; once a rule is
// clean everywhere it moves to ERRORS and from then on fails lint.
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import js from '@eslint/js';
import stylistic from '@stylistic/eslint-plugin';
import tseslint from 'typescript-eslint';

/** Rules that already fail `npm run lint` and `npm run check`; filled in as the batches clean them up. */
const ERRORS = [
  // promises: a rejection nobody handles, a promise where a value or callback is expected, a throw of a non-Error
  '@typescript-eslint/no-floating-promises',
  '@typescript-eslint/no-misused-promises',
  '@typescript-eslint/await-thenable',
  '@typescript-eslint/only-throw-error',
  '@typescript-eslint/prefer-promise-reject-errors',
  'no-async-promise-executor',
  // the line width, for what dprint cannot wrap (comments)
  '@stylistic/max-len',
  // type assertions and method references: a cast that changes nothing, a method passed on without its `this`
  '@typescript-eslint/no-unnecessary-type-assertion',
  '@typescript-eslint/unbound-method',
  // untyped values: `any` coming in, flowing on, or turned into text without a look at what it is
  '@typescript-eslint/no-explicit-any',
  '@typescript-eslint/no-unsafe-argument',
  '@typescript-eslint/no-unsafe-assignment',
  '@typescript-eslint/no-unsafe-call',
  '@typescript-eslint/no-unsafe-member-access',
  '@typescript-eslint/no-unsafe-return',
  '@typescript-eslint/no-unsafe-enum-comparison',
  '@typescript-eslint/no-unsafe-unary-minus',
  '@typescript-eslint/no-base-to-string',
  '@typescript-eslint/restrict-template-expressions',
  '@typescript-eslint/restrict-plus-operands',
  '@typescript-eslint/no-redundant-type-constituents',
  '@typescript-eslint/no-duplicate-type-constituents',
];

/** The linted roots (package.json's lint, build/lintReport.mjs). */
const ROOTS = ['engine', 'client/src', 'server/src', 'build'];

/** Every file under a root, skipping installed and built folders. */
function walk(dir) {
  return readdirSync(join(import.meta.dirname, dir), { withFileTypes: true }).flatMap((e) => {
    if (e.name === 'node_modules' || e.name.startsWith('dist')) return [];
    const path = `${dir}/${e.name}`;
    return e.isDirectory() ? walk(path) : [path];
  });
}

/**
 * Scripts with a .d.mts beside them: TypeScript takes the declaration and leaves the .mjs out of
 * its project, so these get the project service's default project (build/tsconfig.json) instead.
 */
const declaredScripts = ROOTS.flatMap(walk)
  .filter((f) => f.endsWith('.mjs') && existsSync(join(import.meta.dirname, f.replace(/\.mjs$/, '.d.mts'))));

/** Every rule of these configs at warn, except those in ERRORS. */
function warnOnly(configs) {
  return configs.map((c) => {
    if (!c.rules) return c;
    const rules = {};
    for (const [name, value] of Object.entries(c.rules)) {
      const [level, ...options] = Array.isArray(value) ? value : [value];
      const off = level === 'off' || level === 0;
      rules[name] = off || ERRORS.includes(name) ? value : ['warn', ...options];
    }
    return { ...c, rules };
  });
}

export default tseslint.config(
  { ignores: ['**/node_modules/**', '**/dist*/**', 'client/wechat/**', 'client/ios/**', 'client/public/**'] },
  ...warnOnly([
    { files: ['**/*.{ts,mts,mjs}'], ...js.configs.recommended },
    ...tseslint.configs.recommendedTypeChecked.map((c) => ({ ...c, files: ['**/*.{ts,mts,mjs}'] })),
    {
      files: ['**/*.{ts,mts,mjs}'],
      languageOptions: {
        parserOptions: {
          projectService: {
            // outside every package's tsconfig: the engine's vitest config and the declared scripts
            allowDefaultProject: ['engine/vitest.config.ts', ...declaredScripts],
            defaultProject: 'build/tsconfig.json',
            // the list is exact (no globs), so the cap only has to fit it
            maximumDefaultProjectFileMatchCount_THIS_WILL_SLOW_DOWN_LINTING: Math.max(16, declaredScripts.length + 1),
          },
          tsconfigRootDir: import.meta.dirname,
        },
      },
      plugins: { '@stylistic': stylistic },
      rules: {
        // a promise nobody awaits or catches loses its rejection: mark a deliberate one with `void`
        '@typescript-eslint/no-floating-promises': 'error',
        '@typescript-eslint/no-misused-promises': 'error',
        // dprint wraps code at 140; this catches the comments and lines it cannot break
        '@stylistic/max-len': ['error', {
          code: 140, tabWidth: 2, ignoreUrls: true, ignoreStrings: true, ignoreTemplateLiterals: true, ignoreRegExpLiterals: true,
        }],
        // tsc already reports these (noUnusedLocals, noUnusedParameters)
        '@typescript-eslint/no-unused-vars': 'off',
        // `async` without an await is deliberate here: it implements a Promise-returning interface and
        // turns a synchronous throw (a storage or file read) into a rejection the caller handles;
        // dropping it would change how those calls fail
        '@typescript-eslint/require-await': 'off',
        // a promise wrapper passes on whatever its inner promise rejected with, unchanged
        '@typescript-eslint/prefer-promise-reject-errors': ['error', { allowThrowingUnknown: true }],
      },
    },
    {
      // tests read saves back with JSON.parse and stub with loose objects, and `expect(o.method)` is
      // how a spy is checked: these rules would only ask for casts that check nothing
      files: ['**/*.test.ts'],
      rules: {
        '@typescript-eslint/no-unsafe-assignment': 'off',
        '@typescript-eslint/no-unsafe-member-access': 'off',
        '@typescript-eslint/no-unsafe-call': 'off',
        '@typescript-eslint/no-unsafe-argument': 'off',
        '@typescript-eslint/no-unsafe-return': 'off',
        '@typescript-eslint/unbound-method': 'off',
      },
    },
    {
      // Node scripts in plain JS: their values are untyped, so the no-unsafe family would flag every line
      files: ['**/*.mjs'],
      rules: {
        '@typescript-eslint/no-unsafe-assignment': 'off',
        '@typescript-eslint/no-unsafe-member-access': 'off',
        '@typescript-eslint/no-unsafe-call': 'off',
        '@typescript-eslint/no-unsafe-argument': 'off',
        '@typescript-eslint/no-unsafe-return': 'off',
      },
    },
  ]),
);
