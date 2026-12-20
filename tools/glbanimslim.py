# GLB animasyonlarını seyrekleştirir: her N. anahtar kare kalır, sabit scale/translation izleri atılır, kullanılmayan veri silinir.
# Kullanım: python3 tools/glbanimslim.py girdi.glb çıktı.glb [--stride 6] [--keepT Hips,Trans]
import sys, json, struct, argparse
import numpy as np
ap = argparse.ArgumentParser(); ap.add_argument('src'); ap.add_argument('dst'); ap.add_argument('--stride', type=int, default=6); ap.add_argument('--keepT', default=''); ap.add_argument('--norm', action='store_true', help='her klibin zamanını 0dan başlat'); ap.add_argument('--drop', default='', help='bu regex ile eşleşen klipleri at')
a = ap.parse_args()
b = open(a.src, 'rb').read(); L = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + L]); BIN = b[20 + L + 8:]
NC = {'SCALAR': 1, 'VEC3': 3, 'VEC4': 4}
def read(i):
    ac = j['accessors'][i]; n = NC[ac['type']]; bv = j['bufferViews'][ac['bufferView']]
    return np.frombuffer(BIN, np.float32, count=ac['count'] * n, offset=bv.get('byteOffset', 0) + ac.get('byteOffset', 0)).reshape(-1, n)
keepT = [s for s in a.keepT.split(',') if s]
newbins = []   # (accessor dict, bytes)
def add(arr, typ):
    arr = np.ascontiguousarray(arr, np.float32); ac = {'componentType': 5126, 'count': len(arr), 'type': typ}
    if typ == 'SCALAR': ac['min'] = [float(arr.min())]; ac['max'] = [float(arr.max())]
    newbins.append((ac, arr.tobytes())); return -len(newbins)   # geçici negatif indeks
import re
if a.drop: j['animations'] = [x for x in j['animations'] if not re.search(a.drop, x.get('name', ''))]
for an in j['animations']:
    t0 = min(float(read(sm['input'])[:, 0].min()) for sm in an['samplers']) if a.norm else 0.0
    ch2 = []; smp = []; cache = {}
    for c in an['channels']:
        s = an['samplers'][c['sampler']]; t = read(s['input']); v = read(s['output']); nm = j['nodes'][c['target']['node']].get('name', ''); path = c['target']['path']
        if path == 'scale' and np.abs(v - v[0]).max() < 1e-3: continue
        if path == 'translation' and not any(k in nm for k in keepT) and np.abs(v - v[0]).max() < 1e-2: continue
        idx = np.unique(np.append(np.arange(0, len(t), a.stride), len(t) - 1)); key = (c['sampler'], tuple(idx[:2]))
        if c['sampler'] not in cache:
            cache[c['sampler']] = None
        ti = add(t[idx] - t0, 'SCALAR'); vi = add(v[idx], 'VEC4' if path == 'rotation' else 'VEC3')
        smp.append({'input': ti, 'output': vi, 'interpolation': s.get('interpolation', 'LINEAR')})
        ch2.append({'sampler': len(smp) - 1, 'target': c['target']})
    an['channels'] = ch2; an['samplers'] = smp
# eski animasyon erişimcilerini at: yalnızca kalan başvurulanları tut
used = set()
for m in j['meshes']:
    for p in m['primitives']:
        used.update(p['attributes'].values())
        if 'indices' in p: used.add(p['indices'])
for sk in j.get('skins', []):
    if 'inverseBindMatrices' in sk: used.add(sk['inverseBindMatrices'])
out = bytearray(); views = []; accs = []; amap = {}
for i in sorted(used):
    ac = dict(j['accessors'][i]); bv = j['bufferViews'][ac['bufferView']]
    raw = BIN[bv.get('byteOffset', 0) + ac.get('byteOffset', 0): bv.get('byteOffset', 0) + ac.get('byteOffset', 0) + (bv['byteStride'] * (ac['count'] - 1) + {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}[ac['type']] * {5126: 4, 5125: 4, 5123: 2, 5121: 1}[ac['componentType']] if bv.get('byteStride') else ac['count'] * {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}[ac['type']] * {5126: 4, 5125: 4, 5123: 2, 5121: 1}[ac['componentType']])]
    while len(out) % 4: out.append(0)
    v = {'buffer': 0, 'byteOffset': len(out), 'byteLength': len(raw)}
    if bv.get('byteStride'): v['byteStride'] = bv['byteStride']
    if 'target' in bv: v['target'] = bv['target']
    out += raw; views.append(v); ac['bufferView'] = len(views) - 1; ac.pop('byteOffset', None); amap[i] = len(accs); accs.append(ac)
for ac, raw in newbins:
    while len(out) % 4: out.append(0)
    views.append({'buffer': 0, 'byteOffset': len(out), 'byteLength': len(raw)}); out += raw; ac['bufferView'] = len(views) - 1; accs.append(ac)
base = len(accs) - len(newbins)
for m in j['meshes']:
    for p in m['primitives']:
        p['attributes'] = {k: amap[v] for k, v in p['attributes'].items()}
        if 'indices' in p: p['indices'] = amap[p['indices']]
for sk in j.get('skins', []):
    if 'inverseBindMatrices' in sk: sk['inverseBindMatrices'] = amap[sk['inverseBindMatrices']]
for an in j['animations']:
    for s in an['samplers']: s['input'] = base + (-s['input'] - 1); s['output'] = base + (-s['output'] - 1)
for im in j.get('images', []):
    bv = j['bufferViews'][im['bufferView']]; raw = BIN[bv.get('byteOffset', 0): bv.get('byteOffset', 0) + bv['byteLength']]
    while len(out) % 4: out.append(0)
    views.append({'buffer': 0, 'byteOffset': len(out), 'byteLength': len(raw)}); out += raw; im['bufferView'] = len(views) - 1
j['accessors'] = accs; j['bufferViews'] = views; j['buffers'] = [{'byteLength': len(out)}]
js = json.dumps(j, separators=(',', ':')).encode()
while len(js) % 4: js += b' '
while len(out) % 4: out.append(0)
open(a.dst, 'wb').write(b'glTF' + struct.pack('<II', 2, 28 + len(js) + len(out)) + struct.pack('<I', len(js)) + b'JSON' + js + struct.pack('<I', len(out)) + b'BIN\0' + bytes(out))
print('yazıldı', a.dst, (28 + len(js) + len(out)) // 1024, 'KB')
