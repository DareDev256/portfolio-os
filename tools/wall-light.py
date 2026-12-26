#!/usr/bin/env python3
"""The colour each wall clip throws into the room: ten readings a second, four bytes each (red, green, blue, how bright).

Run it after changing a clip in public/assets/gate/work/wall-*.mp4:  python3 tools/wall-light.py
It rewrites js/gate/wall-light.js. The keys are the piece ids of js/gate/wall.js, with -s for the cut a tall phone shows, and
it stops if a clip is missing.
"""
import pathlib, re, subprocess, sys

HERE = pathlib.Path(__file__).resolve().parent.parent
FOUND = re.findall(r"^    '?([\w-]+)'?: \{ file: '(\w+)'(.*)", (HERE / 'js/gate/wall.js').read_text(), re.M)
# `wide` marks the six music videos, which are the Monitor's files.
CLIPS = {piece: ('public/assets/system/reel/film-' if 'wide: true' in rest else 'public/assets/gate/work/wall-') + name for piece, name, rest in FOUND}
if len(CLIPS) < 5: sys.exit('wall-light: could not read the clips in js/gate/wall.js')

# Light adds up in linear light, so a small flame outshines a large dark blue wall.
LINEAR = [(v / 255 / 12.92) if v / 255 <= .04045 else ((v / 255 + .055) / 1.055) ** 2.4 for v in range(256)]
screen = lambda v: v * 12.92 if v <= .0031308 else 1.055 * v ** (1 / 2.4) - .055

lines = []
for piece, name in [pair for piece, name in CLIPS.items() for pair in ((piece, name), (piece + '-s', name + '-s'))]:
    clip = HERE / f'{name}.mp4'
    if not clip.exists(): sys.exit(f'wall-light: {clip} is missing')
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(clip), '-vf', 'fps=10,scale=48:27:flags=area', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True, check=True).stdout
    step, line = 48 * 27 * 3, ''
    for i in range(len(raw) // step):
        px = raw[i * step:(i + 1) * step]
        r, g, b = (screen(sum(LINEAR[v] for v in px[c::3]) / 48 / 27) for c in range(3))
        top = max(r, g, b, .02)
        # The hue is pushed a little, the way a wall of light colours a face more than a print would.
        rich = [(v / top) ** 2.6 for v in (r, g, b)]
        line += ''.join('%02x' % round(v * 255) for v in [*rich, min(1, (r + g + b) / 3 * 1.35 + .10)])
    if not line: sys.exit(f'wall-light: no picture in {clip}')
    lines.append(f"    '{piece}': '{line}',")
    print(piece, len(line) // 8, 'readings')

(HERE / 'js/gate/wall-light.js').write_text(
    '// Made by tools/wall-light.py from the wall clips. Run it again when a clip changes; do not edit by hand.\n'
    '// Ten readings a second, four bytes each: red, green, blue, how bright.\nexport const LIGHT = {\n' + '\n'.join(lines) + '\n};\n')
