# Meshy "animate" çıktısı elinde silahla duran insansı boss: silahı ele sabitler, klipleri paketler.
# 1) python3 tools/bossmeshy.py duzelt ham.glb ara.glb kafatasi|gece     (kılıç köşeleri %100 sağ ele; kılıç-gövde köprü üçgenleri kapanır)
#    (iblis|dev: kopuk kılıç avuca taşınır / sopanın sapı sağ ele bağlanır)
# 2) klipler tarayıcıda örneklenir (kemik başına 30 kare/sn dönüş + kalça konumu) → klip.json
# 3) python3 tools/bossmeshy.py paketle ara.glb klip.json cikti.glb [doku 2048] [isik: mor|orman|sade|yesil]
import sys, io, json, struct, numpy as np
from PIL import Image
CT = {5120: 'i1', 5121: 'u1', 5122: 'i2', 5123: 'u2', 5125: 'u4', 5126: 'f4'}; NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
KILIC = {   # kabza topuzu, uç (model metresi, boy 1,9) ve seçim kuralı (t: 0 topuz, 1 uç; d: eksene uzaklık vektörü)
    'kafatasi': (np.array([-.575, 1.40, .355]), np.array([-.03, 0, .185]), lambda t, d, P: (np.linalg.norm(d, axis=1) < .07) | ((t > .26) & (t < .5) & (np.linalg.norm(d, axis=1) < .17) & (P[:, 2] > .2) & (np.abs(d[:, 2]) < .06))),
    'gece': (np.array([-.50, 1.40, .085]), np.array([-.315, 0, .045]), lambda t, d, P: ((t > .3) & (t < .93) & (np.abs(d[:, 2]) < .05) & (np.abs(d[:, 0]) < .115)) | ((t >= .93) & (np.abs(d[:, 2]) < .035) & (np.abs(d[:, 0]) < .05)) | ((t > .28) & (t < .5) & (np.abs(d[:, 2]) < .05) & (np.abs(d[:, 0]) < .17)) | ((t < .16) & (np.linalg.norm(d, axis=1) < .1))),
}
def load(f):
    b = bytearray(open(f, 'rb').read()); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); o = 28 + n
    def acc(i):
        a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; d = np.dtype('<' + CT[a['componentType']]); c = NC[a['type']]; st = v.get('byteStride') or d.itemsize * c
        return np.ndarray((a['count'], c), d, b, o + v.get('byteOffset', 0) + a.get('byteOffset', 0), (st, d.itemsize))
    return b, j, o, acc
def tasi(P, N, m, el, kabza, uc, yuz, yeni_uc, yeni_yuz):
    f = lambda u, n: (lambda u, n: np.stack([u, n, np.cross(u, n)], 1))(*(lambda u: (u, (lambda q: q / np.linalg.norm(q))(n - u * (n @ u))))(u / np.linalg.norm(u)))
    R = f(yeni_uc, yeni_yuz) @ f(uc, yuz).T; P[m] = ((np.array(P[m], float) - kabza) @ R.T + el).astype('f4'); N[m] = (np.array(N[m], float) @ R.T).astype('f4')
def yaz(dst, b, j):
    n = struct.unpack('<I', b[12:16])[0]; js = json.dumps(j, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4); g = b[20 + n:]; open(dst, 'wb').write(struct.pack('<4sIIII', b'glTF', 2, 20 + len(js) + len(g), len(js), 0x4E4F534A) + js + g)
def duzelt(src, dst, tur):
    b, j, o, acc = load(src);
    if tur == 'kurt':   # Meshy'nin mixamo olmayan kemik adları mixamo adına çevrilir; hareketler aynı kalır
        M = {'Spine02': 'Spine', 'Spine01': 'Spine1', 'Spine': 'Spine2', 'neck': 'Neck', 'head_end': 'HeadTop_End'}
        for q in j['skins'][0]['joints']: n = j['nodes'][q]['name']; j['nodes'][q]['name'] = n if n == 'headfront' else 'mixamorig:' + M.get(n, n)
        yaz(dst, b, j); return
    if tur in ('iblis', 'dev'):
        A = j['meshes'][0]['primitives'][0]['attributes']; P, N, J, W = (acc(A[k]) for k in ('POSITION', 'NORMAL', 'JOINTS_0', 'WEIGHTS_0')); hand = next(i for i, q in enumerate(j['skins'][0]['joints']) if j['nodes'][q]['name'].endswith('RightHand'))
        if tur == 'iblis':   # kılıç ayrı parça: tümü sağ ele bağlı tek ada
            from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
            T = np.array(acc(j['meshes'][0]['primitives'][0]['indices'])).reshape(-1, 3); _, inv = np.unique(np.round(np.array(P), 4), axis=0, return_inverse=True); t = inv.ravel()[T]; n = t.max() + 1
            l = connected_components(coo_matrix((np.ones(len(t) * 2), (np.r_[t[:, 0], t[:, 1]], np.r_[t[:, 1], t[:, 2]])), (n, n)), directed=False)[1][inv.ravel()]; m = l == np.argsort(-np.bincount(l))[1]
            tasi(P, N, m, np.array([-.415, .945, .2]), np.array([0, 1.295, .33]), np.array([-.601, -.799, -.034]), np.array([.04, .013, -.999]), np.array([-.10, -.33, .93]), np.array([-1, 0, 0.]))
            a = j['accessors'][A['POSITION']]; q = np.array(P); a['min'], a['max'] = q.min(0).tolist(), q.max(0).tolist()
        else: q = np.array(P); m = (q[:, 0] < -.62) & (q[:, 1] < 1.14) & (q[:, 1] > .8)
        J[m] = [hand, 0, 0, 0]; W[m] = [1, 0, 0, 0]; print(tur, 'silah köşesi', int(m.sum())); open(dst, 'wb').write(b)
        yaz(dst, b, j); return
    p = j['meshes'][0]['primitives'][0]; A = p['attributes']; P = np.array(acc(A['POSITION']), float); J, W, I = acc(A['JOINTS_0']), acc(A['WEIGHTS_0']), acc(p['indices']); a, u, rule = KILIC[tur]
    ax = u - a; t = (P - a) @ ax / (ax @ ax); d = P - a - t[:, None] * ax; m = rule(t, d, P) & (t > -.05) & (t < 1.05)
    hand = next(i for i, q in enumerate(j['skins'][0]['joints']) if j['nodes'][q]['name'].endswith('RightHand')); J[m] = [hand, 0, 0, 0]; W[m] = [np.iinfo(W.dtype).max if W.dtype.kind == 'u' else 1, 0, 0, 0]
    T = np.array(I).reshape(-1, 3); q = m[T].sum(1); bad = (q > 0) & (q < 3) & (t[T].min(1) > .32); F = I.reshape(-1); F_ = np.array(F); F_[np.repeat(bad, 3)] = 0; I[:, 0] = F_; print(tur, 'kılıç köşesi', int(m.sum()), 'kapanan köprü', int(bad.sum())); open(dst, 'wb').write(b)
def paketle(src, klip, dst, boy=2048, isik=None):
    b, j, o, acc = load(src); K = json.load(open(klip)); B = bytearray(); V = []; AC = []
    def view(d):
        while len(B) % 4: B.append(0)
        V.append({'buffer': 0, 'byteOffset': len(B), 'byteLength': len(d)}); B.extend(d); return len(V) - 1
    def put(x, ty, ct, **k): AC.append({'bufferView': view(x.tobytes()), 'componentType': ct, 'count': len(x), 'type': ty, **k}); return len(AC) - 1
    ims = []
    for i, im in enumerate(j['images']):
        v = j['bufferViews'][im['bufferView']]; s = io.BytesIO(); g = Image.open(io.BytesIO(bytes(b[o + v.get('byteOffset', 0):][:v['byteLength']]))).convert('RGB'); base = i == j['textures'][j['materials'][0]['pbrMetallicRoughness']['baseColorTexture']['index']].get('source'); n = boy if base or isik else boy // 2
        g.resize((n, n), Image.LANCZOS).save(s, 'WEBP', quality=90 if base else 86, method=6); ims.append({'mimeType': 'image/webp', 'bufferView': view(s.getvalue())})
    if isik:   # ham modelde ışıma dokusu = renk dokusu (hep parlak); yalnız parlayan yerler ışısın, gerisi hafif aydınlansın
        c = np.asarray(g.convert('RGB').resize((boy // 2, boy // 2), Image.LANCZOS), float); r, y, u = c[..., 0], c[..., 1], c[..., 2]
        k = np.clip((np.minimum(r, u) - y - 60) / 60, 0, 1) if isik == 'mor' else np.zeros(r.shape) if isik == 'sade' else np.clip((y - np.maximum(u * 1.5, r * .9) - 18) / 50, 0, 1) if isik == 'yesil' else np.clip((u - .8 * np.maximum(r, y) - 25) / 60, 0, 1) * np.clip((c.max(2) - 110) / 60, 0, 1)
        s = io.BytesIO(); Image.fromarray(np.clip(c * np.maximum(k, .32 if isik == 'mor' else .16)[..., None], 0, 255).astype('u1')).save(s, 'WEBP', quality=88, method=6); ims.append({'mimeType': 'image/webp', 'bufferView': view(s.getvalue())})
        M = j['materials'][0]; M.pop('extensions', None); M['doubleSided'] = True; M['pbrMetallicRoughness'] = {'baseColorTexture': {'index': 0}, 'metallicFactor': .75 if isik == 'mor' else 0, 'roughnessFactor': .55 if isik == 'mor' else .85}; M['emissiveTexture'] = {'index': 1}; j['textures'] = [{'sampler': 0, 'source': 0}, {'sampler': 0, 'source': 1}]
    for t in j['textures']: t['extensions'] = {'EXT_texture_webp': {'source': t.pop('source')}}
    p = j['meshes'][0]['primitives'][0]; I = np.array(acc(p['indices'])).reshape(-1, 3); I = I[(I[:, 0] != I[:, 1]) & (I[:, 1] != I[:, 2])]; at = {}
    for k, i in p['attributes'].items(): a = j['accessors'][i]; at[k] = put(np.array(acc(i)), a['type'], a['componentType'], **{q: a[q] for q in ('min', 'max', 'normalized') if q in a})
    p['attributes'] = at; p['indices'] = put(I.reshape(-1).astype('<u2'), 'SCALAR', 5123); s = j['skins'][0]; s['inverseBindMatrices'] = put(np.array(acc(s['inverseBindMatrices'])), 'MAT4', 5126)
    san = {n['name'].replace(':', ''): i for i, n in enumerate(j['nodes']) if 'name' in n}; j['animations'] = []; tm = {}
    for name, k in K.items():
        n = k['n']; tm.setdefault(n, None)
        if tm[n] is None: tm[n] = put((np.arange(n) / 30).astype('<f4').reshape(-1, 1), 'SCALAR', 5126, min=[0], max=[(n - 1) / 30])
        an = {'name': name, 'channels': [], 'samplers': []}
        def ch(node, path, arr, ty, ct, **kw): an['samplers'].append({'input': tm[n], 'interpolation': 'LINEAR', 'output': put(arr, ty, ct, **kw)}); an['channels'].append({'sampler': len(an['samplers']) - 1, 'target': {'node': node, 'path': path}})
        for bn, q in k['tr'].items():
            q = np.array(q).reshape(-1, 4)
            if np.ptp(q, 0).max() < 1e-4: q = q[[0, -1]]; ti = tm.setdefault('2_%d' % n, None) or put(np.array([[0], [(n - 1) / 30]], '<f4'), 'SCALAR', 5126, min=[0], max=[(n - 1) / 30]); tm['2_%d' % n] = ti
            else: ti = tm[n]
            an['samplers'].append({'input': ti, 'interpolation': 'LINEAR', 'output': put(np.round(q * 32767).astype('<i2'), 'VEC4', 5122, normalized=True)}); an['channels'].append({'sampler': len(an['samplers']) - 1, 'target': {'node': san[bn], 'path': 'rotation'}})
        ch(san[k['hip']], 'translation', np.array(k['hp'], '<f4').reshape(-1, 3), 'VEC3', 5126); j['animations'].append(an)
    j['images'] = ims; j['bufferViews'] = V; j['accessors'] = AC; j['buffers'] = [{'byteLength': len(B)}]; j['extensionsUsed'] = j['extensionsRequired'] = ['EXT_texture_webp']
    js = json.dumps(j, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4); B += b'\0' * (-len(B) % 4); open(dst, 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(js) + len(B)) + struct.pack('<I4s', len(js), b'JSON') + js + struct.pack('<I4s', len(B), b'BIN\0') + B); print(dst, (28 + len(js) + len(B)) // 1024, 'KB', len(I), 'üçgen', list(K))
if __name__ == '__main__':
    if sys.argv[1] == 'duzelt': duzelt(*sys.argv[2:5])
    else: paketle(*sys.argv[2:5], *map(int, sys.argv[5:6]), *sys.argv[6:7])
