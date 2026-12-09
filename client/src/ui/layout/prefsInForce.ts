import type { Prefs } from '../../meta/prefs';
import type { Platform } from '../../platform/types';
import { setTouchChoice } from './hands';
import { setMotionChoice, touchOnly } from './media';
import { setVision } from './vision';

/** The save's control and accessibility choices put in force: the bindings, the palette, the motion. */
export function prefsInForce(platform: Platform, p: Prefs): void {
  platform.input?.bind(p.keys, p.pad);
  setVision(p.vision);
  setMotionChoice(p.motion);
  // the stick and the hand are a touch screen's (the page shows them there alone)
  if (touchOnly()) setTouchChoice(p.stick, p.hand);
  else setTouchChoice('float', 'right');
}
