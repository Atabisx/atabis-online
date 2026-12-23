#!/usr/bin/env python3
# Taş ve mücevher modelleri (prosedürel, tek parça mesh, PBR + emissive dokular, 2 LOD).
# Kullanım:  python3 tools/stonegen.py            -> client/models/items/ruh_*.glb, *_lod.glb ve mücevher modelleri
# Çıktı boyutları gerçek dünya ölçüsündedir (taş ~0.24 m, mücevher ~0.08 m). Dokular: renk, metal-pürüz, normal, emissive.
import io, json, math, os, struct, sys
import numpy as np
from PIL import Image

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
OUT = os.path.join(ROOT, 'client', 'models', 'items')

# ---------------------------------------------------------------- geometri
def lathe(profile, n, twist=0.0, sx=1.0, sz=1.0):
    """profile: [(yarıçap, y)...] aşağıdan yukarı; n kenarlı; twist: tepe-dip arası burulma (radyan)."""
    P = np.array(profile, float); m = len(P)
    ys = P[:, 1]; y0, y1 = ys.min(), ys.max()
    V = []
    for i, (r, y) in enumerate(P):
        t = 0 if y1 == y0 else (y - y0) / (y1 - y0)
        for k in range(n):
            a = 2 * math.pi * k / n + twist * t
            V.append((r * math.cos(a) * sx, y, r * math.sin(a) * sz))
    F = []
    for i in range(m - 1):
        for k in range(n):
            a, b = i * n + k, i * n + (k + 1) % n
            c, d = (i + 1) * n + k, (i + 1) * n + (k + 1) % n
            if P[i][0] < 1e-9 and P[i + 1][0] < 1e-9: continue
            if P[i][0] < 1e-9: F.append((a, d, c))
            elif P[i + 1][0] < 1e-9: F.append((a, b, c))
            else: F += [(a, b, d), (a, d, c)]
    return np.array(V), np.array(F)

def icosphere(sub, noise=0.0, seed=0, sy=1.0, r=0.5):
    t = (1 + 5 ** 0.5) / 2
    V = [(-1, t, 0), (1, t, 0), (-1, -t, 0), (1, -t, 0), (0, -1, t), (0, 1, t), (0, -1, -t), (0, 1, -t), (t, 0, -1), (t, 0, 1), (-t, 0, -1), (-t, 0, 1)]
    F = [(0, 11, 5), (0, 5, 1), (0, 1, 7), (0, 7, 10), (0, 10, 11), (1, 5, 9), (5, 11, 4), (11, 10, 2), (10, 7, 6), (7, 1, 8),
         (3, 9, 4), (3, 4, 2), (3, 2, 6), (3, 6, 8), (3, 8, 9), (4, 9, 5), (2, 4, 11), (6, 2, 10), (8, 6, 7), (9, 8, 1)]
    V = [np.array(v, float) / np.linalg.norm(v) for v in V]
    for _ in range(sub):
        cache = {}; NF = []
        def mid(a, b):
            k = (min(a, b), max(a, b))
            if k not in cache:
                v = (V[a] + V[b]) / 2; V.append(v / np.linalg.norm(v)); cache[k] = len(V) - 1
            return cache[k]
        for a, b, c in F:
            ab, bc, ca = mid(a, b), mid(b, c), mid(c, a)
            NF += [(a, ab, ca), (b, bc, ab), (c, ca, bc), (ab, bc, ca)]
        F = NF
    V = np.array(V); rng = np.random.RandomState(seed)
    k = 1 + noise * (rng.rand(len(V)) - 0.5) * 2
    V = V * k[:, None] * r; V[:, 1] *= sy
    return V, np.array(F)

def torus(R, r, nu, nv, arc=2 * math.pi, rot=0.0):
    V = []; F = []
    nu1 = nu + (1 if arc < 2 * math.pi - 1e-6 else 0)
    for i in range(nu1):
        u = arc * i / nu + rot
        for j in range(nv):
            v = 2 * math.pi * j / nv
            taper = 1.0
            if arc < 2 * math.pi - 1e-6: taper = max(0.25, math.sin(math.pi * i / nu) ** 0.6)    # ay: uçlar sivrilir
            rr = r * taper
            V.append(((R + rr * math.cos(v)) * math.cos(u), rr * math.sin(v), (R + rr * math.cos(v)) * math.sin(u)))
    for i in range(nu1 - 1 if arc < 2 * math.pi - 1e-6 else nu):
        for j in range(nv):
            a = i * nv + j; b = i * nv + (j + 1) % nv
            c = ((i + 1) % nu1) * nv + j; d = ((i + 1) % nu1) * nv + (j + 1) % nv
            F += [(a, c, d), (a, d, b)]
    V = np.array(V); F = np.array(F)
    hyp = np.maximum(1e-9, np.hypot(V[:, 0], V[:, 2])); ctr = np.stack([R * V[:, 0] / hyp, np.zeros(len(V)), R * V[:, 2] / hyp], -1)
    tri = V[F]; n = np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0]); mid = tri.mean(1) - ctr[F].mean(1)
    flip = (n * mid).sum(1) < 0; F[flip] = F[flip][:, ::-1]
    return V, F, True

def extrude(poly, depth, inflate=0.0):
    """2D çokgen (x,y) -> kalınlıklı levha; inflate>0 ise ön/arka yüz ortada şişer (merkez tepe noktası)."""
    P = np.array(poly, float); n = len(P)
    c = P.mean(0)
    V = []; F = []
    for z in (depth / 2, -depth / 2): V += [(x, y, z) for x, y in P]
    V.append((c[0], c[1], depth / 2 + inflate)); V.append((c[0], c[1], -depth / 2 - inflate))
    fc, bc = 2 * n, 2 * n + 1
    for i in range(n):
        j = (i + 1) % n
        F += [(i, j, fc), (n + j, n + i, bc)]
        F += [(i, n + i, n + j), (i, n + j, j)]
    return np.array(V), np.array(F)

def orient(V, F):
    tri = V[F]; n = np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0])
    flip = ((tri.mean(1) - V.mean(0)) * n).sum(1) < 0
    F = F.copy(); F[flip] = F[flip][:, ::-1]; return F

def box(w, h, d, y0=0.0, ry=0.0):
    x, z = w / 2, d / 2
    V = np.array([(-x, y0, -z), (x, y0, -z), (x, y0, z), (-x, y0, z), (-x, y0 + h, -z), (x, y0 + h, -z), (x, y0 + h, z), (-x, y0 + h, z)], float)
    F = np.array([(0, 1, 2), (0, 2, 3), (4, 6, 5), (4, 7, 6), (0, 4, 5), (0, 5, 1), (1, 5, 6), (1, 6, 2), (2, 6, 7), (2, 7, 3), (3, 7, 4), (3, 4, 0)])
    return move((V, F), ry=ry)

def merge(*meshes):
    V = []; F = []; o = 0
    for m in meshes:
        v, f = m[0], m[1]
        if len(m) < 3: f = orient(v, f)         # her parça kendi merkezine göre dışa baksın (torus gibi delikliler önceden yönlendirilir)
        V.append(v); F.append(f + o); o += len(v)
    return np.vstack(V), np.vstack(F)

def move(m, x=0, y=0, z=0, s=1.0, ry=0.0, rx=0.0, rz=0.0):
    V, F = m[0], m[1]; V = V * s
    if rx: c, d = math.cos(rx), math.sin(rx); V = V @ np.array([[1, 0, 0], [0, c, -d], [0, d, c]]).T
    if rz: c, d = math.cos(rz), math.sin(rz); V = V @ np.array([[c, -d, 0], [d, c, 0], [0, 0, 1]]).T
    if ry: c, d = math.cos(ry), math.sin(ry); V = V @ np.array([[c, 0, d], [0, 1, 0], [-d, 0, c]]).T
    return (V + np.array([x, y, z]), F) + tuple(m[2:])

def displace(m, amt, seed):
    V, F = m; rng = np.random.RandomState(seed)
    key = {}; out = V.copy()
    for i, v in enumerate(np.round(V, 4)):
        k = tuple(v)
        if k not in key: key[k] = (rng.rand(3) - 0.5) * 2 * amt
        out[i] = V[i] + key[k]
    return out, F

# ---------------------------------------------------------------- şekiller (q=0 tam, q=1 düşük poligon)
def S(q, hi, lo): return hi if q == 0 else lo

def shape_guc(q):       # iri altıgen kaya kütlesi + tepede kristal
    base = displace(lathe([(0, 0), (0.50, 0.02), (0.58, 0.22), (0.46, 0.46), (0.30, 0.52), (0, 0.52)], S(q, 7, 5)), 0.02, 3)
    top = lathe([(0, 0.5), (0.16, 0.56), (0.18, 0.95), (0, 1.25)], S(q, 6, 4))
    side = move(lathe([(0, 0), (0.1, 0.1), (0.1, 0.5), (0, 0.72)], S(q, 5, 4)), 0.34, 0.3, 0.12, ry=0.3, rz=-0.6)
    return merge(base, top, side)

def shape_ceviklik(q):  # ince, burulmuş, uzun elmas bıçak
    body = lathe([(0, 0), (0.14, 0.18), (0.20, 0.45), (0.12, 0.95), (0, 1.5)], 4, twist=S(q, 1.2, 0.8))
    f1 = extrude([(0, 0.1), (0.3, 0.35), (0, 0.9), (-0.3, 0.35)], 0.04)
    return merge(body, move(f1, ry=0.0), move(f1, ry=math.pi / 2))

def shape_avci(q):      # kaba kaya + üç diş
    rock = displace(icosphere(S(q, 2, 1), 0.18, 5, 0.8, 0.5), 0.0, 1)
    rock = move(rock, y=0.4)
    teeth = [move(lathe([(0, 0), (0.1, 0.03), (0.06, 0.4), (0, 0.55)], S(q, 6, 4)), 0.34 * math.cos(a), 0.42, 0.34 * math.sin(a), ry=-a, rz=-0.9) for a in (0.4, 2.5, 4.4)]
    top = lathe([(0, 0.75), (0.1, 0.78), (0.05, 1.1), (0, 1.3)], S(q, 6, 4))
    return merge(rock, *teeth, top)

def shape_savasci(q):   # kalkan biçimli tablet + orta damar
    poly = [(-0.45, 0.9), (0.45, 0.9), (0.5, 0.3), (0.25, -0.35), (0, -0.7), (-0.25, -0.35), (-0.5, 0.3)]
    sh = extrude(poly, 0.14, 0.30)
    cross = merge(move(extrude([(-0.07, 0.8), (0.07, 0.8), (0.07, -0.5), (-0.07, -0.5)], 0.1), z=0.14), move(extrude([(-0.35, 0.45), (0.35, 0.45), (0.35, 0.32), (-0.35, 0.32)], 0.1), z=0.14))
    return merge(sh, cross)

def shape_ninja(q):     # dört uçlu yıldız (shuriken) + orta göbek
    pts = []
    for i in range(8):
        a = math.pi * i / 4 + math.pi / 8; r = 0.62 if i % 2 == 0 else 0.2
        pts.append((r * math.cos(a), r * math.sin(a)))
    st = extrude(pts, 0.1, 0.06)
    hub = move(lathe([(0, -0.1), (0.12, -0.05), (0.12, 0.05), (0, 0.1)], S(q, 8, 5)), rx=math.pi / 2, z=0.1)
    return merge(st, hub)

def shape_sura(q):      # karanlık burulmuş dikilitaş
    ob = lathe([(0, 0), (0.30, 0.0), (0.26, 0.5), (0.16, 1.1), (0, 1.4)], 4, twist=S(q, 0.7, 0.5))
    shards = [move(lathe([(0, 0), (0.07, 0.05), (0.05, 0.4), (0, 0.55)], S(q, 5, 3)), 0.34 * math.cos(a), 0.0, 0.34 * math.sin(a), ry=a, rz=-0.5) for a in (0.7, 2.4, 4.1)]
    return merge(ob, *shards)

def shape_saman(q):     # kaide üzerinde küre + halka
    ped = lathe([(0, 0), (0.34, 0.0), (0.26, 0.12), (0.12, 0.26), (0.0, 0.26)], S(q, 10, 6))
    orb = move(icosphere(S(q, 2, 1), 0.0, 0, 1.0, 0.34), y=0.62)
    ring = move(torus(0.46, 0.035, S(q, 28, 14), S(q, 8, 5)), y=0.62, rx=0.5)
    return merge(ped, orb, ring)

def shape_okcu(q):      # ok ucu: elmas başlık + kanatçıklar + kısa gövde
    head = extrude([(0, 1.0), (0.22, 0.45), (0.5, 0.15), (0.12, 0.28), (0.1, -0.2), (-0.1, -0.2), (-0.12, 0.28), (-0.5, 0.15), (-0.22, 0.45)], 0.14, 0.08)
    return head

def shape_hayat(q):     # kan damlası
    prof = [(0, 0), (0.18, 0.1), (0.36, 0.28), (0.42, 0.5), (0.34, 0.72), (0.18, 0.95), (0.06, 1.2), (0, 1.35)]
    return lathe(prof, S(q, 8, 6))

def shape_savunma(q):   # aegis: dik duran yuvarlak kalkan: kalın çember + iç çember + kabarık göbek + 8 çıkıntı
    R = 0.5
    rim = move(torus(R, 0.1, S(q, 32, 14), S(q, 10, 6)), rx=math.pi / 2)
    inner = move(torus(0.3, 0.05, S(q, 24, 12), S(q, 8, 5)), rx=math.pi / 2, z=0.02)
    dome = move(lathe([(0, 0.0), (0.3, 0.02), (0.36, 0.1), (0.24, 0.26), (0.1, 0.36), (0, 0.4)], S(q, 16, 8)), rx=math.pi / 2, z=0.0)
    plate = move(lathe([(0, 0.0), (R, 0.0)], S(q, 24, 12)), rx=math.pi / 2)   # arka plaka (ince)
    studs = []
    for k in range(8):
        a = k * math.pi / 4
        c = lathe([(0, 0.0), (0.075, 0.0), (0, 0.24)], 6)
        studs.append(move(c, x=(R + 0.04) * math.cos(a), y=(R + 0.04) * math.sin(a), rz=a - math.pi / 2))
    return merge(rim, inner, dome, *studs)

def shape_hiz(q):       # kanatlı rüzgâr kristali: burulmuş elmas çekirdek + iki süpürme kanat + hareket halkası
    core = lathe([(0, 0), (0.16, 0.2), (0.25, 0.55), (0.15, 1.0), (0, 1.35)], 6, twist=S(q, 0.9, 0.5))
    wr = [(0.1, 0.3), (0.55, 0.62), (0.9, 0.52), (0.72, 0.78), (1.0, 0.98), (0.55, 0.98), (0.1, 0.82)]
    wing_r = extrude(wr, 0.05, 0.03)
    wing_l = extrude([(-x, y) for x, y in wr][::-1], 0.05, 0.03)
    ring = move(torus(0.46, 0.03, S(q, 30, 14), S(q, 8, 5)), y=0.5, rx=1.2, rz=0.25)
    return merge(core, wing_r, wing_l, ring)

def shape_kacinma(q):   # hilal
    V, F, _ = torus(0.5, 0.17, S(q, 30, 14), S(q, 10, 6), arc=4.2, rot=-0.3)
    V = V[:, [0, 2, 1]].copy(); V[:, 2] *= 0.7; F = F[:, ::-1]      # eksen takası aynalama yaptığı için sarmal ters çevrilir
    return V, F, True

def shape_buyu(q):      # havada octahedron + eğik halka
    core = lathe([(0, 0), (0.34, 0.45), (0, 0.9)], 4, twist=0.4)
    core = move(core, y=0.25)
    ring = move(torus(0.5, 0.03, S(q, 32, 14), S(q, 8, 5)), y=0.7, rx=1.0, rz=0.3)
    return merge(core, ring)

def gem_brilliant(q):   # yakut: yuvarlak pırlanta kesim
    n = S(q, 10, 8)
    return lathe([(0, 0), (0.12, 0.08), (0.34, 0.34), (0.5, 0.5), (0.5, 0.56), (0.34, 0.74), (0.22, 0.76), (0, 0.76)], n)

def gem_emerald(q):     # safir: dikdörtgen basamaklı kesim
    return lathe([(0, 0), (0.18, 0.1), (0.4, 0.34), (0.46, 0.5), (0.4, 0.62), (0.3, 0.7), (0.0, 0.7)], 4, twist=math.pi / 4, sx=0.8, sz=1.15)

def gem_hexprism(q):    # zümrüt: altıgen sütun, sivri uçlar
    return lathe([(0, 0), (0.4, 0.18), (0.4, 0.82), (0, 1.0)], 6)

def gem_pear(q):        # ametist: damla/armut kesim
    n = S(q, 8, 6)
    V, F = lathe([(0, 0), (0.18, 0.12), (0.4, 0.42), (0.46, 0.6), (0.36, 0.78), (0.16, 0.92), (0, 0.98)], n)
    V = V.copy(); V[:, 0] *= 0.82
    return V, F

# ad: (fonksiyon, gövde rengi, emissive rengi, doku stili, boyut (m), parlaklık, metal)
STONES = {
    'ruh_guc':       (shape_guc,       '#c9722c', '#ffae45', 'rock',    0.24),
    'ruh_ceviklik':  (shape_ceviklik,  '#1f9d86', '#5ff5d0', 'crystal', 0.26),
    'ruh_avci':      (shape_avci,      '#8a6a55', '#ffb870', 'rock',    0.24),
    'ruh_savasci':   (shape_savasci,   '#b8352b', '#ff6a4a', 'metal',   0.26),
    'ruh_ninja':     (shape_ninja,     '#4d5370', '#9fb4ff', 'metal',   0.26),
    'ruh_sura':      (shape_sura,      '#6a2f93', '#c07dff', 'crystal', 0.28),
    'ruh_saman':     (shape_saman,     '#2e9a55', '#7dffa8', 'crystal', 0.26),
    'ruh_okcu':      (shape_okcu,      '#b8860b', '#ffd96a', 'metal',   0.26),
    'ruh_hayat':     (shape_hayat,     '#c4283a', '#ff6b7e', 'crystal', 0.26),
    'ruh_savunma':   (shape_savunma,   '#5d86b4', '#9fe6ff', 'metal',   0.26),
    'ruh_hiz':       (shape_hiz,       '#1f78e8', '#7fe8ff', 'crystal', 0.28),
    'ruh_kacinma':   (shape_kacinma,   '#17a89a', '#6bfff0', 'crystal', 0.26),
    'ruh_buyu':      (shape_buyu,      '#2f6fd0', '#79b6ff', 'crystal', 0.26),
    'mucevher_yakut':   (gem_brilliant, '#d4182f', '#ff5a6e', 'crystal', 0.08),
    'mucevher_safir':   (gem_emerald,   '#1f58e0', '#6aa0ff', 'crystal', 0.08),
    'mucevher_zumrut':  (gem_hexprism,  '#1fb356', '#69ffa0', 'crystal', 0.08),
    'mucevher_ametist': (gem_pear,      '#9446e8', '#d09aff', 'crystal', 0.08),
}

# ---------------------------------------------------------------- doku
def fbm(sz, seed, octaves=5):
    rng = np.random.RandomState(seed); acc = np.zeros((sz, sz)); amp = 1.0; tot = 0
    for o in range(octaves):
        n = 4 * 2 ** o
        g = rng.rand(n, n).astype(np.float32)
        im = Image.fromarray((g * 255).astype(np.uint8)).resize((sz, sz), Image.BICUBIC)
        acc += amp * (np.asarray(im, np.float32) / 255); tot += amp; amp *= 0.5
    return acc / tot

def hex2rgb(h): h = h.lstrip('#'); return np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], np.float32) / 255

def make_textures(color, emis, style, seed, sz):
    c, e = hex2rgb(color), hex2rgb(emis)
    h = fbm(sz, seed); h2 = fbm(sz, seed + 77, 4)
    ridge = 1 - np.abs(2 * h2 - 1)
    vein = np.clip((ridge - 0.86) / 0.14, 0, 1) ** 1.2
    if style == 'crystal':
        k = (0.35 + 0.9 * h)[..., None]
        base = c * k + (e * 0.18) * vein[..., None]
        rough = 0.16 + 0.28 * (1 - h); metal = np.full_like(h, 0.12)
        glow = vein * 1.0 + 0.22 * h * h
    elif style == 'metal':
        k = (0.45 + 0.7 * h)[..., None]
        base = c * k
        rough = 0.30 + 0.3 * (1 - h); metal = 0.55 + 0.35 * h
        glow = vein * 1.0 + 0.10 * h
    else:  # rock
        k = (0.25 + 0.95 * h)[..., None]
        base = c * k * 0.8 + np.array([0.05, 0.05, 0.05])
        rough = 0.55 + 0.4 * (1 - h); metal = np.full_like(h, 0.04)
        glow = vein * 1.0 + 0.04 * h
    # çevresel kararma yok; emissive: damar ağı + hafif iç ışık
    emi = np.clip(glow, 0, 1)[..., None] * e[None, None, :] * 1.15
    gy, gx = np.gradient(h * (sz / 24.0))
    nrm = np.stack([-gx, -gy, np.ones_like(h)], -1); nrm /= np.linalg.norm(nrm, axis=-1, keepdims=True)
    nimg = (nrm * 0.5 + 0.5)
    mr = np.stack([np.zeros_like(h), np.clip(rough, 0, 1), np.clip(metal, 0, 1)], -1)    # G=pürüz, B=metal (glTF)
    def jpg(a, q=86):
        im = Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)); b = io.BytesIO(); im.save(b, 'JPEG', quality=q); return b.getvalue()
    return jpg(base), jpg(mr), jpg(nimg), jpg(emi)

# ---------------------------------------------------------------- GLB
def flat_unweld(V, F, keep=False):
    tri = V[F]                                   # (m,3,3)
    n = np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0])
    ln = np.linalg.norm(n, axis=1, keepdims=True); ok = (ln[:, 0] > 1e-12)
    tri, n, ln = tri[ok], n[ok], ln[ok]; n = n / ln
    # dış yüze bakacak şekilde (merkeze göre) yön düzelt
    return tri.reshape(-1, 3), np.repeat(n, 3, axis=0)

def smooth_normals(V, F):
    tri = V[F]; fn = np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0])
    key = {}; ids = np.array([key.setdefault(tuple(r), len(key)) for r in np.round(V, 4)])
    acc = np.zeros((len(key), 3))
    for c in range(3): np.add.at(acc, ids[F[:, c]], fn)
    n = acc[ids]; return n / np.maximum(1e-12, np.linalg.norm(n, axis=1, keepdims=True))

def box_uv(P, N):
    mn, mx = P.min(0), P.max(0); ext = np.maximum(mx - mn, 1e-6); Q = (P - mn) / ext
    ax = np.abs(N).argmax(1); uv = np.zeros((len(P), 2))
    for a, (i, j) in enumerate(((1, 2), (0, 2), (0, 1))):
        m = ax == a; uv[m] = np.stack([Q[m, i], Q[m, j]], -1)
    return uv * 0.96 + 0.02

def build(name, q, texsz, seed):
    fn, col, emi, style, size = STONES[name][:5]
    m = fn(q); V, F = m[0], m[1]
    if len(m) < 3: F = orient(V, F)
    P, N = flat_unweld(V, F, keep=True)
    # taban yere otursun, x/z merkezde; en büyük boyut = gerçek boyut (m)
    mn, mx = P.min(0), P.max(0); s = size / max(mx - mn)
    P = (P - np.array([(mn[0] + mx[0]) / 2, mn[1], (mn[2] + mx[2]) / 2])) * s
    uv = box_uv(P, N)
    idx = np.arange(len(P), dtype=np.uint32)
    base, mr, nm, em = make_textures(col, emi, style, seed, texsz)
    return P.astype(np.float32), N.astype(np.float32), uv.astype(np.float32), idx, (base, mr, nm, em)

def write_glb(path, P, N, UV, idx, tex, name):
    buf = bytearray(); views = []; accs = []
    def addv(a, typ, comp, target, mm=False):
        while len(buf) % 4: buf.append(0)
        a = np.ascontiguousarray(a); o = len(buf); buf.extend(a.tobytes())
        views.append({'buffer': 0, 'byteOffset': o, 'byteLength': a.nbytes, 'target': target})
        ac = {'bufferView': len(views) - 1, 'componentType': comp, 'count': len(a), 'type': typ}
        if mm: ac['min'] = a.min(0).tolist(); ac['max'] = a.max(0).tolist()
        accs.append(ac); return len(accs) - 1
    ap = addv(P, 'VEC3', 5126, 34962, True); an = addv(N, 'VEC3', 5126, 34962); au = addv(UV, 'VEC2', 5126, 34962); ai = addv(idx, 'SCALAR', 5125, 34963)
    imgs = []
    for t in tex:
        while len(buf) % 4: buf.append(0)
        o = len(buf); buf.extend(t); views.append({'buffer': 0, 'byteOffset': o, 'byteLength': len(t)}); imgs.append({'bufferView': len(views) - 1, 'mimeType': 'image/jpeg'})
    g = {'asset': {'version': '2.0', 'generator': 'atabis stonegen'}, 'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': [{'mesh': 0, 'name': name}],
         'meshes': [{'name': name, 'primitives': [{'attributes': {'POSITION': ap, 'NORMAL': an, 'TEXCOORD_0': au}, 'indices': ai, 'material': 0}]}],
         'materials': [{'name': name + '_pbr', 'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}, 'metallicRoughnessTexture': {'index': 1}, 'metallicFactor': 1.0, 'roughnessFactor': 1.0},
                        'normalTexture': {'index': 2, 'scale': 0.8}, 'emissiveTexture': {'index': 3}, 'emissiveFactor': [1, 1, 1]}],
         'textures': [{'source': i, 'sampler': 0} for i in range(4)], 'samplers': [{'magFilter': 9729, 'minFilter': 9987, 'wrapS': 33071, 'wrapT': 33071}],
         'images': imgs, 'accessors': accs, 'bufferViews': views, 'buffers': [{'byteLength': len(buf)}]}
    js = json.dumps(g).encode(); js += b' ' * (-len(js) % 4)
    out = struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(buf)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(buf), 0x004E4942) + bytes(buf)
    open(path, 'wb').write(out); return len(out), len(P) // 3

if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    only = sys.argv[1:]
    for i, name in enumerate(STONES):
        if only and name not in only: continue
        for q, sfx, sz in ((0, '', 512), (1, '_lod', 128)):
            P, N, UV, idx, tex = build(name, q, sz, 100 + i * 13)
            kb, tris = write_glb(os.path.join(OUT, f'{name}{sfx}.glb'), P, N, UV, idx, tex, name + sfx)
            print(f'{name}{sfx}.glb  {kb // 1024} KB  {tris} üçgen')
