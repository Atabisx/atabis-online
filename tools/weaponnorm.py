# Tek ilkelli silah GLB'sini (fbx2glb çıktısı) dikleştirir: sap altta y=0, uç yukarı, x/z merkezde, boy 1.0.
# Kullanım: weaponnorm.py girdi.glb çıktı.glb [--flip] [--color r,g,b --metal m --rough r --emissive r,g,b]
#   --flip: uç aşağıdaysa Z ekseninde 180° çevirir
import sys, json, struct, argparse
import numpy as np
ap = argparse.ArgumentParser(); ap.add_argument('src'); ap.add_argument('dst'); ap.add_argument('--flip', action='store_true')
ap.add_argument('--paint', default='')   # kryven | uraku: dokusuz modeli yüksekliğe göre boyar (köşe rengi)
ap.add_argument('--color'); ap.add_argument('--metal', type=float, default=None); ap.add_argument('--rough', type=float, default=None); ap.add_argument('--emissive')
a = ap.parse_args()
b = bytearray(open(a.src, 'rb').read()); L = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + L]); off0 = 20 + L + 8
def view(i):
    ac = j['accessors'][i]; bv = j['bufferViews'][ac['bufferView']]
    return ac, np.frombuffer(b, np.float32, count=ac['count'] * 3, offset=off0 + bv.get('byteOffset', 0) + ac.get('byteOffset', 0)).reshape(-1, 3)
pr = j['meshes'][0]['primitives'][0]
pa, P = view(pr['attributes']['POSITION']); na, N = view(pr['attributes']['NORMAL'])
if a.flip: P[:, 0] *= -1; P[:, 1] *= -1; N[:, 0] *= -1; N[:, 1] *= -1
lo, hi = P.min(0), P.max(0); s = 1.0 / (hi[1] - lo[1])
P[:, 0] -= (lo[0] + hi[0]) / 2; P[:, 2] -= (lo[2] + hi[2]) / 2; P[:, 1] -= lo[1]; P *= s
pa['min'] = P.min(0).tolist(); pa['max'] = P.max(0).tolist()
cols = None
if a.paint:
    y = P[:, 1]; cols = np.zeros_like(P)
    lerp = lambda c0, c1, t: np.array(c0) * (1 - t)[:, None] + np.array(c1) * t[:, None]
    gold, leather = (0.78, 0.6, 0.2), (0.16, 0.09, 0.07)
    if a.paint == 'kryven':
        cols[:] = (0.72, 0.74, 0.8)
        t = np.clip((y - 0.55) / 0.45, 0, 1); cols = lerp((0.72, 0.74, 0.8), (0.62, 0.08, 0.14), t)    # bıçak: çelikten uca doğru kızıl
        cols[y < 0.29] = gold; cols[(y >= 0.08) & (y < 0.235)] = leather; cols[y < 0.08] = gold
    else:
        cols[:] = (0.38, 0.45, 0.58)
        cols[y < 0.40] = gold; cols[y < 0.27] = (0.1, 0.09, 0.16)
        cols[(y < 0.05)] = gold
    cols = cols.astype(np.float32)
m = j['materials'][0]; pb = m.setdefault('pbrMetallicRoughness', {})
if a.color: pb['baseColorFactor'] = [float(x) for x in a.color.split(',')] + [1]
if a.metal is not None: pb['metallicFactor'] = a.metal
if a.rough is not None: pb['roughnessFactor'] = a.rough
if a.emissive: m['emissiveFactor'] = [float(x) for x in a.emissive.split(',')]
m['doubleSided'] = True
rest = bytearray(b[20 + L:])
if cols is not None:
    while len(rest) % 4: rest.append(0)
    off = len(rest) - 8 if False else len(rest)
    # BIN parçası başlığı: rest = [len][BIN\0][veri]; veriyi büyütüp uzunluğu güncelle
    binlen = struct.unpack('<I', rest[:4])[0]; data = bytearray(rest[8:8 + binlen])
    while len(data) % 4: data.append(0)
    o = len(data); data += cols.tobytes()
    j['bufferViews'].append({'buffer': 0, 'byteOffset': o, 'byteLength': cols.nbytes})
    j['accessors'].append({'bufferView': len(j['bufferViews']) - 1, 'componentType': 5126, 'count': len(cols), 'type': 'VEC3'})
    pr['attributes']['COLOR_0'] = len(j['accessors']) - 1
    j['buffers'][0]['byteLength'] = len(data)
    pb['baseColorFactor'] = [1, 1, 1, 1]; pb.pop('baseColorTexture', None)
    rest = bytearray(struct.pack('<I', len(data)) + b'BIN\0' + bytes(data))
js = json.dumps(j, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
rest = bytes(rest)
open(a.dst, 'wb').write(b'glTF' + struct.pack('<II', 2, 20 + len(js) + len(rest)) + struct.pack('<I', len(js)) + b'JSON' + js + rest)
print('yazıldı', a.dst, 'oran x', round(float(P[:, 0].max() - P[:, 0].min()), 3))
