# Meshy araçlarının ortak parçası: meshypet.py çıktısını okur, dokuyu kaydırmadan sadeleştirir (seamqem), iskeletli/animasyonlu GLB yazar.
import os, json, struct, subprocess, tempfile
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
def read(f):
    b = open(f, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); o = 28 + n; p = j['meshes'][0]['primitives'][0]; A = j['accessors']; V = j['bufferViews']; at = p['attributes']
    g = lambda i, dt, k, s: np.frombuffer(b, dt, A[i]['count'] * s, o + V[A[i]['bufferView']]['byteOffset']).reshape(-1, s)[:, :k]
    T = g(p['indices'], {5125: 'u4', 5123: 'u2'}[A[p['indices']]['componentType']], 1, 1).reshape(-1, 3).astype(np.int64)
    im = [(x['mimeType'], b[o + V[x['bufferView']]['byteOffset']:o + V[x['bufferView']]['byteOffset'] + V[x['bufferView']]['byteLength']]) for x in j['images']]
    return j, im, g(at['POSITION'], 'f4', 3, 3), g(at['NORMAL'], 'i1', 3, 4), g(at['TEXCOORD_0'], 'u2', 2, 2), T
def simplify(P, N, U, T, target):
    if len(T) <= target: return P, N, U, T
    up, pid = np.unique(P, axis=0, return_inverse=True); td = tempfile.mkdtemp(); subprocess.run(['g++', '-O3', '-march=native', '-w', '-o', td + '/q', HERE + '/seamqem.cpp'], check=True)
    with open(td + '/i', 'wb') as f: np.array([len(P), len(up), len(T)], 'i4').tofile(f); up.astype('f4').tofile(f); pid.astype('i4').tofile(f); T.astype('i4').tofile(f)
    subprocess.run([td + '/q', td + '/i', td + '/o', str(target), '-', '1'], check=True)
    r = np.fromfile(td + '/o', 'i4'); k = r[0]; T = r[1:1 + 3 * k].reshape(-1, 3); m = r[1 + 3 * k]; q = r[2 + 3 * k:]; us, T = np.unique(T, return_inverse=True)
    return up[q[:m]][us], N[q[m:]][us], U[q[m:]][us], T.reshape(-1, 3)
class Out:
    def __init__(s, j, im): s.j, s.im, s.B, s.v, s.a = j, im, bytearray(), [], []
    def view(s, d, tg=None, st=None):
        while len(s.B) % 4: s.B.append(0)
        v = {'buffer': 0, 'byteOffset': len(s.B), 'byteLength': len(d)}
        if tg: v['target'] = tg
        if st: v['byteStride'] = st
        s.B.extend(d); s.v.append(v); return len(s.v) - 1
    def acc(s, d, ct, ty, tg=None, st=None, cnt=None, **k): s.a.append({'bufferView': s.view(d.tobytes(), tg, st), 'componentType': ct, 'count': cnt or len(d), 'type': ty, **k}); return len(s.a) - 1
    def mesh(s, P, N, U, T, W=None):
        us, T = np.unique(T, return_inverse=True); P = P[us].astype('f4'); n8 = np.zeros((len(P), 4), 'i1'); n8[:, :3] = N[us]
        at = {'POSITION': s.acc(P, 5126, 'VEC3', 34962, min=P.min(0).tolist(), max=P.max(0).tolist()), 'NORMAL': s.acc(n8, 5120, 'VEC3', 34962, 4, normalized=True), 'TEXCOORD_0': s.acc(U[us].astype('u2'), 5123, 'VEC2', 34962, normalized=True)}
        if W is not None:
            W = W[us]; top = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, top, 1); w /= w.sum(1, keepdims=True); w8 = np.round(w * 255).astype(int); w8[np.arange(len(w8)), w8.argmax(1)] += 255 - w8.sum(1)
            at['JOINTS_0'] = s.acc(top.astype('u1'), 5121, 'VEC4', 34962); at['WEIGHTS_0'] = s.acc(w8.astype('u1'), 5121, 'VEC4', 34962, normalized=True)
        return {'primitives': [{'attributes': at, 'indices': s.acc(T.astype('u4').ravel(), 5125, 'SCALAR', 34963, cnt=T.size), 'material': 0}]}
    def skin(s, BN):   # BN: (ad, ebeveyn, konum); düğümler 2'den başlar
        s.NM = [x[0] for x in BN]; JP = {x[0]: np.array(x[2], float) for x in BN}; ib = np.stack([np.block([[np.eye(3), -JP[k][:, None]], [np.zeros((1, 3)), np.ones((1, 1))]]).T for k in s.NM]).astype('f4')
        nodes = [{'name': 'Model', 'children': [1]}, {'name': 'govde', 'mesh': 0, 'skin': 0}] + [{'name': k, 'translation': (JP[k] - (JP[p] if p else 0)).tolist()} for k, p, _ in BN]
        for i, (k, p, _) in enumerate(BN): nodes[2 + s.NM.index(p) if p else 0].setdefault('children', []).append(2 + i)
        return nodes, [{'joints': list(range(2, 2 + len(BN))), 'inverseBindMatrices': s.acc(ib.reshape(-1, 16), 5126, 'MAT4'), 'skeleton': 2}]
    def anim(s, name, t, R, pos=None):   # R: kemik -> (n,4) dönüş; pos: ilk kemiğin konumu
        ti = s.acc(t.astype('f4'), 5126, 'SCALAR', min=[0.0], max=[float(t[-1])]); sm, ch = [], []
        for k, q in R.items(): ch.append({'sampler': len(sm), 'target': {'node': 2 + s.NM.index(k), 'path': 'rotation'}}); sm.append({'input': ti, 'output': s.acc(np.broadcast_to(q, (len(t), 4)).astype('f4').copy(), 5126, 'VEC4'), 'interpolation': 'LINEAR'})
        if pos is not None: ch.append({'sampler': len(sm), 'target': {'node': 2, 'path': 'translation'}}); sm.append({'input': ti, 'output': s.acc(pos.astype('f4'), 5126, 'VEC3'), 'interpolation': 'LINEAR'})
        return {'name': name, 'channels': ch, 'samplers': sm}
    def write(s, dst, nodes, meshes, root=0, **extra):
        imgs = [{'mimeType': m, 'bufferView': s.view(d)} for m, d in s.im]
        while len(s.B) % 4: s.B.append(0)
        G = {'asset': {'version': '2.0', 'generator': 'meshyout.py'}, 'scene': 0, 'scenes': [{'nodes': [root]}], 'nodes': nodes, 'meshes': meshes, 'materials': s.j['materials'], 'textures': s.j['textures'], 'images': imgs, 'samplers': s.j['samplers'], 'accessors': s.a, 'bufferViews': s.v, 'buffers': [{'byteLength': len(s.B)}], 'extensionsUsed': s.j['extensionsUsed'], 'extensionsRequired': s.j['extensionsRequired'], **extra}
        js = json.dumps(G, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4); open(dst, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(s.B)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(s.B), 0x004E4942) + bytes(s.B)); print(dst, os.path.getsize(dst) >> 10, 'KB')
