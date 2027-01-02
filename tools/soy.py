# Zırh giyilince karakterin kendi kıyafeti kalkar: hangi üçgenlerin KALACAĞINI (yüz, saç, taç, boyun, el) bulur.
# Saç: baştan başlayıp saç renginde komşuya yürüyerek bulunur (omuza, sırta inen saç da kalır).
# Çıktı: client/models/soy/<klasör>_<karakter>.bin  = her mesh için u32 üçgen sayısı, sonra sırayla 1 bitlik üçgen maskeleri (client/js/entities/soy.js)
# Kullanım: python3 tools/soy.py [karakter ...]
import sys, io, json, struct, os, re, numpy as np
from PIL import Image
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
KOK = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'client', 'models')
# butun: başa bağlı parçaları bütün tut; yan: omuzda bundan dışarısı atılır. sac: saç rengi (verilmezse başın arkasından ölçülür); esik: renk payı; alt: saç en çok nereye iner (0 kalça, 1 boyun)
C = {'savasci': {'sacsiz': 1}, 'ninja': {}, 'imparatorice': {}, 'daelithra': {'elR': .34, 'el': -.35, 'elB': .36}, 'paladin': {'el': -.3, 'sacsiz': 1, 'butun': .3}, 'diken_kralice': {'alt': .5, 'esik': 9}, 'elf_golge': {}, 'nurcan': {'alt': .5, 'esik': 10, 'kol': .25, 'yan': .50}, 'orman_ecesi': {}, 'ay_buyucusu': {'alt': .5}, 'gok_muhafizi': {}, 'alev_lordu': {}, 'ak_ejder': {'alt': .55, 'esik': 7, 'kol': .25, 'yan': .46}}
TY = {5126: 'f4', 5123: 'u2', 5121: 'u1', 5120: 'i1', 5125: 'u4', 5122: 'i2'}; NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
def oku(f):
    b = open(f, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); o = 28 + n; V = j['bufferViews']
    def g(i):
        a = j['accessors'][i]; v = V[a['bufferView']]; t = np.dtype(TY[a['componentType']]); k = NC[a['type']]; st = v.get('byteStride') or t.itemsize * k
        r = np.ndarray((a['count'], k), t, b, o + v.get('byteOffset', 0) + a.get('byteOffset', 0), (st, t.itemsize)).copy()
        return r.astype(float) / np.iinfo(t).max if a.get('normalized') else r
    def img(mi):
        try:
            t = j['textures'][j['materials'][mi]['pbrMetallicRoughness']['baseColorTexture']['index']]; s = t.get('source', t.get('extensions', {}).get('EXT_texture_webp', {}).get('source')); v = V[j['images'][s]['bufferView']]
            return np.asarray(Image.open(io.BytesIO(b[o + v.get('byteOffset', 0):][:v['byteLength']])).convert('RGB').resize((1024, 1024), Image.BOX)).astype(float)
        except KeyError: return None
    return j, g, img
def lab(c):
    c = np.asarray(c, float) / 255; c = np.where(c > .04045, ((c + .055) / 1.055) ** 2.4, c / 12.92) @ np.array([[.4124, .2126, .0193], [.3576, .7152, .1192], [.1805, .0722, .9505]]) / [.9505, 1, 1.089]
    f = np.where(c > .008856, np.cbrt(c), 7.787 * c + 16 / 116); return np.stack([116 * f[..., 1] - 16, 500 * (f[..., 0] - f[..., 1]), 200 * (f[..., 1] - f[..., 2])], -1)
def yap(d, k):
    f = f'{KOK}/{d}/{k}.glb'
    if not os.path.exists(f): return
    c = C.get(k, {}); j, g, img = oku(f); sk = j['skins'][0]; nm = [re.sub(r'^mixamorig[:_]?', '', j['nodes'][i].get('name', ''), flags=re.I) for i in sk['joints']]; ib = g(sk['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1); J = np.stack([np.linalg.inv(m)[:3, 3] for m in ib])
    q = lambda r: next(i for i, n in enumerate(nm) if re.fullmatch(r, n)); hp, nk, hd = J[q('Hips')], J[q('Neck')], J[q('Head')]; H = np.linalg.norm(nk - hp); U = (nk - hp) / H; S = J[q('LeftArm')] - J[q('RightArm')]; om = np.linalg.norm(S); S = S - U * (S @ U); S /= np.linalg.norm(S); F = np.cross(S, U)
    bas = np.array([bool(re.search('Head|Eye|Jaw|hair|Hair|crown|Face|Facial|Arcdeva', n)) for n in nm]); boy = np.array([n.startswith('Neck') or n == 'Dummy_Neck' for n in nm]); el = [np.array([bool(re.match(s + 'Hand', n)) for n in nm]) for s in ('Left', 'Right')]; kol = np.array([bool(re.search('Arm|Hand', n)) for n in nm]); ayak = np.array([bool(re.search('Leg|Foot|Toe', n)) for n in nm])
    out, say = [], []
    for me in j['meshes']:
        for p in me['primitives']:
            at = p['attributes']; P = g(at['POSITION']).astype(float); T = g(p['indices']).reshape(-1, 3).astype(int); JI = g(at['JOINTS_0']).astype(int); JW = g(at['WEIGHTS_0']).astype(float); UV = g(at['TEXCOORD_0']).astype(float); im = img(p.get('material', 0))
            w = lambda m: (JW * m[JI]).sum(1); wb, wn, wk, wa = w(bas), w(boy), w(kol), w(ayak); h = (P - hp) @ U / H; col = lab(im[np.clip((UV[:, 1] % 1 * 1024).astype(int), 0, 1023), np.clip((UV[:, 0] % 1 * 1024).astype(int), 0, 1023)]) if im is not None else np.zeros((len(P), 3))
            eks = np.hypot((P - nk) @ S, (P - nk) @ F)
            keep = (wb > .5) | (wb + wn > .6) & (eks < .32 * om) | (h > .9) & (eks < .17 * om) & (wk < .3)
            for s, m in zip(('Left', 'Right'), el): a, b = J[q(s + 'ForeArm')], J[q(s + 'Hand')]; yon = np.array([n.startswith(s + 'Hand') or n == s + 'ForeArm' for n in nm]); keep |= (w(yon) > .5) & ((P - b) @ (b - a) / ((b - a) @ (b - a)) > c.get('el', -.02)) & (np.linalg.norm(P - b, axis=1) < c.get('elB', .62) * om) & (np.linalg.norm(np.cross(P - b, (b - a) / np.linalg.norm(b - a)), axis=1) < c.get('elR', .27) * om)
            # saç
            up, inv = np.unique(np.round(P, 5), axis=0, return_inverse=True); inv = inv.ravel(); n = len(up); say0 = np.bincount(inv); uc = np.stack([np.bincount(inv, col[:, i]) for i in range(3)], 1) / say0[:, None]; mx = lambda v: np.bincount(inv, v) / say0
            uh, uk, ua, ub = mx(h), mx(wk), mx(wa), mx(wb); ust = (ub > .5) & ((up - hd) @ F < -.02 * om) & ((up - hd) @ U > .05 * H)
            ref = lab(np.array(c['sac'])) if 'sac' in c else np.median(uc[ust], 0) if ust.sum() > 50 else None
            if ref is not None and not c.get('sacsiz'):
                ok = (np.linalg.norm((uc - ref) * [.6, 1, 1], axis=1) < c.get('esik', 14)) & (uh > c.get('alt', .25)) & (uk < c.get('kol', .5)) & (ua < .2)
                e = inv[T]; e = np.concatenate([e[:, :2], e[:, 1:], e[:, [2, 0]]]); m = ok[e].all(1); cc = connected_components(coo_matrix((np.ones(m.sum()), (e[m, 0], e[m, 1])), shape=(n, n)), False)[1]; tohum = np.unique(cc[ok & (ub > .5)]); sac = ok & np.isin(cc, tohum); keep |= sac[inv]
            if 'butun' in c:   # saçı ayrı parçalardan kurulu model: başa bağlı parça bütün kalır, rengine göre kırpılmaz
                e = inv[T]; cc = connected_components(coo_matrix((np.ones(2 * len(e)), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 2]])), shape=(n, n)), False)[1][inv]; say_ = np.bincount(cc); bp = ((np.bincount(cc, wb) / say_)[cc] > c['butun']); ten = say_[cc] > .08 * n; keep = (keep & (bp | (wk > .5))) | bp & ~ten   # gövdeyle bir olan ten parçası yalnız boyuna kadar, yaka kırıntısı hiç kalmaz
            if 'yan' in c: keep &= ~((np.abs((P - nk) @ S) > c['yan'] * om) & (h > .6) & (wk < .9))   # eski omuz dikenleri
            kt = keep[T].sum(1) >= 2; iw = inv[T]; e = np.concatenate([iw[kt][:, :2], iw[kt][:, 1:]]); cc = connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(n, n)), False)[1]; sz = np.bincount(cc[iw[kt][:, 0]], minlength=cc.max() + 1); kt &= sz[cc[iw[:, 0]]] > c.get('kirinti', 60) * len(T) / 110000   # tek başına kalan kırıntılar
            out.append(np.packbits(kt, bitorder='little').tobytes()); say.append(len(T)); print(d, k, len(T), 'kalan', int(kt.sum()), 'saç', None if ref is None else ref.round().tolist())
    os.makedirs(f'{KOK}/soy', exist_ok=True); open(f'{KOK}/soy/{d}_{k}.bin', 'wb').write(struct.pack(f'<{len(say) + 1}I', len(say), *say) + b''.join(out))
if __name__ == '__main__':
    for k in (sys.argv[1:] or C):
        for d in (os.environ.get('KLASOR', 'chars,chars_hq,chars_lq').split(',')): yap(d, k)
