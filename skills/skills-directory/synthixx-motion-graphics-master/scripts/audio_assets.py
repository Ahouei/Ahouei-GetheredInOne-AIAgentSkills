#!/usr/bin/env python3
"""Premium SFX + slow real music for this skill (all CC0). No synthesized sounds.
Audio is too big to ship inside the skill, so the first use downloads it once (checksum-verified) into a cache:
  SFX:   github.com/wyzowl/sfx-kit (320 recorded sounds, WAV 48 kHz/24-bit, pinned commit)
  music: 6 slow CC0 tracks from github.com/tomrodd/kolcut-music (list + sha256 in assets/music/manifest.json)

  python audio_assets.py --fetch                       # download/verify once (auto on first use)
  python audio_assets.py --find whoosh slow            # search the 320 SFX (id, tags, use_for)
  python audio_assets.py --music                       # list the slow music beds (moods: assets/music/CREDITS.md)
  python audio_assets.py <project> --sfx whoosh-slow-soft impact-medium-soft --music dreamers
        copies into <project>/public/sfx/<id>.wav and public/audio/music.mp3, prints each sound's sync offset
  python audio_assets.py --selfcheck
Place a sound so its sync point lands on the event: <Sequence from={eventFrame - syncFrames}>.
Env MGM_AUDIO_CACHE overrides the cache dir (default ~/.cache/motion-graphics-master-audio).
"""
import hashlib, json, os, shutil, subprocess, sys, urllib.request
from pathlib import Path

SKILL = Path(__file__).resolve().parent.parent
CACHE = Path(os.environ.get('MGM_AUDIO_CACHE', Path.home() / '.cache/motion-graphics-master-audio'))
SFX_REPO, SFX_COMMIT = 'https://github.com/wyzowl/sfx-kit.git', '92780e7ab0cdfb557497a988089c47f46e8c7412'
MUSIC_URL = 'https://github.com/tomrodd/kolcut-music/releases/download/v1/'
MANIFEST = json.loads((SKILL / 'assets/music/manifest.json').read_text())

def sha(p): return hashlib.sha256(p.read_bytes()).hexdigest()

def fetch():
    kit = CACHE / 'sfx-kit'
    if not (kit / 'sounds.json').exists():
        CACHE.mkdir(parents=True, exist_ok=True)
        subprocess.run(['git', 'clone', '-q', SFX_REPO, str(kit)], check=True)
        subprocess.run(['git', '-C', str(kit), 'checkout', '-q', SFX_COMMIT], check=True)
    (CACHE / 'music').mkdir(parents=True, exist_ok=True)
    for m in MANIFEST:
        p = CACHE / 'music' / m['file']
        if not p.exists() or sha(p) != m['sha256']:
            urllib.request.urlretrieve(MUSIC_URL + m['file'], p)
            if sha(p) != m['sha256']: p.unlink(); sys.exit(f"checksum mismatch: {m['file']} (not kept)")
    return kit

def sounds():
    kit = fetch()
    return kit, {s['id']: s for s in json.loads((kit / 'sounds.json').read_text())['sounds']}

def find(words):
    for s in sounds()[1].values():
        hay = ' '.join([s['id'], s['category'], *s.get('tags', []), *s.get('use_for', [])]).lower()
        if all(w.lower() in hay for w in words):
            print(f"{s['id']:34s} {s['duration']:5.2f}s sync {s['sync']['at']:.2f}s  {'; '.join(s.get('use_for', [])[:2])}")

def music_file(name):
    hits = [m['file'] for m in MANIFEST if name.lower() in m['file'].lower()]
    if len(hits) != 1: sys.exit(f'music "{name}": {len(hits)} matches; run --music')
    return CACHE / 'music' / hits[0]

def install(project, sfx, music, fps=30):
    kit, S = sounds()
    pub = Path(project) / 'public'
    (pub / 'sfx').mkdir(parents=True, exist_ok=True); (pub / 'audio').mkdir(parents=True, exist_ok=True)
    for i in sfx:
        if i not in S: sys.exit(f'unknown sound "{i}"; try --find')
        s = S[i]
        shutil.copy(kit / s['file'], pub / 'sfx' / f'{i}.wav')
        print(f"sfx/{i}.wav  sync {round(s['sync']['at'] * fps)}f ({s['sync']['meets']})  under-voice {s.get('under_voiceover_db', 0)} dB")
    if music:
        m = music_file(music); shutil.copy(m, pub / 'audio/music.mp3'); print(f'audio/music.mp3 <- {m.name}')

def selfcheck():
    kit, S = sounds()
    assert len(S) == 320, len(S)
    assert all((kit / s['file']).exists() for s in S.values()), 'missing sfx file'
    assert all(sha(CACHE / 'music' / m['file']) == m['sha256'] for m in MANIFEST)
    assert S['whoosh-slow-soft']['sync']['at'] > 0
    import tempfile
    with tempfile.TemporaryDirectory() as d:
        install(d, ['pop-small-in'], Path(MANIFEST[0]['file']).stem)
        assert (Path(d) / 'public/sfx/pop-small-in.wav').exists() and (Path(d) / 'public/audio/music.mp3').exists()
    print('selfcheck ok')

if __name__ == '__main__':
    a = sys.argv[1:]
    if not a or a[0] in ('-h', '--help'): print(__doc__)
    elif a[0] == '--selfcheck': selfcheck()
    elif a[0] == '--fetch': print('cached in', fetch().parent)
    elif a[0] == '--find': find(a[1:])
    elif a[0] == '--music' and len(a) == 1: print('\n'.join(m['file'] for m in MANIFEST)); print('moods: assets/music/CREDITS.md')
    else:
        proj, sfx, music, cur = a[0], [], None, None
        for x in a[1:]:
            if x in ('--sfx', '--music'): cur = x
            elif cur == '--sfx': sfx.append(x)
            elif cur == '--music': music = x
        install(proj, sfx, music)
