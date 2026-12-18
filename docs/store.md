# Store listing

Text and image plan first written for the CrazyGames submission (and later WeChat). CrazyGames
turned both games down (the monk after its Basic Launch, the corgi on 2026-10-27 and 11-03) and WeChat is
shelved, so the CrazyGames sections below are a record; the texts live on in the App Store and
Playgama listings. English is the source; the Chinese column was for the WeChat listing and the
CrazyGames zh page.

## CrazyGames fields

| Field | Value |
|---|---|
| Title | Holy Kicker (zh: 蹴鞠僧) |
| Category | Action (secondary: Casual) |
| Tags | survival, roguelite, bullet heaven, monster, one hand, upgrade, mobile, idle |
| Orientation | Portrait on phones; desktop and tablets held sideways play in landscape, 16:10 to 16:9 (only a phone on its side is asked to turn) |
| Devices | Desktop and mobile |
| Multiplayer | No |
| Languages | English, Simplified Chinese, German, French, Spanish, Italian, Portuguese, Polish, Russian, Japanese, Korean, Indonesian, Thai, Turkish, Vietnamese (15; the WeChat build only en and zh) |

### Short description (one line)

- en: Kick your way through a horde of ghosts as a kung-fu monk with a magic ball.
- zh: 一个和尚、一颗蹴鞠，踢穿成群结队的妖魔鬼怪。

### About the game

**en**

> Holy Kicker is a one-thumb horde survivor. A cheerful monk kicks a magic cuju ball through
> a land overrun by ghosts. There is no attack button: every attack is automatic, and you only
> steer, with one finger, the keys or just the mouse.
>
> Every level up you pick one of three upgrades: Buddha Palm, Vajra Bolt, Flying Cymbals and
> more. Max a spell and pair it with the right passive to evolve it into something much
> bigger. Survive 50 waves, elite monsters and two bosses to clear a chapter.
>
> **Features**
> - 20 chapters across five lands, from the Ruined Temple to Demon Peak, where the last enemy is yourself
> - 14 spells, 5 relics and 11 passives, 19 evolutions and six synergies
> - 3 monks who each play their own way
> - A dozen kinds of ghosts, 4 elites and 6 bosses; an elite every five waves
> - Three stars and a hard mode in every chapter
> - Daily and weekly challenges with leaderboards, daily tasks, achievements and a codex
> - Between runs: merge gear, train your monk, send him on patrol
> - 15 languages; plays offline

**zh**

> 《蹴鞠僧》是一款单手操作的割草肉鸽游戏。一个乐呵呵的小和尚踢着蹴鞠，闯进妖魔横行的
> 山野。没有攻击键，攻击全是自动的，你只管走位：一根手指、方向键，或者直接移动鼠标。
>
> 每次升级三选一：如来掌、金刚雷、飞钹……把法术升满，再配上对应的心法，就能进化成更强的形态。
> 撑过 50 波怪、精英和两个 Boss，才算打通一章。
>
> **特色**
> - 20 章，五片地界，从荒寺一路打到魔窟，最后的敌人是你自己
> - 11 种法术、5 件法器、8 种心法，16 种进化
> - 3 位武僧，各有各的打法
> - 十几种妖怪、4 种精英、6 个 Boss，每 5 波一只精英
> - 每章三星评级，另有困难模式
> - 每日、每周挑战和排行榜，每日任务、成就、图鉴
> - 局外合成装备、修炼武僧、派他去巡山
> - 15 种语言，支持离线游玩

### Controls

| | en | zh |
|---|---|---|
| Mobile | Drag anywhere on the screen to move. Attacks are automatic. | 按住屏幕任意处拖动来移动，攻击自动释放。 |
| Desktop | WASD or the arrow keys to move, or just move the mouse and the hero follows it. Attacks are automatic. | WASD 或方向键移动，也可以直接移动鼠标让主角跟着走，攻击自动释放。 |

## Images

CrazyGames asks for three covers; no text other than the game logo, nothing small, readable at
thumbnail size.

| Image | Size | Composition |
|---|---|---|
| Landscape cover | 1920×1080 | The laughing monk on the left, the cuju ball bursting with a white-gold star into a packed horde of teal and purple ghosts that fills the right half up to the temple; logo top right |
| Portrait cover | 800×1200 | The same scene stacked: ball and horde on top, the monk in front at the bottom; no logo |
| Square cover | 800×800 | The same scene, the monk bottom left; no logo |
| Preview video, landscape | 1920×1080 (16:9), 15–20 s, ≤50 MB | Required. The cover still, then a mid-run fight (see "Video") |
| Preview video, portrait | 1080×1620 (2:3), 15–20 s, ≤50 MB | Required. The same, at the portrait cover's shape |

The covers show the monk against a whole horde: the first painted covers (a monk facing a boss)
read as a duel, and on 2026-10-14 Holy Kicker's click-through on the portal was half of a game
launched the same day with the same exposure. A collage of the game's own sprites followed
(`tools/cover_horde_ref.py`), but at thumbnail size it was grey-blue noise around a small monk;
since 2026-10-16 the covers are painted again (`art/store/README.md`), the horde big and bright,
few kinds, so it reads at thumbnail size. Only the landscape cover, shown big on the game page,
carries the logo: on the small grid thumbnails it would be unreadable and cover the horde, and the
portal prints the title beside them.

The monk's second Playgama app (2026-12-14, `docs/release.md`) carries new covers,
`art/store/playgama/cover_{landscape,portrait,square}.png`: the painted key art with its smiling
round blobs swapped for the game's own red-eyed ghosts (the wuchang, umbrella, water, lantern, masked
and tongue ghosts, the gong demon, the shadow dog), so the cover promises the monsters the game
shows; sources `art/store/cover_horde2_*.png`, made as `art/store/README.md` says. The form also has
a trailer, `trailer_en_landscape.mp4` (18 s of a chapter-2 horde at wave 30 with kick chains up to
x12, cut by `python tools/zoom_trailer.py` from a `tools/record_video.mjs` take, zoomed 1.35x so the
monk, the mobs and the numbers read at card size, HUD cropped), and four screenshots (`shot_*.png`:
the horde, a zoomed kick, the level-up cards, a boss). The trailer reaches the catalog only with a
submit a moderator publishes.

The corgi's first Playgama covers (`art/reskin/corgi/store/playgama_*.png`) were mascot posters,
a big corgi face and no gameplay. Since 2026-10-26 ~07:57 UTC its Playgama app carries
`draft_{landscape,portrait,square}.png` instead: a high top-down view with the corgi in the middle
(about 40 % of the short side) and a ring of red-eyed bugs closing in, bolts fanning out to the
front rank, bursts, gems and damage numbers. They are a sprite collage again
(`tools/cover_corgi_horde.py`), but brighter and with fewer kinds of bugs than the monk's grey
one; only the landscape was repainted by `tools/edit_image.sh`, because repainting the others
thinned the ring and lost the gems. `tools/cover_corgi_bust.py` makes the unused variant B, the
mobile-ad layout with a small battle and a big corgi bust in a corner. `draft_compare.png` puts all
three sets side by side at full and grid-tile size. The sandbox has no cover A/B test, so the
only comparison is the traffic before and after the swap.

## Video

CrazyGames' rules ([game covers](https://docs.crazygames.com/requirements/game-covers/), checked
2026-10-07): both a 16:9 and a 2:3 video, 15–20 s (longer is cut at 20 s), at most 50 MB; **the
static cover as the opening frame**; no sound; no black screen or logo transition, no black bars,
no mouse pointer, no "Play now" or other promotional text, no app or social icons; no fast-forward
(the portal speeds the video up a little itself).

They are recorded from the game's own canvas, so there is no pointer, browser frame or sound:

1. `npm run dev`, then for each shape
   `node tools/record_video.mjs landscape --from 35 --seconds 40` (and `portrait`). It opens
   the system Chrome in a window of its own and loads
   `?direct&autoplay&record=40&shape=landscape&from=35&chapter=1&seed=7&quality=high`: the canvas
   is drawn at the video's exact size (`shape`: `landscape` 1920×1080, `portrait` 1080×1620,
   `phone` 1080×1920), the balance bot plays, rushes at 6x to wave `from` taking its cards at
   once (so the hero has a real build), then plays at normal speed while 40 s are recorded. The
   file lands in `art/store/video/raw/` (not committed). Keep the window visible: a hidden page
   stops drawing, which is why this is not done in the in-app browser.
2. Pick the best 19 s and cut: `python tools/store_video.py landscape <raw.mp4> <start s>`
   writes `art/store/video/en_landscape.mp4`: 1 s of the cover drawn at the video's size by
   `cover_final.py`, a hard cut to the fight, H.264 CRF 23, 60 fps, no audio track, faststart.

A landscape take plays a real landscape run (`RunConfig.wide`, about 2130×1200 world units, the
HUD in the corners), so the boss bar no longer crosses the hero and either video can show a boss
wave. The monk's `en_landscape.mp4` was recorded before that, with the recorder widening the old
3:4 view to 16:9; re-record it the same way before it is uploaded again. The bot can fall during
the rush (the runs are not repeatable frame for frame); the script then fails the take, and
another `--seed` usually gets through. Don't edit client code while a take records: Vite reloads
the page.
### Corgi Commando

`node tools/record_video.mjs <shape> --theme corgi …` records from the corgi's dev server
(`npm run dev:new`, port 5184) into `art/reskin/corgi/store/video/raw/`, and
`python tools/store_video.py <shape> <raw.mp4> <start s> en corgi` cuts
`art/reskin/corgi/store/video/en_{landscape,portrait}.mp4` with the corgi's draft cover
(`draft_{shape}.png`, no logo: the corgi has none) as the opening second. The 2026-10-27 takes:
landscape chapter 1 from wave 24 (seed 7, an elite at wave 25), portrait from wave 18 (seed 7,
cut from 18 s, the Twin Ram Beetles mid-boss arriving near the end). `python
tools/cover_corgi_final.py` cuts the same drafts to CrazyGames' three cover sizes in
`art/reskin/corgi/store/final/en_*.png`. The drafts carry damage numbers; if CrazyGames reads
them as text on a cover, redraw them without (`cover_corgi_horde.py`).

The covers and videos are uploaded through the portal's own file pickers (funny found a scripted
file drop rejected with `UploadType is not properly set`); the Chrome extension's `file_upload`
into those pickers works, one file of at most 10 MB per call, so the corgi's 20 MB videos went up
re-encoded at 3.6 Mbit/s with no audio track (`ffmpeg -b:v 3600k -maxrate 4000k -an -movflags +faststart`).

## Title and logo

- Chinese title: **蹴鞠僧** (decided 2026-10-04); used for the WeChat listing and the zh page.
- **Logo**: decided; the lettered "Holy Kicker" and 蹴鞠僧 in the sticker style (thick dark
  outline, flat saffron and gold, one hard shadow), set from SIL OFL fonts so the shipped logo
  needs no font licence.

## CrazyGames QA (2026-10-05)

The `npm run build:crazygames` bundle was checked against docs.crazygames.com (technical,
gameplay, ads, quality and SDK game-module pages). It was served from a sub-path
(`/games/holy-kicker/`) with the real SDK, which was 3.8.0 in its `local` environment.

| Requirement | Result |
|---|---|
| ≤250 MB, ≤1,500 files, relative paths only | 7.8 MB in 120 files; nothing absolute in the bundle; loads from a sub-path |
| ≤50 MB initial download (≤20 MB for the mobile homepage); ≤20 s to gameplay | The whole bundle is 7.8 MB; locally the first run starts about 0.5 s after the page opens (audio and chapters 2–5 load later) |
| New users land in gameplay | The first launch goes straight into chapter 1, with the move hint |
| loadingStart / loadingStop / gameplayStart / gameplayStop | All sent; pause, death, revive and results bracket play, and each change is sent once (`platform/brackets.ts`) |
| happytime used sparingly | Only on a first chapter clear (a boss kill) |
| Midgame ads only at breaks, never after the first run | Only when leaving results for the lobby or the next chapter (`results_lobby`, `results_next`) and when leaving a challenge's results (`challenge_next`); never on Play again, never after the first run, at most one per 3 minutes of play (`ads.interstitialMinutes`, `platform/adPacing.ts`) |
| Mute during an ad, from when it starts until it ends; pause the game | Muted on `adStarted`; ads only play outside a run |
| Rewarded: video icon, skip option the same size and colour, reward confirmed, none on `adError` | Double copper and revive both follow this; the copper line shows the doubled total |
| Adblock: no penalty, no inert buttons | Rewarded offers are hidden when `hasAdblock` is true |
| Basic Launch (the first submission) allows no ads | `prefetchAd` throws `adsDisabledBasicLaunch` there, so the lobby banner and break ads are left out and rewarded offers pay at once with no ad (the iOS ad-free card's wrapper, tracked as `free`), so Basic Launch players get the game as designed; the same bundle plays the ads once the game moves to Full Launch |
| Portal `muteAudio` takes priority | Holds every sound while set (`?muteAudio=true` checked) |
| English, SDK locale first | All 15 languages, English the source; the SDK locale is read before the browser's |
| Legible from 800×450 to 1920×1080; desktop landscape | Landscape play area, HUD in the corners, lobby spread across the width; the layout sweep checks 722×406 to 1920×1080 |
| No custom fullscreen button, no Escape, AZERTY-safe keys | None; movement reads physical key codes, so ZQSD works on AZERTY |
| No page scroll or selection, safe areas | Arrow keys are cancelled; `user-select` and `touch-action` are set in `index.html`; safe-area insets are respected |
| External links only in a new tab; a privacy notice for data beyond the SDK | The only link is the privacy policy (settings and the consent card), opened in a new tab; see "Privacy" below |
| Username shown, no login screen | The lobby header shows the SDK username; a guest on a page with accounts sees "Guest" and no leaderboard |

### Corgi Commando submission (2026-11-02)

CrazyGames turned the corgi down on 2026-10-27 as too close to a game already on the portal (the
monk); once the monk was removed it went in again as a new game, Basic, Action, tags Horde
Survival, Top-Down, Dog, Alien, Survival, with the App Store text above (Game Center and ads
lines dropped). The portal takes a folder, not a zip: `client/dist-crazygames-new/` (180 files,
9.4 MB). The QA step's "first gameplay start" turns Yes only after clicking into the preview,
since a desktop first run waits for a click. Its load time (12.7 s that day) is one preview in
the developer's browser, not what players see: the monk's CrazyGames players reached the first
screen in under 2–3 s (median beacon bucket, 10-14..10-17), and the corgi's first screen needs
1.27 MB (1.5 s unthrottled, 3.7 s at 5 Mbit/s). On the Details page, re-check description and
controls before saving: a layout shift after picking options clears them.

## Privacy

The game sends its own analytics, leaderboard runs (with the CrazyGames username) and problem
reports to hk.gamestao.com (server/README.md), so CrazyGames asks for a privacy notice. The policy
is served by the backend at https://hk.gamestao.com/privacy (`?lang=zh` for Chinese;
`server/src/privacy.{en,zh}.html`). The consent covers the statistics only; the rules are in
`client/src/meta/privacy.ts`, with as few taps as the law allows:

| Where | What the player sees | What is sent |
|---|---|---|
| EEA, UK, Switzerland (the portal's `countryCode`, else a `Europe/*` time zone) | Nothing during the first run; then a card at the foot of the lobby: Allow / No thanks / Privacy. It blocks nothing and stays until answered | No events until Allow: they wait on the device. No thanks drops them |
| Everywhere else | A toast over the first run, once (no tap): data is sent, turn it off in Settings | Everything, until switched off |

The leaderboards are part of the game the player plays (GDPR Art. 6(1)(b)), not its statistics: runs
and the board name go out whatever the consent says, unless the player turns the boards off
(Settings → Account & data → Leaderboards, on by default; `settings.boards`). A run the server has
not answered (offline, an adblocker) waits in the page's `hk.boardOutbox` and goes again every
minute and when a board opens (`net/boardOutbox.ts`). The results say why a run got no place (boards
off, waiting to be sent, could not be checked, a portal guest), and the board panel's foot why the
player's own row is missing (`board.pending` / `refused` / `queued` / `off`; the server marks a run
its re-simulation refused, `BoardReply.own`).

Settings → Account & data has the sharing switch, the leaderboards switch, the policy link and the
install's play ID (what a deletion request names; tapping it copies it where the host has a
clipboard, with a toast). A problem report is sent only when the player asks, so it always goes.
Offline builds and WeChat (no backend yet) show none of this.

Still to check on the portal itself: upload the zip to the developer portal's QA preview, then
watch a real ad fill, a signed-in save carry over between devices, and the leaderboard button
hidden for a guest (read from the SDK's `user.isUserAccountAvailable`).

## GameDistribution: Corgi Commando (denied)

Game 79693 on developer.gamedistribution.com, submitted for review 2026-10-29 as version 1.0 and
denied on 2026-11-03 with GD's form letter: it "does not fit with our catalog" (GD is B2B; its
publishers pick games for their sites). It names no fault in the build. GD reconsiders a game
only with proof that it performs elsewhere: statistics sent through its Customer Support page, or
an App Store / Play Store link with good numbers added on a new submission. The host and build
stay in the repo for such a resubmission (for instance once the iOS app has a track record).

Had it gone live it could only have been hidden, not withdrawn. The listing reuses the corgi's CrazyGames texts in English, cut to GD's limits (description at most 500
characters, at most 5 tags) and without boards or cloud saves; genre Shooter, 1280x720, both
desktop and mobile, portrait preferred, No Blood and HTTPS Ready ticked. The five JPG thumbnails
(512x384, 512x512, 200x120, 1280x720, 1280x550) are cut from the corgi's draft covers by
`python tools/cover_corgi_gd.py` into `art/reskin/corgi/store/gamedistribution/`.

Upload: `npm run build:gamedistribution:new`, then zip `client/dist-gamedistribution-new` with
Python's zipfile, `index.html` at the root. GD counts the SDK as done only after an ad is watched
to its end in the upload page's test iframe: run `gdsdk.openConsole()` once on the revision URL
(it stores the debug flags for that origin), reopen the iframe, scroll it to the debug bar and
press Interstitial, then Rewarded (which ticks "Rewarded Ads"). Should review ask for an ad on
Play, the GD build gets a pre-roll of its own; until then it keeps the shared pacing.

## Newgrounds (dropped)

Published 2026-10-18 as portal/view/1057321 and un-published by staff a day later with no message
(the submission agreement bans games "generated via an AI prompt"; the sibling game funny went the
same way). Little traffic and the wrong audience, so the Newgrounds build was removed; its 15
installs stay in the backend's data, counted under all hosts.

## App Store (iOS)

The listing for the iPhone app (`docs/ios.md`), entered in App Store Connect 2026-10-09. en-US is
the primary language; zh-Hans is the second localisation (mainland China is not a storefront).
Since 1.1 the page speaks every language the game does (see "Languages" below).

| Field | en-US | zh-Hans |
|---|---|---|
| Name (30) | HolyKicker (the record's; "Holy Kicker" was taken) | 蹴鞠僧 |
| Subtitle (30) | Kung-fu monk vs ghost hordes | 单手割草，踢穿妖魔大军 |
| Keywords (100) | roguelite,survivor,bullet heaven,shaolin,kick,demon,survival,martial arts,offline,one hand,rpg | 割草,肉鸽,幸存者,弹幕,和尚,武僧,功夫,少林,妖怪,僵尸,单机,离线,单手,动作,休闲,蹴鞠,圣踢,踢 |
| Promotional text (170) | New in 1.1: the Holy Kick! Boot a ghost into the horde and watch it bowl them all down. Pick your upgrades, evolve your spells and survive 50 waves. | 1.1 新增圣踢：一脚把妖怪踢进怪群，撞倒一大片！三选一升级、进化法术，撑过 50 波！ |

The keywords and promotional text changed for 1.1 (2026-12-15): "idle" (the game is not one)
gave way to "kick", and both promotional texts announce the Holy Kick. Before that they read "One
thumb, one monk, one magic ball, and a whole land of ghosts. ..." and "一根手指、一个和尚、一颗蹴鞠，对上满山的妖魔鬼怪。..."
(promotional text can change at any time without a review; put the evergreen line back once 1.1
is old news).

Shared: Support URL and Marketing URL `https://gamestao.com/` (support@gamestao.com is on it),
privacy policy `https://hk.gamestao.com/privacy`, copyright `2026 Tao Wang`, category Games →
Action and Casual, free, every storefront but mainland China.

### Description

**en**

> Holy Kicker is a one-thumb horde survivor. A cheerful monk kicks a magic cuju ball through a
> land overrun by ghosts, and every attack is automatic: you only steer.
>
> • Every level up, pick one of three upgrades: Buddha Palm, Vajra Bolt, Flying Cymbals and more.
>   Reroll, ban or skip the cards you don't want.
> • Max a spell and pair it with the right passive to evolve it into something much bigger.
> • The Holy Kick: boot a ghost so hard it bowls through the horde behind it. Each monk kicks his
>   own way.
> • Survive 50 waves, elite monsters and two bosses to clear a chapter. Wandering merchants, blood
>   altars and curse steles make every run different.
> • Between runs, merge the gear you find, train your monk and unlock relics: a staff, a wooden
>   fish, prayer beads and an alms bowl, each of which changes how you play.
> • 20 chapters across five lands lead from a ruined temple to Demon Peak, where the last enemy
>   is yourself. Three stars and a hard mode in every chapter.
> • An endless Arena, daily and weekly challenges, daily tasks, a merit book, achievements and a
>   codex to fill.
> • Plays offline, with no account and no sign-up. Climb each chapter's leaderboard under your
>   Game Center nickname.
>
> Ads are optional videos for bonuses, plus a short break between runs. The one-time Ad-free card
> pays every ad reward at once and removes all ads; the daily limits stay the same.

**zh**

> 《蹴鞠僧》是一款单手操作的割草肉鸽游戏。一个乐呵呵的小和尚踢着蹴鞠，闯进妖魔横行的山野。
> 攻击全是自动的，你只管走位。
>
> • 每次升级三选一：如来掌、金刚雷、飞钹……不想要的卡可以重抽、禁用或跳过。
> • 把法术升满，再配上对应的心法，就能进化成更强的形态。
> • 圣踢：一脚把妖怪踢飞，撞穿身后一整列怪群。每个和尚踢法不同。
> • 撑过 50 波怪、精英和两个 Boss，才算打通一章。云游商人、血祭坛、诅咒碑让每一局都不一样。
> • 局外合成装备、修炼武僧、解锁新法器：禅杖、木鱼、念珠、钵盂，每件都会改变打法。
> • 20 章、五片地界，从荒寺一路打到魔窟，最后的敌人是你自己。每章三星评级，另有困难模式。
> • 无尽竞技场，每日、每周挑战，每日任务、功德簿、成就，还有图鉴等你收集。
> • 支持离线游玩，无需账号和注册。用 Game Center 昵称冲击每一章的排行榜。
>
> 广告都是可选的奖励视频，另有两局之间的短广告。一次性购买的去广告卡让所有广告奖励直接到账、
> 不再播放任何广告；每日次数上限不变。

### What's New in 1.1 (2026-12)

**en**

> The biggest update yet.
>
> • The Holy Kick: kick a ghost so hard it bowls through the horde behind it. Each monk kicks his
>   own way and has a card only he is dealt.
> • Arena: an endless fight inside walls, with its own leaderboard, open after your first chapter.
> • New ghosts on every map, bosses that learn new moves, four night bosses, and from chapter 6
>   every land plays by a rule of its own.
> • Every run is different: a wandering merchant, blood altars, curse steles and elites with new powers. Reroll, ban
>   or skip upgrade cards, and see what your build did after each run.
> • New cards and synergies, techniques, relic forms and inscriptions to grow your monk.
> • Daily tasks, a merit book, robe dyes and a seasonal trial.
> • A fresh look for every screen, and new players start fighting the moment the game opens.

**zh**

> 史上最大的一次更新。
>
> • 圣踢：一脚把妖怪踢飞，撞穿身后一整列怪群。每个和尚踢法不同，还有只属于自己的卡。
> • 竞技场：围墙里的无尽之战，独立排行榜，通关第一章后开放。
> • 每张地图都有新妖怪，Boss 学会新招，四个夜间 Boss，第 6 章起每片地界都有自己的规则。
> • 每局都不一样：云游商人、血祭坛、诅咒碑和带新能力的精英。升级卡可以重抽、禁用或跳过，每局结束看构筑效果。
> • 新卡牌与羁绊，功法、法器形态和铭文让和尚越练越强。
> • 每日任务、功德簿、袈裟染色和赛季试炼。
> • 所有界面焕然一新；新玩家一打开游戏就直接开打。

### Review notes

> No account or sign-in is needed. The first launch goes straight into a short first run of
> chapter 1: drag anywhere to move, attacks are automatic. When the run ends (or Pause → Give up),
> the lobby opens.
>
> In-app purchase: the Ad-free card (com.gamestao.holykicker.adfree, non-consumable) is on the
> lobby's Shop tab, which is open from the first lobby, with Restore on the same card. It pays every
> rewarded-ad bonus at once and stops all ads; it unlocks nothing else.
>
> Ads: Google AdMob, rewarded videos for optional bonuses (double copper after a run, a revive)
> and an interstitial between runs from the second run on. App Tracking Transparency: Apple's
> tracking prompt appears on first launch once the game is on screen, right after Google's consent
> form where that applies (EEA, UK, Switzerland), and before any ad is requested. Ads are
> personalised only if the player allows tracking; otherwise every request is non-personalised.
>
> Game Center is optional: when signed in, the nickname shows in the lobby and on the chapter
> leaderboards; otherwise the game rolls a random name.
>
> New in 1.1: the Holy Kick: when the ring on the HUD is full, a quick tap anywhere sends the monk to
> kick an enemy into the horde behind it. When signed in to Game Center, each finished run reports to
> three Game Center leaderboards (Stars, Arena, Enemies Defeated) and unlocks the 12 achievements as
> they are earned. The rating prompt (Apple's requestReview) is asked at most once, after a player
> first clears chapter 2 or a hard chapter. The Ad-free card is also promoted on the App Store page
> from 1.1: buying it there opens the game and shows Apple's purchase sheet (test link:
> itms-services://?action=purchaseIntent&bundleId=com.gamestao.holykicker&productIdentifier=com.gamestao.holykicker.adfree).

### Screenshots

Six per language in `art/store/ios/` (`en_*`, `zh_*`, retaken 2026-10-30 for the 20-chapter game
and resubmission, and 2026-12-15 for 1.1's new look, seed 7): a chapter 1 horde at wave 30, the
Holy Kick's burst (second, added 2026-12-15 for 1.1), the level-up cards, the wave 20 twin jiangshi,
chapter 3's snow at wave 12, and the lobby of a save two chapters in, at App Store Connect's
6.1"/6.3" iPhone size (1179×2556). `node tools/store_shots.mjs <monk|corgi> <lang>` takes such a
set straight at that size (393×852 at 3×): the balance bot
plays each scene (`?direct&autoplay&from=N&chapter=C&seed=S`) until its moment, the dev fps
readout is hidden and the page is captured; every scene plays with the save two chapters in
(`tools/storeSave.mjs`, shared with the video recorder's `--seasoned`). The kick scene waits for the
bot's kick and takes the frame of its burst; with `--freeze` (every language's take since
2026-12-15) it pauses the run the moment five kicked bodies are a quarter into their flight and on
the screen, then captures that one frame. The bot's picks run on the clock, so a fixed tick after
the kick lands on a different scene in each take; this moment comes out alike more often (de and es
froze on en's very frame), not always, so a weak take is shot again and the best one kept (ko and th
from three; tr's horde is seed 11) (`--snap N` instead keeps N frames 100 ms apart to choose from). The battle scenes
wait for a crowd on screen and the wave's banner to be gone, the boss for the twins standing (the
rushed bot of engine 64 on can clear the field or fell the twins before an old fixed settle ended). A bot that
falls on the way (or while the scene settles) fails the take, so it is run again with another
`--seed` (`--only boss --seed 11` on 2026-10-30). `--only iap` takes
App Review's screenshot of the ad-free card (the Shop tab with `?store=fake`). `--landscape` takes
the scenes on a 1920×1080 desktop page instead, for web portals: Poki's submission form got
`corgi en --landscape --only horde,cards,boss --out art/reskin/corgi/poki` on 2026-11-03 (the horde
again with `--seed 3`: the first take caught the death banner).
`--header` takes App Store Connect's product page header ("Header and Search Results", 5244×2950,
new in 2026): the scene on a 2622×1475 landscape page at 2× with the run's HUD hidden, saved as
`header_<lang>_<scene>.png` (1.1's is the chapter 1 horde, `monk en --header --only horde`).

### App Preview

One 28 s video per language for the 6.1"/6.3" iPhone (886×1920, 30 fps, H.264 with an AAC
track), added 2026-10-30. Recorded with `node tools/record_video.mjs iphone --from 25 --seconds 32
--chapter 1 --seed 7 [--lang zh]` (the bot's chapter 1 from wave 25: an elite, level-up cards, a
full horde), then cut with the battle music laid under it, since the recorder keeps no sound:

```
ffmpeg -ss 2 -t 28 -i art/store/video/raw/iphone-ch1-w25-s7.mp4 -i client/public/audio/music/battle.mp3   -map 0:v -map 1:a -t 28 -vf "fps=30,scale=886:1920,format=yuv420p" -c:v libx264 -profile:v high   -level 4.0 -crf 18 -af "afade=t=in:d=0.5,afade=t=out:st=26:d=2,aresample=48000" -ac 2 -c:a aac   -b:a 256k -movflags +faststart art/store/video/ios_preview_en_886x1920.mp4
```

The upload went through a two-pass 2.5 Mbit/s copy under 10 MB (the browser tool's limit);
App Store Connect re-encodes it anyway. The cuts are not committed (`.gitignore`); remake them.

Re-recorded 2026-12-15 for 1.1 so the Holy Kick shows: `node tools/record_video.mjs iphone --from 19
--seconds 50 --chapter 1 --seed 7 --seasoned [--lang zh]` (the store's save two chapters in, so
the monk has the Holy Kick and a seasoned build), cut the same way to 28 s from 5.6 s into the
English take and 18.3 s into the Chinese one (where each opens on the fight, not a card panel).

### In-App Event and featuring

1.1 came with an In-App Event, "1.1 Holy Kick update" (badge Major Update, all storefronts, Dec 23
2026 10:00 to Jan 15 2027 10:00 Berlin, published Dec 23, high priority, no deep link): en "The Holy
Kick Is Here" / "Boot a ghost into the horde and bowl them over!", zh "圣踢来了" /
"一脚把妖怪踢进怪群，撞倒一大片！", and every other store language from its text file. Its card is
`art/store/ios/event/kick_card_1920x1080.png` (the Playgama landscape cover
`art/store/cover_horde2_landscape.png` cut to 16:9) and its detail page `kick_detail_1080x1920.png`
(the Playgama portrait cover), the same in all 16 locales (a locale without them blocks the event);
App Store events carry no logo or text in the art. Its dates assume 1.1 is out by Dec 23 (first set
for Dec 18, moved when the review started late): move them if the review runs later.

The event did not go to review with 1.1: App Review refuses an event without a deep link
(`ENTITY_ERROR.ATTRIBUTE.REQUIRED` on `deepLink`), and the app has no URL scheme or universal link
for one to open, so any link would land in Safari. On 2026-12-16 the owner dropped it for 1.1 (it stays a
draft); an event for a later update needs the shell to claim a scheme first (a new build), then the
link in the event (docs/roadmap.md "Open").

A featuring nomination (App Enhancements, the event linked) was submitted on 2026-12-15 under
Nominations, its publish date moved to Dec 23 and its locales to all 16 on 2026-12-16. Apple asks for
three weeks' notice; the next big update should be nominated that early.

1.1 (build 59) went to App Review on 2026-12-16 in one review submission with the version and the
15 Game Center items (3 boards, 12 achievements, each a `gameCenter*Version` item; `ascApi.mjs`
prints a state error's associated errors, which name what blocks an item). The ad-free card's new
texts and the promotion image go separately, by `POST /v1/inAppPurchaseSubmissions` (the card itself
was approved with 1.0). It was approved within two days and released by hand on 2026-12-18
(`releaseType` MANUAL: `POST /v1/appStoreVersionReleaseRequests` naming the version; the public
lookup showed 1.1 within the hour). Released at once rather than held for Christmas: the new page
and the rating prompt should be up before the Dec 25 peak, and a shell fix would wait on a slow
holiday review.

### Languages

From 1.1 (2026-12-15) the page is in the game's 15 languages: en-US, zh-Hans, de-DE, es-ES, es-MX,
fr-FR, id, it, ja, ko, pl, pt-BR, ru, th, tr, vi (Spanish twice: Spain and Latin America). Each one's
text is `art/store/ios/text/<locale>.json` (name, subtitle, keywords, promotional text, description,
What's New, the event's card text, the ad-free card's name and description, the Game Center texts),
and the game's own string tables name its spells, relics and screens (the ad-free card and the
achievements say what the shop and the game's own achievements say). `node tools/asc/localize.mjs 1.1 <eventId> --apply` brings App Store Connect in step with
those files (without `--apply` it only lists what would change); an approved text that is changed
(the ad-free card's) gets a draft beside it that goes to review with the version. Every language has its own six
screenshots, taken in that language (`art/store/ios/<lang>_*.png`, the other 13 added 2026-12-15),
and uploaded by `node tools/asc/screenshots.mjs 1.1 <lang…> --apply --preview <mp4>`: Spanish goes to
both es-ES and es-MX, a locale that has screenshots already is left alone without `--replace`, and
the new locales get the English preview, since a locale with screenshots of its own no longer falls
back to en-US's video. The event's art is shared. Keywords never repeat a word of the name or
subtitle: Apple indexes those already, so the 100 characters go on other words (en dropped horde,
kung fu, monk and ghost for this). Outside en and zh the name stays HolyKicker.

### Game Center

1.1 brings Game Center leaderboards and achievements (`docs/ios.md` "Game Center: boards,
achievements and the rating prompt"), made in App Store Connect by `node tools/asc/gameCenter.mjs
--apply` (a run again adds what is missing and brings changed texts in step): the boards Stars, Arena
and Enemies Defeated, and 12 achievements worth 710 of the 1000 points, in every language of the page
(the `gameCenter` part of the text files; Apple trims a leading space off a board's suffix). Their badges are
`art/store/ios/gamecenter/<id>.png` (`python tools/asc/badges.py`: the game's icons on a lacquer
disc in a bronze, silver or gold ring). They go live with the first version that lists them in its
Game Center section, after App Review; an id, once live, can never be reused or removed.

### Promoted in-app purchase

From 1.1 the ad-free card is promoted on the product page, shown to everyone, with its own image
`art/store/ios/iap_adfree_promo.png` (1024×1024, no text: the kicker sends the game's struck-through
video badge flying; `python tools/asc/promo.py`). `node tools/asc/promote.mjs --apply` uploads the image
(again with `--image`) and turns the promotion on; both go to App Review with the version. A purchase
begun there reaches the app as a StoreKit `PurchaseIntent` (`docs/ios.md` "The ad-free card"), so the
promotion needs a build with that shell (1.1's, built on Xcode 27).

### Scripts

`tools/asc/` talks to the App Store Connect API with the team's API key (`ascApi.mjs`; the .p8
stays outside the repo, in `D:/cloud/ios/material/`, or wherever `ASC_KEY_PATH` says, with
`ASC_KEY_ID` and `ASC_ISSUER_ID`).

## App Store: Corgi Commando

The corgi reskin's own iPhone app (`docs/ios.md` "Second app: Corgi Commando"). Entered in App
Store Connect 2026-10-20 with the whole 1.0 listing; not submitted, and not while the corgi is
frozen (docs/reskin.md "Frozen"). Against guideline 4.3 nothing here repeats Holy
Kicker's listing: its own name, icon, text, screenshots and privacy page. en-US is the primary
language and zh-Hans the second, as for Holy Kicker.

| Field | en-US | zh-Hans |
|---|---|---|
| Name (30) | Corgi Commando: Bug Blaster | 柯基突击队 |
| Subtitle (30) | Corgi trooper vs bug swarms | 单手割草，柯基大战外星虫群 |
| Keywords (100) | roguelite,horde,survivor,bullet heaven,dog,puppy,space,alien,shooter,offline,one hand,action,rpg | 割草,肉鸽,幸存者,弹幕,柯基,狗狗,小狗,太空,外星,虫子,射击,单机,离线,单手,动作,休闲 |
| Promotional text (170) | One thumb, one corgi, one ricochet blaster and a galaxy full of bugs. Pick your upgrades, evolve your gadgets and survive 50 waves. | 一根手指、一只柯基、一把弹射枪，对上满星系的虫子。三选一升级、进化装备，撑过 50 波！ |

Privacy policy `https://hk.gamestao.com/privacy?g=corgi` (Corgi Commando's own page, en and zh).
Support URL `https://gamestao.com/`, copyright `2026 Tao Wang`, category Games → Action and
Casual, free, every storefront but mainland China, as for Holy Kicker.

### Description

**en**

> Corgi Commando is a one-thumb horde survivor. Biscuit, a brave little corgi in space armour,
> lands on planets overrun by alien bugs, and every shot is automatic: you only steer.
>
> • Every level up, pick one of three upgrades: Orbital Strike, Tesla Coil, Saw Blades and more.
> • Max a gadget and pair it with the right passive to evolve it into something much bigger.
> • Survive 50 waves, elite bugs and two bosses to clear a planet.
> • Between runs, merge the gear you find, train at Boot Camp and unlock new weapons: a plasma
>   saber, a pulse emitter, orbit drones and a disc launcher, each of which changes how you play.
> • Recruit the squad: Brick the bouncy bulldog and Ginger the nimble cat fight their own way.
> • 20 planets' worth of missions across five worlds lead from the Frost Moon to the Hive Core,
>   where the last enemy is a robot copy of yourself. Three stars and a hard mode on every one.
> • Daily and weekly challenges, daily tasks, achievements and a codex to fill.
> • Plays offline, with no account and no sign-up. Climb each planet's leaderboard under your
>   Game Center nickname.
>
> Ads are optional videos for bonuses, plus a short break between runs. The one-time Ad-free card
> pays every ad reward at once and removes all ads; the daily limits stay the same.

**zh**

> 《柯基突击队》是一款单手操作的割草肉鸽游戏。勇敢的小柯基饼干穿上太空战甲，降落在被外星虫群
> 占领的星球上。射击全是自动的，你只管走位。
>
> • 每次升级三选一：轨道打击、特斯拉线圈、飞锯……
> • 把技能升满，再配上对应的被动强化，就能进化成更强的形态。
> • 撑过 50 波虫子、精英和两个 Boss，才算拿下一颗星球。
> • 局外合成装备、去训练营练兵、解锁新武器：等离子光剑、脉冲发射器、环绕无人机、飞盘发射器，
>   每件都会改变打法。
> • 招募小队：会弹人的斗牛犬砖头、身手轻盈的猫咪姜糖，各有各的打法。
> • 五颗星球、20 场任务，从冰霜月一路打到虫巢核心，最后的敌人是机器版的你自己。每关三星评级，另有困难模式。
> • 每日、每周挑战，每日任务、成就，还有图鉴等你收集。
> • 支持离线游玩，无需账号和注册。用 Game Center 昵称冲击每颗星球的排行榜。
>
> 广告都是可选的奖励视频，另有两局之间的短广告。一次性购买的去广告卡让所有广告奖励直接到账、
> 不再播放任何广告；每日次数上限不变。

### Review notes

> No account or sign-in is needed. The first launch goes straight into a short first run on the
> first planet: drag anywhere to move, attacks are automatic. When the run ends (or Pause → Give
> up), the lobby opens.
>
> In-app purchase: the Ad-free card (com.gamestao.corgi.adfree, non-consumable) is on the lobby's
> Shop tab, which is open from the first lobby, with Restore on the same card. It pays every
> rewarded-ad bonus at once and stops all ads; it unlocks nothing else.
>
> Ads: Google AdMob, rewarded videos for optional bonuses (double bolts after a run, a revive)
> and an interstitial between runs from the second run on. App Tracking Transparency: Apple's
> tracking prompt appears on first launch once the game is on screen, right after Google's consent
> form where that applies (EEA, UK, Switzerland), and before any ad is requested. Ads are
> personalised only if the player allows tracking; otherwise every request is non-personalised.
>
> Game Center is optional: when signed in, the nickname shows in the lobby and on the planet
> leaderboards; otherwise the game rolls a random name.

### Screenshots

Five per language in `art/reskin/corgi/ios/store/` (`en_*`, `zh_*`), 1179×2556, taken with
`node tools/store_shots.mjs corgi <en|zh>` from `npm run dev:new`: a Frost Moon horde at wave 30,
the level-up cards, the wave 20 Twin Ram Beetles, Dune World at wave 12, and the lobby of a save
two planets in. Retaken 2026-10-30 with seed 7, but the beetles with `--only boss --seed 11` in both
languages (seed 7 leaves them mostly off screen); if a take's bot falls, try another seed. App
Review's purchase screenshot is `iap_adfree_review_en.png` (`--only iap`).

### App Preview

One 28 s video per language, added 2026-10-30 like Holy Kicker's ("App Preview" above):
`node tools/record_video.mjs iphone --theme corgi --from 25 --seconds 32 [--lang zh]` into
`art/reskin/corgi/store/video/raw/`, then the same ffmpeg cut with the corgi's battle music
(`art/reskin/corgi/game/audio/music/battle.mp3`) into
`art/reskin/corgi/store/video/ios_preview_{en,zh}_upload.mp4` (two-pass 2.5 Mbit/s, under 10 MB;
not committed).
