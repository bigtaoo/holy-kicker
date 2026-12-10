# Device test matrix

Which platforms, devices, browsers and orientations to test for which kind of change. Also what
the automated checks already cover, and what only a real device can show. Layout rules are in
CLAUDE.md "Fixed decisions" and `client/src/game/viewport.ts`. The release steps are in
[release.md](release.md).

## The targets

| Host | Devices | Browser / engine | Orientation | Notes |
| --- | --- | --- | --- | --- |
| Web, h.gamestao.com | desktops and laptops | Chrome, Edge, Firefox, Safari | landscape (`RunConfig.wide`) when the window is at least 1.2× wider than tall; squarer windows get the 3:4 portrait frame, zoomed 1.3× | hover steering, keys, mouse drag |
| Web | tablets | Safari (iPadOS reports itself as a Mac), Chrome on Android | on its side: landscape, the UI spread down to a 4:3 frame (2560×1920); upright: portrait | touch; the move hint must not show keys |
| Web | phones | Safari on iOS, Chrome on Android, in-app web views | portrait (9:16, taller phones see more height); on its side the game asks to be turned (`ui/layout/uprightCover.ts`) | touch; `navigator.vibrate` where the browser has it |
| Playgama sandbox (the monk) | the same as web, inside Playgama's iframe | the same | the same | offline: no boards, no events, no kill switch; Bridge storage and ads |
| Playgama catalog (the corgi, frozen) | the same | the same | the same | reaches hk.gamestao.com |
| iOS app (Holy Kicker) | iPhone only (`TARGETED_DEVICE_FAMILY = 1`), iOS 15 and later; an iPad runs it as an iPhone app | WKWebView (Capacitor) | portrait only (`Info.plist`) | AdMob, ATT, StoreKit 2, Game Center, reminders, hot updates |
| CrazyGames, GameDistribution | kept and checked, not live | — | — | smoke covers the CrazyGames dist |
| WeChat mini-game | shelved | WeChat's runtime | portrait | real phone only (docs/wechat-ads.md) |

## What the automation covers

| Check | Where | What it covers | What it misses |
| --- | --- | --- | --- |
| Unit and view tests (`npm run check`, as `npm run coverage`) | every commit, CI `check` | the engine; pure view logic (viewport math, layouts, timing); every save store (`client/src/platform/saveStores.test.ts`); the headless shell, including a phone on its side (`ui/shell/specs/lobby/shellSideways.test.ts`); the layout guard (`ui/layout/layoutGuard.test.ts`) | real rendering, real input, real devices |
| Release switches (`check:releaseswitches`) | `npm run check` | no release bundle reads a dev URL switch | — |
| Smoke (`npm run smoke`, `build/smoke.mjs`) | CI `smoke`, before any deploy (CrazyGames each night, `nightly.yml`); `ota-ios` runs `npm run smoke -- ios` on the bundle it ships | the web, Playgama and iOS dists as they ship (the web one is the dist `deploy-web` uploads), in **headless Chrome** (playwright-core). It plays the first run, gives it up, then walks results → lobby → a second run → the daily challenge → the lobby, then reloads onto a new deploy. It fails on any page or console error, a failed request, a stuck step or a run the server's own checker refuses | Safari/WebKit (the `webkit` row), Firefox, touch, real GPUs and frame pacing, real portal SDKs (they are fakes), ads, sound |
| Layout sweep (`npm run sweep:layout`, `build/layoutSweep.mjs`) | by hand, not in check; the baseline (`build/layout-baseline.json`) may only shrink | every screen's labels at 12 viewports: phones 360×640, 390×844 and 430×932; tablet 768×1024 and 1024×768 on its side; CrazyGames 1100×574 and 722×406; desktops 1280×720, 1366×768 and 1920×1080; short desktops 1920×945 and 1280×575 (docs/layout-sweep.md) | how it looks (colour, motion, legibility at arm's length), the iOS safe areas |
| WebKit (CI job `webkit`, ci.yml; a deploy gate since 2026-12-10) | every push and PR | Playwright's WebKit, Safari's engine: the smoke on the web and iOS dists (`SMOKE_BROWSER=webkit node build/smoke.mjs web ios`, through `build/smokeProxy.mjs`); the engine's golden runs replayed on JavaScriptCore against Node's hashes (`build/goldenWebkit.mjs`); a WebGL context lost and restored mid-run, in Chrome and WebKit: every bake redrawn and read back the same, frames go on, nothing errors (`build/contextLoss.mjs`) | a real iPhone's WKWebView (memory kills, the GPU, iOS-only APIs), the iOS app's bridge |
| iOS compile (`release-ios.yml` → `ios-app.yml`, job `compile`) | pushes to `main` that touch the shell | an unsigned simulator build: Swift and project errors; then the shell's XCTests (`client/ios/Package.swift`, `client/ios/ShellTests`) in a simulator: the key store, the state each service hands the page | StoreKit, Game Center, AdMob and Capacitor themselves (only the pure Swift is tested) |

## What only a real device shows

Nothing in CI can catch these. Test them by hand on the devices named.

| What | Where to test it | Why automation cannot |
| --- | --- | --- |
| Frame pacing and hitches in late waves; the quality governor (`client/src/game/quality.ts`: `saver`, and `slow` / `crawl` under it); low-power mode capping the display at 30 Hz | a mid and a low-end Android phone, an older iPhone, an iPhone in low-power mode | headless Chrome has no real GPU, and a CI runner's frames take seconds |
| Heat and battery: auto quality dropping to saver on a low battery | a phone played for 20 minutes | — |
| Touch: the floating stick, taps on cards, a two-finger touch, the Holy Kick tap and its first-run hint | a phone and a tablet | smoke taps by script |
| Desktop hover steering (`client/src/game/hoverSteer.ts`) and a touch laptop | a desktop with a mouse; a touch-screen laptop (untested) | — |
| Sound: the first tap unlocking audio, the iOS audio session (`ambient`), music crossfades, sound after an ad | iPhone Safari, the iOS app, Android Chrome | headless Chrome plays nothing |
| Vibration (`Platform.vibrate`) | Android Chrome; the iOS app has no haptics in the bridge yet | — |
| Safe areas, the notch and the home bar; the address bar showing and hiding | iPhone Safari, the iOS app, Android Chrome | the sweep uses plain viewports |
| Turning the device: a phone asked to turn back; a tablet switching layout mid-lobby and mid-run | a phone, an iPad | — |
| WebKit-only faults: WebP decoding, lost WebGL contexts, memory kills of the web view | iPhone Safari, the iOS app | CI's `webkit` job runs Safari's engine on a desktop, not a phone's memory or GPU; WebP decoding and context loss are covered there |
| iOS app: AdMob ads (test ads on TestFlight), the ATT prompt on a fresh install, the ad-free purchase (sandbox account), Game Center sign-in and name, reminders (`?notify=fake` only fakes them), the hot update's prompt, download and switch | iPhone with a TestFlight build | needs StoreKit, Game Center and the shell |
| Playgama: Bridge storage across reloads, Bridge ads, pause around ads, the sandbox iframe's CSP | the sandbox in desktop Chrome and on a phone | the SDK in smoke is a fake; each visit counts as a session (play it properly) |
| Cloud save across two real devices (silent sync, Game Center merge) | a phone and a desktop on one save | — |
| WeChat (shelved): `wx.loadFont`, ads, the subpackage | a phone with a trial build | runs only in WeChat |

## What to test for which change

| Change | Minimum before pushing | Then on real devices |
| --- | --- | --- |
| Engine or balance | `npm run check`; the bot numbers the change claims | none, unless it changes the feel |
| A screen's layout or text | `npm run check`; `npm run sweep:layout` (must not grow); built-in browser at a phone size and 1920×1080 | a phone upright, a tablet on its side |
| In-run visuals or effects | `npm run check`; a run at `?direct&wave=N` | a low-end phone for frame rate; an iPhone in Safari |
| Input (stick, hover, keys, the kick) | `npm run check` | a phone, a tablet, a desktop with a mouse |
| Sound | `npm run check` | iPhone Safari (unlock and session), Android |
| Platform adapter (storage, ads, portal hooks) | `npm run check`; `npm run smoke` for that dist | that host for real: the sandbox, TestFlight |
| iOS shell (Swift, `Info.plist`, plugins) | the `compile` job green | TestFlight on an iPhone: ads, purchase, Game Center, ATT, reminders, a hot update onto it |
| Hot update content | CI green on the commit (`ota-ios` requires it) | an iPhone on the live shell: the prompt, Update, the restart |
| Save format | `npm run check` (`platform/saveStores.test.ts`, `meta/saveCorpus.test.ts`) | two devices on one cloud save, the older build reading the newer save |

## Devices at hand

Not recorded in the repo. Add the phones, tablets and browsers the owner actually tests on here,
with their OS versions, so a tester knows which row above each one covers.
