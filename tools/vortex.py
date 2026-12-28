# Enerji kasırgası (metin taşı efekti): dokudaki mavi enerji -> gri tonlu parlaklık haritası (gri/siyah yerler görünmez); renk oyunda taşa göre verilir.
# Kullanım: python3 tools/vortex.py girdi.glb client/models/props/kasirga.glb
import sys, io, copy, numpy as np, meshyout as M
from PIL import Image
from scipy.ndimage import grey_dilation
j, im, P, N, U, T, *_ = M.read(sys.argv[1]); c = np.asarray(Image.open(io.BytesIO(im[0][1])).convert('RGB').resize((1024, 1024), Image.LANCZOS)).astype(float); r, g, b = c[..., 0], c[..., 1], c[..., 2]
e = np.clip((b - r - 20) / 150, 0, 1) * (0.35 + 0.65 * np.clip((g - 60) / 150, 0, 1)) * 255
s = io.BytesIO(); Image.fromarray(e.astype('u1')).convert('RGB').resize((512, 512), Image.LANCZOS).save(s, 'WEBP', quality=85, method=6)
P = P - [(P[:, 0].min() + P[:, 0].max()) / 2, P[:, 1].min(), (P[:, 2].min() + P[:, 2].max()) / 2]; P = P / P[:, 1].max()   # boy 1, tabanı 0'da
t = T.reshape(-1, 3); a, b_, c_ = P[t[:, 0]], P[t[:, 1]], P[t[:, 2]]; E = np.stack([b_ - a, c_ - b_, a - c_], 1); k = np.linalg.norm(E, axis=2).argmax(1); d = E[np.arange(len(t)), k]; m = (a + b_ + c_) / 3
th = np.arctan2(m[:, 0], m[:, 2]); tan = d[:, 0] * np.cos(th) - d[:, 2] * np.sin(th); print('sarmal yönü', (tan * d[:, 1] * np.linalg.norm(d, axis=1)).sum() > 0 and '+' or '-', 'yarıçap', np.hypot(P[:, 0], P[:, 2]).max().round(3))
j = copy.deepcopy(j); j['textures'] = [{'sampler': 0, 'extensions': {'EXT_texture_webp': {'source': 0}}}]; j['materials'] = [{'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}}, 'doubleSided': True}]
j.setdefault('samplers', [{}]); j['extensionsUsed'] = j['extensionsRequired'] = ['EXT_texture_webp']
o = M.Out(j, [('image/webp', s.getvalue())]); o.write(sys.argv[2], [{'mesh': 0}], [o.mesh(P, N, U, T)]); print(len(t), 'üçgen')
