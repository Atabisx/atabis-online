# Soytarı Örümcek: Meshy iskeletinde sol ön bacağın kemiği yoktu (gövdeye yapışıktı); sağ ön bacağın aynası olan zincir eklenir.
# python3 tools/soytari.py ham.glb ara.glb  → klipler tarayıcıda örneklenir → tools/bossmeshy.py paketle
import sys, json, struct, numpy as np
from scipy.spatial import cKDTree
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
src, dst = sys.argv[1:3]; b = open(src, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); B = bytearray(b[28 + n:])
CT = {5121: 'u1', 5123: '<u2', 5125: '<u4', 5126: '<f4'}; NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
def acc(i): a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; return np.frombuffer(bytes(B), CT[a['componentType']], a['count'] * NC[a['type']], v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(a['count'], -1).copy()
def put(x, ty, ct):
    while len(B) % 4: B.append(0)
    j['bufferViews'].append({'buffer': 0, 'byteOffset': len(B), 'byteLength': x.nbytes}); B.extend(x.tobytes()); j['accessors'].append({'bufferView': len(j['bufferViews']) - 1, 'componentType': ct, 'count': len(x), 'type': ty}); return len(j['accessors']) - 1
N = j['nodes']; s = j['skins'][0]; ad = {N[k]['name']: k for k in s['joints']}; ji = {N[k]['name']: i for i, k in enumerate(s['joints'])}
I = acc(s['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1); Wd = np.linalg.inv(I); A = j['meshes'][0]['primitives'][0]['attributes']; P = acc(A['POSITION']); J = acc(A['JOINTS_0']).astype(int); W = acc(A['WEIGHTS_0']).astype(float); W /= W.sum(1, keepdims=True); T = acc(j['meshes'][0]['primitives'][0]['indices']).reshape(-1, 3)
sag = ['Bone_017', 'Bone_016', 'Bone_015', 'Bone_014', 'Bone_013']; S = np.diag([-1., 1, 1, 1]); hip = ji['mixamorig:Hips']; ust = ad['mixamorig:Hips']; Pw = Wd[hip]; ek = []
for k, q in enumerate(sag):
    M = np.eye(4); M[:3, 3] = (S @ Wd[ji[q]])[:3, 3]; L = np.linalg.inv(Pw) @ M; R = L[:3, :3]; sc = np.linalg.norm(R, axis=0); R = R / sc   # dönüşsüz (dünya eksenli) kemikler
    t = np.trace(R); w = np.sqrt(max(0, 1 + t)) / 2; qv = np.array([R[2, 1] - R[1, 2], R[0, 2] - R[2, 0], R[1, 0] - R[0, 1]]) / (4 * w)
    N.append({'name': f'Bone_L{k}', 'translation': L[:3, 3].tolist(), 'rotation': [*qv.tolist(), float(w)], 'scale': sc.tolist()}); N[ust].setdefault('children', []).append(len(N) - 1); ust = len(N) - 1; s['joints'].append(ust); I = np.concatenate([I, np.linalg.inv(M)[None]]); ek.append(len(s['joints']) - 1); Pw = M
# sol ön bacağın köşeleri: Meshy bunları mavi kola (Bone_033-037), orta bacağa ve gövdeye dağıtmış. Zincire en yakın olan ve rengi mavi/sarı/pembe olmayanlar alınır
import io
from PIL import Image
ch = [ji[q] for q in sag]; sg = np.nonzero((np.isin(J, ch) * W).sum(1) > .5)[0]; near = cKDTree(P[sg] * [-1, 1, 1]).query(P)[1]
mt = j['materials'][0]['pbrMetallicRoughness']; v = j['bufferViews'][j['images'][j['textures'][mt['baseColorTexture']['index']]['source']]['bufferView']]; im = np.asarray(Image.open(io.BytesIO(bytes(B[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']]))).convert('RGB').resize((512, 512), Image.BOX), float)
U = np.mod(acc(A['TEXCOORD_0']), 1); c = im[(U[:, 1] * 511).astype(int), (U[:, 0] * 511).astype(int)]
_, inv = np.unique(np.round(P, 4), axis=0, return_inverse=True); inv = inv.ravel(); t = inv[T]; m = t.max() + 1; e = np.r_[t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]
def yay(x, n):   # kaynaklı köşelerde yumuşatma (oy)
    x = np.bincount(inv, x, m) / np.bincount(inv, minlength=m); g = np.bincount(e.ravel(), minlength=m).astype(float)
    for _ in range(n): x = (x + (np.bincount(e[:, 0], x[e[:, 1]], m) + np.bincount(e[:, 1], x[e[:, 0]], m)) / np.maximum(g, 1)) / 2
    return x[inv]
renk = yay(((c[:, 2] > c[:, 0] * 1.35 + 12) | ((c[:, 0] > 115) & (c[:, 1] > 105)) | ((c[:, 0] > 120) & (c[:, 2] > 90))).astype(float), 4)
def uzak(zin, ayna=1):   # köşenin kemik zincirine uzaklığı (son parça pençe ucuna uzatılır)
    K = np.array([Wd[ji[q]][:3, 3] * [ayna, 1, 1] for q in zin]); uc = K[-1] + np.array([(K[-1] - K[0])[0] * .18, 0, (K[-1] - K[0])[2] * .18]); uc[1] = 0; K = np.r_[K, uc[None]]; d = np.full(len(P), 9.)
    for a, b2 in zip(K, K[1:]): q = np.clip(((P - a) @ (b2 - a)) / ((b2 - a) @ (b2 - a)), 0, 1); d = np.minimum(d, np.linalg.norm(P - a - q[:, None] * (b2 - a), axis=1))
    return d
on = uzak(sag, -1); orta = uzak([f'Bone_0{q:02d}' for q in (12, 11, 10, 9, 8)]); print('ayak bölgesi', P[(P[:, 0] > .3) & (P[:, 2] > .1) & (P[:, 1] < .15)].mean(0).round(2) if ((P[:, 0] > .3) & (P[:, 2] > .1) & (P[:, 1] < .15)).any() else 'yok')
sec = (P[:, 0] > .13) & (P[:, 1] < 1.02) & (on < orta) & (on < .3) & (renk < .5) & (P[:, 2] > -.1)
esk = np.bincount(J[sec].ravel(), W[sec].ravel(), 60); print('seçilen', int(sec.sum()), 'sağdaki', len(sg), {N[s['joints'][i]]['name']: int(v) for i, v in enumerate(esk) if v > 5})
es = dict(zip(ch, ek)); g = sg[near[sec]]; J2, W2 = J[g].copy(), W[g].copy()
for a, c in es.items(): J2[J[g] == a] = c
J[sec], W[sec] = J2, W2; kalan = (~sec) & (P[:, 0] > .13) & (renk < .5) & (np.isin(J, [ji[f'Bone_0{q}'] for q in range(33, 38)]) * W).sum(1).astype(bool); J[kalan] = [ji['Bone_012'], hip, 0, 0]; W[kalan] = np.where((orta[kalan] < .2)[:, None], [1., 0, 0, 0], [0, 1., 0, 0]); print('mavi koldan ayrılan', int(kalan.sum())); A['JOINTS_0'] = put(J.astype('u1'), 'VEC4', 5121); A['WEIGHTS_0'] = put(W.astype('<f4'), 'VEC4', 5126); s['inverseBindMatrices'] = put(I.transpose(0, 2, 1).reshape(-1, 16).astype('<f4'), 'MAT4', 5126); j['buffers'][0]['byteLength'] = len(B)
while len(B) % 4: B.append(0)
js = json.dumps(j).encode(); js += b' ' * (-len(js) % 4); open(dst, 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(js) + len(B)) + struct.pack('<I4s', len(js), b'JSON') + js + struct.pack('<I4s', len(B), b'BIN\0') + B); print('ok', dst)
