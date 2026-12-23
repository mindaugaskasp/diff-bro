#!/usr/bin/env python3
# 2026-12-23 sixth design audit: joins each finding's parts, turns the measured spots of the
# Before and of each After into percentages of the joined image, and builds one 18-theme
# strip per After. Run on the host from the repo root: python3 design/render/audit-1223-compose.py [id ...]
import json, os, subprocess, sys

BA = 'design/render/out/audit-1223/ba'
PUB = 'design/render/out/audit-1223/pub'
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

def joined_size(stack, sizes):
    widths = [size[0] for size in sizes]
    heights = [size[1] for size in sizes]
    gaps = GAP * (len(sizes) - 1)
    return [max(widths), sum(heights) + gaps] if stack == 'down' else [sum(widths) + gaps, max(heights)]

def placed_marks(stack, parts, scale, sizes_of, marks_of):
    sizes = [[size[0] * scale, size[1] * scale] for size in map(sizes_of, parts)]
    full_w, full_h = joined_size(stack, sizes)
    marks = []
    offset = 0
    for place, part in enumerate(parts):
        width, height = sizes[place]
        for mark in marks_of(part):
            left = max(0, mark['x'] * scale - PAD)
            top = max(0, mark['y'] * scale - PAD)
            right = min(width, (mark['x'] + mark['width']) * scale + PAD)
            bottom = min(height, (mark['y'] + mark['height']) * scale + PAD)
            if right <= left or bottom <= top:
                print('  mark outside its part:', part['name'], mark['number'])
                continue
            if stack == 'down':
                top, bottom = top + offset, bottom + offset
            else:
                left, right = left + offset, right + offset
            marks.append({'n': mark['number'], 'x': round(100 * left / full_w, 2), 'y': round(100 * top / full_h, 2),
                          'w': round(100 * (right - left) / full_w, 2), 'h': round(100 * (bottom - top) / full_h, 2)})
        offset += (height if stack == 'down' else width) + GAP
    return [full_w, full_h], marks

def strip(name, variant, width):
    tile = '2x' if width > 1300 else ('3x' if width > 800 else '6x')
    args = ['montage', '-font', FONT, '-pointsize', '22', '-background', '#808080', '-fill', 'white']
    for theme in OTHERS:
        args += ['-label', theme, f'{PUB}/{name}-after-{variant}-{theme}.jpg']
    args += ['-tile', tile, '-geometry', f'{min(width, 900)}x+8+8>', '-quality', '74', f'{PUB}/{name}-themes-{variant}.jpg']
    run(*args)
    for theme in OTHERS:
        os.remove(f'{PUB}/{name}-after-{variant}-{theme}.jpg')

for name, finding in found.items():
    if only and name not in only:
        continue
    parts = finding['parts']
    stack = finding['stack']
    scale = finding.get('scale', 2)
    states = ['before'] + [f'after-{variant}' for variant in finding['variants']]
    for state in states:
        for theme in SHOWN + (OTHERS if state != 'before' else []):
            ext = 'png' if theme in SHOWN else 'jpg'
            sources = [f"{BA}/{part['name']}-{state}-{theme}.{ext}" for part in parts]
            join(stack, sources, f'{PUB}/{name}-{state}-{theme}.{ext}', 'none' if ext == 'png' else '#808080')
    size, marks = placed_marks(stack, parts, scale, lambda part: [part['width'], part['height']], lambda part: part['marks'])
    after = {}
    fixed = {}
    for variant in finding['variants']:
        after[variant], fixed[variant] = placed_marks(
            stack, parts, scale, lambda part: part['sizes'][variant], lambda part: part.get('changed', {}).get(variant, []))
        strip(name, variant, after[variant][0])
    final[name] = {'size': size, 'after': after, 'marks': marks, 'fixed': fixed}
    print(name, size, after, len(marks), 'marks')

json.dump(final, open(f'{PUB}/marks.json', 'w'), indent=1)
