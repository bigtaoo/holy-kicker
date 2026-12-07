import { t } from '../i18n';
import type { KeyValueStore } from '../meta/saveStore';
import type { Host } from '@hk/protocol';

// The remote kill switch (docs/design.md "Kill switch"): before the first screen, and again on the
// way back to the lobby, the web and Playgama builds ask the backend whether this build may play.
//   GET /v1/gate?h=<host>&g=<game>&b=<build>&e=<engine>  →  { action: 'play' | 'reload' | 'stop' }
// The operator sets the rules with build/gate.mjs. `reload` asks a web player to load the current
// deploy; `stop` keeps a broken build from starting a run. Offline, slow or failing, the game plays
// (fail open), except that a stop this build once got is remembered on the device until the server
// answers otherwise, so a build that ruins saves stays stopped when it starts offline.

export type GateAction = 'play' | 'reload' | 'stop';

/** Where the device remembers a stop, and the build it last reloaded away from. */
export const GATE_KEY = 'hk.gate';
/** The longest the gate waits on the backend before it lets the game play (ms). */
export const GATE_TIMEOUT_MS = 3000;
/** The hosts the gate guards: iOS has its hot update's stop and revoke, GameDistribution is offline. */
export const GATE_HOSTS: readonly Host[] = ['web', 'playgama'];

export interface GateBuild {
  /** The backend, or null where the host blocks it (Playgama's sandbox) or in development. */
  base: string | null;
  host: Host;
  game: string;
  build: string;
  engine: number;
}

interface Remembered {
  /** The build the server last told to stop. */
  stop?: string;
  /** The build a reload left, so a reload that brings the same build back is not offered again. */
  reloaded?: string;
}

type Fetch = (url: string, init: { signal: AbortSignal }) => Promise<{ ok: boolean; json(): Promise<unknown> }>;

export function gateUrl(q: GateBuild): string {
  const p = new URLSearchParams({ h: q.host, g: q.game, b: q.build, e: String(q.engine) });
  return `${q.base}/v1/gate?${p}`;
}

/** The action in a reply, or null for anything else. */
export function gateAction(reply: unknown): GateAction | null {
  const a = (reply as { action?: unknown } | null)?.action;
  return a === 'play' || a === 'reload' || a === 'stop' ? a : null;
}

export class Gate {
  constructor(
    private readonly q: GateBuild,
    private readonly kv: KeyValueStore,
    private readonly fetcher: Fetch | null = typeof fetch === 'function' ? fetch : null,
    private readonly timeoutMs = GATE_TIMEOUT_MS,
  ) {}

  /** Whether this build may play. `pretend` is the dev switch ?gate=stop|reload. */
  async check(pretend?: string | null): Promise<GateAction> {
    if (pretend === 'stop' || pretend === 'reload') return pretend;
    if (!GATE_HOSTS.includes(this.q.host)) return 'play';
    const told = await this.ask();
    const mem = this.remembered();
    if (!told) return mem.stop === this.q.build ? 'stop' : 'play';
    if (told === 'stop') {
      this.remember({ ...mem, stop: this.q.build });
      return 'stop';
    }
    if (mem.stop) this.remember({ ...mem, stop: undefined });
    // a portal serves the build it was given: only the web can reload into a newer one
    if (told === 'reload' && this.q.host !== 'web') return 'play';
    // the reload brought this same build back (a cache, a deploy not out yet): say it is broken instead of looping
    if (told === 'reload' && mem.reloaded === this.q.build) return 'stop';
    return told;
  }

  /** Before the page reloads for a `reload`: notes the build it leaves. */
  leaving(): void {
    this.remember({ ...this.remembered(), reloaded: this.q.build });
  }

  private async ask(): Promise<GateAction | null> {
    if (!this.q.base || !this.fetcher) return null;
    const abort = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    // the timer settles the gate itself: a fetch (or a body) that ignores the abort cannot hold the boot
    const late = new Promise<null>((done) => {
      timer = setTimeout(() => (abort.abort(), done(null)), this.timeoutMs);
    });
    const asked = (async () => {
      try {
        const res = await this.fetcher!(gateUrl(this.q), { signal: abort.signal });
        return res.ok ? gateAction(await res.json()) : null;
      } catch {
        return null;
      }
    })();
    try {
      return await Promise.race([asked, late]);
    } finally {
      clearTimeout(timer);
    }
  }

  private remembered(): Remembered {
    try {
      const v = JSON.parse(this.kv.getItem(GATE_KEY) ?? '{}') as unknown;
      return v && typeof v === 'object' ? (v as Remembered) : {};
    } catch {
      return {};
    }
  }

  private remember(m: Remembered): void {
    try {
      this.kv.setItem(GATE_KEY, JSON.stringify(m));
    } catch {
      /* a full or failing store: the gate still answers for this launch */
    }
  }
}

/**
 * The gate's page over everything (the loading screen, or the lobby's canvas): what is wrong and,
 * for a reload, the button. Plain DOM in the loading screen's colours, so it needs no art.
 */
export function showGate(action: Exclude<GateAction, 'play'>, reload: () => void): HTMLElement | null {
  if (typeof document === 'undefined' || !document.body) return null;
  document.getElementById?.('gate')?.remove();
  const page = document.createElement('div');
  page.id = 'gate';
  page.style.cssText = 'position:fixed;inset:0;z-index:20;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:5vmin;padding:6vmin;box-sizing:border-box;background:#141816;color:#f4ead2;font:600 min(5.5vmin,30px)/1.4 system-ui,sans-serif;text-align:center';
  const text = document.createElement('p');
  text.style.cssText = 'margin:0;max-width:22em;white-space:pre-line';
  text.textContent = t(action === 'stop' ? 'gate.stop' : 'gate.reload');
  page.append(text);
  if (action === 'reload') {
    const button = document.createElement('button');
    button.textContent = t('gate.reloadNow');
    button.style.cssText = 'font:inherit;font-weight:900;color:#2a1a10;background:#f2b632;border:min(0.8vmin,5px) solid #2a1a10;border-radius:99px;padding:0.5em 1.6em;box-shadow:0 min(0.8vmin,5px) 0 #0c0e0d;cursor:pointer';
    button.addEventListener('click', reload);
    page.append(button);
  }
  document.body.append(page);
  return page;
}
