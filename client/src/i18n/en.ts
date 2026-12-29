// English, the source locale: every other table must have exactly these keys (index.ts).
// Placeholders are {name}; numbers arrive already formatted. The table comes in parts by domain
// (run/, meta/), each language's part typed after the English one, so no file nears the line limit.
import { metaEn } from './meta/en';
import { runEn } from './run/en';
import { optionsEn } from './options/en';

export const en = {
  lang: { name: 'English' },
  boot: {
    healthAdvice: 'Say no to harmful and pirated games.\nProtect yourself and beware of scams.\nPlay in moderation; too much gaming harms your health.\nPlan your time well and enjoy a healthy life.',
  },
  gate: {
    stop: 'This version of the game has a problem.\nPlease come back a little later.',
    reload: 'A new version of the game is out.',
    reloadNow: 'Reload',
  },
  common: {
    continue: 'Continue',
    back: 'Back',
    listSep: ', ',
    locked: 'Locked',
    keyEnter: 'Enter',
    keyEsc: 'Esc',
    rotate: 'Turn your phone upright',
  },
  lobby: {
    clearFor: 'Clear to unlock: {list}',
    nextBlessing: '★ {have}/{need}: {stats} in every run',
    level: 'Lv.{level}',
    play: 'PLAY',
    best: 'Best: wave {wave}',
    notPlayed: 'Not played yet',
    cleared: 'Cleared',
    grit: 'Grit ×{n}: +{attack}% ATK, +{hp}% HP',
    normal: 'Normal',
    hard: 'Hard',
    hardTitle: 'Hard {n}: {name}',
    starRule: 'Clear · No revive · Health {n}%+',
    stageLocked: 'Clear {stage} first',
    trialStages: 'Stages won this season: {n} of {total}',
  },
  arena: {
    title: 'Arena',
    about: 'Endless waves inside the walls. Enemies pour in through the gates, and there are no revives.',
    best: 'Best: wave {wave} · {time}',
    perMinute: '+{n} per minute survived',
    wave: 'Arena · wave {wave}',
    survived: 'Survived {time}',
  },
  monk: {
    playing: 'Playing',
    joined: '{name} joined you!',
    kicker: { stats: 'Crit chance +{crit}%, heal {regen}% health/s' },
    fat: { stats: 'Health +{hp}%, speed −{speed}%' },
    novice: { stats: 'Speed +{speed}%, XP +{xp}%' },
    own: 'Own card: {name} — {desc}',
    cardOnly: '{monk} only',
    codexOnly: '{name} ({monk})',
  },
  tab: {
    shop: 'Shop',
    gear: 'Gear',
    play: 'Play',
    codex: 'Codex',
    unlockLevel: 'Unlocks at Lv.{level}',
    unlockFirstRun: 'Unlocks after your first run',
  },
  ...runEn,
  ...metaEn,
  ...optionsEn,
};
