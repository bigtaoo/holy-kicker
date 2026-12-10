"""Writes art/audio/audition.html: for each sound cue (client/src/audio/cues.ts) and the
music slots (lobby, battle, boss, and the later maps'), the downloaded candidates (art/audio/source) to listen to and pick from.

The page keeps the picks in the browser and shows them as JSON to paste back. Run it again
after adding sources; the candidate globs are below.

    python tools/audio_audition.py [--theme corgi] [--source DIR] [--serve [PORT]]

--serve then serves the page at http://127.0.0.1:PORT/audition.html (default 8765) until Ctrl+C:
a page opened as a file reaches the downloads by a relative path, which some browsers and
previews refuse, and then nothing plays.

--theme corgi writes art/audio/corgi/audition.html from the corgi table (tools/audio_corgi.py),
preselecting art/audio/corgi/picks.json. --source reads the downloads from another folder (a
worktree has none: point it at the main checkout's art/audio/source); picks still name them
"source/...". Each candidate shows its length and roughly what it adds to the shipped audio.
"""
import argparse
import functools
import glob
import html
import http.server
import json
import os
import subprocess
import urllib.parse

import audio_build
import audio_corgi

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'art', 'audio')
SRC = os.path.join(ROOT, 'source')
# what audio_build.py ships: effects capped at 3 s, everything at 96 kbps
MAX_SFX = 3.0
KB_PER_S = 12

K = 'kenney/kenney_'
L = 'oga/lib/'
M = 'oga/magic8/'
B = 'bsb/'
O = 'oga/lib3/'
KR = K + 'rpg-audio/Audio/'
KC = K + 'casino-audio/Audio/'
MU = 'oga/music2/'

# cue -> (what it is, candidate globs relative to art/audio/source)
CUES = {
    'kick': ('Hero kicks the ball', [K + 'impact-sounds/**/impactSoft_medium_00[0-2]*', K + 'impact-sounds/**/impactPunch_medium_00[0-2]*', L + '37-hitspunches/**/hit0[1-4]*']),
    'thump': ('Ball hits a mob', [K + 'impact-sounds/**/impactSoft_heavy_00[0-2]*', K + 'impact-sounds/**/impactPunch_heavy_00[0-1]*', L + '37-hitspunches/**/hit1[0-3]*']),
    'swish': ('Staff sweep', [L + 'swish-bamboo-stick-weapon-swhoshes/**/swosh-0[1-8]*', K + 'rpg-audio/**/knifeSlice*']),
    'woodfish': ('Wooden fish knock (sound ring)', [K + 'impact-sounds/**/impactWood_light_00[0-4]*', K + 'impact-sounds/**/impactPlank_medium_00[0-2]*']),
    'hurt': ('Hero takes damage', [K + 'impact-sounds/**/impactPunch_heavy_00[2-4]*', L + '37-hitspunches/**/hit2[0-4]*']),
    'heroDown': ('Hero falls', ['kenney/kenney_music-jingles/**/jingles_PIZZI0[0-5]*', 'kenney/kenney_music-jingles/**/jingles_STEEL0[0-5]*']),
    'revive': ('Hero revives', [M + '45_Charge*', L + 'teleport-spell/*', 'kenney/kenney_music-jingles/**/jingles_STEEL1[0-3]*']),
    'hit': ('Spell hits a mob (very frequent)', [K + 'impact-sounds/**/impactGeneric_light_00[0-4]*', L + '37-hitspunches/**/hit3[0-4]*']),
    'crit': ('Critical hit', [K + 'impact-sounds/**/impactPlate_heavy_00[0-2]*', K + 'impact-sounds/**/impactPunch_heavy_00[0-2]*']),
    'pop': ('A mob dies (very frequent)', [K + 'interface-sounds/**/drop_00*', K + 'interface-sounds/**/pluck_00*', K + 'impact-sounds/**/impactSoft_medium_00[3-4]*']),
    'eliteDown': ('Elite dies', [L + '5-break-crunch-impacts/**/*', K + 'impact-sounds/**/impactMining_00[0-2]*']),
    'clang': ('Door god shield blocks', [K + 'impact-sounds/**/impactMetal_heavy_00[0-2]*', K + 'impact-sounds/**/impactMetal_medium_00[0-2]*', L + 'metal-interactions/**/metal_interaction*']),
    'nova': ('Buddha palm', [M + '30_Earth*', L + 'earth-element-magic-spell/*.ogg', K + 'impact-sounds/**/impactSoft_heavy_00[3-4]*']),
    'meteor': ('Meteor ball', [M + '04_Fire*', L + '5-break-crunch-impacts/**/*0[1-2]*']),
    'field': ('Incense field', [M + '25_Wind*', M + '46_Poison*']),
    'zap': ('Vajra thunder', [M + '18_Thunder*', K + 'interface-sounds/**/glitch_00*']),
    'bloom': ('Lotus step blooms', [K + 'interface-sounds/**/glass_00[0-5]*', K + 'interface-sounds/**/pluck_00*']),
    'roar': ('Lion roar sutra', [L + 'monster-or-beast-sounds/**/Beast Growl*', L + 'monster-or-beast-sounds/**/Demon Growl*']),
    'bell': ('Golden bell shield up', [K + 'impact-sounds/**/impactBell_heavy_00*', 'oga/pleasing-bell.wav']),
    'bellBreak': ('Golden bell bursts', [K + 'impact-sounds/**/impactGlass_heavy_00[0-2]*', M + '13_Ice*', L + 'ice-spells/**/*']),
    'splash': ('Water ghost / carp surfaces', [L + '6-short-water-splashes/**/*', M + '22_Water*']),
    'howl': ('Wolf howl', [L + 'animal-or-beast-sounds/**/Voice*', L + 'monster-or-beast-sounds/**/Spirit Shout*']),
    'summon': ('Boss summons', [L + 'ghost-monster-voice-moaning-growling/**/*0[1-4]*', L + 'ghost/*', L + 'monster-or-beast-sounds/**/Children Spirit*']),
    'bossCast': ('Boss casts', [L + 'monster-or-beast-sounds/**/Demon Call*', M + '45_Charge*']),
    'windup': ('Boss winds up a slam', [L + 'metal-interactions/**/metal_swing*', L + 'swish-bamboo-stick-weapon-swhoshes/**/swosh-3[0-3]*', M + '45_Charge*']),
    'slam': ('Boss slams the ground', [K + 'impact-sounds/**/impactMining_00[2-4]*', K + 'impact-sounds/**/impactPlate_heavy_00[3-4]*', L + '5-break-crunch-impacts/**/*0[3-5]*']),
    'bossDown': ('Boss dies', [L + 'monster-or-beast-sounds/**/Dieing Beast*', L + 'monster-or-beast-sounds/**/Demon Growl*']),
    'blast': ('Poison zone bursts', [M + '46_Poison*', L + '5-break-crunch-impacts/**/*', K + 'impact-sounds/**/impactGlass_medium_00[0-2]*']),
    'gem': ('Gem picked up (frequent)', [K + 'interface-sounds/**/select_00[1-5]*', K + 'interface-sounds/**/tick_00*', K + 'rpg-audio/**/handleCoins*']),
    'levelUp': ('Level up', ['kenney/kenney_music-jingles/**/jingles_HIT0[0-8]*', 'kenney/kenney_music-jingles/**/jingles_STEEL0[6-9]*']),
    'pick': ('Card picked', [K + 'interface-sounds/**/confirmation_00*', K + 'interface-sounds/**/maximize_00[1-4]*']),
    'wave': ('Boss / elite wave starts', [K + 'impact-sounds/**/impactBell_heavy_00[2-4]*', 'kenney/kenney_music-jingles/**/jingles_HIT1[0-6]*']),
    'cleared': ('Chapter cleared', ['kenney/kenney_music-jingles/**/jingles_PIZZI1[0-6]*', 'kenney/kenney_music-jingles/**/jingles_STEEL1[4-6]*', 'kenney/kenney_music-jingles/**/jingles_NES1[0-6]*']),
    # recordings for the cues that were synth until S-A (docs/art-direction.md "Sound"); a clip of a
    # longer recording is "file@start#seconds", chest composites (source/mix/) are in SOURCES.md
    'zen': ('Hero stops: Zen (soft, every stop)', [B + 'tibetan-bowl-struck-s1110*@0.07#3', B + 'tibetan-bowl-struck-[234]-*@0#3', B + 'small-bell-1-*@0#3', O + '100-cc0-sfx/bell_0[1-3]*']),
    'heartbeat': ('Low-health heartbeat (one beat, up to every 0.45 s)', [B + 'heartbeat-[12]-*', B + 'heart-beat-4-*@0.9#0.55', B + 'heart-beat-5-*@0.61#0.5', O + 'heartbeat-single-sound/heartbeat.mp3_.flac@0.1#0.85', O + 'heartbeat-sounds/heartbeat_fast_0.wav@0#0.5', O + 'heartbeat-sounds/heartbeat_slow_0.wav@0#0.85']),
    'uiOpen': ('A panel opens (paper rustle, scroll unroll)', [O + 'opening-and-closing-a-map-sounds/snd_use_map.wav', B + 'road-map-10-*', B + 'great-page-that-turns-1-*', B + 'turned-page-*', KR + 'bookOpen*', O + '10-book-page-flips/book_flip.[1-3].ogg']),
    'uiClose': ('A panel closes', [O + 'opening-and-closing-a-map-sounds/snd_close_map.wav', KR + 'bookClose*', O + '80-cc0-rpg-sfx/book_0[1-2]*', O + '100-cc0-metal-and-wood-sfx/wood_close_0*', B + 'paper-s0785*@0.16#1.1']),
    'uiTab': ('A tab (a softer wood block)', [B + 'block-meinl-in-wood-*@0.1#0.8', B + 'block-meinl-in-wood-*@0.92#0.9', B + 'block-1-*', O + '80-cc0-rpg-sfx/wood_0[1-3]*', K + 'ui-audio/Audio/click[1-3]*']),
    'deal': ('A card dealt (three in a row)', [KC + 'card-place-[1-4]*', KC + 'card-slide-[1-4]*', KC + 'card-shove-[1-2]*']),
    'stamp': ("A seal stamp's thump (card picked, reward stamped)", [B + 'gavel-1-blow-*', O + '100-cc0-metal-and-wood-sfx/wood_slam_0[1-3]*', O + '100-cc0-metal-and-wood-sfx/wood_hit_0[1-3]*', KR + 'bookPlace[1-3]*', O + '100-cc0-sfx/slam_0[1-3]*']),
    'coin': ('A coin counted (a counter ticks many times a second)', [KC + 'chip-lay-[1-3]*', B + 'coin-in-cup-[12]-*', O + '80-cc0-rpg-sfx/item_coins_0[1-2]*', O + 'coin-sounds-1/CoinSounds/Coin[0-3].mp3', O + 'gold-coin-6/coin.flac', O + 'fantasy-accessory-sfx-library/sfx/coinflip-0[1-2]*']),
    'chest': ('A chest opens (lacquer lid, then coins)', ['mix/chest-*', O + 'open-chest-sfx/open chest_0.wav', O + '100-cc0-sfx/wooded_box_open*', B + 'wooden-drawer-opening-*', B + 'metal-box-lid-*@0.25#1.4', O + 'sack-of-gold/gold_sack.wav']),
    'tap': ('UI button tap', [K + 'interface-sounds/**/click_00*', K + 'interface-sounds/**/select_00[6-8]*', K + 'interface-sounds/**/switch_00[1-3]*']),
}

MUSIC = {
    'music.lobby': ('Lobby music (calm, loops)', ['oga/asianoriental1_0.ogg', 'oga/menu_1.mp3', 'itch/**/*.*']),
    'music.battle': ('Battle music (driving, loops)', ['oga/chipnese_2.ogg', 'oga/menu_1.mp3', 'itch/**/*.*']),
    'music.boss': ('Boss music (mid-boss and boss waves, loops)', ['oga/boss/**/*.ogg', 'oga/boss/**/*.wav', 'oga/boss/**/*.mp3']),
    # one track per later map (maps 1 and 2 keep music.battle); streamed, so none adds to the first load
    'music.snow': ('Map 3, the snow pass (cold, steady, loops)', [MU + 'hot-springs-town/hot_spring_town.ogg', MU + 'koto-booth/kotobooth.ogg', MU + 'sugimai/sujijami.ogg', MU + 'asianoriental1/asianoriental1.ogg']),
    'music.market': ('Map 4, the ghost market (eerie, bustling, loops)', [MU + 'tyhosi-asian-sparrow-4-kimono-market-zone/asiansparrow4.ogg', MU + 'samurai-champloo-insipired-loop/ChamplooEndingLoopLoPass_1.mp3', MU + 'tyhosiasian/tyhosiasian.ogg', MU + 'dark-shrine-loop/qubodup-yd-DarkShrineLoop-OpenGameArt.ogg']),
    'music.peak': ('Map 5, Demon Peak (driving, dark, loops)', [MU + 'prepare-your-swords/prepare_your_swords.ogg', MU + 'bosskoto/boss_koto.mp3', MU + 'looping-japanese-fight-track/BeepBox-Song_0.wav', MU + 'fight-run-breath-deeply/Komiku*deeply.mp3']),
}

AUDIO = ('.wav', '.ogg', '.mp3', '.flac')


def seconds(path: str) -> float:
    r = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', path],
                       capture_output=True, text=True)
    try:
        return float(r.stdout.strip())
    except ValueError:
        return 0.0


def expand(src: str, globs: list[str]) -> list[dict]:
    """Candidates as {v: the pick ("source/<rel>[@start][#seconds]"), d: its length in seconds}."""
    out: list[dict] = []
    for g in globs:
        g, at, clip = g.partition('@')
        for p in sorted(glob.glob(os.path.join(src, g), recursive=True)):
            rel = 'source/' + os.path.relpath(p, src).replace(os.sep, '/')
            v = rel + at + clip
            if p.lower().endswith(AUDIO) and 'Preview' not in rel and all(c['v'] != v for c in out):
                d = float(clip.partition('#')[2]) if clip else seconds(p)
                out.append({'v': v, 'd': round(d, 2)})
    return out


def same(pick: str, v: str) -> bool:
    """Whether a pick marks a candidate: a pick may add a "#seconds" cut to it (the page's same())."""
    return pick == v or ('#' not in v and pick.startswith(v + '#'))


def candidates(src: str, globs: list[str], current: str | None, authors: list[tuple[str, str]]) -> list[dict]:
    """The slot's candidates that may ship (audio_build refuses a credited non-CC0 one), with the
    slot's current pick first when the globs miss it, so it can be heard against the others."""
    def ships(v: str) -> bool:
        who = audio_build.credit(v.removeprefix('source/'), authors)
        return who == 'unknown' or '(CC0)' in who
    out = [c for c in expand(src, globs) if ships(c['v'])]
    if current and current != 'synth' and not any(same(current, c['v']) for c in out):
        path = os.path.join(src, current.removeprefix('source/').partition('#')[0].partition('@')[0])
        clip = current.partition('#')[2]
        out.insert(0, {'v': current, 'd': round(float(clip) if clip else seconds(path), 2)})
    for c in out:
        if current and same(current, c['v']):
            c['now'] = True
    return out


def base_url(page_dir: str, src: str) -> str:
    """How the page reaches the downloads: a relative path when it can, else a file: URL."""
    try:
        return urllib.parse.quote(os.path.relpath(src, page_dir).replace(os.sep, '/')) + '/'
    except ValueError:
        return 'file:///' + urllib.parse.quote(os.path.abspath(src).replace(os.sep, '/')) + '/'


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument('--theme', choices=['monk', 'corgi'], default='monk')
    ap.add_argument('--source', default=SRC)
    ap.add_argument('--serve', type=int, nargs='?', const=8765, metavar='PORT')
    a = ap.parse_args()
    corgi = a.theme == 'corgi'
    page_dir = os.path.join(ROOT, 'corgi') if corgi else ROOT
    slots = {**audio_corgi.CUES, **audio_corgi.MUSIC} if corgi else {**CUES, **MUSIC}
    with open(os.path.join(page_dir, 'picks.json'), encoding='utf-8') as f:
        defaults = json.load(f)
    authors = audio_corgi.AUTHORS if corgi else audio_build.AUTHORS
    sections = [{'key': k, 'what': what, 'files': candidates(a.source, globs, defaults.get(k), authors)}
                for k, (what, globs) in slots.items()]
    data = {'slots': sections, 'defaults': defaults, 'base': base_url(page_dir, a.source),
            'store': 'hk.audition' + ('.corgi' if corgi else ''), 'maxSfx': MAX_SFX, 'kbps': KB_PER_S}
    page = TEMPLATE.replace('__TITLE__', 'Corgi sound audition' if corgi else 'Sound audition')
    page = page.replace('__DATA__', html.escape(json.dumps(data), quote=False))
    with open(os.path.join(page_dir, 'audition.html'), 'w', encoding='utf-8') as f:
        f.write(page)
    total = sum(len(s['files']) for s in sections)
    empty = [s['key'] for s in sections if not s['files']]
    print(f'{len(sections)} slots, {total} candidates; empty: {empty or "none"}')
    if a.serve:
        serve(page_dir, a.source, a.serve)


class Handler(http.server.SimpleHTTPRequestHandler):
    """The page's folder, with /source/ mapped to the downloads."""

    def __init__(self, *args, source: str, **kw):
        self.source = source
        super().__init__(*args, **kw)

    def translate_path(self, path: str) -> str:
        if path.startswith('/source/'):
            rel = urllib.parse.unquote(path.split('?', 1)[0].removeprefix('/source/'))
            full = os.path.abspath(os.path.join(self.source, rel))
            return full if full.startswith(os.path.abspath(self.source) + os.sep) else self.source + os.sep + '-'
        return super().translate_path(path)


def serve(page_dir: str, source: str, port: int) -> None:
    handler = functools.partial(Handler, directory=page_dir, source=source)
    with http.server.ThreadingHTTPServer(('127.0.0.1', port), handler) as httpd:
        print(f'serving http://127.0.0.1:{port}/audition.html (Ctrl+C stops)')
        httpd.serve_forever()


TEMPLATE = """<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>__TITLE__</title>
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>
:root{--bg:#f7f5f0;--fg:#222;--card:#fff;--line:#ddd;--pick:#e8a317}
@media (prefers-color-scheme:dark){:root{--bg:#1b1b1b;--fg:#eee;--card:#262626;--line:#444}}
body{background:var(--bg);color:var(--fg);font:15px/1.4 system-ui,sans-serif;margin:0 auto;max-width:980px;padding:16px}
h1{font-size:20px}section{background:var(--card);border:1px solid var(--line);border-radius:8px;padding:10px 12px;margin:10px 0}
section.done{border-color:var(--pick)}h2{font-size:15px;margin:0 0 6px}h2 small{font-weight:normal;opacity:.7}
.opts{display:flex;flex-wrap:wrap;gap:6px}button{font:inherit;border:1px solid var(--line);background:transparent;color:var(--fg);border-radius:6px;padding:4px 8px;cursor:pointer}
button.bad{border-color:#c33;color:#c33}button.on{background:var(--pick);color:#000;border-color:var(--pick)}button.playing{outline:2px solid var(--pick)}
button small{opacity:.6}
#out{width:100%;height:140px;font:12px monospace;background:var(--card);color:var(--fg);border:1px solid var(--line)}
.bar{position:sticky;top:0;background:var(--bg);padding:6px 0;z-index:1;display:flex;gap:12px;align-items:center;flex-wrap:wrap}
</style></head><body>
<h1>__TITLE__</h1>
<p>▶ plays a candidate, ✓ picks it (click again to unpick). "Keep synth" keeps today's generated sound. Picks start from the
shipped picks.json and are kept in this browser; copy the JSON at the bottom back to Claude. Each candidate shows its length;
the bar shows roughly how big the picks ship (effects capped at 3 s, 96 kbps).</p>
<div class="bar"><span id="count"></span><span id="err" style="color:#c33"></span><span id="size"></span><button id="reset">Reset to picks.json</button></div>
<div id="list"></div>
<h2>Picks</h2><textarea id="out" readonly></textarea>
<script id="data" type="application/json">__DATA__</script>
<script>
const data = JSON.parse(document.getElementById('data').textContent);
const slots = data.slots;
let picks = Object.assign({}, data.defaults);
try { const kept = localStorage.getItem(data.store); if (kept) picks = JSON.parse(kept); } catch {}
const audio = new Audio();
let playingBtn = null, stopTimer = 0;
// "source/<rel>[@start][#seconds]" -> the file, where to start and how long to play
const base = location.protocol.startsWith('http') ? '/source/' : data.base;
function parse(v) {
  const [head, cut] = v.split('#');
  const [path, at] = head.split('@');
  return { url: base + path.slice(7).split('/').map(encodeURIComponent).join('/'), start: +(at || 0), len: cut ? +cut : 0 };
}
function stop() { clearTimeout(stopTimer); audio.pause(); if (playingBtn) playingBtn.classList.remove('playing'); playingBtn = null; }
function play(v, btn) {
  stop();
  const c = parse(v);
  audio.src = c.url;
  audio.onloadedmetadata = () => {
    audio.currentTime = c.start;
    audio.play().catch((e) => { document.getElementById('err').textContent = 'Could not play: ' + e.message; stop(); });
    if (c.len) stopTimer = setTimeout(stop, c.len * 1000);
  };
  playingBtn = btn; btn.classList.add('playing');
}
audio.onended = stop;
audio.onerror = () => {
  if (!playingBtn) return;
  playingBtn.classList.add('bad');
  document.getElementById('err').textContent = 'Could not load ' + decodeURIComponent(audio.src) +
    (location.protocol.startsWith('http') ? '' : ': run python tools/audio_audition.py --serve and open the page it prints');
  stop();
};
audio.onplaying = () => { document.getElementById('err').textContent = ''; };
const lengths = {};
for (const s of slots) for (const f of s.files) lengths[f.v] = f.d;
function shipped(key, v) {
  const d = lengths[v] ?? lengths[v.split('#')[0]] ?? 0;
  const cut = v.includes('#') ? +v.split('#').pop() : Infinity;
  return (key.startsWith('music') ? d : Math.min(d, cut, data.maxSfx)) * data.kbps;
}
function save() {
  try { localStorage.setItem(data.store, JSON.stringify(picks)); } catch {}
  document.getElementById('out').value = JSON.stringify(picks, null, 1);
  const n = Object.keys(picks).length;
  document.getElementById('count').textContent = n + ' / ' + slots.length + ' picked';
  let kb = 0;
  for (const [k, v] of Object.entries(picks)) if (v !== 'synth') kb += shipped(k, v);
  document.getElementById('size').textContent = '≈ ' + (kb / 1024).toFixed(2) + ' MB shipped';
}
const marks = [];
const list = document.getElementById('list');
for (const s of slots) {
  const sec = document.createElement('section');
  sec.innerHTML = '<h2>' + s.key + ' <small>' + s.what + '</small></h2><div class="opts"></div>';
  const opts = sec.querySelector('.opts');
  const btns = [];
  // a pick may add a "#seconds" cut to a candidate: it still marks that candidate
  const same = (pick, v) => pick === v || (!!pick && !v.includes('#') && pick.startsWith(v + '#'));
  const mark = () => { for (const b of btns) b.classList.toggle('on', same(picks[s.key], b.dataset.v)); sec.classList.toggle('done', !!picks[s.key]); };
  const add = (label, value, d) => {
    const wrap = document.createElement('span');
    if (value !== 'synth') {
      const p = document.createElement('button');
      p.innerHTML = '▶ ' + label.replace(/&/g, '&amp;').replace(/</g, '&lt;') + ' <small>' + d.toFixed(2) + 's</small>'; p.title = value;
      p.onclick = () => play(value, p);
      wrap.appendChild(p);
    }
    const b = document.createElement('button');
    b.textContent = value === 'synth' ? 'Keep synth' : '✓'; b.dataset.v = value;
    b.onclick = () => {
      if (same(picks[s.key], value)) delete picks[s.key];
      else picks[s.key] = same(data.defaults[s.key], value) ? data.defaults[s.key] : value;
      mark(); save();
    };
    wrap.appendChild(b);
    btns.push(b); opts.appendChild(wrap);
  };
  for (const f of s.files) {
    const [head] = f.v.split('#');
    const [path, at] = head.split('@');
    add((f.now ? '(now) ' : '') + path.split('/').pop().replace(/\\.(wav|ogg|mp3|flac)$/i, '') + (at ? ' @' + at : ''), f.v, f.d);
  }
  if (!s.key.startsWith('music')) add('Synth', 'synth', 0);
  marks.push(mark); mark(); list.appendChild(sec);
}
document.getElementById('reset').onclick = () => { picks = Object.assign({}, data.defaults); for (const m of marks) m(); save(); };
save();
</script></body></html>
"""

if __name__ == '__main__':
    main()
