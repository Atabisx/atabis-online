# 10 kılıçlık paket (asses_de_aramas.fbx, dokulu) -> tek tek GLB (sap altta y=0, uç yukarı, merkez x/z=0).
# Kullanım: swordpack.py paket.glb(fbx2glb çıktısı) doku.jpg çıktı_klasörü önek
# Izgara: 5 sütun x 2 satır; üst satır 1-5, alt satır 6-10.
import sys, os, json, struct, io
import numpy as np
from PIL import Image
src, tex, outdir, pre = sys.argv[1:5]
d = open(src, 'rb').read(); n = struct.unpack('<I', d[12:16])[0]; j = json.loads(d[20:20 + n]); B = d[20 + n + 8:]
def acc(i):
    a = j['accessors'][i]; bv = j['bufferViews'][a['bufferView']]; c = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}[a['type']]
    dt = {5126: np.float32, 5125: np.uint32, 5123: np.uint16}[a['componentType']]
    return np.frombuffer(B, dt, count=a['count'] * c, offset=bv.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, c)
p = j['meshes'][0]['primitives'][0]
P = acc(p['attributes']['POSITION']).astype(np.float64); N = acc(p['attributes']['NORMAL']); UV = acc(p['attributes']['TEXCOORD_0'])
I = acc(p['indices']).reshape(-1, 3).astype(np.int64)
cen = P[I].mean(1)
cols = np.digitize(cen[:, 0], [-26, -10, 8, 24]); rows = (cen[:, 1] < 47).astype(int)
jpg = io.BytesIO(); Image.open(tex).convert('RGB').resize((512, 512)).save(jpg, 'JPEG', quality=85); jb = jpg.getvalue()
os.makedirs(outdir, exist_ok=True)
for r in range(2):
    for c in range(5):
        k = r * 5 + c + 1
        T = I[(cols == c) & (rows == r)]
        if not len(T): continue
        u, inv = np.unique(T.ravel(), return_inverse=True)
        V = P[u].copy(); lo = V.min(0); hi = V.max(0)
        V[:, 0] -= (lo[0] + hi[0]) / 2; V[:, 2] -= (lo[2] + hi[2]) / 2; V[:, 1] -= lo[1]
        s = 1.0 / (hi[1] - lo[1]); V *= s
        Vf = V.astype(np.float32); Nf = N[u].astype(np.float32); Uf = UV[u].astype(np.float32); If = inv.astype(np.uint32)
        parts = [Vf.tobytes(), Nf.tobytes(), Uf.tobytes(), If.tobytes(), jb]
        offs = []; blob = b''
        for x in parts:
            offs.append(len(blob)); blob += x; blob += b'\0' * (-len(blob) % 4)
        g = {'asset': {'version': '2.0'}, 'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': [{'mesh': 0}],
             'meshes': [{'primitives': [{'attributes': {'POSITION': 0, 'NORMAL': 1, 'TEXCOORD_0': 2}, 'indices': 3, 'material': 0}]}],
             'materials': [{'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}, 'metallicFactor': 0.5, 'roughnessFactor': 0.5}, 'doubleSided': True}],
             'textures': [{'source': 0, 'sampler': 0}], 'samplers': [{'magFilter': 9729, 'minFilter': 9987, 'wrapS': 33071, 'wrapT': 33071}],
             'images': [{'bufferView': 4, 'mimeType': 'image/jpeg'}],
             'accessors': [{'bufferView': 0, 'componentType': 5126, 'count': len(Vf), 'type': 'VEC3', 'min': Vf.min(0).tolist(), 'max': Vf.max(0).tolist()},
                           {'bufferView': 1, 'componentType': 5126, 'count': len(Vf), 'type': 'VEC3'},
                           {'bufferView': 2, 'componentType': 5126, 'count': len(Vf), 'type': 'VEC2'},
                           {'bufferView': 3, 'componentType': 5125, 'count': len(If), 'type': 'SCALAR'}],
             'bufferViews': [{'buffer': 0, 'byteOffset': offs[i], 'byteLength': len(parts[i])} for i in range(5)],
             'buffers': [{'byteLength': len(blob)}]}
        js = json.dumps(g, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
        out = b'glTF' + struct.pack('<II', 2, 12 + 8 + len(js) + 8 + len(blob)) + struct.pack('<I', len(js)) + b'JSON' + js + struct.pack('<I', len(blob)) + b'BIN\0' + blob
        open(f'{outdir}/{pre}{k}.glb', 'wb').write(out); print(k, len(T), 'üçgen', len(out) // 1024, 'KB', 'oran', round(float(hi[0]-lo[0])*s, 2))
