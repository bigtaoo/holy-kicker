// Whether the lobby shows and plays the yard stages (docs/yard-design.md section 9) in place of the open-field
// chapters. Not for players yet: only a development build's `?stages` turns it on. At release `stagesLive` answers
// true and the switch goes; what else has to change then is listed in docs/yard-design.md section 9.

let on = false;

/** boot.ts reads the URL's switch; a test sets it by hand. */
export function setStagesLive(v: boolean): void {
  on = v;
}

export const stagesLive = (): boolean => import.meta.env.DEV && on;
