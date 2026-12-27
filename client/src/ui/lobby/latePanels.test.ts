import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Container } from 'pixi.js';
import { installHeadless } from '../../testkit/headless';
import { newSave } from '../../meta/save';
import type { BoardPanelOptions } from '../challenge/boardPanel';
import { BoardUi, type BoardView } from '../challenge/boardUi';
import type { ChallengePanelOptions } from '../challenge/challengePanel';
import { ChallengeUi, type ChallengeLobby } from '../challenge/challengeUi';
import type { EconomyHost } from '../economy/economyHost';
import { EconomyUi } from '../economy/lobbyEconomy';

// The panels that come with the lobby's later parts (lobbyKit.ts), opened before those are there:
// nothing shows, a failed fetch is tried again at the next layout, and the panel draws once they came.

installHeadless();

interface Net {
  up: boolean;
  kit: Record<string, unknown>;
}
const net = vi.hoisted((): Net => ({ up: false, kit: {} }));
vi.mock('./lobbyParts', async () => {
  const { LazyPart } = await import('./lazyPart');
  const fetchKit = () => (net.up ? Promise.resolve(net.kit) : Promise.reject(new Error('offline')));
  // a part that forgets it loaded, so each test starts without it
  let part = new LazyPart(fetchKit);
  return { LOBBY_KIT: { get: () => part.get(), now: (then: () => void) => part.now(then), forget: () => (part = new LazyPart(fetchKit)) } };
});

const settle = () => new Promise((done) => setTimeout(done, 0));

beforeEach(async () => {
  net.up = false;
  net.kit = {};
  const { LOBBY_KIT } = await import('./lobbyParts');
  (LOBBY_KIT as unknown as { forget(): void }).forget();
});

/** Lays `overlay` out while the kit's fetch fails, then as it works; returns what it draws after that. */
async function late(overlay: () => Container | null, relayouts: () => number): Promise<Container | null> {
  expect(overlay()).toBeNull();
  await settle();
  const before = relayouts();
  net.up = true;
  expect(overlay()).toBeNull();
  await settle();
  expect(relayouts()).toBeGreaterThan(before);
  return overlay();
}

describe('panels opened before the lobby kit is there', () => {
  it('a board keeps its reply and draws with it once the kit is there; Back closes it', async () => {
    let n = 0;
    const drawn: BoardPanelOptions[] = [];
    net.kit.boardPanel = (o: BoardPanelOptions) => (drawn.push(o), new Container());
    const reply = { rows: [], total: 0 } as never;
    const ui = new BoardUi(() => Promise.resolve(reply), () => n++);
    expect(ui.overlay(1080, 1920)).toBeNull();
    const view: BoardView = { id: 'c1', title: 'one', sub: '', color: 0 };
    ui.show(view);
    expect(await late(() => ui.overlay(1080, 1920), () => n)).not.toBeNull();
    expect(drawn).toHaveLength(1);
    expect(drawn[0]).toMatchObject({ view, reply, watching: false });
    drawn[0].choose(2);
    ui.overlay(1080, 1920);
    expect(drawn[1].weekly.chosen).toBe(2);
    drawn[1].close();
    expect(ui.overlay(1080, 1920)).toBeNull();
  });

  it("a friend's weekly opens by itself once, and Play closes it before the run", async () => {
    let n = 0;
    const drawn: ChallengePanelOptions[] = [];
    net.kit.challengePanel = (o: ChallengePanelOptions) => (drawn.push(o), new Container());
    const play = vi.fn();
    const lobby = { daily: null, weekly: { invite: true }, claim: null, play, board: null, watch: null,
      take: vi.fn() } as unknown as ChallengeLobby;
    const relayout = () => n++;
    const ui = new ChallengeUi(() => lobby, new BoardUi(null, relayout), new Map(), relayout);
    expect(await late(() => ui.overlay(1080, 1920), () => n)).not.toBeNull();
    expect(drawn[0].tab).toBe('weekly');
    const run = { id: 'w' } as never;
    drawn[0].play(run, 3);
    expect(play).toHaveBeenCalledWith(run, 3);
    expect(ui.overlay(1080, 1920)).toBeNull();
  });

  it("a closed week's claim card waits for the kit and pays its claim", async () => {
    let n = 0;
    let tap = () => {};
    net.kit.claimCard = (_w: number, _h: number, _c: unknown, _i: unknown, take: () => void) => ((tap = take), new Container());
    const claim = { jade: 5 };
    const take = vi.fn();
    const relayout = () => n++;
    const ui = new ChallengeUi(() => ({ daily: null, weekly: null, claim, take }) as unknown as ChallengeLobby, new BoardUi(null, relayout),
      new Map(), relayout);
    expect(await late(() => ui.overlay(1080, 1920), () => n)).not.toBeNull();
    tap();
    expect(take).toHaveBeenCalledWith(claim);
  });

  it('a haul paid before the kit is there opens from its first moment, not part way through', async () => {
    let n = 0;
    const ages: number[] = [];
    net.kit.haulPanel = () => ({ view: new Container(), pop: (age: number) => ages.push(age) });
    let save = newSave();
    const host = { save: () => save, change: (s: typeof save) => (save = s), relayout: () => n++, toast: vi.fn(), track: vi.fn(),
      icons: new Map() } as unknown as EconomyHost;
    const ui = new EconomyUi(host, Promise.resolve(false));
    ui.paidCode({ save: { ...save, copper: save.copper + 100 }, haul: { copper: 100, jade: 0, drops: [] }, id: 'x' });
    expect(ui.holding).toBe(true);
    ui.update(3);
    expect(await late(() => ui.overlay(1080, 1920), () => n)).not.toBeNull();
    expect(ages).toEqual([0]);
    ui.update(0.5);
    expect(ages).toEqual([0, 0.5]);
  });
});
