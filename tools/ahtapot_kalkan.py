# Ahtapot kalkan GLB'sini (disk y-z düzleminde, yüz +x) kalkan kuralına çevirir: yüz +Z, geniş X, dikey Y, ortalanmış, yükseklik 1.
# Kullanım: ahtapot_kalkan.py girdi.glb çıktı.glb
import sys, json, struct
import numpy as np
src, dst = sys.argv[1:3]
b = open(src, 'rb').read(); jl = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + jl])
off = 20 + jl + 8; bin_ = bytearray(b[off:])
def acc(i):
    a = j['accessors'][i]; bv = j['bufferViews'][a['bufferView']]
    n = a['count'] * {'VEC3': 3, 'VEC2': 2, 'SCALAR': 1}[a['type']]
    dt = {5126: '<f4', 5125: '<u4', 5123: '<u2'}[a['componentType']]
    return np.frombuffer(bin_, dtype=dt, count=n, offset=bv.get('byteOffset', 0) + a.get('byteOffset', 0))
at = j['meshes'][0]['primitives'][0]['attributes']
P = acc(at['POSITION']).reshape(-1, 3).astype(np.float64); N = acc(at['NORMAL']).reshape(-1, 3).astype(np.float64)
rot = lambda A: np.stack([-A[:, 2], A[:, 1], A[:, 0]], 1)     # (x,y,z) -> (-z, y, x): özdeş dönüş, yüz +x -> +Z
P, N = rot(P), rot(N)
P -= (P.max(0) + P.min(0)) / 2; P /= np.ptp(P[:, 1])
pv = acc(at['POSITION']); pv[:] = P.reshape(-1).astype(np.float32)
nv = acc(at['NORMAL']); nv[:] = N.reshape(-1).astype(np.float32)
a = j['accessors'][at['POSITION']]; a['min'] = P.min(0).tolist(); a['max'] = P.max(0).tolist()
m = j['materials'][0]; m['pbrMetallicRoughness'] = {'baseColorFactor': [0.30, 0.40, 0.50, 1], 'metallicFactor': 0.55, 'roughnessFactor': 0.45}; m['doubleSided'] = True
js = json.dumps(j, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
while len(bin_) % 4: bin_.append(0)
open(dst, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(bin_)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(bin_), 0x004E4942) + bytes(bin_))
print(dst, np.ptp(P, 0).round(3))
