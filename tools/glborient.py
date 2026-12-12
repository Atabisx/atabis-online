# Tek ilkelli/çok ilkelli GLB'yi döndürüp silah gibi diker: tabanı y=0, x/z ortada, yükseklik 1.0 (oyun len ile ölçekler).
# Kullanım: glborient.py girdi.glb çıktı.glb --rotx -90 [--roty d] [--rotz d] [--flip]  (--flip: sonra baş aşağı çevirir)
import sys, json, struct, math, argparse
import numpy as np
ap = argparse.ArgumentParser(); ap.add_argument('src'); ap.add_argument('dst')
ap.add_argument('--rotx', type=float, default=0); ap.add_argument('--roty', type=float, default=0); ap.add_argument('--rotz', type=float, default=0)
a = ap.parse_args()
b = open(a.src, 'rb').read(); L = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + L]); bn = bytearray(b[20 + L + 8:])
def R(ax, d):
    t = math.radians(d); c, s = math.cos(t), math.sin(t)
    return {'x': np.array([[1, 0, 0], [0, c, -s], [0, s, c]]), 'y': np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]]), 'z': np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])}[ax]
M = R('z', a.rotz) @ R('y', a.roty) @ R('x', a.rotx)
def view(i):
    ac = j['accessors'][i]; bv = j['bufferViews'][ac['bufferView']]; off = bv.get('byteOffset', 0) + ac.get('byteOffset', 0)
    return ac, np.frombuffer(bn, np.float32, ac['count'] * 3, off).reshape(-1, 3)
pos = []; seen = set()
for p in j['meshes'][0]['primitives']:
    for k in ('POSITION', 'NORMAL'):
        i = p['attributes'][k]
        if i in seen: continue
        seen.add(i); ac, v = view(i); v[:] = (M @ v.T).T
    ac, v = view(p['attributes']['POSITION']); pos.append(v)
allp = np.concatenate(pos); mn, mx = allp.min(0), allp.max(0); h = mx[1] - mn[1]; k = 1.0 / h
cx, cz = (mn[0] + mx[0]) / 2, (mn[2] + mx[2]) / 2
seen = set()
for p in j['meshes'][0]['primitives']:
    i = p['attributes']['POSITION']
    if i in seen: continue
    seen.add(i); ac, v = view(i); v[:, 0] = (v[:, 0] - cx) * k; v[:, 1] = (v[:, 1] - mn[1]) * k; v[:, 2] = (v[:, 2] - cz) * k
    ac['min'] = v.min(0).tolist(); ac['max'] = v.max(0).tolist()
js = json.dumps(j, separators=(',', ':')).encode(); js += b' ' * ((4 - len(js) % 4) % 4)
out = struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(bn)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(bn), 0x004E4942) + bytes(bn)
open(a.dst, 'wb').write(out); print('boy/en/derinlik', ((mx - mn) * k).round(3))
