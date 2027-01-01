# Obsidyen Kor Yumurtası (metin taşı): hafif gövde + doku renginden çıkarılan ışık haritası (lav çatlakları tam, mor damarlar kısık parlar).
# Kullanım: python3 tools/eggstone.py ara.glb client/models/mobs/metin_yumurta.glb [--tris 10000] [--isik lav|kor|yesil|kozmik|mavi|kendi]
# --isik: lav = obsidyen (varsayılan), kor = baştan sona kızıl taşta yalnız parlak çatlaklar, yesil = açık yeşil camlar, kendi = modelin kendi ışık haritası
import argparse, io, copy, numpy as np, meshyout as M
from PIL import Image
from scipy.ndimage import gaussian_filter
ap = argparse.ArgumentParser(); ap.add_argument('src'); ap.add_argument('dst'); ap.add_argument('--tris', type=int, default=10000); ap.add_argument('--isik', default='lav'); a = ap.parse_args()
j, im, P, N, U, T = M.read(a.src); P, N, U, T = M.simplify(P, N, U, T, a.tris); C = Image.open(io.BytesIO(im[0][1])).convert('RGB').resize((1024, 1024), Image.LANCZOS); c = np.asarray(C).astype(float); r, g, b = c[..., 0], c[..., 1], c[..., 2]
lava = np.clip((r - 1.45 * np.maximum(g, b) - 18) / 40, 0, 1) * np.clip((r - 50) / 60, 0, 1); vein = np.clip(((r + b) / 2 - g - 28) / 45, 0, 1) * (1 - lava) * .22; m = {'mavi': np.clip((b - r - 14) / 30, 0, 1) * np.clip((b - 60) / 50, 0, 1), 'kozmik': np.clip((np.minimum(g, b) - 150) / 70, 0, 1) * np.clip((b - r - 10) / 60, 0, 1) + .30 * np.clip((np.maximum(b, r) - g - 40) / 90, 0, 1), 'kor': np.clip((r - 165) / 70, 0, 1) * np.clip((r - b - 60) / 60, 0, 1), 'yesil': np.clip((g - 1.25 * b - 60) / 130, 0, 1) * .55}.get(a.isik, np.maximum(lava, vein)); k = gaussian_filter(m, .7)[..., None]; e = np.clip(c * k * 1.15, 0, 255).astype('u1'); print('ışık', (m > .5).mean().round(3))
def webp(i, q): s = io.BytesIO(); i.save(s, 'WEBP', quality=q, method=6); return ('image/webp', s.getvalue())
ims = [webp(C, 90)] + [webp(Image.open(io.BytesIO(d)).convert('RGB').resize((512, 512), Image.LANCZOS), 88) for _, d in im[1:3]] + [webp((Image.open(io.BytesIO(im[3][1])).convert('RGB') if a.isik == 'kendi' else Image.fromarray(e)).resize((512, 512), Image.LANCZOS), 88)]
j = copy.deepcopy(j); t = [{'sampler': 0, 'extensions': {'EXT_texture_webp': {'source': i}}} for i in range(4)]; j['textures'] = t; j['materials'][0]['emissiveTexture'] = {'index': 3}; j['materials'][0]['emissiveFactor'] = [1, 1, 1]; j['materials'][0]['doubleSided'] = False
o = M.Out(j, ims); o.write(a.dst, [{'mesh': 0}], [o.mesh(P, N, U, T)]); print(len(T), 'üçgen')
