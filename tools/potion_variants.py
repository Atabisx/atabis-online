# "Dark magic potion" (CC-BY, r.m.kowalewski) glTF -> renk varyantı GLB'leri: sıvının rengi (doymuş pikseller) hedef tona çevrilir. Çıktı: client/models/items/iksir_<renk>.glb
import json, struct, io, os, sys
import numpy as np
from PIL import Image
SRC = sys.argv[1]; OUT = sys.argv[2]; TS = 512
g = json.load(open(os.path.join(SRC, 'scene.gltf'))); binb = open(os.path.join(SRC, 'scene.bin'), 'rb').read()
HUES = {'kirmizi': 358, 'mavi': 212, 'yesil': 125, 'sari': 46, 'mor': 272, 'beyaz': -1}
def shift(path, hue, sat_min=0.22):
    im = Image.open(path).convert('RGBA').resize((TS, TS), Image.LANCZOS); a = im.getchannel('A'); hsv = np.array(im.convert('RGB').convert('HSV')).astype(np.float32)
    if hue is not None:
        m = hsv[..., 1] / 255 > sat_min
        if hue == -1: hsv[..., 1][m] *= 0.12; hsv[..., 2][m] = np.minimum(255, hsv[..., 2][m] * 1.5 + 40)   # beyaz/gümüş
        else: hsv[..., 0][m] = hue / 360 * 255; hsv[..., 1][m] = np.minimum(255, hsv[..., 1][m] * 1.8 + 60); hsv[..., 2][m] = np.minimum(255, hsv[..., 2][m] * 1.5 + 30)   # canlı renk
    out = Image.fromarray(hsv.astype(np.uint8), 'HSV').convert('RGB'); out.putalpha(a); return out
for name, hue in HUES.items():
    bin_ = bytearray(binb)
    def add(b):
        while len(bin_) % 4: bin_.append(0)
        o = len(bin_); bin_.extend(b); return o, len(b)
    j = json.loads(json.dumps(g)); j.pop('animations', None)
    views = j['bufferViews']; images = []
    for key, f in (('baseColor', 'lambert1_baseColor.png'), ('emissive', 'lambert1_emissive.png')):
        im = shift(os.path.join(SRC, 'textures', f), hue); buf = io.BytesIO(); im.save(buf, 'PNG')
        o, n = add(buf.getvalue()); views.append({'buffer': 0, 'byteOffset': o, 'byteLength': n}); images.append({'bufferView': len(views) - 1, 'mimeType': 'image/png'})
    j['images'] = images; j['textures'] = [{'sampler': 0, 'source': 0}, {'sampler': 0, 'source': 1}]
    m = j['materials'][0]; m.pop('normalTexture', None); m.pop('occlusionTexture', None); m['emissiveTexture'] = {'index': 1}; m['emissiveFactor'] = [1.4, 1.4, 1.4]
    m['pbrMetallicRoughness'] = {'baseColorTexture': {'index': 0}, 'metallicFactor': 0.0, 'roughnessFactor': 0.35}
    j['buffers'] = [{'byteLength': len(bin_)}]
    js = json.dumps(j, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
    while len(bin_) % 4: bin_.append(0)
    p = os.path.join(OUT, f'iksir_{name}.glb')
    open(p, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(bin_)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(bin_), 0x004E4942) + bytes(bin_)); print(p, os.path.getsize(p) // 1024, 'KB')
