#!/usr/bin/env python3
"""Düz kanat OBJ'sini (iki kanat tek nesne, z=0 düzlemi) oyunun kanat GLB'sine çevirir: 'sol' ve 'sag' düğümleri.
kullanım: wingobj.py model.obj renk.png alfa.png out.glb [ölçek] [boyut]"""
import sys, io, json, struct, numpy as np
from PIL import Image
obj, dpng, opng, out = sys.argv[1:5]; K = float(sys.argv[5]) if len(sys.argv) > 5 else 0.0058; S = int(sys.argv[6]) if len(sys.argv) > 6 else 1024
V, T, F = [], [], []
for ln in open(obj, encoding='utf8', errors='ignore'):
    p = ln.split()
    if not p: continue
    if p[0] == 'v': V.append([float(x) for x in p[1:4]])
    elif p[0] == 'vt': T.append([float(x) for x in p[1:3]])
    elif p[0] == 'f': F.append([tuple(int(i) if i else 0 for i in (t.split('/') + ['', ''])[:2]) for t in p[1:]])
V = np.array(V); T = np.array(T)
parts = {'sol': [], 'sag': []}
for f in F:
    cx = np.mean([V[a - 1][0] for a, _ in f]); parts['sag' if cx > 0 else 'sol'].append(f)
rgb = Image.open(dpng).convert('RGB').resize((S, S), Image.LANCZOS); al = Image.open(opng).convert('RGB').split()[0].resize((S, S), Image.LANCZOS)
rgb.putalpha(al); b = io.BytesIO(); rgb.save(b, 'PNG', optimize=True); png = b.getvalue()
chunks = []; views = []; acc = []
def add(data, target=None):
    while sum(map(len, chunks)) % 4: chunks.append(b'\0')
    off = sum(map(len, chunks)); chunks.append(data); bv = {'buffer': 0, 'byteOffset': off, 'byteLength': len(data)}
    if target: bv['target'] = target
    views.append(bv); return len(views) - 1
def accessor(arr, typ, comp, mm=False, target=34962):
    bv = add(arr.tobytes(), target); a = {'bufferView': bv, 'componentType': comp, 'count': len(arr), 'type': typ}
    if mm: a['min'] = arr.min(0).tolist(); a['max'] = arr.max(0).tolist()
    acc.append(a); return len(acc) - 1
meshes = []; nodes = []
for name, faces in parts.items():
    P, U, I = [], [], []
    for f in faces:
        base = len(P)
        for a, t in f:
            v = V[a - 1]; P.append([v[0] * K, v[1] * K, 0.05]); U.append([T[t - 1][0], 1 - T[t - 1][1]])
        for k in range(1, len(f) - 1): I += [base, base + k, base + k + 1]
    P = np.array(P, np.float32); U = np.array(U, np.float32); I = np.array(I, np.uint32); N = np.tile(np.array([0, 0, 1], np.float32), (len(P), 1))
    aP = accessor(P, 'VEC3', 5126, True); aN = accessor(N, 'VEC3', 5126); aU = accessor(U, 'VEC2', 5126); aI = accessor(I, 'SCALAR', 5125, False, 34963)
    meshes.append({'name': name, 'primitives': [{'attributes': {'POSITION': aP, 'NORMAL': aN, 'TEXCOORD_0': aU}, 'indices': aI, 'material': 0}]})
    nodes.append({'name': name, 'mesh': len(meshes) - 1, 'translation': [-0.06 if name == 'sol' else 0.06, 0, 0]})
img = add(png)
j = {'asset': {'version': '2.0'}, 'scene': 0, 'scenes': [{'nodes': [2]}], 'nodes': nodes + [{'name': 'kanat', 'children': [0, 1]}], 'meshes': meshes,
     'materials': [{'doubleSided': True, 'alphaMode': 'MASK', 'alphaCutoff': 0.4, 'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}, 'metallicFactor': 0.0, 'roughnessFactor': 0.8}}],
     'textures': [{'source': 0, 'sampler': 0}], 'samplers': [{'magFilter': 9729, 'minFilter': 9987}], 'images': [{'bufferView': img, 'mimeType': 'image/png'}],
     'bufferViews': views, 'accessors': acc}
binb = b''.join(chunks); binb += b'\0' * (-len(binb) % 4); j['buffers'] = [{'byteLength': len(binb)}]
js = json.dumps(j, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
glb = struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(binb)) + struct.pack('<I4s', len(js), b'JSON') + js + struct.pack('<I4s', len(binb), b'BIN\0') + binb
open(out, 'wb').write(glb); print('yazıldı', out, len(glb))
