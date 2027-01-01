# Meshy karakterini (tek parça, iskeletsiz) oyun karakterine çevirir: elindeki asayı ayırır, mixamo iskeleti ve deri ağırlığı verir,
# üç kalite yazar (chars_hq / chars / chars_lq). Dokular (renk, normal, metal/pürüz) ve orijinal normaller korunur.
#   Girdi: tools/meshypet.py çıktısı (~200 bin üçgen). Asa ayrı GLB olarak da yazılır (--staff).
# Kullanım: python3 tools/charmeshy.py ara.glb tools/rig/diken_kralice.json diken_kralice --axis "x,y,z;x,y,z" [--staff client/models/items/x.glb]
import sys, os, io, json, struct, argparse, subprocess, tempfile
import numpy as np
from PIL import Image
here = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, here)
import glbrig
from scipy.spatial import cKDTree
ap = argparse.ArgumentParser(); ap.add_argument('src'); ap.add_argument('rig'); ap.add_argument('name'); ap.add_argument('--axis', required=True); ap.add_argument('--staff', default='')
ap.add_argument('--grip', type=float, default=1.3); ap.add_argument('--out', default=here + '/../client/models'); a = ap.parse_args()
b = open(a.src, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); o = 28 + n
p = j['meshes'][0]['primitives'][0]; A = j['accessors']; V = j['bufferViews']; at = p['attributes']
g = lambda i, dt, k, s: np.frombuffer(b, dt, A[i]['count'] * s, o + V[A[i]['bufferView']]['byteOffset']).reshape(-1, s)[:, :k]
P = g(at['POSITION'], 'f4', 3, 3).astype(float); N = g(at['NORMAL'], 'i1', 3, 4).astype(float) / 127; U = g(at['TEXCOORD_0'], 'u2', 2, 2)
T = g(p['indices'], {5125: 'u4', 5123: 'u2'}[A[p['indices']]['componentType']], 1, 1).reshape(-1, 3).astype(np.int64)
CFG = json.load(open(a.rig)); J = {k: np.array(v, float) for k, v in CFG.items() if k[0] != '_'}
if '_bas' in CFG:   # yana dönük baş öne çevrilir (derece); boyunda yumuşak geçiş, omuzlara dökülen saç yerinde kalır
    y0_, y1_ = CFG['_bas']['y']; w_ = np.clip((P[:, 1] - y0_) / (y1_ - y0_), 0, 1); w_ = w_ * w_ * (3 - 2 * w_) * (np.hypot(P[:, 0] - J['Head'][0], P[:, 2] - J['Head'][2]) < CFG['_bas'].get('r', .2)); t_ = np.radians(CFG['_bas']['yaw']) * w_; c_, s_ = np.cos(t_), np.sin(t_); P, N = P.copy(), N.copy()
    for Q, k_ in ((P, J['Head']), (N, np.zeros(3))): x_, z_ = Q[:, 0] - k_[0], Q[:, 2] - k_[2]; Q[:, 0], Q[:, 2] = k_[0] + c_ * x_ + s_ * z_, k_[2] - s_ * x_ + c_ * z_
# ---- asa: eksenine yakın üçgenler ----
q0, q1 = [np.array(list(map(float, s.split(',')))) for s in a.axis.split(';')]; ax = (q1 - q0) / np.linalg.norm(q1 - q0)
C = P[T].mean(1); d = np.linalg.norm(np.cross(C - q0, ax), axis=1); y = C[:, 1]
staff = np.where(np.abs(y - a.grip + 0.012) < 0.043, d < 0.013, d < 0.03) | ((y > 1.42) & (d < 0.2) & (C[:, 2] > 0.17) & (C[:, 0] < -0.04)) | ((y < 0.47) & (d < 0.07) & (C[:, 2] > 0.4))
if '_asa' in CFG:   # eğri asa: eksen [y, x, z] noktalarıyla; yaprakları vücuttan uzakta (x < yan), başlığı (y > bas) koyu renkle saçtan ayrılır
    K_ = CFG['_asa']; E_ = np.array(sorted(K_['eksen'])); dd = np.hypot(C[:, 0] - np.interp(y, E_[:, 0], E_[:, 1]), C[:, 2] - np.interp(y, E_[:, 0], E_[:, 2])); e0, e1 = K_['el']
    im_ = j['images'][j['textures'][j['materials'][0]['pbrMetallicRoughness']['baseColorTexture']['index']]['extensions']['EXT_texture_webp']['source']]; v_ = V[im_['bufferView']]; tx = np.asarray(Image.open(io.BytesIO(b[o + v_['byteOffset']:o + v_['byteOffset'] + v_['byteLength']])).convert('RGB')).mean(2); uv_ = U[T].mean(1) / 65535 * (len(tx) - 1); lum = tx[uv_[:, 1].astype(int), uv_[:, 0].astype(int)]
    staff = np.where(y < e0, (dd < K_['r']) | ((C[:, 0] < K_['yan']) & (y < e0 - .05)), np.where(y < e1, (dd < .014) | ((dd < .028) & (lum < 105)), (C[:, 0] < K_['bas'][0]) & (C[:, 2] > K_['bas'][1]) & ((lum < 125) | (C[:, 0] < K_['bas'][2]))))
if '_asa' in CFG:   # kopuk kalan yaprak kırıntıları da asaya gider
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
    _, q_ = np.unique(P, axis=0, return_inverse=True); t_ = q_.ravel()[T]; b_ = t_[~staff]; n_ = t_.max() + 1; l_ = connected_components(coo_matrix((np.ones(2 * len(b_)), (np.r_[b_[:, 0], b_[:, 1]], np.r_[b_[:, 1], b_[:, 2]])), (n_, n_)), directed=False)[1][t_[:, 0]]; big = np.bincount(l_[~staff]).argmax(); staff = staff | ((l_ != big) & (dd < .16))
print('asa üçgeni', int(staff.sum()))
sh = np.array([J['Hips'][0], 0, J['Hips'][2]]); BT = T[~staff]
def pack(P, N, U, T, texs, skin=None):
    us, F = np.unique(T, return_inverse=True); F = F.reshape(-1, 3); P, N, U = P[us].astype('f4'), N[us], U[us]; BIN = bytearray(); views = []; accs = []
    def view(x, tg=None, st=None):
        while len(BIN) % 4: BIN.append(0)
        v = {'buffer': 0, 'byteOffset': len(BIN), 'byteLength': len(x)}
        if tg: v['target'] = tg
        if st: v['byteStride'] = st
        BIN.extend(x); views.append(v); return len(views) - 1
    def add(x, ct, ty, tg=None, st=None, cnt=None, **k): accs.append({'bufferView': view(x.tobytes(), tg, st), 'componentType': ct, 'count': cnt or len(x), 'type': ty, **k}); return len(accs) - 1
    n8 = np.zeros((len(P), 4), 'i1'); n8[:, :3] = np.clip(np.round(N * 127), -127, 127)
    at = {'POSITION': add(P, 5126, 'VEC3', 34962, min=P.min(0).tolist(), max=P.max(0).tolist()), 'NORMAL': add(n8, 5120, 'VEC3', 34962, 4, normalized=True), 'TEXCOORD_0': add(U.astype('u2'), 5123, 'VEC2', 34962, normalized=True)}
    nodes = [{'mesh': 0, 'name': 'karakter'}]; extra = {}
    if skin:
        top, w, NM, PAR, JP = skin; at['JOINTS_0'] = add(top[us].astype('u1'), 5121, 'VEC4', 34962)
        w8 = np.round(w[us] * 255).astype(int); w8[np.arange(len(w8)), w8.argmax(1)] += 255 - w8.sum(1); at['WEIGHTS_0'] = add(w8.astype('u1'), 5121, 'VEC4', 34962, normalized=True)
        ibm = np.stack([np.block([[np.eye(3), -JP[k][:, None]], [np.zeros((1, 3)), np.ones((1, 1))]]).T for k in NM]).astype('f4'); ib = add(ibm.reshape(-1, 16), 5126, 'MAT4')
        nodes = [{'name': 'Armature', 'children': [1]}, {'name': 'karakter', 'mesh': 0, 'skin': 0}] + [{'name': 'mixamorig' + k, 'translation': (JP[k] - (JP[PAR[k]] if PAR[k] else 0)).tolist()} for k in NM]
        for i, k in enumerate(NM): nodes[2 + NM.index(PAR[k]) if PAR[k] else 0].setdefault('children', []).append(2 + i)
        extra = {'skins': [{'joints': list(range(2, 2 + len(NM))), 'inverseBindMatrices': ib, 'skeleton': 2}]}
    idx = add(F.astype('u4').ravel(), 5125, 'SCALAR', 34963, cnt=F.size); m = json.loads(json.dumps(j['materials'][0])); imgs = []; [m.pop(q_, None) for q_ in ('emissiveTexture', 'emissiveFactor', 'occlusionTexture', 'extensions')]
    def tex(ref, size, ql):
        im = j['images'][j['textures'][ref['index']]['extensions']['EXT_texture_webp']['source']]; v = V[im['bufferView']]; x = Image.open(io.BytesIO(b[o + v['byteOffset']:o + v['byteOffset'] + v['byteLength']])).convert('RGB')
        if x.size[0] > size: x = x.resize((size, size), Image.LANCZOS)
        s = io.BytesIO(); x.save(s, 'WEBP', quality=ql, method=6); imgs.append({'mimeType': 'image/webp', 'bufferView': view(s.getvalue())}); ref['index'] = len(imgs) - 1
    pb = m['pbrMetallicRoughness']; tex(pb['baseColorTexture'], texs[0], 90); tex(pb['metallicRoughnessTexture'], texs[1], 85); tex(m['normalTexture'], texs[1], 90)
    while len(BIN) % 4: BIN.append(0)
    G = {'asset': {'version': '2.0', 'generator': 'charmeshy.py'}, 'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': nodes, 'meshes': [{'primitives': [{'attributes': at, 'indices': idx, 'material': 0}]}], 'materials': [m], **extra,
         'textures': [{'sampler': 0, 'extensions': {'EXT_texture_webp': {'source': i}}} for i in range(len(imgs))], 'images': imgs, 'samplers': [{'magFilter': 9729, 'minFilter': 9987, 'wrapS': 10497, 'wrapT': 10497}],
         'accessors': accs, 'bufferViews': views, 'buffers': [{'byteLength': len(BIN)}], 'extensionsUsed': ['EXT_texture_webp', 'KHR_mesh_quantization'], 'extensionsRequired': ['EXT_texture_webp', 'KHR_mesh_quantization']}
    js = json.dumps(G, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
    return struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(BIN)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(BIN), 0x004E4942) + bytes(BIN)
def save(f, x, t): open(f, 'wb').write(x); print(f, len(x) >> 10, 'KB', t, 'üçgen')
td = tempfile.mkdtemp(); subprocess.run(['g++', '-O3', '-march=native', '-w', '-o', td + '/q', here + '/seamqem.cpp'], check=True)
up, pid = np.unique(P, axis=0, return_inverse=True); pid = pid.ravel()
def qem(T, target):
    global P, N, U, pid
    if len(T) <= target: return T
    with open(td + '/i', 'wb') as f: np.array([len(P), len(up), len(T)], 'i4').tofile(f); up.astype('f4').tofile(f); pid.astype('i4').tofile(f); T.astype('i4').tofile(f)
    subprocess.run([td + '/q', td + '/i', td + '/o', str(target), '-', '1'], check=True)
    r = np.fromfile(td + '/o', 'i4'); k = r[0]; F = r[1:1 + 3 * k].reshape(-1, 3); m = r[1 + 3 * k]; q = r[2 + 3 * k:]; pid, src = q[:m].astype(np.int64), q[m:]
    P, N, U = up[pid], N[src], U[src]; return F
if a.staff:   # asa ekseni +y, tutma yeri başlangıçta
    zz = np.cross(ax, [0, 0, 1.0]); zz /= np.linalg.norm(zz); R = np.stack([zz, -ax, np.cross(zz, -ax)]); og = q0 + ax * (q0[1] - a.grip) / -ax[1]
    st = T[staff]; SP, SN = (P - og) @ R.T, N @ R.T
    k = np.unique(st); k = k[(np.abs(SP[k][:, 1] + 0.12) < 0.03) & (np.hypot(SP[k][:, 0], SP[k][:, 2]) < 0.03)]; rc = SP[k][:, [0, 2]].mean(0); rr = np.median(np.hypot(*(SP[k][:, [0, 2]] - rc).T)); uvm = U[k[0]]   # avucun içinde kalan sap: düz silindirle tamamla
    th = np.arange(12) * np.pi / 6; ring = np.stack([np.cos(th), 0 * th, np.sin(th)], 1); m0 = len(SP); 
    def ort(y_): q_ = SP[np.unique(st)]; q_ = q_[(np.abs(q_[:, 1] - y_) < .02) & (np.hypot(q_[:, 0], q_[:, 2]) < .07)][:, [0, 2]]; c_ = np.median(q_, 0); q_ = q_[np.hypot(*(q_ - c_).T) < .032]; return (q_.min(0) + q_.max(0)) / 2
    if '_asa' in CFG: rc, r2 = ort(-.08), ort(.085); rr = max(rr, .021)
    else: r2 = rc
    cy = np.concatenate([ring * rr + [q_[0], yy_, q_[1]] for yy_, q_ in ((-0.07, rc), (0.07, r2))])
    q = np.arange(12); q1_ = (q + 1) % 12; ct = np.concatenate([np.stack([q, q + 12, q1_], 1), np.stack([q1_, q + 12, q1_ + 12], 1)]) + m0
    st = np.concatenate([st, ct]); save(a.staff, pack(np.concatenate([SP, cy]), np.concatenate([SN, ring, ring]), np.concatenate([U, np.tile(uvm, (24, 1))]), st, (1024, 512)), len(st))
# ---- ağırlıklar: birleşik konumlarda (dikişler yarık olmasın) ----
P = P - sh; up = up - sh; J = {k: v - sh for k, v in J.items()}; JP = J
wt = pid[BT]; wt = wt[(wt[:, 0] != wt[:, 1]) & (wt[:, 1] != wt[:, 2]) & (wt[:, 0] != wt[:, 2])]
used, F = np.unique(wt, return_inverse=True); F = F.reshape(-1, 3); X = up[used]
NM = glbrig.NAMES; PAR = glbrig.PARENT; seg = glbrig.SEG_CHILD; TIPS = glbrig.TIPS
for s in ('Left', 'Right'): J.setdefault(s + 'Toe_End', J[s + 'ToeBase'] + np.array([0, -0.02, 0.06]))
from scipy import sparse
from scipy.sparse.csgraph import dijkstra
E = np.unique(np.sort(np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]), 1), axis=0)
kd = cKDTree(X); near = kd.query_pairs(0.012, output_type='ndarray')   # yakın ama bağlı olmayan yüzeyler (kopuk saç telleri, kumaş katları) arası pahalı köprü
le = np.linalg.norm(X[E[:, 0]] - X[E[:, 1]], axis=1); ln = np.linalg.norm(X[near[:, 0]] - X[near[:, 1]], axis=1) * 2 + 0.01
Gr = sparse.coo_matrix((np.r_[le, ln], (np.r_[E[:, 0], near[:, 0]], np.r_[E[:, 1], near[:, 1]])), shape=(len(X),) * 2).tocsr()
deform = [k for k in NM if k not in TIPS]; D = np.zeros((len(X), len(deform))); Edist = np.zeros_like(D)
RAD = {'Arm': 0.075, 'ForeArm': 0.06, 'Hand': 0.07, 'UpLeg': 0.12, 'Leg': 0.085, 'Foot': 0.11, 'ToeBase': 0.09}
RAD.update(CFG.get('_rad', {}))   # dikenli/geniş kolluk ve çizme için uzuv yarıçapı modele göre büyütülür
for i, k in enumerate(deform):
    c = seg.get(k); B = J[c] if c else (J['LeftUpLeg'] + J['RightUpLeg']) / 4 + J['Hips'] / 2
    e = glbrig.seg_dist(X, J[k], B); Edist[:, i] = e
    s = np.linspace(0, 1, 20)[:, None] * (B - J[k]) + J[k]; _, sd = kd.query(s)
    gd = dijkstra(Gr, directed=False, indices=np.unique(sd), min_only=True); D[:, i] = np.maximum(e, np.minimum(gd, 3))
    r = next((v for kk, v in RAD.items() if k.endswith(kk) and not (kk == 'Arm' and k.endswith('ForeArm')) and not (kk == 'Leg' and k.endswith('UpLeg'))), None)
    if '_kol' in CFG and k.endswith(('Arm', 'Hand')): m = (e < r) & (np.abs(X[:, 0]) > CFG['_kol'][0]) & (X[:, 1] < CFG['_kol'][1]); D[m, i] = np.minimum(D[m, i], e[m])   # kolun açıkta kalan kısmında kopuk zırh parçaları da kola bağlanır
    if r: D[e > r, i] = 1e3   # uzuv yarıçapının dışı (pelerin, saç, etek) uzva doğrudan bağlanmaz
    if k == 'Hips' or k.startswith('Spine'): D[:, i] *= 0.75
W = 1 / np.maximum(D, 0.004) ** 5; W /= W.sum(1, keepdims=True); ix = {k: i for i, k in enumerate(deform)}
# saç: baştan aşağı omurgaya yumuşak geçiş; etek: kalçadan aşağı iki bacağa paylaşılır (yürürken bacakla savrulur, yırtılmaz)
limb = np.zeros(len(X), bool)
for k in deform:
    if any(k.endswith(z) for z in RAD): limb |= D[:, ix[k]] < CFG.get('_uzuv', 0.16)
free = ~limb & (X[:, 1] < J['Hips'][1] + 0.02); yy = np.clip((J['Hips'][1] - X[:, 1]) / 0.8, 0, 1); lr = np.clip(0.5 + X[:, 0] / 0.24, 0, 1); lr = lr * lr * (3 - 2 * lr); fb = np.clip(0.5 + X[:, 2] / 0.5, 0, 1)
S = np.zeros_like(W); ek = CFG.get('_etek', [0.62, 0.3, 0.55]); fb = ek[2] + (1 - ek[2]) * fb; up_ = ek[0] * np.clip(yy * 2.2, 0, 1) * fb; lo_ = ek[1] * np.clip((yy - 0.45) / 0.55, 0, 1) * fb   # etek bacağı ne kadar izler: uyluk, baldır, arka payı
S[:, ix['LeftUpLeg']] = up_ * (1 - lo_) * lr; S[:, ix['RightUpLeg']] = up_ * (1 - lo_) * (1 - lr); S[:, ix['LeftLeg']] = up_ * lo_ * lr; S[:, ix['RightLeg']] = up_ * lo_ * (1 - lr); S[:, ix['Hips']] = 1 - S.sum(1)
W[free] = S[free]
hair = ~limb & (X[:, 1] >= J['Hips'][1] + 0.02) & (X[:, 1] < J['Neck'][1] + 0.05)
H = np.zeros_like(W); ch = ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck']; hy = np.array([J[k][1] for k in ch]); f = np.interp(X[:, 1], hy, np.arange(5)); i0 = np.clip(f.astype(int), 0, 3)
for q in range(4): m = i0 == q; H[m, ix[ch[q]]] = 1 - (f[m] - q); H[m, ix[ch[q + 1]]] = f[m] - q
W[hair] = H[hair]
head = (X[:, 1] > J['Head'][1] + 0.03) | ((X[:, 1] > J['Neck'][1] + 0.05) & ~limb); W[head] = 0; W[head, ix['Head']] = 1   # yüz ve taç tek parça döner
Ad = sparse.coo_matrix((np.ones(len(E) * 2), (np.r_[E[:, 0], E[:, 1]], np.r_[E[:, 1], E[:, 0]])), shape=(len(X),) * 2).tocsr(); dg = np.maximum(np.asarray(Ad.sum(1)).ravel(), 1)
nn = kd.query(X, k=8)[1]
for it in range(14): W = 0.4 * W + 0.4 * (Ad @ W) / dg[:, None] + 0.2 * W[nn].mean(1)
W[X[:, 1] > J['Head'][1] + 0.05] *= 0; W[X[:, 1] > J['Head'][1] + 0.05, ix['Head']] = 1
kopuk = np.zeros(len(up), bool); kopuk_y = 0
if '_kolayir' in CFG:   # eteğe değen el ve ön kol: kesin sınırla kola bağlanır, etekle arasındaki köprü üçgenleri kapanır
    K_ = CFG['_kolayir']; ks = [K_['yan'] + q for q in ('ForeArm', 'Hand')]; arm_ = [i for k, i in ix.items() if k.endswith(('Arm', 'Hand', 'Middle1')) and k.startswith(K_['yan'])]; e_ = np.min([Edist[:, ix[k]] - r_ for k, r_ in zip(ks, K_['r'])], 0); low_ = X[:, 1] < K_['y']; m = low_ & (e_ < 0) & (X[:, 1] > K_.get('alt', 0)); o_ = low_ & ~m
    q = np.zeros_like(W); q[:, arm_] = W[:, arm_] + 1e-5 / np.maximum(Edist[:, arm_], .008) ** 3; W[m] = q[m] / q[m].sum(1, keepdims=True); W[np.ix_(o_, arm_)] = 0; z_ = o_ & (W.sum(1) < .3); W[z_] = np.where((S[z_].sum(1) > 0)[:, None], S[z_], W[z_]); W[z_ & (W.sum(1) < .3), ix['Hips']] = 1; W /= W.sum(1, keepdims=True); kopuk[used] = m; kopuk_y = K_['y']
if '_duz' in CFG:   # adım atmış bacaklar: çizmeler etekten kesin ayrılır, bacaklar dik duruşa çevrilir (etek yerinde kalır), iskelet dik bacağa bağlanır
    ycut, leg = CFG['_duz']['y'], {}
    for sd in ('Left', 'Right'):
        ks = [sd + q for q in ('UpLeg', 'Leg', 'Foot', 'ToeBase')]; e = np.min([Edist[:, ix[k]] - CFG['_duz']['r'][n] for n, k in enumerate(ks)], 0); leg[sd] = (e < 0) & (X[:, 1] < ycut) & ((X[:, 0] > 0) == (sd == 'Left'))
        m = leg[sd]; q = np.zeros_like(W); q[:, [ix[k] for k in ks]] = W[:, [ix[k] for k in ks]] + 1e-4 / np.maximum(Edist[:, [ix[k] for k in ks]], .01) ** 3; W[m] = q[m] / q[m].sum(1, keepdims=True)
    lg = leg['Left'] | leg['Right']; sk = (X[:, 1] < ycut) & ~lg; W[sk] = np.where((S[sk].sum(1) > 0)[:, None], S[sk], W[sk])
    mv = np.zeros((len(up), 3)); Rv = np.tile(np.eye(3), (len(up), 1, 1)); J2 = dict(J); body = ~(free & ~lg) & ~sk
    def rot(u, v):
        u, v = u / np.linalg.norm(u), v / np.linalg.norm(v); c = u @ v; k = np.cross(u, v); K = np.array([[0, -k[2], k[1]], [k[2], 0, -k[0]], [-k[1], k[0], 0]]); return np.eye(3) + K + K @ K / (1 + c)
    dX = np.zeros_like(X); RR = np.zeros((len(X), 3, 3)); tw = np.zeros(len(X))
    for sd, sx in (('Left', 1), ('Right', -1)):
        h, kn, an, to = [J[sd + q] for q in ('UpLeg', 'Leg', 'Foot', 'ToeBase')]; te = J[sd + 'Toe_End']; l1, l2 = np.linalg.norm(kn - h), np.linalg.norm(an - kn)
        d1 = np.array([sx * .02, -1, .06]); d2 = np.array([sx * .01, -1, -.05]); d1 /= np.linalg.norm(d1); d2 /= np.linalg.norm(d2); k2 = h + d1 * l1; a2 = k2 + d2 * l2; R1, R2 = rot(kn - h, d1), rot(an - kn, d2); R3 = rot(to - an, np.array([0, -CFG['_duz']['ayak'], 1.0])) if 'ayak' in CFG['_duz'] else np.eye(3)   # ayak: parmak ucundaki ayak yere düz basar (bilekten parmağa eğim)
        for q, R, o0, o1 in (('UpLeg', R1, h, h), ('Leg', R2, kn, k2), ('Foot', R3, an, a2), ('ToeBase', R3, an, a2)):
            ww = W[:, ix[sd + q]] * body; dX += ww[:, None] * ((X - o0) @ R.T + o1 - X); RR += ww[:, None, None] * R; tw += ww
        J2[sd + 'Leg'], J2[sd + 'Foot'], J2[sd + 'ToeBase'], J2[sd + 'Toe_End'] = k2, a2, a2 + R3 @ (to - an), a2 + R3 @ (te - an)
    RR += (1 - tw)[:, None, None] * np.eye(3); up[used] = X + dX; Rv[used] = RR; P = up[pid]; N = np.einsum('nij,nj->ni', Rv[pid], N); N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-6); J = J2
    f_ = np.zeros(len(up), bool); f_[used] = lg; low = np.zeros(len(up), bool); low[used] = X[:, 1] < ycut - .03; q = pid[BT]; n_ = f_[q].sum(1); bad = (n_ > 0) & (n_ < 3) & low[q].all(1); print('bacak-etek köprüsü', int(bad.sum())); BT = BT[~bad]
    lift = up[used][lg][:, 1].min(); print('ayak altı', lift)
    if CFG['_duz'].get('yere'): q = np.array([0, lift, 0]); up = up - q; P = P - q; J = {k: v - q for k, v in J.items()}   # tabanı yere indir
if 'kirinti' in CFG.get('_duz', {}):   # etekten kopan küçük parçalar atılır
    from scipy.sparse.csgraph import connected_components as cc_
    q = pid[BT]; n_ = len(up); l_ = cc_(sparse.coo_matrix((np.ones(2 * len(q)), (np.r_[q[:, 0], q[:, 1]], np.r_[q[:, 1], q[:, 2]])), (n_, n_)), directed=False)[1][q[:, 0]]; bc = np.bincount(l_); print('kırıntı', np.sort(bc[bc > 0])[::-1][:8]); BT = BT[bc[l_] > CFG['_duz']['kirinti']]
if kopuk.any(): q = pid[BT]; n_ = kopuk[q].sum(1); bad = (n_ > 0) & (n_ < 3) & (up[pid[BT]][:, :, 1].max(1) < kopuk_y - .02); print('el-etek köprüsü', int(bad.sum())); BT = BT[~bad]
top = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, top, 1); w[w < 0.02] = 0; w /= w.sum(1, keepdims=True); JI = np.array([NM.index(k) for k in deform])[top]
fullJ = np.zeros((len(up), 4), int); fullW = np.zeros((len(up), 4)); fullW[:, 0] = 1; fullJ[used] = JI; fullW[used] = w
t = BT
for d_, tr, tx in (('chars_hq', 200000, (2048, 2048)), ('chars', 110000, (2048, 1024)), ('chars_lq', 60000, (1024, 512))): t = qem(t, tr); save(f'{a.out}/{d_}/{a.name}.glb', pack(P, N, U, t, tx, (fullJ[pid], fullW[pid], NM, PAR, J)), len(t))
