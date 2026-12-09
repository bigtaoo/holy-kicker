import { t } from '../../i18n';

// The names the controls page shows for keys and pad buttons (docs/design.md "Controls"). Letters,
// digits and symbols are drawn as they are printed on the key; pad buttons by the standard
// mapping's face letters, or the PlayStation shapes when the pad says it is one. Pure but for t().

const SYMBOLS: Record<string, string> = {
  ArrowUp: '↑',
  ArrowDown: '↓',
  ArrowLeft: '←',
  ArrowRight: '→',
  Semicolon: ';',
  Comma: ',',
  Period: '.',
  Slash: '/',
  Backslash: '\\',
  Minus: '-',
  Equal: '=',
  BracketLeft: '[',
  BracketRight: ']',
  Quote: "'",
  Backquote: '`',
};

const NAMED: Record<string, () => string> = {
  Space: () => t('controls.key.space'),
  Enter: () => t('common.keyEnter'),
  NumpadEnter: () => t('common.keyEnter'),
  Escape: () => t('common.keyEsc'),
  Tab: () => t('controls.key.tab'),
  Backspace: () => t('controls.key.backspace'),
  ShiftLeft: () => t('controls.key.shift'),
  ShiftRight: () => t('controls.key.shift'),
  ControlLeft: () => t('controls.key.ctrl'),
  ControlRight: () => t('controls.key.ctrl'),
  AltLeft: () => t('controls.key.alt'),
  AltRight: () => t('controls.key.alt'),
};

/** A key's name from its KeyboardEvent.code: KeyW → W, Digit2 → 2, ArrowUp → ↑, Numpad4 → Num 4. */
export function keyName(code: string): string {
  if (/^Key[A-Z]$/.test(code)) return code.slice(3);
  if (/^Digit\d$/.test(code)) return code.slice(5);
  if (/^Numpad\d$/.test(code)) return t('controls.key.num', { n: code.slice(6) });
  const named = NAMED[code];
  if (named) return named();
  return SYMBOLS[code] ?? code;
}

/** Whether a pad's name says it is a PlayStation pad (Sony's USB vendor id is 054c). */
export function isPlayStation(padId: string): boolean {
  return /playstation|dualshock|dualsense|054c/i.test(padId);
}

const XBOX = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT'];
const SONY = ['✕', '○', '□', '△', 'L1', 'R1', 'L2', 'R2'];

/** A pad button's name in the standard mapping (w3c Gamepad "standard"), as printed on the pad `padId`. */
export function buttonName(button: number, padId = ''): string {
  if (button >= 0 && button < 8) return (isPlayStation(padId) ? SONY : XBOX)[button]!;
  switch (button) {
    case 8:
      return t('controls.pad.select');
    case 9:
      return t('controls.pad.start');
    case 10:
      return isPlayStation(padId) ? 'L3' : 'LS';
    case 11:
      return isPlayStation(padId) ? 'R3' : 'RS';
    case 12:
      return '↑';
    case 13:
      return '↓';
    case 14:
      return '←';
    case 15:
      return '→';
    default:
      return `#${button}`;
  }
}
