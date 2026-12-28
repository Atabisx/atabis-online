# Kristal modelinin renk çeşidi: biçim ve ışık-gölge aynı kalır, yalnız dokunun rengi kaydırılır (ruh taşları).
# Kullanım: python3 tools/gemtint.py kaynak.glb hedef.glb RENK_TONU(0-360) [--sat 1] [--val 1]
import argparse, io, copy, numpy as np, meshyout as M
from PIL import Image
ap = argparse.ArgumentParser(); ap.add_argument('src'); ap.add_argument('dst'); ap.add_argument('hue', type=float); ap.add_argument('--sat', type=float, default=1); ap.add_argument('--val', type=float, default=1); a = ap.parse_args()
j, im, P, N, U, T, *_ = M.read(a.src); h = np.asarray(Image.open(io.BytesIO(im[0][1])).convert('RGB').convert('HSV')).astype(float)
w = h[..., 1] * h[..., 2]; ang = h[..., 0] / 256 * 2 * np.pi; dom = np.arctan2((np.sin(ang) * w).sum(), (np.cos(ang) * w).sum())   # baskın renk tonu
d = (ang - dom + np.pi) % (2 * np.pi) - np.pi; h[..., 0] = ((a.hue / 360 + d * .55 / (2 * np.pi)) % 1) * 256; h[..., 1] = np.clip(h[..., 1] * a.sat, 0, 255); h[..., 2] = np.clip(h[..., 2] * a.val, 0, 255)
s = io.BytesIO(); Image.fromarray(np.clip(h, 0, 255).astype('u1'), 'HSV').convert('RGB').save(s, 'WEBP', quality=88, method=6)
j = copy.deepcopy(j); m = j['materials'][0]; m.pop('emissiveTexture', None); m.pop('emissiveFactor', None); m['extensions'] = {}
j['textures'] = [{'sampler': 0, 'extensions': {'EXT_texture_webp': {'source': i}}} for i in range(3)]; j.setdefault('samplers', [{}]); j['extensionsUsed'] = j['extensionsRequired'] = ['EXT_texture_webp']
o = M.Out(j, [('image/webp', s.getvalue())] + list(im[1:3])); o.write(a.dst, [{'mesh': 0}], [o.mesh(P, N, U, T)])
