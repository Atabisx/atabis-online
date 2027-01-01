# Meshy'nin dokulu dev harita modelini (milyonlarca üçgen, ~200 MB) ayrıntısını koruyarak parçalı haritaya çevirir (client/js/world/mapstream.js).
#  - LOD0 (yakın) ve LOD1 (uzak): tools/seamqem.cpp ile, orijinal UV ve normaller aynen; LOD1'de parça sınırları kilitli (çatlak olmaz).
#  - Dokular parçalara gömülmez: bütün harita tek ortak dokuyu kullanır (map, normal, metal/pürüz + telefon için küçük normal/pürüz).
#  - <çıktı>.json: yürünecek zemin ve engel ızgarası (tools/walkgrid.cpp).
# Kullanım: python3 tools/mapmeshy.py harita.glb client/models/maps/orman_koyu --scale 60 --seed 0,18
import sys, os, io, json, struct, argparse, subprocess, tempfile, hashlib, zlib
import numpy as np
from PIL import Image
from scipy import ndimage
Image.MAX_IMAGE_PIXELS = None
ap = argparse.ArgumentParser(); ap.add_argument('src'); ap.add_argument('out'); ap.add_argument('--scale', type=float, default=60); ap.add_argument('--grid', type=int, default=6)
ap.add_argument('--lod0', type=int, default=1000000); ap.add_argument('--lod1', type=int, default=250000); ap.add_argument('--seed', default='0,18'); ap.add_argument('--cell', type=float, default=0.4)
ap.add_argument('--step', type=float, default=0.32); ap.add_argument('--clear', type=float, default=1.8); ap.add_argument('--png', default=''); ap.add_argument('--only', default='', help='x0,z0,x1,z1 (m): yalnız bu dikdörtgen yürünür (lav, boşluk dışarıda kalır)'); ap.add_argument('--doldur', type=int, default=0, help='bu kadar hücreden küçük, düz engel lekeleri yürünür olur')
ap.add_argument('--wall', action='store_true', help='düz haritada da direk, çubuk gibi ince parçalar engel olur')
ap.add_argument('--bridge', action='append', default=[], help='x0,z0,y0,x1,z1,y1,en (m): modeldeki korkuluğun kapattığı geçiş')
ap.add_argument('--far', type=int, default=0, help='uzak hal bütün modelden serbest sadeleşir (çok hafif; köy içindeki yapı için)'); ap.add_argument('--tex', type=int, default=4096); ap.add_argument('--base', type=float, default=None, help='yükseltilmiş arena: çevre arazi modelin bu y düzeyinde, yalnız üstü yürünür'); ap.add_argument('--ground', type=float, default=None, help='modelin y düzeyi: çevre arazi bu düzeyde, modelin boş yerleri de yürünür'); a = ap.parse_args(); here = os.path.dirname(os.path.abspath(__file__))
b = open(a.src, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); o = 28 + n
def acc(i, k):
    ac = j['accessors'][i]; v = j['bufferViews'][ac['bufferView']]
    return np.frombuffer(b, {5126: 'f4', 5125: 'u4', 5123: 'u2'}[ac['componentType']], ac['count'] * k, o + v.get('byteOffset', 0) + ac.get('byteOffset', 0)).reshape(-1, k)
pr = j['meshes'][0]['primitives'][0]; at = pr['attributes']
P, U, N, T = acc(at['POSITION'], 3), acc(at['TEXCOORD_0'], 2), acc(at['NORMAL'], 3), acc(pr['indices'], 1).reshape(-1, 3)
up, pid = np.unique(P, axis=0, return_inverse=True); pid = pid.ravel().astype('i4')
q = np.round(U * 65535).astype(np.int64)
_, fi, w = np.unique((pid.astype(np.int64) << 32) | (q[:, 0] << 16) | q[:, 1], return_index=True, return_inverse=True)
P, U, N, wp = P[fi], U[fi], N[fi], pid[fi]; T = w.ravel()[T].astype('i4')
lo, hi = P.min(0), P.max(0); C = (lo + hi) / 2; C[1] = 0; P = P - C
cell = float(np.ptp(P[:, [0, 2]], 0).max() * 1.0001 / a.grid)
cellof = lambda X: np.clip(np.floor(X[..., [0, 2]] / cell + a.grid / 2).astype(int), 0, a.grid - 1)
td = tempfile.mkdtemp()
for t in ('seamqem', 'walkgrid'): subprocess.run(['g++', '-O3', '-march=native', '-w', '-o', f'{td}/{t}', f'{here}/{t}.cpp'], check=True)
def qem(T, target, lock=None):
    with open(td + '/i', 'wb') as f: np.array([len(P), len(up), len(T)], 'i4').tofile(f); up.astype('f4').tofile(f); wp.astype('i4').tofile(f); T.astype('i4').tofile(f)
    arg = []
    if lock is not None: lock.astype('i1').tofile(td + '/l'); arg = [td + '/l']
    subprocess.run([f'{td}/seamqem', td + '/i', td + '/o', str(target)] + arg, check=True)
    return np.fromfile(td + '/o', 'i4')[1:].reshape(-1, 3)
def owner(T): c = cellof(P[T].mean(1)); return c[:, 0] * a.grid + c[:, 1]
T0 = qem(T, a.lod0); k0 = owner(T0)
mn = np.full(len(up), 1 << 30); mx = np.full(len(up), -1)
for k in range(3): np.minimum.at(mn, wp[T0[:, k]], k0); np.maximum.at(mx, wp[T0[:, k]], k0)
lock = (mx >= 0) & (mn != mx); print('kilitli sınır noktası', int(lock.sum()))
# LOD1 parça parça sadeleşir: sınır kilitli olduğundan komşularla (LOD0 ya da LOD1) tam oturur
T1 = [None] * a.grid ** 2 if a.far else [qem(T0[k0 == k], max(200, int(a.lod1 * (k0 == k).mean())), lock) if (k0 == k).any() else None for k in range(a.grid ** 2)]
os.makedirs(a.out, exist_ok=True)
for f in os.listdir(a.out): os.remove(os.path.join(a.out, f))
def emit(name, data, ext):
    h = hashlib.sha256(data).hexdigest(); fn = f'{name}.{h[:10]}.{ext}'; open(os.path.join(a.out, fn), 'wb').write(data)
    return {'f': fn, 'size': len(data), 'sha256': h, 'crc32': zlib.crc32(data) & 0xffffffff}
SC = float(np.abs(P).max() / 32000); QP = np.round(P / SC).astype('<i2')   # bütün parçalar aynı ızgaraya yuvarlanır: sınırda çatlak yok
QN = np.clip(np.round(N / (np.linalg.norm(N, axis=1, keepdims=True) + 1e-9) * 127), -127, 127).astype('i1'); QU = np.round(np.clip(U, 0, 1) * 65535).astype('<u2')
if a.far:
    sys.path.insert(0, here); import meshyout
    fp, fn_, fu, ft = meshyout.simplify(P.astype('f4'), QN, QU.astype('u2'), T0.astype(np.int64), a.far); ko = cellof(fp[ft].mean(1)); ko = ko[:, 0] * a.grid + ko[:, 1]; FAR = (np.round(fp / SC).astype('<i2'), fn_, fu.astype('<u2')); T1 = [ft[ko == k] for k in range(a.grid ** 2)]
def glb(T, arr=None):
    QP_, QN_, QU_ = arr or (QP, QN, QU)
    us, F = np.unique(T, return_inverse=True); F = F.reshape(-1, 3); nv = len(us); A = np.zeros((nv, 4), '<i2'); A[:, :3] = QP_[us]; B = np.zeros((nv, 4), 'i1'); B[:, :3] = QN_[us]
    big = nv > 65535; parts = [A.tobytes(), B.tobytes(), QU_[us].tobytes(), F.astype('<u4' if big else '<u2').tobytes()]; off = np.cumsum([0] + [len(p) for p in parts]).tolist(); bn = b''.join(parts); bn += b'\0' * (-len(bn) % 4)
    g = {'asset': {'version': '2.0', 'generator': 'mapmeshy.py'}, 'extensionsUsed': ['KHR_mesh_quantization'], 'extensionsRequired': ['KHR_mesh_quantization'], 'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': [{'mesh': 0, 'scale': [SC] * 3}],
         'meshes': [{'primitives': [{'attributes': {'POSITION': 0, 'NORMAL': 1, 'TEXCOORD_0': 2}, 'indices': 3}]}],
         'accessors': [{'bufferView': 0, 'componentType': 5122, 'count': nv, 'type': 'VEC3', 'min': A[:, :3].min(0).tolist(), 'max': A[:, :3].max(0).tolist()}, {'bufferView': 1, 'componentType': 5120, 'normalized': True, 'count': nv, 'type': 'VEC3'},
                       {'bufferView': 2, 'componentType': 5123, 'normalized': True, 'count': nv, 'type': 'VEC2'}, {'bufferView': 3, 'componentType': 5125 if big else 5123, 'count': F.size, 'type': 'SCALAR'}],
         'bufferViews': [{'buffer': 0, 'byteOffset': off[i], 'byteLength': len(parts[i]), 'target': 34963 if i == 3 else 34962, **({'byteStride': [8, 4, 4][i]} if i < 3 else {})} for i in range(4)], 'buffers': [{'byteLength': len(bn)}]}
    js = json.dumps(g, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
    return struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(bn)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(bn), 0x004E4942) + bn
man = {'version': 1, 'cell': cell, 'center': [0, 0], 'chunks': [], 'entryAll': True, 'stream': {'lod0': 0.6, 'lod1': 99, 'unload': 99}}; tot = [0, 0]
for k in range(a.grid ** 2):
    t0 = T0[k0 == k]
    if not len(t0): continue
    pp = P[t0].reshape(-1, 3); e = []
    for lod, t in enumerate((t0, T1[k])): x = emit(f'c_{k // a.grid}_{k % a.grid}_{lod}', glb(t, FAR if a.far and lod else None), 'glb'); x['tris'] = len(t); e.append(x); tot[lod] += x['size']
    man['chunks'].append({'gx': k // a.grid, 'gz': k % a.grid, 'box': [pp.min(0).tolist(), pp.max(0).tolist()], 'lod': e})
m = j['materials'][0]; pb = m['pbrMetallicRoughness']
def tex(name, ref, size, ql):
    im = j['images'][j['textures'][ref['index']]['source']]; v = j['bufferViews'][im['bufferView']]
    g = Image.open(io.BytesIO(b[o + v.get('byteOffset', 0):o + v.get('byteOffset', 0) + v['byteLength']])).convert('RGB')
    if g.size[0] > size: g = g.resize((size, size), Image.LANCZOS)
    s = io.BytesIO(); g.save(s, 'WEBP', quality=ql, method=5); return emit(name, s.getvalue(), 'webp')
bc = tex('renk', pb['baseColorTexture'], a.tex, 92)
man['tex'] = {'map': bc, 'normal': tex('normal', m['normalTexture'], a.tex, 95), 'mr': tex('puruz', pb['metallicRoughnessTexture'], 2048, 85)}
man['texLow'] = {'map': bc, 'normal': tex('normal_t', m['normalTexture'], a.tex // 2, 93), 'mr': tex('puruz_t', pb['metallicRoughnessTexture'], 1024, 85)}
if m.get('emissiveTexture'):   # pencere/fener ışığı
    man['tex']['emissive'] = tex('isik', m['emissiveTexture'], 2048, 88); man['texLow']['emissive'] = tex('isik_t', m['emissiveTexture'], 1024, 85)
man['totalBytes'] = sum(tot) + sum(x['size'] for x in man['tex'].values())
json.dump(man, open(a.out + '/manifest.json', 'w'), separators=(',', ':'))
# ---- yürünecek zemin ----
W = P * a.scale; x0, z0 = W[:, 0].min() - a.cell, W[:, 2].min() - a.cell; nx, nz = [int(np.ceil(np.ptp(W[:, i]) / a.cell)) + 3 for i in (0, 2)]
WT = W[T0]
if a.ground is not None: g_ = a.ground * a.scale; X0, X1, Z0, Z1 = x0 - 1, x0 + nx * a.cell + 1, z0 - 1, z0 + nz * a.cell + 1; WT = np.concatenate([WT, [[[X0, g_, Z0], [X0, g_, Z1], [X1, g_, Z1]], [[X0, g_, Z0], [X1, g_, Z1], [X1, g_, Z0]]]])
with open(td + '/t', 'wb') as f: np.array([len(WT)], 'i4').tofile(f); WT.astype('f4').tofile(f)
sx, sz = a.seed.split(',')
subprocess.run([f'{td}/walkgrid', td + '/t', td + '/g', *map(str, (nx, nz, x0, z0, a.cell, sx, sz, a.step, a.clear)), *[x for q in a.bridge for x in q.split(',')]], check=True)
R = np.fromfile(td + '/g', 'f4').reshape(nx, nz); ok = np.isfinite(R)
ok2 = ndimage.binary_opening(ndimage.binary_closing(ok, iterations=1), iterations=1)            # tek hücrelik gürültü
if a.wall or a.ground is not None or a.base is not None:   # açık yapılar: ince duvar, kafes, korkuluk (yerden 0,45-1,6 m) ve basamaksız yükselti engeldir
    v = W[T0]; e1, e2 = v[:, 1] - v[:, 0], v[:, 2] - v[:, 0]; n_ = np.cross(e1, e2); l_ = np.linalg.norm(n_, axis=1); m_ = np.abs(n_[:, 1]) < .6 * l_; v = v[m_]; q_ = np.concatenate([v.mean(1), v.reshape(-1, 3), (v[:, 0] + v[:, 1]) / 2, (v[:, 1] + v[:, 2]) / 2, (v[:, 0] + v[:, 2]) / 2])
    i_ = ((q_[:, 0] - x0) / a.cell).astype(int); j_ = ((q_[:, 2] - z0) / a.cell).astype(int); dy = q_[:, 1] - np.where(ok, R, 1e9)[i_, j_]; hit = (dy > .45) & (dy < 1.6); wall = np.zeros((nx, nz), int); np.add.at(wall, (i_[hit], j_[hit]), 1); jump = np.zeros((nx, nz), bool); R0 = np.where(ok, R, 1e6)
    for ax in () if a.wall else (0, 1):
        d_ = np.abs(np.diff(R0, axis=ax)) > .75; jump |= np.pad(d_, [(0, 1), (0, 0)] if ax == 0 else [(0, 0), (0, 1)]) | np.pad(d_, [(1, 0), (0, 0)] if ax == 0 else [(0, 0), (1, 0)])
    ok2 = ok & (wall < 3) & ~jump; gx, gz = x0 + (np.arange(nx) + .5)[:, None] * a.cell, z0 + (np.arange(nz) + .5)[None] * a.cell
    for q in a.bridge:   # merdiven ve kapı: açık bırakılır
        q = list(map(float, q.split(','))); dx, dz = q[3] - q[0], q[4] - q[1]; l2 = dx * dx + dz * dz; t_ = ((gx - q[0]) * dx + (gz - q[1]) * dz) / l2; s_ = np.abs((gx - q[0]) * dz - (gz - q[1]) * dx) / l2 ** .5; ok2 |= ok & (t_ >= 0) & (t_ <= 1) & (s_ <= q[6] / 2)
_, (ei, ej) = ndimage.distance_transform_edt(~ok, return_indices=True); H = R[ei, ej]
y0 = float(np.percentile(R[ok], 1)) - 0.25 if a.ground is None and a.base is None else (a.base if a.ground is None else a.ground) * a.scale; H = ndimage.uniform_filter(H - y0, 3)
if a.only:
    q = list(map(float, a.only.split(','))); gx, gz = x0 + (np.arange(nx) + .5)[:, None] * a.cell, z0 + (np.arange(nz) + .5)[None] * a.cell; ok2 &= (gx >= q[0]) & (gx <= q[2]) & (gz >= q[1]) & (gz <= q[3])
if a.doldur:   # zemin oymasındaki küçük lekeler oyuncuyu takmasın
    lb_, n_ = ndimage.label(~ok2, np.ones((3, 3))); sl_ = ndimage.find_objects(lb_)
    for i_, s_ in enumerate(sl_, 1):
        m_ = lb_[s_] == i_
        if m_.sum() <= a.doldur and np.ptp(H[s_][m_]) < .8: ok2[s_] |= m_
lab, nl = ndimage.label(ok2); s = lab[int((float(sx) - x0) / a.cell), int((float(sz) - z0) / a.cell)]; walk = lab == s
if a.ground is not None: edge = np.ones((nx, nz), bool); edge[2:-2, 2:-2] = False; walk |= edge; H[edge] = 0   # kenar araziyle birleşir
def rle(mask):
    v = mask.ravel(); ch = np.flatnonzero(np.diff(v.astype('i1'))) + 1; return {'start': bool(v[0]), 'runs': np.diff(np.r_[0, ch, len(v)]).tolist()}
json.dump({'cell': a.cell, 'x0': float(x0), 'z0': float(z0), 'nx': nx, 'nz': nz, 'y0': y0 / a.scale, 'h': np.round(H * 20).astype(int).ravel().tolist(), 'hScale': 0.05, 'block': rle(~walk), 'core': rle(np.ones_like(walk))}, open(a.out + '.json', 'w'), separators=(',', ':'))
print('parça', len(man['chunks']), 'LOD0', len(T0), tot[0] >> 10, 'KB, LOD1', sum(len(t) for t in T1 if t is not None), tot[1] >> 10, 'KB; doku', {k: v['size'] >> 10 for k, v in man['tex'].items()}, 'ızgara', nx, nz, 'yürünen', int(walk.sum()), 'zemin', H[walk].min().round(2), H[walk].max().round(2))
if a.png:
    v = np.clip(H / H[walk].max(), 0, 1); rgb = np.stack([v * 255] * 3, -1).astype('u1'); rgb[~walk] = rgb[~walk] // 3 + [130, 20, 20]; Image.fromarray(rgb.transpose(1, 0, 2)).resize((nx * 4, nz * 4), 0).save(a.png)
