import { FaultGuard, RESTART_GAP_MS } from './faultGuard';

// What the shell does with a frame that threw (Shell.fault): the guard's verdict (faultGuard.ts)
// carried out, and the time of the page's last restart kept across the reload.

/** The shell's guard: it restarts the page only where it can reload and has not just done so. */
export function shellFaultGuard(): FaultGuard {
  return new FaultGuard(Date.now, () => !!globalThis.location?.reload && !restartedLately());
}

/** `err` reported when the guard says so (best effort), then `recover` runs, the page restarts or the fault waits. Never throws. */
export function settleFault(guard: FaultGuard, err: unknown, report: (err: unknown) => void, recover: () => void): void {
  const { report: send, act } = guard.fault();
  if (send) {
    console.error(err);
    try {
      report(err);
    } catch {
      /* the report is best effort */
    }
  }
  if (act === 'wait') return;
  if (act === 'restart') {
    markRestart();
    return globalThis.location.reload();
  }
  try {
    recover();
  } catch (again) {
    // the next fault tries again, and restarts the page once recoveries stop helping
    console.error(again);
  }
}

// when the page last restarted itself over a fault, kept across the reload (sessionStorage, where there is one)
const RESTART_KEY = 'hk:faultRestart';
function restartedLately(): boolean {
  try {
    const at = Number(globalThis.sessionStorage?.getItem(RESTART_KEY));
    return at > 0 && Date.now() - at < RESTART_GAP_MS;
  } catch {
    return false;
  }
}
function markRestart(): void {
  try {
    globalThis.sessionStorage?.setItem(RESTART_KEY, String(Date.now()));
  } catch {
    /* without it a fault that comes back restarts again after STRIKES recoveries */
  }
}
