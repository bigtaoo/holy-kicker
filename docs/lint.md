# Lint and format

Two tools watch the code in `engine/`, `client/src`, `server/src` and `build/`:

- **ESLint** (`eslint.config.mjs`): `@eslint/js` recommended plus typescript-eslint's
  `recommendedTypeChecked` (type-aware, through the TypeScript project service), with
  `no-floating-promises`, `no-misused-promises` and a line-width limit (`@stylistic/max-len`, 140
  columns; long strings, template literals, URLs and regexes are exempt). `no-unused-vars` is off: tsc's
  `noUnusedLocals` already catches those. The `.mjs` scripts skip the `no-unsafe-*` rules, which only
  report untyped JavaScript. `build/tsconfig.json` exists only to give ESLint types for `build/*.mjs`
  and the scripts beside a `.d.mts`.
- **dprint** (`dprint.json`, TypeScript plugin): the formatter. Settings follow the code as it is:
  140 columns, 2 spaces, single quotes, semicolons, trailing commas on multi-line lists, `(x) =>`,
  braces on the same line, imports left in their order, hanging indents.

## Scripts

| Script | What it does |
| --- | --- |
| `npm run check:lint` | `build/checkLint.mjs`: ESLint and `dprint check` side by side; fails on any finding or unformatted file |
| `npm run lint` | ESLint alone over the four roots (4 threads); `npx eslint --fix <files>` fixes what it can |
| `npm run format` | `dprint fmt`: formats every file dprint covers (not in the shared checkout while other sessions edit there) |
| `npm run format:check` | `dprint check`: lists the files the formatter would change, and how |
| `npm run check:deadcode` | `build/checkDeadCode.mjs`: knip (`knip.jsonc`); fails on an unused file, export, exported type or dependency |

Every rule on is an error, and the code has none: a finding, or a file dprint would reformat, fails
`npm run check`. It runs `check:lint` at the same time as the release builds (`build/together.mjs`,
which stops it as soon as a build fails). ESLint gets half the cores, at most 4 threads, each with its
own TypeScript program: on 22 cores one thread took 239 s, 4 took 54 s and `--concurrency auto` (11)
52 s; auto once exited 2, cause not kept, and passed on a rerun. `check:lint` also fails when ESLint cannot parse a file, when dprint
crashes, when ESLint lints fewer than 1,000 files (a root or an ignore gone wrong), and on an
`eslint-disable` comment that no longer silences anything (`reportUnusedDisableDirectives: 'error'`, so
`npm run lint` fails on it too).

Before committing, `npx dprint fmt <your files>`, then `npm run lint`. Several sessions share the
`D:\standing` checkout: the whole-tree `npm run format` there would rewrite their uncommitted files.
A rule that is wrong for a line gets an `// eslint-disable-next-line <rule> -- <why>`, not a change to
the config; a rule wrong for the whole code goes off in `eslint.config.mjs` with the reason beside it.

## Phase 1 (2026-12-08): report only

Nothing is fixed or formatted yet: other branches were changing most of the code. Every rule warns
(`warnOnly` in `eslint.config.mjs`). The first report, 1,121 files:

| Directory | Files | Lint | Unformatted files | Lines dprint changes |
| --- | ---: | ---: | ---: | ---: |
| build | 43 | 14 | 25 | 129 |
| client/src (root) | 19 | 16 | 8 | 50 |
| client/src/audio | 11 | 3 | 3 | 15 |
| client/src/dev | 5 | 8 | 3 | 15 |
| client/src/game | 173 | 66 | 70 | 313 |
| client/src/i18n | 60 | 9 | 50 | 463 |
| client/src/meta | 110 | 120 | 71 | 303 |
| client/src/net | 30 | 74 | 15 | 40 |
| client/src/platform | 86 | 121 | 40 | 146 |
| client/src/testkit | 14 | 34 | 9 | 31 |
| client/src/ui | 359 | 496 | 179 | 774 |
| engine | 122 | 65 | 59 | 227 |
| server/src | 89 | 212 | 63 | 488 |
| **total** | **1,121** | **1,238** | **595** | **2,994** |

By rule: max-len 547, require-await 211, no-unnecessary-type-assertion 150, no-unsafe-member-access 104,
unbound-method 66, no-unsafe-assignment 48, no-unsafe-call 35, no-unsafe-argument 14, no-unsafe-return 13,
no-explicit-any 10, restrict-template-expressions 9, no-floating-promises 9, no-unused-expressions 7,
no-misused-promises 3, no-base-to-string 3, a handful of single ones.

## Phase 2, batch 1 (2026-12-08)

Formatted and fixed: `build`, `client/src` net, platform, audio, dev, testkit and the root files, and
`server/src` except the files M4 (the copper sink and its dashboard stats) is changing: `stats`,
`liveStats`, `statCaps`, `replayStats`, `perf`, `dash`, `players`, `store`, `mongoStore`,
`storeContract`, `storeParity` and `routes` (which serves `/v1/stats` and `/dash`). `server/src/protocol.ts`
waited too (formatted it was 510 lines) until batch 2 split it. The format commits are listed in
`.git-blame-ignore-revs`. After the batch, 1,122 files:

| Directory | Files | Lint | Unformatted files | Lines dprint changes |
| --- | ---: | ---: | ---: | ---: |
| build | 44 | 0 | 0 | 0 |
| client/src (root) | 19 | 0 | 0 | 0 |
| client/src/audio | 11 | 0 | 0 | 0 |
| client/src/dev | 5 | 0 | 0 | 0 |
| client/src/game | 173 | 64 | 70 | 313 |
| client/src/i18n | 60 | 7 | 50 | 463 |
| client/src/meta | 110 | 101 | 71 | 303 |
| client/src/net | 30 | 0 | 0 | 0 |
| client/src/platform | 86 | 0 | 0 | 0 |
| client/src/testkit | 14 | 0 | 0 | 0 |
| client/src/ui | 359 | 345 | 179 | 774 |
| engine | 122 | 65 | 59 | 227 |
| server/src | 89 | 64 | 18 | 201 |
| **total** | **1,122** | **646** | **447** | **2,281** |

By rule: max-len 453, no-unnecessary-type-assertion 121, unbound-method 37, no-unsafe-assignment 10,
no-explicit-any 10, no-unused-expressions 3, a handful of single ones. (The first table's 1,238 also
counted the rules switched off below.)

Rule changes made on the way (each a judgement, not a mechanical fix):

- `require-await` is off (211 findings). An `async` function without an `await` here implements a
  Promise-returning interface, and `async` turns a synchronous throw (a storage or file read) into a
  rejection the caller handles; removing it would change how those calls fail.
- Tests (`*.test.ts`) skip the `no-unsafe-*` rules and `unbound-method`: they read saves back with
  `JSON.parse`, stub with loose objects and check spies with `expect(o.method)`, where the rules only ask
  for casts that check nothing.
- `prefer-promise-reject-errors` allows rejecting with `unknown`: a promise wrapper passes on whatever
  its inner promise rejected with.
- Disabled in place, with the reason beside each: `no-base-to-string` where an unknown thrown value is
  reported as it prints (`net/anomaly.ts`, `platform/wechat/bootReport.ts`, `audio/samples.ts`),
  `no-this-alias` for the fake event's walk up its parents (`testkit/fakeBrowser.ts`) and
  `no-implied-eval` for the panel code `build/layoutSweep.mjs` runs in the page.

The one finding that was a bug, `server/src/app.ts`'s gzip check holding two literal backspace bytes
where `\b` was meant (`no-control-regex`), is fixed in a commit of its own: until then the server never
compressed a reply, so gzip went live in production only with that fix.

`no-floating-promises` now has no finding anywhere and can move to `ERRORS`; it waits until the open
engine, in-run and economy branches have merged, so none of them turns red on merging.

## Phase 2, batch 2 (2026-12-08)

The gzip fix above, then `server/src/protocol.ts` split by subject in a pure move: `protocol.ts` keeps
the hosts, `LIMITS` and `ReplayWire` and re-exports the rest, so `@hk/protocol` exports the same names
and no importer changed. The new modules are `eventWire.ts` (the analytics events and batches),
`perfWire.ts` (frame-rate snapshots and anomalies), `boardWire.ts` (run posts, boards, names and the
dice) and `reportWire.ts` (problem reports and run replays). After that they were formatted, and
`server/src` (93 files) is down to 52 lint findings, 17 unformatted files and 198 lines dprint
would change, all in the files M4 holds.

## Phase 2, batches 3 to 6 (2026-12-09)

Batch 3 formatted and fixed the `server/src` files M4 had held, batch 4 `client/src/meta`, batch 5
`client/src/i18n` and batch 6 `client/src/ui` (in two halves, 6a and 6b), each as a format commit
(in `.git-blame-ignore-revs`) and then a fix commit. Left for the last batch, after the monk mechanics
branch (E5) lands: `client/src/game`, `engine`, and the 15 ui files E5 changes (`hud/` RunHud, hudKick,
kickHint, tutorialHint; `panels/` controlsPanel, monkPanel, settingsPanel; `shell/` Shell, runFlow,
runWatch, shellLobby, shellOptions.test, shellPadRun.test) plus `lobby/lobbySettings.ts`, whose last
finding is fixed in `settingsPanel.ts`. After batch 6, 1,167 files:

| Directory | Files | Lint | Unformatted files | Lines dprint changes |
| --- | ---: | ---: | ---: | ---: |
| build | 44 | 0 | 2 | 4 |
| client/src (root, audio, dev, net, platform, testkit) | 165 | 0 | 0 | 0 |
| client/src/game | 186 | 76 | 80 | 356 |
| client/src/i18n | 60 | 0 | 0 | 0 |
| client/src/meta | 112 | 0 | 0 | 0 |
| client/src/ui | 362 | 42 | 12 | 128 |
| engine | 144 | 79 | 72 | 267 |
| server/src | 94 | 0 | 0 | 0 |
| **total** | **1,167** | **197** | **166** | **755** |

(`build`'s two files, `balance.mjs` and `layoutSweep.mjs`, came in unformatted with later merges.)

The per-language string tables (`client/src/i18n/{,monk/,corgi/}<locale>.ts`) are excluded from dprint
in `dprint.json`: they are data, one key and its string to a line, and wrapping a long string onto a
line of its own would only push every table past 500 lines. ESLint still checks them.

Most fixes were mechanical: needless type assertions dropped with ESLint's fix for that one rule,
comments over 140 columns rewrapped (dprint does not wrap comments), action interfaces' methods
declared as function properties (`close: () => void`) so passing `a.close` as a callback satisfies
`unbound-method`, and test mocks typed with the real signatures (`Parameters<typeof pausePanel>`)
instead of `any`.

## Phase 2, batches 7 and 8 (2026-12-09)

Once the monk mechanics branch (E5, engine 62) had merged, batch 7 formatted and fixed `engine` (7a)
and `client/src/game` (7b), and batch 8 the 15 ui files E5 had changed, `lobby/lobbySettings.ts` and
the two `build` scripts, again a format commit (in `.git-blame-ignore-revs`) and then a fix commit
each. Formatting pushed five files past 500 lines, split in pure moves:

- `engine/relics.ts` takes the relics out of `content.ts` and `engine/shots.ts` the spells' shot types
  out of `state.ts` (both re-exported, so no importer changed);
- `client/src/game/Game.ts` lays the map with `stageArt.ts`'s `layStage`, and its dev readout moved
  to `devReadout.ts`;
- `ui/shell/run/runFlow.ts` hands the ends of the challenge, trial and arena runs to `runEnds.ts`;
- `ui/shell/Shell.ts` builds a replay's run view in `replayRun.ts` (part of the run's chunk,
  `runKit.ts`) and puts the save's control choices in force with `ui/layout/prefsInForce.ts`.

`engine/math/trigTable.ts` joined the dprint excludes: it is a table copied from daydayup's generator, and formatting it
put one value to a line, 57 lines to over 600. `server/src/oldEngines.test.ts`, which came in unformatted with
E5, got a format commit of its own.

The one behaviour-shaped fix: `Shell.withArt` now returns what its callback returns, so the async
callback that opens a replay is awaited instead of floating (`no-misused-promises`).

After batch 8 every one of the 1,178 linted files is clean of every rule and formatted:

| Directory | Files | Lint | Unformatted files |
| --- | ---: | ---: | ---: |
| build | 44 | 0 | 0 |
| client/src (root, audio, dev, net, platform, testkit) | 165 | 0 | 0 |
| client/src/game | 187 | 0 | 0 |
| client/src/i18n | 60 | 0 | 0 |
| client/src/meta | 112 | 0 | 0 |
| client/src/ui | 367 | 0 | 0 |
| engine | 149 | 0 | 0 |
| server/src | 94 | 0 | 0 |
| **total** | **1,178** | **0** | **0** |

`no-floating-promises` is the first rule in `ERRORS`: a promise nobody awaits, catches or marks with
`void` now fails `npm run lint` and the report in `npm run check`.

## Phase 3 (2026-12-09): every rule an error, check fails on lint

With no finding of any rule anywhere, the rules moved into `ERRORS` in four commits (the promise
rules; `max-len`, `no-unnecessary-type-assertion` and `unbound-method`; the untyped-value rules:
`no-explicit-any`, the `no-unsafe-*` family, `restrict-template-expressions`, `no-base-to-string` and
the rest; then the recommended correctness rules), after which `ERRORS` and `warnOnly` went: each of
the 91 rules on runs at the level its config gives, an error. The report (`build/lintReport.mjs`) gave
way to `build/checkLint.mjs`, which fails on any finding and on any unformatted file.

## Why dprint and 140 columns

Measured on the code before any formatting (1,114 files, 137,810 lines): semicolons and single quotes
almost everywhere, 2 spaces, multi-line trailing commas 3:1, `(x) =>` 14:1. Line widths: median 35,
p90 94, p99 145; 1,642 lines over 140, 3,777 over 120, 8,723 over 100. The code is dense: many short
statements share a line and long calls wrap with a hanging indent.

Lines the first format would rewrite (deletions in the diff; files touched):

| Formatter | 100 | 120 | 130 | 140 |
| --- | ---: | ---: | ---: | ---: |
| Prettier | 8,777 (928) | 5,990 (804) | 5,113 (737) | 4,510 (683) |
| dprint, hanging indents | | 4,661 (766) | | 2,998 (595) |
| dprint, no hanging | | 4,763 | | 3,134 |

Prettier puts every argument on its own line once a call wraps, so it adds four times the lines
dprint does (+18,365 against +8,679 at 140). dprint at 140 keeps the diff smallest; 140 is also where
`max-len` sits, so formatter and linter agree.

## Fixing, one batch at a time (how S4 went)

A batch is one directory from the table (a `client/src/<dir>`, `server/src`, `build`, `engine`), done
in one commit when no open branch is changing it:

1. `npx dprint fmt <dir>` and commit that alone ("Format <dir>"), so blame can skip it
   (add the commit to `.git-blame-ignore-revs`). Watch `check:filelength`: formatting can push a file
   over 500 lines.
2. Fix the ESLint findings in `<dir>` (`npx eslint <dir>`), by hand; behaviour stays the same.
3. `npm run check`, merge.

Order, smallest and least contended first: `build` → `client/src` audio, dev, testkit and the root
files → `net` → `server/src` → `platform` → `meta` → `i18n` (every feature adds strings: pick a quiet
hour) → `game` and `ui` (after the in-run visual and monk branches land) → `engine` last, on a Monday,
since engine changes ship only then.

When every directory was clean of a rule, the rule moved into `ERRORS`; once all were there, every
rule became an error and `check` started failing on findings and formatting (Phase 3).

## Dead code (2026-12-10)

`npm run check` also runs `check:deadcode` beside the builds and lint: knip (`knip.jsonc`) over the
root's `build/` and `tools/` scripts, `client/` and `server/` (the engine keeps its own rules). Its
entries are every host's `main*.ts`, the dev modules in `src/dev/`, the Vite and Capacitor configs,
the server's `index.ts` and the test files (knip's Vitest plugin). It fails on a file nothing reaches,
an export or exported type that no other file imports (a test's import counts), a dependency nothing
uses or an import of an unlisted one; about 90 s. The first pass (R4) dropped `export` from 94 values
and 36 types only their own file used and deleted the 6 that nothing used at all.

To fix a finding: delete what is dead, or drop the `export` of what only its own file uses. Something
used where knip cannot see it (a page's import through Vite, a binary on the PATH, a plugin loaded by
path) goes into `knip.jsonc`'s ignores with a comment why. A worktree whose `node_modules` predate
knip skips the step with a note (`npm install`); CI never skips it.
