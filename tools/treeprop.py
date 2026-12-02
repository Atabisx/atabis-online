# fantasy_cliff_1.fbx (dev ağaç + evler) -> köşe renkli, hafifletilmiş GLB dekor. Kullanım: treeprop.py girdi.fbx ad [yukseklik_m=34] [hucre=40]
import sys, os, re, json, struct, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'hfmap.py'), encoding='utf8').read().split('ap = argparse')[0]
src = src.replace("mod[o['props'][0]] = d", "mod[o['props'][0]] = d; NAMES[o['props'][0]] = o['props'][1].split('\\x00')[0]")
src = src.replace("out.append((P @ W[:3, :3].T + W[:3, 3], ascfbx.tri(I)))", "out.append((P @ W[:3, :3].T + W[:3, 3], ascfbx.tri(I), NAMES.get(m, '')))")
NAMES = {}
g = {'NAMES': NAMES, '__file__': os.path.join(os.path.dirname(os.path.abspath(__file__)), 'hfmap.py'), '__name__': 'hf'}
exec(compile(src, 'hfmap_head', 'exec'), g)
path, name = sys.argv[1], sys.argv[2]; HM = float(sys.argv[3]) if len(sys.argv) > 3 else 34; CELL = float(sys.argv[4]) if len(sys.argv) > 4 else 40
M = g['load_bin'](path)
def colour(n):
    n = n.lower()
    if 'house' in n or 'plate' in n: return (0.62, 0.50, 0.34)
    if 'vine' in n: return (0.30, 0.48, 0.20)
    if 'flower' in n: return (0.85, 0.45, 0.60)
    if 'leaf' in n or 'leaves' in n: return (0.28, 0.5, 0.22)
    return (0.36, 0.26, 0.18)
P = []; C = []; T = []; off = 0; kinds = {}
for V, F, n in M:
    ok = np.isfinite(V).all(1)
    if ok.sum() < 3: continue
    if n.endswith('GP') or ('brunch' in n.lower() and 'plate' not in n.lower()) or 'vine' in n.lower(): continue   # ince dallar ve sarmaşıklar ızgara sadeleştirmede parçalanır: atılır
    # sahnenin çok uzak yan parçalarını (yapay çıktılar) at
    c = np.array(colour(n)); kinds[n.split(':')[-1].rstrip('0123456789_')] = kinds.get(n.split(':')[-1].rstrip('0123456789_'), 0) + len(F)
    f = F[ok[F].all(1)]
    P.append(V); C.append(np.tile(c, (len(V), 1))); T.append(f + off); off += len(V)
print(sorted(kinds.items(), key=lambda a: -a[1])[:14])
P = np.concatenate(P); C = np.concatenate(C); T = np.concatenate(T)
use = np.unique(T); good = np.isfinite(P).all(1)
lo = np.percentile(P[good], 1, axis=0); hi = np.percentile(P[good], 99, axis=0)
P[~good] = lo
keep = ((P[T] >= lo - (hi - lo) * 0.2).all(2) & (P[T] <= hi + (hi - lo) * 0.2).all(2)).all(1); T = T[keep]
y0, y1 = P[:, 1].min(), P[:, 1].max(); k = HM / (np.percentile(P[T.ravel(), 1], 99.5) - np.percentile(P[T.ravel(), 1], 0.5))
mid = np.array([(P[T.ravel(), 0].min() + P[T.ravel(), 0].max()) / 2, P[T.ravel(), 1].min(), (P[T.ravel(), 2].min() + P[T.ravel(), 2].max()) / 2])
Q = (P - mid) * k
cell = CELL * k
key = np.floor(Q / cell).astype(np.int64); _, inv, cnt = np.unique(key, axis=0, return_inverse=True, return_counts=True); inv = inv.ravel()
NV = len(cnt)
Pn = np.zeros((NV, 3)); Cn = np.zeros((NV, 3))
np.add.at(Pn, inv, Q); np.add.at(Cn, inv, C); Pn /= cnt[:, None]; Cn /= cnt[:, None]
Tn = inv[T]; Tn = Tn[(Tn[:, 0] != Tn[:, 1]) & (Tn[:, 1] != Tn[:, 2]) & (Tn[:, 0] != Tn[:, 2])]
Tn = np.unique(np.sort(Tn, 1), axis=0) if False else Tn
# kullanılmayan köşeleri at
u, ri = np.unique(Tn, return_inverse=True); Pn = Pn[u]; Cn = Cn[u]; Tn = ri.reshape(-1, 3)
# normaller
fn = np.cross(Pn[Tn[:, 1]] - Pn[Tn[:, 0]], Pn[Tn[:, 2]] - Pn[Tn[:, 0]]); Nn = np.zeros_like(Pn)
for i in range(3): np.add.at(Nn, Tn[:, i], fn)
Nn /= np.maximum(np.linalg.norm(Nn, axis=1, keepdims=True), 1e-9)
rng = np.random.RandomState(3); Cn = np.clip(Cn * (0.9 + 0.2 * rng.rand(len(Cn), 1)), 0, 1) ** 2.2
print('üçgen', len(Tn), 'köşe', len(Pn), 'boy', round(float(Pn[:, 1].max() - Pn[:, 1].min()), 1), 'm', 'genişlik', round(float(np.ptp(Pn[:, 0])), 1), round(float(np.ptp(Pn[:, 2])), 1))
Pf = Pn.astype(np.float32); Nf = Nn.astype(np.float32); Cf = np.concatenate([Cn, np.ones((len(Cn), 1))], 1); Cf = (Cf * 255).astype(np.uint8)
F = Tn.astype(np.uint32 if len(Pf) > 65535 else np.uint16).reshape(-1)
binb = bytearray(); bvs = []; accs = []
def add(arr, tgt, ty, ct, mm=False):
    while len(binb) % 4: binb.append(0)
    bvs.append({'buffer': 0, 'byteOffset': len(binb), 'byteLength': arr.nbytes, 'target': tgt}); binb.extend(arr.tobytes())
    d = {'bufferView': len(bvs) - 1, 'componentType': ct, 'count': len(arr), 'type': ty}
    if mm: d['min'] = arr.min(0).tolist(); d['max'] = arr.max(0).tolist()
    if ct == 5121: d['normalized'] = True
    accs.append(d); return len(accs) - 1
ap_ = add(Pf, 34962, 'VEC3', 5126, True); an = add(Nf, 34962, 'VEC3', 5126); ac = add(Cf, 34962, 'VEC4', 5121); ai = add(F, 34963, 'SCALAR', 5125 if F.dtype == np.uint32 else 5123)
js = {'asset': {'version': '2.0'}, 'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': [{'mesh': 0, 'name': name}],
      'meshes': [{'primitives': [{'attributes': {'POSITION': ap_, 'NORMAL': an, 'COLOR_0': ac}, 'indices': ai, 'material': 0}]}],
      'materials': [{'pbrMetallicRoughness': {'baseColorFactor': [1, 1, 1, 1], 'metallicFactor': 0, 'roughnessFactor': 0.9}, 'doubleSided': True}],
      'accessors': accs, 'bufferViews': bvs, 'buffers': [{'byteLength': len(binb)}]}
jb = json.dumps(js, separators=(',', ':')).encode(); jb += b' ' * ((4 - len(jb) % 4) % 4)
while len(binb) % 4: binb.append(0)
out = struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(jb) + 8 + len(binb)) + struct.pack('<II', len(jb), 0x4E4F534A) + jb + struct.pack('<II', len(binb), 0x004E4942) + bytes(binb)
os.makedirs('client/models/props', exist_ok=True); open(f'client/models/props/{name}.glb', 'wb').write(out); print(name, len(out) // 1024, 'KB')
