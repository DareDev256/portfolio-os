#!/usr/bin/env python3
"""The hooded figure of the void, with nothing in the file that his hood and pockets cover.

His face, hair and hands are never seen on the page, and since 6.2.0 they are not in the file either: what is warm in the picture of
his clothes is skin and becomes black, the eyes with it, and the picture of his hair is empty. Needs numpy and Pillow.

  python3 tools/shadow-model.py public/james-mock/james-j5.glb public/james-mock/james-shadow.glb
"""
import io, json, struct, sys
import numpy as np
from PIL import Image, ImageFilter

source, target = sys.argv[1:3]
raw = open(source, 'rb').read()
size = struct.unpack('<I', raw[12:16])[0]
doc, data = json.loads(raw[20:20 + size]), bytearray(raw[28 + size:])
names = [m.get('name') for m in doc['materials']]
if names != ['body', 'head', 'handL', 'handR', 'hair', 'hairline', 'tee', 'coat'] or len(doc['images']) != 3:
    sys.exit(f'refused: this is another model: {names}')


def picture(n):
    view = doc['bufferViews'][doc['images'][n]['bufferView']]
    at = view.get('byteOffset', 0)
    return view, at, Image.open(io.BytesIO(data[at:at + view['byteLength']]))


def swap(n, image, **how):
    """The new picture goes to the end of the file, and nothing stays where the old one was."""
    view, at, _ = picture(n)
    data[at:at + view['byteLength']] = bytes(view['byteLength'])
    while len(data) % 8: data.append(0)
    out = io.BytesIO(); image.save(out, 'WEBP', **how)
    view['byteOffset'], view['byteLength'] = len(data), out.tell()
    data.extend(out.getvalue())


def skin(image):
    r, _, b = (np.asarray(image.convert('RGB')).astype(int)[..., i] for i in range(3))
    return r - b > 12


clothes = picture(0)[2].convert('RGB')
mask = Image.fromarray((skin(clothes) * 255).astype('uint8'))
# Shut the eyes, and go a little over the edge.
mask = mask.filter(ImageFilter.MaxFilter(25)).filter(ImageFilter.MinFilter(19))
before = skin(clothes).mean()
clothes.paste((9, 8, 11), mask=mask)
swap(0, clothes, quality=82, method=6)
swap(1, Image.new('RGBA', (8, 8), (4, 3, 6, 0)), lossless=True)
left = max(skin(picture(0)[2]).mean(), skin(picture(1)[2]).mean())
if before < .05 or left > .0005: sys.exit(f'refused: {before:.1%} was skin and {left:.2%} still is')
while len(data) % 4: data.append(0)
doc['buffers'][0]['byteLength'] = len(data)
text = json.dumps(doc, separators=(',', ':')).encode()
text += b' ' * (-len(text) % 4)
with open(target, 'wb') as f:
    f.write(struct.pack('<4sII', b'glTF', 2, 28 + len(text) + len(data)) + struct.pack('<I4s', len(text), b'JSON') + text + struct.pack('<I4s', len(data), b'BIN\0') + data)
print(f'{before:.1%} of the picture was skin, {left:.2%} is')
