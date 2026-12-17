#!/usr/bin/env python3
# 2026-12-17 fourth design audit: joins each finding's parts, turns the measured problem
# spots into percentages of the joined image, and builds the 18-theme strips.
# Run on the host from the repo root: python3 design/render/audit-1217d-compose.py [id ...]
import json, os, subprocess, sys

BA = 'design/render/out/audit-1217d/ba'
PUB = 'design/render/out/audit-1217d/pub'
FONT = '/System/Library/Fonts/Supplemental/Arial.ttf'
SHOWN = ['dark', 'light']
OTHERS = ['solar', 'neon', 'contrast', 'nord', 'sepia', 'dim', 'beacon', 'meridian', 'linen', 'bloom', 'nyan', 'matrix', 'volcano', 'amber', 'tide', 'ember', 'graphite', 'vector']
GAP = 24
PAD = 4

os.makedirs(PUB, exist_ok=True)
found = json.load(open(f'{BA}/marks.json'))
only = sys.argv[1:]
final = json.load(open(f'{PUB}/marks.json')) if os.path.exists(f'{PUB}/marks.json') else {}

def run(*args):
    subprocess.run(list(args), check=True)

def join(stack, sources, target, ground):
    if len(sources) == 1:
        run('magick', sources[0], target)
        return
    spaced = []
    for place, source in enumerate(sources):
        if place:
            spaced += ['(', '-size', f'{GAP}x{GAP}', f'xc:{ground}', ')']
        spaced.append(source)
    run('magick', '-background', ground, '-gravity', 'NorthWest', *spaced, '-append' if stack == 'down' else '+append', '+repage', target)

for name, finding in found.items():
    if only and name not in only:
        continue
    parts = finding['parts']
    stack = finding['stack']
    for state in ['before', 'after']:
        for theme in SHOWN + (OTHERS if state == 'after' else []):
            ext = 'png' if theme in SHOWN else 'jpg'
            sources = [f"{BA}/{part['name']}-{state}-{theme}.{ext}" for part in parts]
            join(stack, sources, f'{PUB}/{name}-{state}-{theme}.{ext}', 'none' if ext == 'png' else '#808080')
    widths = [part['width'] * 2 for part in parts]
    heights = [part['height'] * 2 for part in parts]
    across = stack != 'down'
    full_w = sum(widths) + GAP * (len(parts) - 1) if across else max(widths)
    full_h = max(heights) if across else sum(heights) + GAP * (len(parts) - 1)
    marks = []
    offset = 0
    for place, part in enumerate(parts):
        for mark in part['marks']:
            left = max(0, mark['x'] * 2 - PAD)
            top = max(0, mark['y'] * 2 - PAD)
            right = min(widths[place], (mark['x'] + mark['width']) * 2 + PAD)
            bottom = min(heights[place], (mark['y'] + mark['height']) * 2 + PAD)
            if right <= left or bottom <= top:
                continue
            if across:
                left, right = left + offset, right + offset
            else:
                top, bottom = top + offset, bottom + offset
            marks.append({'n': mark['number'], 'x': round(100 * left / full_w, 2), 'y': round(100 * top / full_h, 2),
                          'w': round(100 * (right - left) / full_w, 2), 'h': round(100 * (bottom - top) / full_h, 2)})
        offset += (widths[place] if across else heights[place]) + GAP
    final[name] = {'size': [full_w, full_h], 'marks': marks}
    tile = '2x' if full_w > 1300 else ('3x' if full_w > 800 else '6x')
    strip = ['montage', '-font', FONT, '-pointsize', '22', '-background', '#808080', '-fill', 'white']
    for theme in OTHERS:
        strip += ['-label', theme, f'{PUB}/{name}-after-{theme}.jpg']
    strip += ['-tile', tile, '-geometry', f"{min(full_w, 900)}x+8+8>", '-quality', '74', f'{PUB}/{name}-themes.jpg']
    run(*strip)
    for theme in OTHERS:
        os.remove(f'{PUB}/{name}-after-{theme}.jpg')
    print(name, final[name]['size'], len(marks), 'marks')

json.dump(final, open(f'{PUB}/marks.json', 'w'), indent=1)
