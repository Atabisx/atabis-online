# Meshy yarasasına (iskeletsiz, kanatları açık) gerçek iskelet, deri ağırlığı ve 3 animasyon (Idle: havada süzülme, Fly: uçuş, Attack: atılıp ısırma) ekler.
# Girdi: tools/meshypet.py çıktısı. Kullanım: python3 tools/batrig.py ara.glb client/models/mobs/firtina_yarasa.glb [--tris 50000]
import sys, os, io, json, struct, argparse, subprocess, tempfile
import numpy as np
from PIL import Image
ap = argparse.ArgumentParser(); ap.add_argument('src'); ap.add_argument('dst'); ap.add_argument('--tris', type=int, default=50000); a = ap.parse_args()
b = open(a.src, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); o = 28 + n; p = j['meshes'][0]['primitives'][0]; A = j['accessors']; V = j['bufferViews']; at = p['attributes']
g = lambda i, dt, k, s: np.frombuffer(b, dt, A[i]['count'] * s, o + V[A[i]['bufferView']]['byteOffset']).reshape(-1, s)[:, :k]
P = g(at['POSITION'], 'f4', 3, 3); N = g(at['NORMAL'], 'i1', 3, 4); U = g(at['TEXCOORD_0'], 'u2', 2, 2); T = g(p['indices'], {5125: 'u4', 5123: 'u2'}[A[p['indices']]['componentType']], 1, 1).reshape(-1, 3)
up, pid = np.unique(P, axis=0, return_inverse=True); td = tempfile.mkdtemp()
subprocess.run(['g++', '-O3', '-march=native', '-w', '-o', td + '/q', os.path.dirname(os.path.abspath(__file__)) + '/seamqem.cpp'], check=True)
with open(td + '/i', 'wb') as f: np.array([len(P), len(up), len(T)], 'i4').tofile(f); up.tofile(f); pid.astype('i4').tofile(f); T.astype('i4').tofile(f)
subprocess.run([td + '/q', td + '/i', td + '/o', str(a.tris), '-', '1'], check=True)
r = np.fromfile(td + '/o', 'i4'); k = r[0]; T = r[1:1 + 3 * k].reshape(-1, 3); m = r[1 + 3 * k]; q = r[2 + 3 * k:]; P, N, U = up[q[:m]], N[q[m:]], U[q[m:]]
us, T = np.unique(T, return_inverse=True); T = T.reshape(-1, 3); P, N, U = P[us].astype('f4'), N[us], U[us]
# ---- iskelet ----
BN = [('Body', None, (0, .58, 0)), ('Head', 'Body', (0, .68, .08)), ('Legs', 'Body', (0, .40, -.10)), ('Tail1', 'Body', (0, .30, -.17)), ('Tail2', 'Tail1', (.02, .14, -.22))]
for s, x in (('L', 1), ('R', -1)): BN += [('Wing1' + s, 'Body', (.15 * x, .69, -.0)), ('Wing2' + s, 'Wing1' + s, (.31 * x, .75, -.03)), ('Wing3' + s, 'Wing2' + s, (.46 * x, .98, -.08))]
NM = [x[0] for x in BN]; JP = {x[0]: np.array(x[2], float) for x in BN}; PAR = {x[0]: x[1] for x in BN}
x, y, z = P.T; ax = np.abs(x); ss = lambda v, lo, hi: (lambda t: t * t * (3 - 2 * t))(np.clip((v - lo) / (hi - lo), 0, 1)); W = np.zeros((len(P), len(NM))); ix = {k: i for i, k in enumerate(NM)}
w1 = ss(ax, .15, .25) * ss(y, .30, .40 + 0 * y); w1 = np.maximum(w1, ss(ax, .22, .27)); w2 = ss(ax, .27, .42); w3 = ss(ax, .42, .62); side = [(x >= 0, 'L'), (x < 0, 'R')]
for m_, s in side: W[m_, ix['Wing1' + s]] = (w1 * (1 - w2))[m_]; W[m_, ix['Wing2' + s]] = (w1 * w2 * (1 - w3))[m_]; W[m_, ix['Wing3' + s]] = (w1 * w2 * w3)[m_]
hd = ss(z, .06, .14) * ss(y, .50, .58) * (1 - w1); hd = np.maximum(hd, ss(y, .80, .86) * (1 - ss(ax, .17, .2)) * ss(z, .0, .08)); lg = (1 - ss(y, .30, .40)) * ss(ax, .06, .10) * (1 - w1); tl = (1 - ss(y, .22, .34)) * (1 - ss(ax, .06, .10)) * (1 - w1); t2 = 1 - ss(y, .08, .18)
W[:, ix['Head']] = hd; W[:, ix['Legs']] = lg * (1 - hd); W[:, ix['Tail1']] = tl * (1 - t2); W[:, ix['Tail2']] = tl * t2; W[:, 0] = np.clip(1 - W[:, 1:].sum(1), 0, 1); W /= W.sum(1, keepdims=True)
top = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, top, 1); w /= w.sum(1, keepdims=True); w8 = np.round(w * 255).astype(int); w8[np.arange(len(w8)), w8.argmax(1)] += 255 - w8.sum(1)
# ---- animasyon: dönüşler gövde ekseninde (x: yunuslama, y: sapma, z: çırpma) ----
def qa(axis, t): t = np.asarray(t, float); s = np.sin(t / 2); return np.stack([s * axis[0], s * axis[1], s * axis[2], np.cos(t / 2)], -1)
def qm(p, q): x1, y1, z1, w1 = np.moveaxis(p, -1, 0); x2, y2, z2, w2 = np.moveaxis(q, -1, 0); return np.stack([w1*x2 + x1*w2 + y1*z2 - z1*y2, w1*y2 - x1*z2 + y1*w2 + z1*x2, w1*z2 + x1*y2 - y1*x2 + z1*w2, w1*w2 - x1*x2 - y1*y2 - z1*z2], -1)
X, Y, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1)
def wings(ph, amp, mid, sweep, fold, t0=None):
    # aşağı vuruş hızlı, yukarı çekiş yavaş; dış kanat geriden gelir ve yukarı çıkarken katlanır
    f = lambda d: np.sin(ph - d + 0.35 * np.sin(ph - d)); up_ = np.clip(np.cos(ph - .5), 0, 1); out = {}
    for s, d in (('L', 1), ('R', -1)):
        out['Wing1' + s] = qm(qa(Z, d * (mid + amp * f(0))), qa(X, sweep)); out['Wing2' + s] = qa(Z, d * (amp * .45 * f(.7) - fold * .5 * up_)); out['Wing3' + s] = qm(qa(Z, d * (amp * .55 * f(1.25) - fold * up_)), qa(Y, d * .25 * up_))
    return out
def clip(name, D, fr=30):
    t = np.linspace(0, D, int(round(D * fr)) + 1); w = 2 * np.pi * t / D; o0 = np.zeros((len(t), 3))
    if name == 'Idle':
        ph = 4 * w; R = wings(ph, .52, .05, .75, .28); R['Body'] = qm(qa(X, .10 + .04 * np.sin(w)), qa(Z, .05 * np.sin(w))); R['Head'] = qm(qa(Y, .28 * np.sin(w)), qa(X, -.08 + .05 * np.sin(2 * w))); R['Legs'] = qa(X, .12 + .10 * np.sin(ph - .8)); R['Tail1'] = qa(X, .15 + .12 * np.sin(2 * w)); R['Tail2'] = qa(Z, .35 * np.sin(2 * w - .8)); o0[:, 1] = -.05 * np.sin(ph + .3) + .03 * np.sin(w)
    elif name == 'Fly':
        ph = 3 * w; R = wings(ph, .68, .10, .88, .40); R['Body'] = qm(qa(X, .55 + .05 * np.sin(ph)), qa(Z, .06 * np.sin(w))); R['Head'] = qa(X, -.45 + .05 * np.sin(ph + 1)); R['Legs'] = qa(X, .75 + .1 * np.sin(ph)); R['Tail1'] = qa(X, .45 + .12 * np.sin(ph - .6)); R['Tail2'] = qm(qa(X, .2 * np.sin(ph - 1.4)), qa(Z, .2 * np.sin(w))); o0[:, 1] = -.07 * np.sin(ph + .3)
    else:
        u = t / D; pull = ss(u, 0, .3) * (1 - ss(u, .3, .48)); hit = ss(u, .3, .48) * (1 - ss(u, .6, 1)); R = {}
        for s, d in (('L', 1), ('R', -1)): R['Wing1' + s] = qm(qa(Z, d * (.05 + .65 * pull - .75 * hit)), qa(X, .75 - .35 * pull + .45 * hit)); R['Wing2' + s] = qa(Z, d * (.25 * pull - .35 * hit)); R['Wing3' + s] = qa(Z, d * (.3 * pull - .45 * hit))
        R['Body'] = qa(X, .10 - .45 * pull + .55 * hit); R['Head'] = qa(X, -.08 - .35 * pull - .30 * hit + .18 * hit * np.sin(u * 60)); R['Legs'] = qa(X, .12 + .3 * pull - 1.0 * hit); R['Tail1'] = qa(X, .15 + .4 * pull); R['Tail2'] = qa(X, .4 * pull - .3 * hit); o0[:, 2] = -.18 * pull + .55 * hit; o0[:, 1] = .12 * pull - .12 * hit
    return t.astype('f4'), R, (o0 + JP['Body']).astype('f4')
BIN = bytearray(); views = []; accs = []
def view(d, tg=None, st=None):
    while len(BIN) % 4: BIN.append(0)
    v = {'buffer': 0, 'byteOffset': len(BIN), 'byteLength': len(d)}
    if tg: v['target'] = tg
    if st: v['byteStride'] = st
    BIN.extend(d); views.append(v); return len(views) - 1
def add(d, ct, ty, tg=None, st=None, cnt=None, **k): accs.append({'bufferView': view(d.tobytes(), tg, st), 'componentType': ct, 'count': cnt or len(d), 'type': ty, **k}); return len(accs) - 1
n8 = np.zeros((len(P), 4), 'i1'); n8[:, :3] = N
at = {'POSITION': add(P, 5126, 'VEC3', 34962, min=P.min(0).tolist(), max=P.max(0).tolist()), 'NORMAL': add(n8, 5120, 'VEC3', 34962, 4, normalized=True), 'TEXCOORD_0': add(U.astype('u2'), 5123, 'VEC2', 34962, normalized=True), 'JOINTS_0': add(top.astype('u1'), 5121, 'VEC4', 34962), 'WEIGHTS_0': add(w8.astype('u1'), 5121, 'VEC4', 34962, normalized=True)}
idx = add(T.astype('u4').ravel(), 5125, 'SCALAR', 34963, cnt=T.size); ibm = np.stack([np.block([[np.eye(3), -JP[k][:, None]], [np.zeros((1, 3)), np.ones((1, 1))]]).T for k in NM]).astype('f4'); ib = add(ibm.reshape(-1, 16), 5126, 'MAT4')
nodes = [{'name': 'Yarasa', 'children': [1]}, {'name': 'govde', 'mesh': 0, 'skin': 0}] + [{'name': k, 'translation': (JP[k] - (JP[PAR[k]] if PAR[k] else 0)).tolist()} for k in NM]
for i, k in enumerate(NM): nodes[2 + ix[PAR[k]] if PAR[k] else 0].setdefault('children', []).append(2 + i)
an = []
for nm, D in (('Idle', 1.8), ('Fly', 1.05), ('Attack', .75)):
    t, R, pos = clip(nm, D); ti = add(t, 5126, 'SCALAR', min=[0.0], max=[float(t[-1])]); sm = []; ch = []
    for k, q in R.items(): ch.append({'sampler': len(sm), 'target': {'node': 2 + ix[k], 'path': 'rotation'}}); sm.append({'input': ti, 'output': add(np.broadcast_to(q, (len(t), 4)).astype('f4').copy(), 5126, 'VEC4'), 'interpolation': 'LINEAR'})
    ch.append({'sampler': len(sm), 'target': {'node': 2, 'path': 'translation'}}); sm.append({'input': ti, 'output': add(pos, 5126, 'VEC3'), 'interpolation': 'LINEAR'}); an.append({'name': nm, 'channels': ch, 'samplers': sm})
images = []
for im in j['images']: v = V[im['bufferView']]; images.append({'mimeType': im['mimeType'], 'bufferView': view(b[o + v['byteOffset']:o + v['byteOffset'] + v['byteLength']])})
while len(BIN) % 4: BIN.append(0)
G = {'asset': {'version': '2.0', 'generator': 'batrig.py'}, 'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': nodes, 'meshes': [{'primitives': [{'attributes': at, 'indices': idx, 'material': 0}]}], 'materials': j['materials'], 'skins': [{'joints': list(range(2, 2 + len(NM))), 'inverseBindMatrices': ib, 'skeleton': 2}], 'animations': an,
     'textures': j['textures'], 'images': images, 'samplers': j['samplers'], 'accessors': accs, 'bufferViews': views, 'buffers': [{'byteLength': len(BIN)}], 'extensionsUsed': j['extensionsUsed'], 'extensionsRequired': j['extensionsRequired']}
js = json.dumps(G, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
open(a.dst, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(BIN)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(BIN), 0x004E4942) + bytes(BIN)); print(a.dst, len(T), 'üçgen', (28 + len(js) + len(BIN)) >> 10, 'KB')
