# Forma (Shirt/Short/Socks FBX) -> tek dokulu (atlas) giyilebilir kostüm GLB'si: client/models/items/kostum_forma.glb
# Kullanım: python3 tools/formaglb.py <FBX klasörü> <Texture klasörü>
# Üç parçanın ana dokusu (logolu) 1024'lük hücrelere, düz renkli alt malzemeler küçük renk karolarına işlenir.
import sys, os, json, struct
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import fbx

FB, TX = sys.argv[1], sys.argv[2]
BLUE = os.environ.get('BLUE')   # BLUE=1: kırmızı→lacivert (Mavi Forma)
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'client', 'models', 'items', 'kostum_forma_mavi.glb' if BLUE else 'kostum_forma.glb')
PIECES = [('Shirt', 'Shirt_FRONT_1913'), ('Short', 'Short_FRONT_1913'), ('Socks', 'Socks_FRONT_1913')]   # ana (logolu) malzemeler
CELL = 1024
atlas = Image.new('RGB', (2 * CELL, 2 * CELL), (180, 10, 15))
for i, (pc, mat) in enumerate(PIECES):
    im = Image.open(os.path.join(TX, pc, '2k', mat + '_Base_color.png')).convert('RGB').resize((CELL, CELL), Image.LANCZOS)
    atlas.paste(im, ((i % 2) * CELL, (i // 2) * CELL))
swatch = {}      # düz renkli alt malzemeler: ortalama renk -> 256'lık karo (4. hücre)
def tile(idx, mname, folder):
    p = os.path.join(TX, folder, '2k', mname + '_Base_color.png')
    c = tuple(int(x) for x in np.asarray(Image.open(p).convert('RGB').resize((32, 32))).reshape(-1, 3).mean(0))
    x0 = CELL + (idx % 4) * 256; y0 = CELL + (idx // 4) * 256
    atlas.paste(Image.new('RGB', (256, 256), c), (x0, y0))
    swatch[mname] = (x0 + 128, y0 + 128)

P_all, N_all, U_all = [], [], []
sw = 0
for pc, main in PIECES:
    ver, top = fbx.parse(os.path.join(FB, pc + '.fbx'))
    ob = fbx.find(top, 'Objects')[0]; cn = fbx.find(top, 'Connections')[0]
    byid = {o['props'][0]: o for o in ob['ch']}; conn = [c['props'] for c in cn['ch']]
    mo = [o for o in ob['ch'] if o['name'] == 'Model'][0]; mid = mo['props'][0]
    pr = {q['props'][0]: q['props'][4:7] for q in fbx.child(mo, 'Properties70')['ch']}
    s = 5.9069 * 0.01
    geo = next(byid[c[1]] for c in conn if c[0] == 'OO' and c[2] == mid and c[1] in byid and byid[c[1]]['name'] == 'Geometry')
    mats = [byid[c[1]] for c in conn if c[0] == 'OO' and c[2] == mid and c[1] in byid and byid[c[1]]['name'] == 'Material']
    mnames = [m['props'][1].split('\x00')[0] for m in mats]
    for mn in mnames:
        if mn != main and mn not in swatch: tile(sw, mn, pc); sw += 1
    V = fbx.child(geo, 'Vertices')['props'][0].reshape(-1, 3) * s
    PI = fbx.child(geo, 'PolygonVertexIndex')['props'][0]
    ln = fbx.child(geo, 'LayerElementNormal'); lu = fbx.child(geo, 'LayerElementUV'); lm = fbx.child(geo, 'LayerElementMaterial')
    def lay(le, a, b):
        d = fbx.child(le, a); ix = fbx.child(le, b)
        return d['props'][0], (ix['props'][0] if ix else None)
    N, NI = lay(ln, 'Normals', 'NormalsIndex'); U, UI = lay(lu, 'UV', 'UVIndex')
    N = N.reshape(-1, 3); U = U.reshape(-1, 2)
    MI = fbx.child(lm, 'Materials')['props'][0]
    cell = (PIECES.index((pc, main)) % 2, PIECES.index((pc, main)) // 2)
    poly = []; cur = []
    for k, i in enumerate(PI):
        cur.append((k, i if i >= 0 else ~i))
        if i < 0: poly.append(cur); cur = []
    for pi, pl in enumerate(poly):
        mi = int(MI[pi]) if len(MI) > 1 else int(MI[0]); mn = mnames[mi]
        for t in range(1, len(pl) - 1):
            for (k, vi) in (pl[0], pl[t], pl[t + 1]):
                P_all.append(V[vi]); N_all.append(N[NI[k]] if NI is not None else N[k])
                if mn == main:
                    u, v = U[UI[k]] if UI is not None else U[k]
                    u = u - np.floor(u) if (u < 0 or u > 1) else u; v = v - np.floor(v) if (v < 0 or v > 1) else v
                    U_all.append(((cell[0] * CELL + np.clip(u, 0.002, 0.998) * CELL) / (2 * CELL), (cell[1] * CELL + (1 - np.clip(v, 0.002, 0.998)) * CELL) / (2 * CELL)))
                else:
                    x, y = swatch[mn]; U_all.append((x / (2 * CELL), y / (2 * CELL)))
P = np.array(P_all, np.float32); N = np.array(N_all, np.float32); U = np.array(U_all, np.float32)
N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
q = np.round(np.concatenate([P, N, U], 1) * 2000).astype(np.int64)
_, idx, inv = np.unique(q, axis=0, return_index=True, return_inverse=True)
P, N, U = P[idx], N[idx], U[idx]; ind = inv.reshape(-1).astype(np.uint32)
CS=float(os.environ.get('CELLSZ','0.05'))
def decimate(P,N,U,ind):
    # konum + atlas hücresi ızgarasında kümeleme: aynı hücredeki noktalar tek noktaya iner
    key=np.concatenate([np.floor(P/CS),np.floor(U*8)],1).astype(np.int64)
    _,first,inv=np.unique(key,axis=0,return_index=True,return_inverse=True); inv=inv.reshape(-1)
    k=len(first); cnt=np.bincount(inv,minlength=k).astype(np.float32)[:,None]
    P2=np.zeros((k,3),np.float32); N2=np.zeros((k,3),np.float32)
    np.add.at(P2,inv,P); np.add.at(N2,inv,N); P2/=cnt; N2/=np.maximum(np.linalg.norm(N2,axis=1,keepdims=True),1e-9)
    U2=U[first]
    T=inv[ind].reshape(-1,3); T=T[(T[:,0]!=T[:,1])&(T[:,1]!=T[:,2])&(T[:,0]!=T[:,2])]
    return P2,N2,U2,T.reshape(-1).astype(np.uint32)
P,N,U,ind=decimate(P,N,U,ind)
print('nokta', len(P), 'üçgen', len(ind) // 3, 'bbox', P.min(0).round(2), P.max(0).round(2))
if BLUE:
    a = np.asarray(atlas).astype(np.float32); r, g, b = a[..., 0], a[..., 1], a[..., 2]
    red = np.clip((r - np.maximum(g, b)) / 120.0, 0, 1)[..., None]      # kırmızılık oranı
    swapped = np.stack([b * 0.8, g * 0.9 + r * 0.05, np.maximum(r * 0.75, b)], -1)
    atlas = Image.fromarray(np.clip(a * (1 - red) + swapped * red, 0, 255).astype(np.uint8))
import io
buf = io.BytesIO(); atlas.save(buf, 'JPEG', quality=88); jpg = buf.getvalue()
binb = bytearray(); bvs = []; accs = []
def addbuf(data, target=None):
    while len(binb) % 4: binb.append(0)
    o = len(binb); binb.extend(data); bv = {'buffer': 0, 'byteOffset': o, 'byteLength': len(data)}
    if target: bv['target'] = target
    bvs.append(bv); return len(bvs) - 1
ab = []
for arr, ty in ((P, 'VEC3'), (N, 'VEC3'), (U, 'VEC2')):
    bi = addbuf(arr.tobytes(), 34962); a = {'bufferView': bi, 'componentType': 5126, 'count': len(arr), 'type': ty}
    if arr is P: a['min'] = P.min(0).tolist(); a['max'] = P.max(0).tolist()
    accs.append(a); ab.append(len(accs) - 1)
bi = addbuf(ind.tobytes(), 34963); accs.append({'bufferView': bi, 'componentType': 5125, 'count': len(ind), 'type': 'SCALAR'}); ai = len(accs) - 1
ib = addbuf(jpg)
j = {'asset': {'version': '2.0'}, 'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': [{'mesh': 0, 'name': 'forma'}],
     'meshes': [{'primitives': [{'attributes': {'POSITION': ab[0], 'NORMAL': ab[1], 'TEXCOORD_0': ab[2]}, 'indices': ai, 'material': 0}]}],
     'materials': [{'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}, 'metallicFactor': 0.0, 'roughnessFactor': 0.85}, 'doubleSided': True}],
     'textures': [{'source': 0}], 'images': [{'bufferView': ib, 'mimeType': 'image/jpeg'}],
     'bufferViews': bvs, 'accessors': accs, 'buffers': [{'byteLength': len(binb)}]}
js = json.dumps(j).encode(); js += b' ' * (-len(js) % 4)
while len(binb) % 4: binb.append(0)
glb = b'glTF' + struct.pack('<II', 2, 12 + 8 + len(js) + 8 + len(binb)) + struct.pack('<I', len(js)) + b'JSON' + js + struct.pack('<I', len(binb)) + b'BIN\0' + bytes(binb)
open(OUT, 'wb').write(glb); print('yazıldı', OUT, len(glb) // 1024, 'KB')
