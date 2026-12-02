# ASCII FBX okuyucu (çok büyük arazi dosyaları için): her ağ (mesh) köşeleri, üçgen indisleri ve düğüm dönüşümü (yerel çeviri/dönüş/ölçek)
# Kullanım (modül): meshes(path) -> [(P (n,3) dünya köşeleri, T (m,3) üçgen indisleri)]
import re, numpy as np, mmap
def _arr(txt):
    return np.fromstring(txt, sep=',')
def meshes(path):
    f = open(path, 'rb'); b = mmap.mmap(f.fileno(), 0, access=mmap.ACCESS_READ)
    geo = {}
    for m in re.finditer(rb'\n\tGeometry: (\d+), "[^"]*", "Mesh" \{', b):
        gid = int(m.group(1)); s = m.end(); e = b.find(b'\n\t}', s)
        blk = b[s:e]
        v = re.search(rb'Vertices: \*\d+ \{\s*a: ([^}]*)\}', blk); i = re.search(rb'PolygonVertexIndex: \*\d+ \{\s*a: ([^}]*)\}', blk)
        if not v or not i: continue
        geo[gid] = (_arr(v.group(1).decode()).reshape(-1, 3), _arr(i.group(1).decode()).astype(np.int64))
    mod = {}
    for m in re.finditer(rb'\n\tModel: (\d+), "[^"]*", "[^"]*" \{', b):
        mid = int(m.group(1)); s = m.end(); e = b.find(b'\n\t}', s); blk = b[s:e].decode('latin1')
        def g(n, d):
            r = re.search(r'P: "%s", "[^"]*", "[^"]*", "[^"]*",([^\n]*)' % n, blk)
            return np.array([float(x) for x in r.group(1).split(',')]) if r else np.array(d, float)
        mod[mid] = (g('Lcl Translation', [0, 0, 0]), g('Lcl Rotation', [0, 0, 0]), g('Lcl Scaling', [1, 1, 1]))
    tail = b[b.find(b'\nConnections:'):].decode('latin1')
    out = []
    for m in re.finditer(r'C: "OO",(\d+),(\d+)', tail):
        a, c = int(m.group(1)), int(m.group(2))
        if a in geo and c in mod:
            P, I = geo[a]; t, r, s = mod[c]
            rx, ry, rz = np.radians(r)
            Rx = np.array([[1, 0, 0], [0, np.cos(rx), -np.sin(rx)], [0, np.sin(rx), np.cos(rx)]]); Ry = np.array([[np.cos(ry), 0, np.sin(ry)], [0, 1, 0], [-np.sin(ry), 0, np.cos(ry)]]); Rz = np.array([[np.cos(rz), -np.sin(rz), 0], [np.sin(rz), np.cos(rz), 0], [0, 0, 1]])
            W = (P * s) @ (Rz @ Ry @ Rx).T + t
            out.append((W, tri(I)))
    return out
def tri(I):
    # çokgen indisleri (son indis ~k) -> üçgen yelpazesi
    ends = np.where(I < 0)[0]; starts = np.concatenate([[0], ends[:-1] + 1]); T = []
    for s, e in zip(starts, ends):
        n = e - s + 1; idx = np.array(list(I[s:e]) + [~I[e]])
        for k in range(1, n - 1): T.append((idx[0], idx[k], idx[k + 1]))
    return np.array(T, dtype=np.int64)
