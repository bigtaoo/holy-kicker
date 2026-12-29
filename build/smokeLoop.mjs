// The smoke's walk through the game's loop (build/smoke.mjs), by input only, as a player would:
// the first run given up from the pause panel, its results, the lobby, a second run, the daily
// challenge from the lobby played until it ends, and back to the lobby. The canvas has nothing to
// find a button by, so the game writes where its main buttons are (client/src/ui/layout/spots.ts): the
// screen's place in `data-hk-screen` and the shown buttons' centres in `data-hk-spots` on <html>.

/**
 * How long each run is fought before it is given up: the server refuses a run shorter than 4 s a
 * wave (protocol.ts LIMITS.minSecondsPerWave), so a give-up any sooner is not ranked. That is the
 * run's own clock, which falls behind the wall's when five builds share a CI runner's software GL.
 */
export const FIGHT_MS = 12_000;

/** The page's place (lobby, results, run, other) and its buttons' centres. */
export const look = (page) => page.evaluate(() => {
  const d = document.documentElement.dataset;
  return { screen: d.hkScreen ?? null, spots: JSON.parse(d.hkSpots ?? '{}') };
});

/** Waits until `test` holds for the page's look; throws what was seen instead after `ms`. */
export async function waitFor(page, test, ms, what) {
  const end = Date.now() + ms;
  let seen = null;
  while (Date.now() < end) {
    seen = await look(page);
    if (test(seen)) return seen;
    await page.waitForTimeout(250);
  }
  throw new Error(
    `${what} not seen within ${ms / 1000} s (on ${seen?.screen ?? 'no screen'}, buttons: ${JSON.stringify(seen?.spots ?? {})})`,
  );
}

/** Taps the button `name` once it shows. */
export async function tap(page, name, ms = 10_000) {
  const s = await waitFor(page, (l) => l.spots[name], ms, `the ${name} button`);
  await page.mouse.click(s.spots[name][0], s.spots[name][1]);
}

/** How long a tap may take to show before tapping again. */
const RETAP_MS = 8000;

/**
 * Taps the button `name` from inside the page, in the very task that wrote the page's place anew, and
 * only if that place is still `screen` with the button at rest; returns whether it tapped. Between a
 * look and a mouse click sent from here the page can change screens, so a second tap cannot be sent
 * that way. The game writes its buttons at most 250 ms apart, on a frame, however long that takes.
 */
const tapInPage = (page, screen, name) =>
  page.evaluate(([screen, name]) => new Promise((done) => {
    const html = document.documentElement;
    const written = new MutationObserver(() => {
      written.disconnect();
      const at = JSON.parse(html.dataset.hkSpots ?? '{}')[name];
      if (html.dataset.hkScreen !== screen || !at) return done(false);
      const canvas = document.elementFromPoint(at[0], at[1]);
      for (const type of ['pointermove', 'pointerdown', 'pointerup']) {
        canvas?.dispatchEvent(
          new PointerEvent(type, { clientX: at[0], clientY: at[1], pointerId: 1, pointerType: 'mouse', isPrimary: true,
            button: type === 'pointermove' ? -1 : 0, buttons: type === 'pointerdown' ? 1 : 0, bubbles: true, cancelable: true,
            composed: true }),
        );
      }
      html.dataset.hkScreen = 'tapped';
      done(true);
    });
    written.observe(html, { attributeFilter: ['data-hk-spots'] });
  }), [screen, name]);

/**
 * Taps the button `name` until `test` holds for the page's look (a tap can land while the screen
 * is still coming in); throws after `ms`. A taken tap can show nothing for long: a run frees the lobby's
 * art, so the results stay up, their buttons at rest, until it is loaded again (LobbyArtLoad), on a CI
 * runner more than RETAP_MS; and the lobby's play button sits under the results' buttons. So a tap
 * is sent again only while the screen it was sent on is still the page's place RETAP_MS later, in a look
 * the game wrote after the tap (the place is wiped on each tap), and from inside the page (tapInPage), where
 * the lobby cannot come in under it; once the place moves on, it waits for `test`. A pressed button's
 * own squash moves its spot a pixel or two, so a changed look is no sign the tap was taken.
 */
export async function tapUntil(page, name, test, ms, what) {
  const end = Date.now() + ms;
  let tapped = null;
  while (Date.now() < end) {
    const l = await look(page);
    if (test(l)) return l;
    if (!tapped && l.spots[name]) {
      await page.mouse.click(l.spots[name][0], l.spots[name][1]);
      await page.evaluate(() => {
        document.documentElement.dataset.hkScreen = 'tapped';
      });
      tapped = { screen: l.screen, at: Date.now() };
    } else if (tapped && l.screen === tapped.screen && l.spots[name] && Date.now() - tapped.at >= RETAP_MS) {
      if (await tapInPage(page, l.screen, name)) tapped.at = Date.now();
    } else if (tapped && l.screen !== 'tapped' && l.screen !== tapped.screen) {
      // the place moved on: a later tap is sent from that place's own look, never this one's
      tapped = { screen: 'moved', at: Date.now() };
    }
    await page.waitForTimeout(250);
  }
  return waitFor(page, test, 1, what);
}

/** Whether the canvas changes over `ms`: a drawn fight never holds still. */
export async function moving(page, ms = 1000) {
  const canvas = page.locator('canvas').first();
  const a = await canvas.screenshot();
  await page.waitForTimeout(ms);
  return !a.equals(await canvas.screenshot());
}

/** Gives the run up: Escape opens the pause panel, give up asks once more, then the results. */
async function giveUp(page) {
  // one loop from what shows each time, never from what an Escape was meant to do: on a CI runner a
  // frame can take seconds, so an Escape sent again closes the panel the last one opened while the
  // written buttons still show it, and a give-up that only taps from then on waits on nothing
  const end = Date.now() + 120_000;
  while (Date.now() < end) {
    const l = await look(page);
    if (l.screen === 'results') return;
    if (l.spots.giveUp) {
      // the first tap asks to confirm, the next one gives up
      await page.mouse.click(l.spots.giveUp[0], l.spots.giveUp[1]);
      await page.waitForTimeout(1000);
    } else if (l.spots.card) {
      // a level-up's cards hold the run (and the key): the first card is tapped until they go
      await page.mouse.click(l.spots.card[0], l.spots.card[1]);
      await page.waitForTimeout(500);
    } else {
      // a button is written only once its panel has popped in (spots.ts), which on a CI runner's
      // software GL takes seconds of frames: an Escape sent again before then shuts the panel
      await page.keyboard.press('Escape');
      await waitFor(page, (s) => s.spots.giveUp || s.spots.card || s.screen === 'results', 20_000, 'the pause panel').catch(() => {});
    }
  }
  await waitFor(page, (l) => l.screen === 'results', 1, 'the results');
}

/**
 * Opens the pause panel until its button `name` shows, as giveUp does: a level-up's cards are
 * taken first, and an Escape is sent again only once the last one's panel never came.
 */
export async function pauseFor(page, name) {
  const end = Date.now() + 60_000;
  while (Date.now() < end) {
    const l = await look(page);
    if (l.spots[name]) return;
    if (l.spots.card) {
      await page.mouse.click(l.spots.card[0], l.spots.card[1]);
      await page.waitForTimeout(500);
    } else {
      await page.keyboard.press('Escape');
      await waitFor(page, (s) => s.spots[name] || s.spots.card, 20_000, 'the pause panel').catch(() => {});
    }
  }
  await waitFor(page, (l) => l.spots[name], 1, `the ${name} button`);
}

/** From the results to the lobby, once its art is loaded again. */
const toLobby = (page, button) => tapUntil(page, button, (l) => l.screen === 'lobby' && l.spots.play, 60_000, 'the lobby');

/** Waits for a run to be on screen and drawing. */
async function fighting(page, what) {
  await waitFor(page, (l) => l.screen === 'run', 20_000, what);
  await page.waitForTimeout(FIGHT_MS);
  if (!(await moving(page))) throw new Error(`${what} never moved on the canvas`);
}

/**
 * The loop after the first run is seen fighting; `step(name)` is told each stage as it is reached,
 * `reload()` reloads the page (the smoke's own reload, so it knows what the old page drops).
 * Throws at the first stage that does not come.
 */
export async function walkLoop(page, step, reload) {
  await giveUp(page);
  step('results');
  await toLobby(page, 'lobby');
  step('lobby');
  await tapUntil(page, 'play', (l) => l.screen === 'run', 20_000, 'the second run');
  await fighting(page, 'the second run');
  step('second run');
  await giveUp(page);
  await toLobby(page, 'lobby');
  // the daily wants account level 2: the save is raised on a reload (smoke.mjs LEVEL_UP)
  await page.evaluate(() => sessionStorage.setItem('smoke:level', '1'));
  await reload();
  await waitFor(page, (l) => l.screen === 'lobby' && l.spots.daily, 30_000, 'the lobby at level 2');
  await tapUntil(page, 'daily', (l) => l.spots.challengePlay, 15_000, 'the daily challenge');
  await tapUntil(page, 'challengePlay', (l) => l.screen === 'run', 20_000, 'the daily run');
  await fighting(page, 'the daily challenge');
  step('daily');
  await giveUp(page);
  step('daily results');
  await toLobby(page, 'next');
  step('lobby again');
}
