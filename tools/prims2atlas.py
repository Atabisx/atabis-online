# fbx2glb.py'nin DUMP=... çıktısı (malzeme başına ham üçgenler) -> TEK malzemeli atlas GLB (glbrig.py girdisi).
# Paladin için yazıldı: Armor/Body/Hair/Eye dokuları 2x2 atlasa, saç kartları için Hair_Alpha PNG alfa (alphaMode MASK).
# Kullanım: prims2atlas.py d.npz dokuklasoru cikti.glb [--tile 1024] [--height 1.85] [--lower derece --pivot x,y --sh y0,y1 --sw x0,x1]
import sys, os, io, json, struct, argparse
import numpy as np
from PIL import Image
ap = argparse.ArgumentParser(); ap.add_argument('npz'); ap.add_argument('texdir'); ap.add_argument('dst')
ap.add_argument('--tile', type=int, default=1024); ap.add_argument('--height', type=float, default=1.85)
ap.add_argument('--lower', type=float, default=0); ap.add_argument('--pivot', default='0,0'); ap.add_argument('--sh', default='0,1'); ap.add_argument('--sw', default='0,1')
ap.add_argument('--hairalpha', default='Hair_Alpha.png'); ap.add_argument('--yaw', type=float, default=0)
a = ap.parse_args(); TS = a.tile
d = np.load(a.npz); keys = [str(k) for k in d['keys']]
P = [d['p%d' % i] for i in range(len(keys))]; U = [d['u%d' % i] for i in range(len(keys))]
allp = np.concatenate(P); y0, y1 = allp[:, 1].min(), allp[:, 1].max(); sc = a.height / (y1 - y0)
print('ölçek', sc, 'boy', y1 - y0)
def kind(k):
    n = os.path.basename(k).lower()
    return 'armor' if 'armor' in n else 'body' if 'body' in n else 'hair' if 'hair' in n else 'eye' if 'eye_iris' in n else 'flat'
tiles = {'armor': (0, 0), 'body': (1, 0), 'hair': (0, 1), 'eye': (1, 1)}
atlas = Image.new('RGBA', (2 * TS, 2 * TS), (20, 20, 24, 255))
for k in keys:
    kd = kind(k)
    if kd in tiles:
        im = Image.open(k).convert('RGBA').resize((TS // (2 if kd == 'eye' else 1),) * 2, Image.LANCZOS)
        if kd == 'hair':
            al = Image.open(os.path.join(a.texdir, a.hairalpha)).convert('L').resize(im.size, Image.LANCZOS); im.putalpha(al)
        else: im.putalpha(255)
        atlas.paste(im, (tiles[kd][0] * TS, tiles[kd][1] * TS))
sx = TS + TS // 2
atlas.paste(Image.new('RGBA', (64, 64), (150, 220, 255, 255)), (sx, TS))   # kristal göz: açık mavi leke
pp = []; uu = []
for k, p, u in zip(keys, P, U):
    kd = kind(k); q = (p - np.array([0, y0, 0])) * sc
    if kd in tiles:
        cx, cy = tiles[kd]; s2 = 0.5 if kd == 'eye' else 1.0
        uv = u % 1.0 if kd != 'hair' else np.clip(u, 0, 1)
        uvn = np.stack([(cx * TS + uv[:, 0] * TS * s2) / (2 * TS), (cy * TS + (1 - uv[:, 1]) * TS * s2) / (2 * TS)], 1)
        if kd == 'hair': uvn = np.clip(uvn, (cx * TS + 1) / (2 * TS), (cx * TS + TS - 1) / (2 * TS))
    else:
        uvn = np.tile([[(sx + 32) / (2 * TS), (TS + 32) / (2 * TS)]], (len(p), 1))
    pp.append(q); uu.append(uvn)
pp = np.concatenate(pp).astype(np.float64); uu = np.concatenate(uu).astype(np.float32)
# kolları aşağı indir (T-pose -> serbest duruş)
if a.lower:
    px, py = [float(v) for v in a.pivot.split(',')]; h0, h1 = [float(v) for v in a.sh.split(',')]; w0, w1 = [float(v) for v in a.sw.split(',')]
    ss = lambda lo, hi, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - lo) / (hi - lo), 0, 1))
    ang = np.radians(a.lower)
    for side in (1, -1):
        sel = np.sign(pp[:, 0]) == side
        w = ss(w0, w1, np.abs(pp[:, 0])) * ss(h0, h1, pp[:, 1]) * sel
        u = (pp[:, 0] - side * px) * side; dy = pp[:, 1] - py; aw = ang * w
        u2 = u * np.cos(aw) + dy * np.sin(aw); y2 = -u * np.sin(aw) + dy * np.cos(aw)
        pp[:, 0] = np.where(sel, side * px + u2 * side, pp[:, 0]); pp[:, 1] = np.where(sel, py + y2, pp[:, 1])
# (vertex-cluster birleştirme yok: tekrarlı köşeler zaten üçgen başına; kaynağı koru)
pp = pp.astype(np.float32)
_, ui, uinv = np.unique(np.round(np.concatenate([pp, uu], 1) * 1e4).astype(np.int64), axis=0, return_index=True, return_inverse=True)   # aynı konum+uv köşelerini birleştir
tri_pos = pp.copy(); ii = uinv.ravel().astype(np.uint32); pp = pp[ui]; uu = uu[ui]
tr = np.arange(len(tri_pos), dtype=np.int64).reshape(-1, 3)
fn = np.cross(tri_pos[tr[:, 1]] - tri_pos[tr[:, 0]], tri_pos[tr[:, 2]] - tri_pos[tr[:, 0]])
tr = ii.reshape(-1, 3).astype(np.int64); # köşeleri konuma göre birleştir (yumuşak normal)
key = np.round(pp * 1e4).astype(np.int64); _, inv = np.unique(key, axis=0, return_inverse=True); inv = inv.ravel()
nn = np.zeros((inv.max() + 1, 3)); 
for c in range(3): np.add.at(nn, inv[tr[:, c]], fn)
nn /= np.maximum(1e-12, np.linalg.norm(nn, axis=1, keepdims=True)); nn = nn[inv].astype(np.float32)
binb = bytearray(); bvs = []; accs = []
def addbuf(dd, tg=None):
    while len(binb) % 4: binb.append(0)
    o = len(binb); binb.extend(dd); bv = {'buffer': 0, 'byteOffset': o, 'byteLength': len(dd)}
    if tg: bv['target'] = tg
    bvs.append(bv); return len(bvs) - 1
ab = []
for arr, ty in ((pp, 'VEC3'), (nn, 'VEC3'), (uu, 'VEC2')):
    bi = addbuf(arr.tobytes(), 34962); ac = {'bufferView': bi, 'componentType': 5126, 'count': len(arr), 'type': ty}
    if arr is pp: ac['min'] = pp.min(0).tolist(); ac['max'] = pp.max(0).tolist()
    accs.append(ac); ab.append(len(accs) - 1)
bi = addbuf(ii.tobytes(), 34963); accs.append({'bufferView': bi, 'componentType': 5125, 'count': len(ii), 'type': 'SCALAR'})
buf = io.BytesIO(); atlas.save(buf, 'PNG', optimize=True, compress_level=9); ib = addbuf(buf.getvalue())
j = {'asset': {'version': '2.0'}, 'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': [{'mesh': 0}],
     'meshes': [{'primitives': [{'attributes': {'POSITION': ab[0], 'NORMAL': ab[1], 'TEXCOORD_0': ab[2]}, 'indices': len(accs) - 1, 'material': 0}]}],
     'materials': [{'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}, 'metallicFactor': 0.0, 'roughnessFactor': 0.8}, 'doubleSided': True, 'alphaMode': 'MASK', 'alphaCutoff': 0.5}],
     'textures': [{'source': 0, 'sampler': 0}], 'images': [{'bufferView': ib, 'mimeType': 'image/png'}],
     'samplers': [{'magFilter': 9729, 'minFilter': 9987, 'wrapS': 33071, 'wrapT': 33071}],
     'accessors': accs, 'bufferViews': bvs, 'buffers': [{'byteLength': len(binb)}]}
js = json.dumps(j, separators=(',', ':')).encode(); js += b' ' * ((4 - len(js) % 4) % 4)
while len(binb) % 4: binb.append(0)
open(a.dst, 'wb').write(struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(binb)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(binb), 0x004E4942) + bytes(binb))
print(a.dst, os.path.getsize(a.dst) // 1024, 'KB', len(ii) // 3, 'üçgen')
