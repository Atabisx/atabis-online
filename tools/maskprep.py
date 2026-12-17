# Maske GLB'sini yüze takılacak biçime getirir: döndürür (yüz +z'ye, yukarı +y), x genişliği 1'e ölçekler, kutunun ortasını orijine koyar.
# Kullanım: maskprep.py girdi.glb cikti.glb rotx roty rotz   (derece; üç.js 'XYZ' sırası)
import sys, json, struct, math
import numpy as np
src, dst, rx, ry, rz = sys.argv[1], sys.argv[2], *map(float, sys.argv[3:6])
b = open(src, 'rb').read(); L = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + L]); rest = b[20 + L:]
def R(ax, a):
    c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
    return {'x': np.array([[1, 0, 0], [0, c, -s], [0, s, c]]), 'y': np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]]), 'z': np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])}[ax]
M = R('x', rx) @ R('y', ry) @ R('z', rz)   # three.js Euler 'XYZ': R = Rx Ry Rz
mn = np.full(3, 1e9); mx = np.full(3, -1e9)
for m in j['meshes']:
    for p in m['primitives']:
        a = j['accessors'][p['attributes']['POSITION']]
        lo, hi = np.array(a['min']), np.array(a['max'])
        for cx in (lo[0], hi[0]):
            for cy in (lo[1], hi[1]):
                for cz in (lo[2], hi[2]):
                    v = M @ np.array([cx, cy, cz]); mn = np.minimum(mn, v); mx = np.maximum(mx, v)
size = mx - mn; k = 1.0 / size[0]; ctr = (mn + mx) / 2
# kuaterniyon (M -> q)
t = np.trace(M)
if t > 0: s = math.sqrt(t + 1) * 2; q = [(M[2, 1] - M[1, 2]) / s, (M[0, 2] - M[2, 0]) / s, (M[1, 0] - M[0, 1]) / s, 0.25 * s]
else:
    i = int(np.argmax(np.diag(M))); jx, kx = (i + 1) % 3, (i + 2) % 3
    s = math.sqrt(1 + M[i, i] - M[jx, jx] - M[kx, kx]) * 2; q = [0, 0, 0, 0]; q[i] = 0.25 * s; q[jx] = (M[jx, i] + M[i, jx]) / s; q[kx] = (M[kx, i] + M[i, kx]) / s; q[3] = (M[kx, jx] - M[jx, kx]) / s
j['nodes'] = [{'mesh': 0, 'rotation': [float(x) for x in q], 'scale': [k] * 3, 'translation': [float(x) for x in (-ctr * k)], 'name': 'maske', 'extras': {'dims': [1.0, float(size[1] * k), float(size[2] * k)]}}]
j['scenes'] = [{'nodes': [0]}]; j['scene'] = 0
js = json.dumps(j, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
out = b'glTF' + struct.pack('<II', 2, 12 + 8 + len(js) + len(rest)) + struct.pack('<I', len(js)) + b'JSON' + js + rest
open(dst, 'wb').write(out); print(dst, 'boyut', [round(float(x), 3) for x in (size * k)], len(out) // 1024, 'KB')
