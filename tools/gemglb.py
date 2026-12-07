# gems_all_cuts.fbx -> oyun mücevher modelleri (client/models/items/mucevher*.glb): her taş kendi kesimiyle, düz renk + parlama
# Kullanım: python3 tools/gemglb.py <gems_all_cuts.fbx>
import sys, os, json, struct
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import fbx
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'client', 'models', 'items')
# anahtar: (kesim, renk)
# model.FBX (3ds Max): Diamond/Sapphire/Ruby/Emerland; ametist gems_all_cuts'tan
GEMS = {'mucevher': ('Diamond MAT', '#e8f6ff'), 'mucevher_yakut': ('Ruby', '#e0243c'), 'mucevher_safir': ('Sapphire', '#2a6bff'),
        'mucevher_zumrut': ('Emerland', '#22c55e'), 'mucevher_ametist': ('GG_Cushion', '#a55bff')}
SIZE = 0.085   # en geniş ölçü (eski taşlarla aynı boy)
ver, top = fbx.parse(sys.argv[1]); ob = fbx.find(top, 'Objects')[0]
geos = {o['props'][1].split('\x00')[0]: o for o in ob['ch'] if o['name'] == 'Geometry'}
if len(sys.argv) > 2:   # ek dosya: geometriyi bağlı malzeme adıyla bul
    v2, t2 = fbx.parse(sys.argv[2]); o2 = fbx.find(t2, 'Objects')[0]; c2 = fbx.find(t2, 'Connections')[0]
    by = {o['props'][0]: o for o in o2['ch']}
    for m in [o for o in o2['ch'] if o['name'] == 'Model']:
        ch = [by[c['props'][1]] for c in c2['ch'] if c['props'][0] == 'OO' and c['props'][2] == m['props'][0] and c['props'][1] in by]
        g = [x for x in ch if x['name'] == 'Geometry']; mt = [x for x in ch if x['name'] == 'Material']
        if g and mt: geos[mt[0]['props'][1].split('\x00')[0]] = g[0]

def mesh(name):
    g = geos[name]
    V = fbx.child(g, 'Vertices')['props'][0].reshape(-1, 3); PI = fbx.child(g, 'PolygonVertexIndex')['props'][0]
    P, NN = [], []; cur = []
    for k, i in enumerate(PI):
        cur.append((k, i if i >= 0 else ~i))
        if i < 0:
            for t in range(1, len(cur) - 1):
                tri = [V[cur[0][1]], V[cur[t][1]], V[cur[t + 1][1]]]
                fn = np.cross(tri[1] - tri[0], tri[2] - tri[0])
                for p in tri: P.append(p); NN.append(fn)
            cur = []
    P = np.array(P, np.float32); NN = np.array(NN, np.float32)
    # Z yukarı (tabla) -> Y yukarı; ucu y=0, genişlik SIZE
    P = np.stack([P[:, 0], P[:, 2], -P[:, 1]], 1); NN = np.stack([NN[:, 0], NN[:, 2], -NN[:, 1]], 1)
    P[:, 1] -= P[:, 1].min(); P[:, 0] -= (P[:, 0].min() + P[:, 0].max()) / 2; P[:, 2] -= (P[:, 2].min() + P[:, 2].max()) / 2
    P *= SIZE / max(np.ptp(P[:, 0]), np.ptp(P[:, 2]))
    NN /= np.maximum(np.linalg.norm(NN, axis=1, keepdims=True), 1e-9)
    return P, NN

def write(path, P, N, col):
    c = [int(col[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    binb = bytearray(); bvs = []; accs = []
    def add(data, tgt):
        o = len(binb); binb.extend(data); bvs.append({'buffer': 0, 'byteOffset': o, 'byteLength': len(data), 'target': tgt}); return len(bvs) - 1
    a0 = add(P.tobytes(), 34962); accs.append({'bufferView': a0, 'componentType': 5126, 'count': len(P), 'type': 'VEC3', 'min': P.min(0).tolist(), 'max': P.max(0).tolist()})
    a1 = add(N.tobytes(), 34962); accs.append({'bufferView': a1, 'componentType': 5126, 'count': len(N), 'type': 'VEC3'})
    j = {'asset': {'version': '2.0'}, 'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': [{'mesh': 0}],
         'meshes': [{'primitives': [{'attributes': {'POSITION': 0, 'NORMAL': 1}, 'material': 0}]}],
         'materials': [{'name': 'gem', 'pbrMetallicRoughness': {'baseColorFactor': c + [1], 'metallicFactor': 0.6, 'roughnessFactor': 0.06},
                        'emissiveFactor': [x * 0.1 for x in c], 'doubleSided': True}],
         'bufferViews': bvs, 'accessors': accs, 'buffers': [{'byteLength': len(binb)}]}
    js = json.dumps(j).encode(); js += b' ' * (-len(js) % 4)
    glb = b'glTF' + struct.pack('<II', 2, 12 + 8 + len(js) + 8 + len(binb)) + struct.pack('<I', len(js)) + b'JSON' + js + struct.pack('<I', len(binb)) + b'BIN\0' + bytes(binb)
    open(path, 'wb').write(glb); print(os.path.basename(path), len(P) // 3, 'üçgen', len(glb) // 1024, 'KB')

for key, (cut, col) in GEMS.items():
    P, N = mesh(cut)
    write(os.path.join(OUT, key + '.glb'), P, N, col)
    if key != 'mucevher': write(os.path.join(OUT, key + '_lod.glb'), P, N, col)
