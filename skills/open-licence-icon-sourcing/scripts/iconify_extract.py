#!/usr/bin/env python3
"""Write chosen icons from an Iconify JSON icon set as standalone SVG files, with a licence check.

An Iconify set ships as an npm package, for example @iconify-json/fluent-emoji-flat, holding
icons.json (the drawings) and info.json (name, author, licence). Get it without running anything:

    mkdir -p /tmp/iconset && cd /tmp/iconset && npm pack @iconify-json/fluent-emoji-flat && tar xzf *.tgz

Then, from another directory:

    python3 -I iconify_extract.py /tmp/iconset/package OUT_DIR man=man-medium fox=fox cool=smiling-face-with-sunglasses

Each KEY=ICON pair writes OUT_DIR/KEY.svg from the set's icon ICON (aliases are followed). The script
prints the set's licence first and refuses to write anything when the licence is missing or not on the
allow list, and it refuses any drawing that holds script, event handlers, foreignObject or external links.
"""
import json
import os
import re
import sys

ALLOWED = {'MIT', 'Apache-2.0', 'ISC', 'BSD-2-Clause', 'BSD-3-Clause', 'CC0-1.0', 'CC-BY-4.0', 'OFL-1.1'}
NEEDS_CREDIT = {'CC-BY-4.0'}
UNSAFE = re.compile(r'<script|<foreignObject|\son[a-z]+\s*=|(?:xlink:)?href\s*=\s*["\'](?!#)|javascript:', re.I)


def main(argv):
    if len(argv) < 3 or not all('=' in a for a in argv[2:]):
        print(__doc__)
        return 2
    pkg, out, pairs = argv[0], argv[1], [a.split('=', 1) for a in argv[2:]]
    with open(os.path.join(pkg, 'info.json'), encoding='utf-8') as f:
        info = json.load(f)
    lic = (info.get('license') or {})
    spdx = lic.get('spdx') or ''
    author = (info.get('author') or {}).get('name', '?')
    print(f"set: {info.get('name')} by {author}; licence: {lic.get('title', 'NONE')} ({spdx or 'no SPDX id'}) {lic.get('url', '')}")
    if spdx not in ALLOWED:
        print('refused: the licence is missing or not on the allow list; read it yourself before using this set')
        return 1
    if spdx in NEEDS_CREDIT:
        print('note: this licence needs visible credit to the author wherever the icons are shown or listed')
    with open(os.path.join(pkg, 'icons.json'), encoding='utf-8') as f:
        data = json.load(f)
    icons, aliases = data['icons'], data.get('aliases', {})
    os.makedirs(out, exist_ok=True)
    total, bad = 0, 0
    for key, name in pairs:
        if not re.fullmatch(r'[a-z0-9-]{1,40}', key):
            print(f'{key}: refused, keys are short lowercase names'); bad += 1; continue
        src = name
        while src not in icons and src in aliases:
            src = aliases[src]['parent']
        if src not in icons:
            print(f'{key}: no icon named {name}'); bad += 1; continue
        icon = icons[src]
        body = icon['body']
        if UNSAFE.search(body):
            print(f'{key}: refused, the drawing holds script, handlers or external links'); bad += 1; continue
        w = icon.get('width', data.get('width', 16))
        h = icon.get('height', data.get('height', 16))
        svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}">{body}</svg>'
        with open(os.path.join(out, f'{key}.svg'), 'w', encoding='utf-8') as f:
            f.write(svg)
        total += len(svg.encode('utf-8'))
        print(f'{key}: {src} {len(svg.encode("utf-8"))} bytes')
    print(f'wrote {len(pairs) - bad} file(s), {total} bytes in all; {bad} problem(s)')
    return 1 if bad else 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
