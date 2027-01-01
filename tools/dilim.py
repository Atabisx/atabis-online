# Sadeleştirilemeyen ince dallı modeli (yuva, çalı: milyonlarca üçgen) 10-14 saydam katmana çevirir: her katman modelin o dilimdeki gerçek görüntüsüdür.
# Kullanım: python3 tools/dilim.py http://127.0.0.1:8123 /model/yolu.glb cikti.glb [--parlak 1.8]   (kökte /three ve /tools sunulmalı)
import sys, io, json, base64, struct
import numpy as np
from PIL import Image, ImageFilter
from playwright.sync_api import sync_playwright
kok, model, cik = sys.argv[1:4]
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-proxy-server']); g = b.new_page(viewport={'width': 1920, 'height': 1920})
    g.on('pageerror', lambda e: print('ERR', str(e)[:300])); g.goto(f'{kok}/tools/dilim.html?m={model}'); g.wait_for_function('window.done===1', timeout=280000); R = g.evaluate('window.sonuc'); b.close()
im = Image.open(io.BytesIO(base64.b64decode(R['png'].split(',')[1]))).convert('RGBA'); A = np.asarray(im).astype(np.float32); al = A[..., 3:] / 255
bl = np.asarray(Image.fromarray(np.concatenate([A[..., :3] * al, A[..., 3:]], 2).astype('u1'), 'RGBA').convert('RGBA').split()[3].filter(ImageFilter.GaussianBlur(6))).astype(np.float32)[..., None] / 255
pre = np.stack([np.asarray(Image.fromarray((A[..., i] * al[..., 0]).astype('u1')).filter(ImageFilter.GaussianBlur(6))) for i in range(3)], 2).astype(np.float32); ort = (A[..., :3] * al).sum((0, 1)) / al.sum()
if '--parlak' in sys.argv: KZ = float(sys.argv[sys.argv.index('--parlak') + 1]); A[..., :3] = 255 * (1 - (1 - A[..., :3] / 255) ** KZ) * [0.9, 0.96, 1.0]; pre = 255 * (1 - (1 - np.minimum(pre / np.maximum(bl, 0.02), 255) / 255) ** KZ) * bl; ort = 255 * (1 - (1 - ort / 255) ** KZ)
dol = np.where(bl > 0.02, pre / np.maximum(bl, 0.02), ort); rgb = np.where(al > 0.3, A[..., :3], dol); out = Image.fromarray(np.concatenate([np.clip(rgb, 0, 255), A[..., 3:]], 2).astype('u1'), 'RGBA')   # saydam yerlerin rengi dal rengiyle dolar: kenarda koyu çizgi kalmaz
s = io.BytesIO(); out.save(s, 'WEBP', quality=88, method=6, exact=True)
mn, mx, S = np.array(R['min']), np.array(R['max']), R['S']; P, N, U, I = [], [], [], []
for e, k, x, y, w, h in R['L']:
    u0, u1, v0, v1 = (x + .5) / S, (x + w - .5) / S, (y + .5) / S, (y + h - .5) / S; n = len(P)
    if e == 'z': q = [(mn[0], mx[1], k), (mx[0], mx[1], k), (mx[0], mn[1], k), (mn[0], mn[1], k)]
    elif e == 'x': q = [(k, mx[1], mx[2]), (k, mx[1], mn[2]), (k, mn[1], mn[2]), (k, mn[1], mx[2])]
    else: q = [(mn[0], k, mn[2]), (mx[0], k, mn[2]), (mx[0], k, mx[2]), (mn[0], k, mx[2])]
    P += q; U += [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]; N += [(0, 1, 0)] * 4; I += [n, n + 2, n + 1, n, n + 3, n + 2, n, n + 1, n + 2, n, n + 2, n + 3]   # iki yüz ayrı: normal hep yukarı kalır, arkası kararmaz
P = np.array(P, 'f4'); P -= [(mn[0] + mx[0]) / 2, mn[1], (mn[2] + mx[2]) / 2]; P = P.astype('f4'); D = [P.tobytes(), np.array(N, 'f4').tobytes(), np.array(U, 'f4').tobytes(), np.array(I, 'u2').tobytes(), s.getvalue()]; B = b''; V = []
for d in D: V.append({'buffer': 0, 'byteOffset': len(B), 'byteLength': len(d)}); B += d + b'\0' * (-len(d) % 4)
c = len(P); g = {'asset': {'version': '2.0', 'generator': 'dilim.py'}, 'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': [{'mesh': 0}], 'meshes': [{'primitives': [{'attributes': {'POSITION': 0, 'NORMAL': 1, 'TEXCOORD_0': 2}, 'indices': 3, 'material': 0}]}],
  'materials': [{'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}, 'metallicFactor': 0, 'roughnessFactor': 1}, 'alphaMode': 'MASK', 'alphaCutoff': 0.4, 'doubleSided': False}], 'textures': [{'extensions': {'EXT_texture_webp': {'source': 0}}}], 'images': [{'mimeType': 'image/webp', 'bufferView': 4}],
  'accessors': [{'bufferView': 0, 'componentType': 5126, 'count': c, 'type': 'VEC3', 'min': P.min(0).tolist(), 'max': P.max(0).tolist()}, {'bufferView': 1, 'componentType': 5126, 'count': c, 'type': 'VEC3'}, {'bufferView': 2, 'componentType': 5126, 'count': c, 'type': 'VEC2'}, {'bufferView': 3, 'componentType': 5123, 'count': len(I), 'type': 'SCALAR'}],
  'bufferViews': V, 'buffers': [{'byteLength': len(B)}], 'extensionsUsed': ['EXT_texture_webp'], 'extensionsRequired': ['EXT_texture_webp']}
js = json.dumps(g, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4); open(cik, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(B)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(B), 0x004E4942) + B); print(cik, len(I) // 3, 'üçgen', len(B) // 1024, 'KB')
