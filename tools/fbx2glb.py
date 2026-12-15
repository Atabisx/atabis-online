# FBX (Blender çıktısı) -> küçük dokulu GLB. Kullanım: fbx2glb.py girdi.fbx çıktı.glb dokuklasoru [boyut=256]
import sys, io, os, re, json, struct, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, fbx
from PIL import Image
REPOS = json.loads(os.environ.get('REPOS', '{}'))
src, dst, texdir = sys.argv[1:4]; TS = int(sys.argv[4]) if len(sys.argv) > 4 else 256
ver, top = fbx.parse(src)
ob = [t for t in top if t['name'] == 'Objects'][0]; cn = [t for t in top if t['name'] == 'Connections'][0]
byid = {o['props'][0]: o for o in ob['ch']}
def nm(o): return o['props'][1].split('\x00')[0]
conn = [c['props'] for c in cn['ch']]
files = {f.lower(): f for f in os.listdir(texdir)}
def texfor(mname, mobj=None):
    tm = json.loads(os.environ.get('TEXMAP', '{}'))   # {"malzeme": "dosya"}: elle eşleme (adı boş/uyumsuz dokular için)
    if mname in tm: return os.path.join(texdir, tm[mname])
    # malzemeye bağlı Texture düğümünün dosya adı (Blender 'base_color_texture' dışa aktarımı)
    if mobj is not None:
        for c in conn:
            if c[0] == 'OP' and c[2] == mobj['props'][0] and c[1] in byid and byid[c[1]]['name'] == 'Texture':
                fn = fbx.child(byid[c[1]], 'FileName')
                if fn:
                    b = re.split(r'[\\/]', fn['props'][0])[-1].lower()
                    if b in files: return os.path.join(texdir, files[b])
    base = re.sub(r'\.\d+$', '', mname)
    for suf in ('_Diffuse.png', '_Diffuse.jpg', '_BaseColor.jpg'):
        k = (base + suf).lower()
        if k in files: return os.path.join(texdir, files[k])
    return None
def prop(o, name):
    p = fbx.child(o, 'Properties70')
    if p:
        for q in p['ch']:
            if q['props'][0] == name: return [float(x) for x in q['props'][4:7]]
def trs(o):
    t = prop(o, 'Lcl Translation') or [0, 0, 0]; r = prop(o, 'Lcl Rotation') or [0, 0, 0]; s = prop(o, 'Lcl Scaling') or [1, 1, 1]
    rx, ry, rz = [math.radians(x) for x in r]
    Rx = np.array([[1, 0, 0], [0, math.cos(rx), -math.sin(rx)], [0, math.sin(rx), math.cos(rx)]])
    Ry = np.array([[math.cos(ry), 0, math.sin(ry)], [0, 1, 0], [-math.sin(ry), 0, math.cos(ry)]])
    Rz = np.array([[math.cos(rz), -math.sin(rz), 0], [math.sin(rz), math.cos(rz), 0], [0, 0, 1]])
    if nm(o) in REPOS: t = [REPOS[nm(o)][0] + 500, 0, REPOS[nm(o)][1]]   # (x,z) cm, ağaç merkezine göre
    return (Rz @ Ry @ Rx) @ np.diag(s), np.array(t)
def world(mo):
    # üst düğümlerin dönüşümlerini zincirleme uygular (4x4)
    Mw = np.eye(4); cur = mo
    while cur is not None:
        M3, T3 = trs(cur); A = np.eye(4); A[:3, :3] = M3; A[:3, 3] = T3; Mw = A @ Mw
        cur = next((byid[c[2]] for c in conn if c[0] == 'OO' and c[1] == cur['props'][0] and c[2] in byid and byid[c[2]]['name'] == 'Model'), None)
    return Mw
def matcolor(m):
    v = prop(m, 'DiffuseColor') or prop(m, 'Diffuse')
    return v
COL = {}
SCALE = float(os.environ.get('SCALE', 1)); OFFS = np.array([float(x) for x in os.environ.get('OFFS', '0,0,0').split(',')])
prims = {}  # texkey -> [pos, nrm, uv]
for mo in [o for o in ob['ch'] if o['name'] == 'Model']:
    if nm(mo) in os.environ.get('SKIP', '').split(','): continue
    if os.environ.get('ONLY') and not any(nm(mo).startswith(x) for x in os.environ['ONLY'].split(',')): continue
    if os.environ.get('FIRST') and getattr(sys.modules[__name__], '_got', 0): continue
    mid = mo['props'][0]
    geo = next((byid[c[1]] for c in conn if c[0] == 'OO' and c[2] == mid and c[1] in byid and byid[c[1]]['name'] == 'Geometry'), None)
    if not geo: continue
    if os.environ.get('FIRST'): _got = 1
    mats = [byid[c[1]] for c in conn if c[0] == 'OO' and c[2] == mid and c[1] in byid and byid[c[1]]['name'] == 'Material']
    W = world(mo)
    if os.environ.get('ZUP'): W = np.array([[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, 0], [0, 0, 0, 1.0]]) @ W   # Z yukarı (Unreal/Blender) -> Y yukarı
    M = W[:3, :3]; T = W[:3, 3]
    if os.environ.get('ORIGIN'): T = T * 0   # ilk örnek, konumu sıfırlanmış (tek bir ağaç/bitki çıkarmak için)
    V = fbx.child(geo, 'Vertices')['props'][0].reshape(-1, 3); PI = fbx.child(geo, 'PolygonVertexIndex')['props'][0]
    ln = fbx.child(geo, 'LayerElementNormal'); lu = fbx.child(geo, 'LayerElementUV'); lm = fbx.child(geo, 'LayerElementMaterial')
    def lay(le, nmv, idxn):
        if not le: return None, None
        d = fbx.child(le, nmv); ix = fbx.child(le, idxn)
        return (d['props'][0] if d else None), (ix['props'][0] if ix else None)
    N, NI = lay(ln, 'Normals', 'NormalsIndex'); U, UI = lay(lu, 'UV', 'UVIndex')
    N = N.reshape(-1, 3) if N is not None else None; U = U.reshape(-1, 2) if U is not None else None
    MIn = fbx.child(lm, 'Materials') if lm else None; MI = MIn['props'][0] if MIn else np.array([0])
    # çokgenleri üçgenle
    polys = []; cur = []
    for k, i in enumerate(PI):
        cur.append((k, i if i >= 0 else ~i))
        if i < 0: polys.append(cur); cur = []
    for pi, pl in enumerate(polys):
        mi = int(MI[pi]) if len(MI) > 1 else int(MI[0])
        mname = nm(mats[mi]) if mi < len(mats) else 'x'
        tp = texfor(mname, mats[mi] if mi < len(mats) else None)
        key = tp or ('#' + mname)
        if not tp and mi < len(mats): COL[key] = matcolor(mats[mi])
        P = prims.setdefault(key, [[], [], []])
        for t in range(1, len(pl) - 1):
            for (k, vi) in (pl[0], pl[t], pl[t + 1]):
                P[0].append((M @ V[vi] + T + OFFS) * SCALE)
                try: P[1].append(M @ ((N[NI[k]] if NI is not None else (N[k] if k < len(N) else N[vi % len(N)])) if N is not None else np.array([0, 1.0, 0])))
                except IndexError: P[1].append(np.array([0, 1.0, 0]))
                P[2].append((U[UI[k]] if UI is not None else (U[k] if k < len(U) else U[vi % len(U)])) if U is not None else np.zeros(2))
if os.environ.get('DUMP'):   # çok malzemeli ham dökümü (atlas/iskelet giydirme için): DUMP=dosya.npz
    np.savez(os.environ['DUMP'], keys=np.array(list(prims.keys())), **{'p%d' % i: np.array(v[0], np.float32) for i, v in enumerate(prims.values())}, **{'u%d' % i: np.array(v[2], np.float32) for i, v in enumerate(prims.values())})
    print('dump', list(prims.keys())); sys.exit(0)
# yaz
binb = bytearray(); bvs = []; accs = []; imgs = []; texs = []; mats_j = []; meshp = []
def addbuf(data, target=None):
    while len(binb) % 4: binb.append(0)
    o = len(binb); binb.extend(data); bv = {'buffer': 0, 'byteOffset': o, 'byteLength': len(data)}
    if target: bv['target'] = target
    bvs.append(bv); return len(bvs) - 1
allp = np.concatenate([np.array(p[0]) for p in prims.values()])
print('bbox', allp.min(0).round(2), allp.max(0).round(2), 'tris', len(allp) // 3, 'mats', len(prims))
for key, (pp, nn, uu) in prims.items():
    pp = np.array(pp, np.float32); nn = np.array(nn, np.float32); uu = np.array(uu, np.float32)
    nl = np.linalg.norm(nn, axis=1, keepdims=True); nn = nn / np.maximum(nl, 1e-9)
    uu[:, 1] = 1 - uu[:, 1]
    CELL = float(os.environ.get('CELL', 0))
    if CELL:   # düşük poligon: ızgara hücrelerinde noktaları birleştir, normalleri yeniden hesapla
        ext = (allp.max(0) - allp.min(0)).max() * CELL
        cell = np.floor((pp - allp.min(0)) / ext).astype(np.int64); _, ci, cinv = np.unique(cell, axis=0, return_index=True, return_inverse=True)
        cinv = cinv.reshape(-1); cnt = np.bincount(cinv)
        npos = np.stack([np.bincount(cinv, pp[:, k]) / cnt for k in range(3)], 1).astype(np.float32)
        nuv = np.stack([np.bincount(cinv, uu[:, k]) / cnt for k in range(2)], 1).astype(np.float32)
        tri = cinv.reshape(-1, 3); ok = (tri[:, 0] != tri[:, 1]) & (tri[:, 1] != tri[:, 2]) & (tri[:, 0] != tri[:, 2]); tri = tri[ok]
        fn = np.cross(npos[tri[:, 1]] - npos[tri[:, 0]], npos[tri[:, 2]] - npos[tri[:, 0]]); nn2 = np.zeros_like(npos)
        for k in range(3): np.add.at(nn2, tri[:, k], fn)
        nn2 /= np.maximum(1e-9, np.linalg.norm(nn2, axis=1, keepdims=True))
        used = np.unique(tri); remap = np.full(len(npos), -1); remap[used] = np.arange(len(used))
        pp, nn, uu = npos[used], nn2[used], nuv[used]; ind = remap[tri].reshape(-1).astype(np.uint32)
        print('  hücre:', len(tri), 'üçgen')
    else:
      # kaynak noktaları birleştir (aynı konum+uv+normal)
      q = np.concatenate([pp, nn, uu], 1); q = np.round(q * 1000).astype(np.int64)
      _, idx, inv = np.unique(q, axis=0, return_index=True, return_inverse=True)
      pp, nn, uu = pp[idx], nn[idx], uu[idx]; ind = inv.reshape(-1).astype(np.uint32)
    ab = []
    for arr, ty, tg in ((pp, 'VEC3', 34962), (nn, 'VEC3', 34962), (uu, 'VEC2', 34962)):
        bi = addbuf(arr.tobytes(), tg)
        a = {'bufferView': bi, 'componentType': 5126, 'count': len(arr), 'type': ty}
        if ty == 'VEC3' and arr is pp: a['min'] = pp.min(0).tolist(); a['max'] = pp.max(0).tolist()
        accs.append(a); ab.append(len(accs) - 1)
    bi = addbuf(ind.tobytes(), 34963); accs.append({'bufferView': bi, 'componentType': 5125, 'count': len(ind), 'type': 'SCALAR'}); ai = len(accs) - 1
    m = {'pbrMetallicRoughness': {'metallicFactor': 0.0, 'roughnessFactor': 0.9}}
    if key.startswith('#'): m['pbrMetallicRoughness']['baseColorFactor'] = (list(COL.get(key) or [0.55, 0.5, 0.45]) + [1])
    else:
        if os.environ.get('ALPHA'):   # yaprak kartları: saydam dokulu (alpha cutout)
            im = Image.open(key).convert('RGBA').resize((TS, TS), Image.LANCZOS)
            buf = io.BytesIO(); im.save(buf, 'PNG', optimize=True); bi = addbuf(buf.getvalue())
            m['alphaMode'] = 'MASK'; m['alphaCutoff'] = 0.5; m['doubleSided'] = True
            imgs.append({'bufferView': bi, 'mimeType': 'image/png'})
        else:
            im = Image.open(key).convert('RGB'); im = im.resize((TS, TS), Image.LANCZOS)
            buf = io.BytesIO(); im.save(buf, 'JPEG', quality=80); bi = addbuf(buf.getvalue())
            imgs.append({'bufferView': bi, 'mimeType': 'image/jpeg'})
        texs.append({'source': len(imgs) - 1, 'sampler': 0})
        m['pbrMetallicRoughness']['baseColorTexture'] = {'index': len(texs) - 1}
    mats_j.append(m)
    meshp.append({'attributes': {'POSITION': ab[0], 'NORMAL': ab[1], 'TEXCOORD_0': ab[2]}, 'indices': ai, 'material': len(mats_j) - 1})
j = {'asset': {'version': '2.0'}, 'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': [{'mesh': 0}], 'meshes': [{'primitives': meshp}],
     'materials': mats_j, 'accessors': accs, 'bufferViews': bvs, 'buffers': [{'byteLength': len(binb)}]}
if imgs: j['images'] = imgs; j['textures'] = texs; j['samplers'] = [{'magFilter': 9729, 'minFilter': 9987, 'wrapS': 10497, 'wrapT': 10497}]
js = json.dumps(j, separators=(',', ':')).encode(); js += b' ' * ((4 - len(js) % 4) % 4)
while len(binb) % 4: binb.append(0)
out = struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(binb)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(binb), 0x004E4942) + bytes(binb)
open(dst, 'wb').write(out); print(dst, len(out) // 1024, 'KB')
