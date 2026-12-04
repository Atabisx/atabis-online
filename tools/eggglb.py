#!/usr/bin/env python3
"""Yumurta GLB'si: dokulu (baseColor, normal, roughness) yumurta biçimli mesh. kullanım: eggglb.py base.png normal.png rough.png out.glb [boyut]"""
import sys, io, json, struct, numpy as np
from PIL import Image
base, nrm, rgh, out = sys.argv[1:5]; S = int(sys.argv[5]) if len(sys.argv) > 5 else 1024
def jpg(im, q=88):
    b = io.BytesIO(); im.convert('RGB').save(b, 'JPEG', quality=q); return b.getvalue()
from PIL import ImageEnhance
bc = jpg(ImageEnhance.Brightness(Image.open(base).convert('RGB').resize((S, S), Image.LANCZOS)).enhance(1.7))
nm = jpg(Image.open(nrm).resize((S, S), Image.LANCZOS), 90)
r = Image.open(rgh).convert('L').resize((S, S), Image.LANCZOS)
z = Image.new('L', (S, S), 0)
mr = jpg(Image.merge('RGB', (z, r, z)), 90)          # G = pürüzlülük, B = metal (0)
# yumurta: üst ve alt yarım küre ayrı ızgara; doku iki daire adası (üst ve alt yarı), düzlemsel (azimutal) eşleme
ISL = {'top': (0.675, 0.27, 0.225), 'bot': (0.325, 0.69, 0.215)}   # merkez u, v (üstten), yarıçap
M = 96; Ph, Th = 32, 32
Ps, Ns, UVs, Is = [], [], [], []
for half in ('top', 'bot'):
    sg = 1 if half == 'top' else -1
    th, ph = np.meshgrid(np.linspace(0, np.pi / 2, Th + 1), np.linspace(0, 2 * np.pi, M + 1), indexing='ij')
    ry = np.cos(th) * sg
    taper = np.where(ry > 0, 1 - 0.22 * ry, 1.0)
    rad = np.sin(th) * taper * 0.36
    P = np.stack([rad * np.cos(ph), ry * 0.5 + 0.5, rad * np.sin(ph)], -1).reshape(-1, 3)
    Nn = np.stack([np.sin(th) * np.cos(ph), ry * 0.7, np.sin(th) * np.sin(ph)], -1).reshape(-1, 3)
    Nn /= np.linalg.norm(Nn, axis=1, keepdims=True) + 1e-9
    cu, cv, r = ISL[half]
    uu = cu + (P[:, 0] / 0.36) * r * (1 if sg > 0 else -1)
    vv = cv + (P[:, 2] / 0.36) * r
    base0 = sum(len(x) for x in Ps)
    for i in range(Th):
        for j in range(M):
            a_ = base0 + i * (M + 1) + j; b_ = a_ + 1; c_ = a_ + M + 1; d_ = c_ + 1
            Is += [a_, c_, b_, b_, c_, d_] if sg > 0 else [a_, b_, c_, b_, d_, c_]
    Ps.append(P); Ns.append(Nn); UVs.append(np.stack([uu, vv], -1))
P = np.concatenate(Ps); Nn = np.concatenate(Ns); UV = np.concatenate(UVs); I = np.array(Is, np.uint32)
chunks = []; views = []; acc = []
def add(data, target=None):
    while len(chunks) and sum(map(len, chunks)) % 4: chunks.append(b'\0')
    off = sum(map(len, chunks)); chunks.append(data); bv = {'buffer': 0, 'byteOffset': off, 'byteLength': len(data)}
    if target: bv['target'] = target
    views.append(bv); return len(views) - 1
def accessor(arr, typ, comp, mm=False, target=34962):
    bv = add(arr.tobytes(), target); a = {'bufferView': bv, 'componentType': comp, 'count': len(arr), 'type': typ}
    if mm: a['min'] = arr.min(0).tolist(); a['max'] = arr.max(0).tolist()
    acc.append(a); return len(acc) - 1
aP = accessor(P.astype(np.float32), 'VEC3', 5126, True); aN = accessor(Nn.astype(np.float32), 'VEC3', 5126)
aU = accessor(UV.astype(np.float32), 'VEC2', 5126)
aI = accessor(I, 'SCALAR', 5125, False, 34963)
imgs = [add(x) for x in (bc, nm, mr)]
j = {'asset': {'version': '2.0'}, 'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': [{'mesh': 0, 'name': 'egg'}],
     'meshes': [{'primitives': [{'attributes': {'POSITION': aP, 'NORMAL': aN, 'TEXCOORD_0': aU}, 'indices': aI, 'material': 0}]}],
     'materials': [{'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}, 'metallicRoughnessTexture': {'index': 2}, 'metallicFactor': 0.0, 'roughnessFactor': 1.0},
                    }],
     'textures': [{'source': i, 'sampler': 0} for i in range(3)], 'samplers': [{'magFilter': 9729, 'minFilter': 9987, 'wrapS': 10497, 'wrapT': 33071}],
     'images': [{'bufferView': b, 'mimeType': 'image/jpeg'} for b in imgs], 'bufferViews': views, 'accessors': acc}
binb = b''.join(chunks); binb += b'\0' * (-len(binb) % 4); j['buffers'] = [{'byteLength': len(binb)}]
js = json.dumps(j, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
glb = struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(binb)) + struct.pack('<I4s', len(js), b'JSON') + js + struct.pack('<I4s', len(binb), b'BIN\0') + binb
open(out, 'wb').write(glb); print('yazıldı', out, len(glb))
