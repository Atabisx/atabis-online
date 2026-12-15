# Çok malzemeli OBJ -> TEK malzemeli/TEK dokulu (atlas) GLB; tools/glbrig.py iskelet giydirmek için tek parça ister.
# Daelithra için yazıldı: T-pose kolları aşağı indirir, kılıç parçasını (o Daelithra_Sword) ayırır, göz parıltısını atar.
# Kullanım: objatlas2glb.py girdi.obj dokuklasoru cikti.glb [--sword kilic.glb] [--tile 1024]
#   atlas 2x2: sol-üst zırh, sağ-üst vücut, sol-alt saç, sağ-alt göz (+düz renk lekeleri)
import sys, os, re, io, json, struct, argparse
import numpy as np
from PIL import Image
ap = argparse.ArgumentParser(); ap.add_argument('src'); ap.add_argument('texdir'); ap.add_argument('dst')
ap.add_argument('--tile', type=int, default=1024); ap.add_argument('--sword', default=''); ap.add_argument('--lower', type=float, default=48)
a = ap.parse_args(); TS = a.tile
files = {f.lower(): f for f in os.listdir(a.texdir)}
mtl = {}; cur = None
for l in open(os.path.splitext(a.src)[0] + '.mtl', errors='replace'):
    t = l.split(None, 1)
    if not t: continue
    if t[0] == 'newmtl': cur = mtl[t[1].strip()] = {'kd': [0.1, 0.1, 0.1], 'map': None}
    elif t[0] == 'Kd' and cur is not None: cur['kd'] = [float(x) for x in t[1].split()[:3]]
    elif t[0] == 'map_Kd' and cur is not None:
        nm = t[1].strip().lower(); hit = [f for k, f in files.items() if nm.endswith(k) and f.lower().endswith(('.jpg', '.png'))]
        cur['map'] = os.path.join(a.texdir, max(hit, key=len)) if hit else None
P, T = [], []; tris = []; obj = None; um = None
for l in open(a.src, errors='replace'):
    if l.startswith('v '): P.append([float(x) for x in l.split()[1:4]])
    elif l.startswith('vt '): T.append([float(x) for x in l.split()[1:3]])
    elif l.startswith('o '): obj = l.split()[1]
    elif l.startswith('usemtl'): um = l.split(None, 1)[1].strip()
    elif l.startswith('f '):
        idx = []
        for tok in l.split()[1:]:
            q = tok.split('/'); vi = int(q[0]); ti = int(q[1]) if len(q) > 1 and q[1] else 0
            idx.append((vi - 1 if vi > 0 else len(P) + vi, (ti - 1 if ti > 0 else len(T) + ti) if ti else -1))
        for k in range(1, len(idx) - 1): tris.append((obj, um, idx[0], idx[k], idx[k + 1]))
P = np.array(P, np.float64); T = np.array(T, np.float64)
sw = set(); 
for o, m, *v in tris:
    if o == 'Daelithra_Sword': sw.update(x[0] for x in v)
# ---- kolları aşağı indir (kılıç hariç) ----
ss = lambda lo, hi, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - lo) / (hi - lo), 0, 1))
mask = np.ones(len(P), bool); mask[sorted(sw)] = False
Q = P.copy(); ang = np.radians(a.lower)
for side in (1, -1):
    sel = mask & (np.sign(P[:, 0]) == side)
    w = ss(0.20, 0.34, np.abs(P[:, 0])) * ss(0.95, 1.08, P[:, 1]) * sel
    u = (P[:, 0] - side * 0.2) * side; dy = P[:, 1] - 1.42; aw = ang * w
    u2 = u * np.cos(aw) + dy * np.sin(aw); y2 = -u * np.sin(aw) + dy * np.cos(aw)
    Q[:, 0] = np.where(sel, side * 0.2 + u2 * side, Q[:, 0]); Q[:, 1] = np.where(sel, 1.42 + y2, Q[:, 1])
if a.sword:   # kılıcı ters çevir (uç yukarı, sap altta), vücut GLB'sinden ayrı yaz
    S = P.copy(); S[:, 0] *= -1; S[:, 1] *= -1
# ---- atlas ----
tiles = {'M_Daelithra_Armor': (0, 0), 'M_Daelithra_Body': (1, 0), 'M_Daelithra_Hair': (0, 1), 'M_Daelithra_Eyes': (1, 1)}
atlas = Image.new('RGB', (2 * TS, 2 * TS), (20, 20, 20))
for n, (cx, cy) in tiles.items():
    im = Image.open(mtl[n]['map']).convert('RGB').resize((TS // (2 if n == 'M_Daelithra_Eyes' else 1),) * 2, Image.LANCZOS); atlas.paste(im, (cx * TS, cy * TS))
sw_x = TS + TS // 2   # gözün yanındaki leke alanı
def swatch(n):
    kd = mtl.get(n, {'kd': [0.1] * 3})['kd']; return tuple(int(255 * min(1, max(0.04, c))) for c in kd)
flat = {}
for n in mtl:
    if n not in tiles and n != 'M_Sword': flat[n] = len(flat)
for n, i in flat.items():
    atlas.paste(Image.new('RGB', (64, 64), swatch(n)), (sw_x + (i % 4) * 64, TS + (i // 4) * 64))
def build(sel_fn, pos, drop=()):
    key = {}; pp = []; uu = []; ii = []
    for o, m, *v in tris:
        if not sel_fn(o, m) or m in drop: continue
        for vi, ti in v:
            k = (vi, ti, m)
            if k not in key:
                key[k] = len(pp); pp.append(pos[vi])
                if m in tiles and ti >= 0:
                    cx, cy = tiles[m]; sc = 0.5 if m == 'M_Daelithra_Eyes' else 1.0
                    uv = T[ti] % 1.0; uu.append(((cx * TS + uv[0] * TS * sc) / (2 * TS), (cy * TS + (1 - uv[1]) * TS * sc) / (2 * TS)))
                else:
                    i = flat.get(m, 0); uu.append(((sw_x + (i % 4) * 64 + 32) / (2 * TS), (TS + (i // 4) * 64 + 32) / (2 * TS)))
            ii.append(key[k])
    return np.array(pp, np.float32), np.array(uu, np.float32), np.array(ii, np.uint32)
def write(dst, pp, uu, ii, img):
    nn = np.zeros_like(pp); tr = ii.reshape(-1, 3); fn = np.cross(pp[tr[:, 1]] - pp[tr[:, 0]], pp[tr[:, 2]] - pp[tr[:, 0]])
    for c in range(3): np.add.at(nn, tr[:, c], fn)
    nn /= np.maximum(1e-12, np.linalg.norm(nn, axis=1, keepdims=True))
    binb = bytearray(); bvs = []; accs = []
    def addbuf(d, tg=None):
        while len(binb) % 4: binb.append(0)
        o = len(binb); binb.extend(d); bv = {'buffer': 0, 'byteOffset': o, 'byteLength': len(d)}
        if tg: bv['target'] = tg
        bvs.append(bv); return len(bvs) - 1
    ab = []
    for arr, ty in ((pp, 'VEC3'), (nn.astype(np.float32), 'VEC3'), (uu, 'VEC2')):
        bi = addbuf(arr.tobytes(), 34962); ac = {'bufferView': bi, 'componentType': 5126, 'count': len(arr), 'type': ty}
        if arr is pp: ac['min'] = pp.min(0).tolist(); ac['max'] = pp.max(0).tolist()
        accs.append(ac); ab.append(len(accs) - 1)
    bi = addbuf(ii.tobytes(), 34963); accs.append({'bufferView': bi, 'componentType': 5125, 'count': len(ii), 'type': 'SCALAR'})
    buf = io.BytesIO(); img.save(buf, 'JPEG', quality=85); ib = addbuf(buf.getvalue())
    j = {'asset': {'version': '2.0'}, 'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': [{'mesh': 0}],
         'meshes': [{'primitives': [{'attributes': {'POSITION': ab[0], 'NORMAL': ab[1], 'TEXCOORD_0': ab[2]}, 'indices': len(accs) - 1, 'material': 0}]}],
         'materials': [{'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}, 'metallicFactor': 0.0, 'roughnessFactor': 0.85}, 'doubleSided': True}],
         'textures': [{'source': 0, 'sampler': 0}], 'images': [{'bufferView': ib, 'mimeType': 'image/jpeg'}],
         'samplers': [{'magFilter': 9729, 'minFilter': 9987, 'wrapS': 33071, 'wrapT': 33071}],
         'accessors': accs, 'bufferViews': bvs, 'buffers': [{'byteLength': len(binb)}]}
    js = json.dumps(j, separators=(',', ':')).encode(); js += b' ' * ((4 - len(js) % 4) % 4)
    while len(binb) % 4: binb.append(0)
    open(dst, 'wb').write(struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(binb)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(binb), 0x004E4942) + bytes(binb))
    print(dst, os.path.getsize(dst) // 1024, 'KB', len(ii) // 3, 'üçgen')
pp, uu, ii = build(lambda o, m: o != 'Daelithra_Sword', Q, drop=('M_Daelithra_Eye_Glow',))
write(a.dst, pp, uu, ii, atlas)
