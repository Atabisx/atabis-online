# Crimson Dragon PvP Arenası: 3B harita modeli (GLB, PBR) + yürüme/çarpışma ızgarası (JSON) üretir.
# Kullanım: python3 tools/arenaglb.py            → client/models/maps/crimson_arena.glb / _lod.glb / .json
# Yerel koordinat: harita merkezi (0,0), +x doğu, +z güney, metre. Oyunda model (25,25) merkezine konur, ölçek 1.
# Elle model çizilmedi: her şey kodla üretilir; parça sayısı azaltılmış (malzeme x bölge başına tek mesh), LOD'lu.
import sys, os, json, math, struct
import numpy as np
from scipy import ndimage
from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
OUT = os.path.join(ROOT, 'client', 'models', 'maps')
rng = np.random.default_rng(2026)

# ------------------------------------------------------------------ yerleşim (yerel metre)
MAIN = ('main', 0, 0, 27, 3.2)
CARD = {'N': (0, -54, 12, 3.2), 'S': (0, 54, 12, 3.2), 'E': (56, 0, 13, 7.0), 'W': (-56, 0, 13, 7.0)}
LOWY = 1.4
LOW = {'NE': (29.7, -29.7, 8, LOWY), 'SE': (29.7, 29.7, 8, LOWY), 'SW': (-29.7, 29.7, 8, LOWY), 'NW': (-29.7, -29.7, 8, LOWY)}
POCKET = {'PN': (0, -82, 6, 4.2), 'PS': (0, 82, 6, 4.2)}
FLOOR_Y = 3.2
HALF = 92            # harita yarı genişliği (sınır)

def circ(c): return (c[0], c[1], c[2], c[3])

# bağlantılar: (A, B, genişlik, yA, yB, tür)  tür: bridge | stairs
def unit(a, b):
    d = np.array([b[0] - a[0], b[1] - a[1]], float); L = np.linalg.norm(d); return d / L, L
LINKS = []
def link_plat(p, q, w, kind):
    (cx, cz, r, y), (qx, qz, rq, yq) = p, q
    d, L = unit((cx, cz), (qx, qz))
    A = (cx + d[0] * (r - 0.4), cz + d[1] * (r - 0.4)); B = (qx - d[0] * (rq - 0.4), qz - d[1] * (rq - 0.4))
    LINKS.append((A, B, w, y, yq, kind))
M = MAIN[1:]
link_plat(M, CARD['N'], 7, 'bridge'); link_plat(M, CARD['S'], 7, 'bridge')
link_plat(M, CARD['E'], 7, 'bridge'); link_plat(M, CARD['W'], 7, 'bridge')
for k, c in LOW.items(): link_plat(M, c, 6, 'stairs')
link_plat(CARD['E'], LOW['NE'], 5, 'stairs'); link_plat(CARD['E'], LOW['SE'], 5, 'stairs')
link_plat(CARD['W'], LOW['NW'], 5, 'stairs'); link_plat(CARD['W'], LOW['SW'], 5, 'stairs')
link_plat(CARD['N'], LOW['NE'], 5, 'bridge'); link_plat(CARD['N'], LOW['NW'], 5, 'bridge')
link_plat(CARD['S'], LOW['SE'], 5, 'bridge'); link_plat(CARD['S'], LOW['SW'], 5, 'bridge')
link_plat(CARD['N'], POCKET['PN'], 3.4, 'bridge'); link_plat(CARD['S'], POCKET['PS'], 3.4, 'bridge')
SPAWN_COL = {-54: [0, 65, 115, 180, 230, 310], 54: [0, 295, 245, 180, 130, 50]}
WCOL = [100, 115, 130, 140, 220, 230, 245, 260]
ALL_PLAT = [MAIN[1:]] + list(CARD.values()) + list(LOW.values()) + list(POCKET.values())

# ------------------------------------------------------------------ dokular
def tile_noise(n, octaves=4, seed=0):
    r = np.random.default_rng(seed); out = np.zeros((n, n))
    for o in range(octaves):
        s = 2 ** (o + 2); g = r.random((s, s)); big = np.kron(g, np.ones((n // s, n // s)))
        out += ndimage.gaussian_filter(big, n / s / 2.2, mode='wrap') / (o + 1)
    out -= out.min(); out /= out.max(); return out

def tex_floor(n=512):
    h = tile_noise(n, 5, 1); img = np.zeros((n, n, 3))
    base = np.array([78, 64, 74]) / 255.0
    img[:] = base * (0.7 + 0.6 * h[..., None])
    t = n // 8
    for i in range(0, n, t):
        img[i:i + 3, :] *= 0.35; img[:, i:i + 3] *= 0.35
    for i in range(0, n, t * 4):                      # her 4 karede ince altın damar
        img[i:i + 2, :] = np.array([0.55, 0.42, 0.12]); img[:, i:i + 2] = np.array([0.55, 0.42, 0.12])
    return Image.fromarray((np.clip(img, 0, 1) * 255).astype(np.uint8))

def tex_stone(n=512):
    h = tile_noise(n, 5, 7); v = (0.55 + 0.9 * h)[..., None]
    img = np.array([62, 50, 66]) / 255.0 * v
    return Image.fromarray((np.clip(img, 0, 1) * 255).astype(np.uint8))

def tex_basalt(n=512):
    h = tile_noise(n, 6, 3); v = (0.5 + 1.0 * h)[..., None]
    img = np.array([66, 48, 44]) / 255.0 * v
    crack = tile_noise(n, 4, 9) > 0.78
    img[crack] = img[crack] * 0.4 + np.array([0.35, 0.08, 0.02])
    return Image.fromarray((np.clip(img, 0, 1) * 255).astype(np.uint8))

def glyph(d, cx, cy, s, col, w, k):
    # basit rün: birkaç çizgi/kıvrım
    r = np.random.default_rng(k * 31 + 5)
    pts = [(cx + (r.random() - 0.5) * s, cy + (r.random() - 0.5) * s) for _ in range(4)]
    d.line([(cx, cy - s / 2), (cx, cy + s / 2)], fill=col, width=w)
    d.line(pts, fill=col, width=w)
    d.ellipse([cx - s / 4, cy - s / 4, cx + s / 4, cy + s / 4], outline=col, width=max(1, w // 2))

def tex_rune(n=1024, tint=(255, 60, 30)):
    base = Image.new('RGB', (n, n), (50, 42, 52)); emi = Image.new('RGB', (n, n), (0, 0, 0))
    for im in (base, emi):
        pass
    be, ee = ImageDraw.Draw(base), ImageDraw.Draw(emi)
    c = n // 2; gold = (255, 190, 70)
    def ring(r, w, col):
        ee.ellipse([c - r, c - r, c + r, c + r], outline=col, width=w)
        be.ellipse([c - r, c - r, c + r, c + r], outline=tuple(int(x * 0.3) for x in col), width=w + 4)
    ring(int(n * 0.495), 6, gold); ring(int(n * 0.47), 3, tint); ring(int(n * 0.40), 4, tint); ring(int(n * 0.33), 8, gold)
    ring(int(n * 0.22), 4, tint); ring(int(n * 0.10), 6, gold)
    for k in range(12):                                  # dış rün halkası
        a = k / 12 * math.tau
        glyph(ee, c + math.cos(a) * n * 0.435, c + math.sin(a) * n * 0.435, n * 0.045, tint, 4, k)
    for k in range(8):                                   # sekiz kol
        a = k / 8 * math.tau + math.pi / 8
        x0, y0, x1, y1 = c + math.cos(a) * n * 0.10, c + math.sin(a) * n * 0.10, c + math.cos(a) * n * 0.33, c + math.sin(a) * n * 0.33
        ee.line([x0, y0, x1, y1], fill=tint, width=5); be.line([x0, y0, x1, y1], fill=(60, 18, 10), width=11)
    pts = [(c + math.cos(k * 4 / 5 * math.tau - math.pi / 2) * n * 0.33, c + math.sin(k * 4 / 5 * math.tau - math.pi / 2) * n * 0.33) for k in range(6)]
    ee.line(pts, fill=gold, width=6)                      # yıldız
    for k in range(6):                                    # ejder kanadı işareti (orta)
        a = k / 6 * math.tau
        ee.polygon([(c + math.cos(a) * n * 0.025, c + math.sin(a) * n * 0.025), (c + math.cos(a + 0.28) * n * 0.2, c + math.sin(a + 0.28) * n * 0.2), (c + math.cos(a - 0.1) * n * 0.16, c + math.sin(a - 0.1) * n * 0.16)], fill=tint)
    ee.ellipse([c - n * 0.03, c - n * 0.03, c + n * 0.03, c + n * 0.03], fill=(255, 230, 170))
    t = n // 16
    for i in range(0, n, t):
        be.line([(i, 0), (i, n)], fill=(24, 20, 26), width=2); be.line([(0, i), (n, i)], fill=(24, 20, 26), width=2)
    emi = emi.filter(ImageFilter.GaussianBlur(1.2))
    return base, emi

def tex_flow(n=512):
    h = tile_noise(n, 5, 11); img = np.zeros((n, n, 3))
    img[..., 0] = 0.4 + 0.6 * h; img[..., 1] = 0.08 + 0.35 * h ** 2; img[..., 2] = 0.01
    return Image.fromarray((np.clip(img, 0, 1) * 255).astype(np.uint8))

def png(im):
    import io
    b = io.BytesIO(); im.save(b, 'PNG', optimize=True); return b.getvalue()

# ------------------------------------------------------------------ geometri
class Mesh:
    def __init__(self): self.P, self.N, self.U, self.I = [], [], [], []; self.n = 0
    def add(self, P, N, I, uvscale=0.25, uv=None):
        P = np.asarray(P, np.float32); N = np.asarray(N, np.float32)
        T = np.asarray(I, np.int64).reshape(-1, 3)
        fn = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); nn = N[T[:, 0]] + N[T[:, 1]] + N[T[:, 2]]
        flip = (fn * nn).sum(1) < 0
        T = np.where(flip[:, None], T[:, [0, 2, 1]], T); I = T.ravel()    # sarım yönü normalle uyuşsun
        if uv is None:
            ax = np.abs(N).argmax(1)
            u = np.where(ax == 0, P[:, 2], P[:, 0]); v = np.where(ax == 1, P[:, 2], P[:, 1])
            uv = np.stack([u, v], 1) * uvscale
        self.P.append(P); self.N.append(N); self.U.append(np.asarray(uv, np.float32)); self.I.append(np.asarray(I, np.uint32) + self.n); self.n += len(P)
    def arrays(self):
        return (np.concatenate(self.P), np.concatenate(self.N), np.concatenate(self.U), np.concatenate(self.I).astype(np.uint32)) if self.P else None

def smooth_normals(P, I):
    P = np.asarray(P, float); I = np.asarray(I).reshape(-1, 3)
    fn = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]])
    N = np.zeros_like(P)
    for k in range(3): np.add.at(N, I[:, k], fn)
    L = np.linalg.norm(N, axis=1, keepdims=True); L[L == 0] = 1
    return N / L

def xf(P, pos=(0, 0, 0), rot=0.0, scale=1.0, rx=0.0, rz=0.0):
    P = np.asarray(P, float) * (np.array(scale) if np.ndim(scale) else scale)
    if rx:
        c, s = math.cos(rx), math.sin(rx); P = P @ np.array([[1, 0, 0], [0, c, -s], [0, s, c]]).T
    if rz:
        c, s = math.cos(rz), math.sin(rz); P = P @ np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]]).T
    c, s = math.cos(rot), math.sin(rot); P = P @ np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]]).T
    return P + np.array(pos, float)

def rotN(N, rot=0.0, rx=0.0, rz=0.0):
    return xf(N, (0, 0, 0), rot, 1.0, rx, rz)

# --- ilkel şekiller: (P, N, I) döner, taban y=0
def g_box(sx, sy, sz):
    hx, hz = sx / 2, sz / 2
    faces = [((0, 0, 1), [(-hx, 0, hz), (hx, 0, hz), (hx, sy, hz), (-hx, sy, hz)]), ((0, 0, -1), [(hx, 0, -hz), (-hx, 0, -hz), (-hx, sy, -hz), (hx, sy, -hz)]),
             ((1, 0, 0), [(hx, 0, hz), (hx, 0, -hz), (hx, sy, -hz), (hx, sy, hz)]), ((-1, 0, 0), [(-hx, 0, -hz), (-hx, 0, hz), (-hx, sy, hz), (-hx, sy, -hz)]),
             ((0, 1, 0), [(-hx, sy, hz), (hx, sy, hz), (hx, sy, -hz), (-hx, sy, -hz)]), ((0, -1, 0), [(-hx, 0, -hz), (hx, 0, -hz), (hx, 0, hz), (-hx, 0, hz)])]
    P, N, I = [], [], []
    for n, v in faces:
        b = len(P); P += v; N += [n] * 4; I += [b, b + 1, b + 2, b, b + 2, b + 3]
    return np.array(P, float), np.array(N, float), np.array(I)

def g_cyl(r0, r1, h, seg=12, cap_top=True, cap_bot=True, smooth=True):
    P, I = [], []
    for k in range(seg + 1):
        a = k / seg * math.tau; c, s = math.cos(a), math.sin(a)
        P.append((c * r0, 0, s * r0)); P.append((c * r1, h, s * r1))
    for k in range(seg):
        a, b, c2, d = 2 * k, 2 * k + 1, 2 * k + 2, 2 * k + 3
        I += [a, c2, b, b, c2, d]
    N = smooth_normals(P, I)
    P = list(map(tuple, P))
    if cap_top and r1 > 1e-4:
        b = len(P); P.append((0, h, 0)); N = np.vstack([N, [[0, 1, 0]]])
        for k in range(seg + 1):
            a = k / seg * math.tau; P.append((math.cos(a) * r1, h, math.sin(a) * r1)); N = np.vstack([N, [[0, 1, 0]]])
        for k in range(seg): I += [b, b + 2 + k, b + 1 + k]
    if cap_bot and r0 > 1e-4:
        b = len(P); P.append((0, 0, 0)); N = np.vstack([N, [[0, -1, 0]]])
        for k in range(seg + 1):
            a = k / seg * math.tau; P.append((math.cos(a) * r0, 0, math.sin(a) * r0)); N = np.vstack([N, [[0, -1, 0]]])
        for k in range(seg): I += [b, b + 1 + k, b + 2 + k]
    return np.array(P, float), np.array(N, float), np.array(I)

def g_sphere(r=1.0, nu=10, nv=7):
    P, I = [], []
    for j in range(nv + 1):
        t = j / nv * math.pi
        for i in range(nu + 1):
            a = i / nu * math.tau; P.append((math.sin(t) * math.cos(a) * r, -math.cos(t) * r + r, math.sin(t) * math.sin(a) * r))
    for j in range(nv):
        for i in range(nu):
            a = j * (nu + 1) + i; b = a + nu + 1
            I += [a, a + 1, b, a + 1, b + 1, b]
    P = np.array(P, float); N = smooth_normals(P, I)
    return P, N, np.array(I)

def g_torus(R, r, nu=24, nv=8, arc=(0.0, math.tau)):
    P, I = [], []
    for i in range(nu + 1):
        a = arc[0] + i / nu * (arc[1] - arc[0])
        for j in range(nv + 1):
            b = j / nv * math.tau
            P.append(((R + r * math.cos(b)) * math.cos(a), r * math.sin(b) + r, (R + r * math.cos(b)) * math.sin(a)))
    for i in range(nu):
        for j in range(nv):
            a = i * (nv + 1) + j; b = a + nv + 1
            I += [a, b, a + 1, a + 1, b, b + 1]
    P = np.array(P, float); N = smooth_normals(P, I)
    return P, N, np.array(I)

def g_disc(r, seg=48, r_in=0.0, up=True):
    P, I, U = [], [], []
    for k in range(seg + 1):
        a = k / seg * math.tau; c, s = math.cos(a), math.sin(a)
        P.append((c * r_in, 0, s * r_in)); P.append((c * r, 0, s * r)); U.append((0.5 + 0.5 * c * r_in / r, 0.5 + 0.5 * s * r_in / r)); U.append((0.5 + 0.5 * c, 0.5 + 0.5 * s))
    for k in range(seg):
        a, b, c2, d = 2 * k, 2 * k + 1, 2 * k + 2, 2 * k + 3
        I += ([a, b, c2, b, d, c2] if up else [a, c2, b, b, c2, d])
    P = np.array(P, float); N = np.tile([0, 1 if up else -1, 0], (len(P), 1)).astype(float)
    return P, N, np.array(I), np.array(U)

def g_arc(r0, r1, a0, a1, y0, y1, seg=10):
    # dilim (tribün basamağı / korkuluk): iç-dış duvar, üst, uçlar
    P, N, I = [], [], []
    def quad(a, b, c, d, n):
        k = len(P); P.extend([a, b, c, d]); N.extend([n] * 4); I.extend([k, k + 1, k + 2, k, k + 2, k + 3])
    ang = np.linspace(a0, a1, seg + 1)
    def pt(r, a, y): return (r * math.cos(a), y, r * math.sin(a))
    for i in range(seg):
        a, b = ang[i], ang[i + 1]; m = (a + b) / 2
        quad(pt(r1, a, y0), pt(r1, b, y0), pt(r1, b, y1), pt(r1, a, y1), (math.cos(m), 0, math.sin(m)))
        quad(pt(r0, b, y0), pt(r0, a, y0), pt(r0, a, y1), pt(r0, b, y1), (-math.cos(m), 0, -math.sin(m)))
        quad(pt(r0, a, y1), pt(r1, a, y1), pt(r1, b, y1), pt(r0, b, y1), (0, 1, 0))
    for a, sg in ((a0, -1), (a1, 1)):
        n = (-math.sin(a) * sg, 0, math.cos(a) * sg)
        quad(pt(r0, a, y0), pt(r1, a, y0), pt(r1, a, y1), pt(r0, a, y1), n) if sg < 0 else quad(pt(r1, a, y0), pt(r0, a, y0), pt(r0, a, y1), pt(r1, a, y1), n)
    return np.array(P, float), np.array(N, float), np.array(I)

def g_tube(path, radii, seg=8):
    path = np.asarray(path, float); n = len(path); P, I = [], []
    for i in range(n):
        t = path[min(i + 1, n - 1)] - path[max(i - 1, 0)]; t /= np.linalg.norm(t)
        up = np.array([0, 1, 0.0]) if abs(t[1]) < 0.9 else np.array([1, 0, 0.0])
        u = np.cross(t, up); u /= np.linalg.norm(u); v = np.cross(t, u)
        for k in range(seg + 1):
            a = k / seg * math.tau; P.append(path[i] + (u * math.cos(a) + v * math.sin(a)) * radii[i])
    for i in range(n - 1):
        for k in range(seg):
            a = i * (seg + 1) + k; b = a + seg + 1
            I += [a, b, a + 1, a + 1, b, b + 1]
    P = np.array(P, float); N = smooth_normals(P, I)
    return P, N, np.array(I)

def g_tri(a, b, c, double=True):
    a, b, c = map(np.array, (a, b, c)); n = np.cross(b - a, c - a); n /= (np.linalg.norm(n) or 1)
    P = [a, b, c]; N = [n] * 3; I = [0, 1, 2]
    if double: P += [a, c, b]; N += [-n] * 3; I += [3, 4, 5]
    return np.array(P, float), np.array(N, float), np.array(I)

def g_rock(r, seed, sub=2, squash=0.8):
    # deforme edilmiş küre: havada asılı kaya
    rr = np.random.default_rng(seed)
    P, N, I = g_sphere(1.0, 12, 8)
    P = P - np.array([0, 1, 0])
    k = tile_noise(64, 3, seed)
    d = 1 + (rr.random(len(P)) - 0.5) * 0.35
    P = P * d[:, None] * np.array([1, squash, 1]) * r
    # alt tarafı sivriltir (asılı kaya)
    low = np.clip(-P[:, 1] / (r * squash), 0, 1)
    P[:, 0] *= (1 - 0.55 * low); P[:, 2] *= (1 - 0.55 * low); P[:, 1] -= low ** 2 * r * 0.9
    return P, None, None

# ------------------------------------------------------------------ sahne
class Scene:
    def __init__(self, detail):
        self.d = detail                   # 1.0 yüksek, 0.5 düşük
        self.meshes = {}                  # (ad, parça) -> Mesh
        self.mat_of = {}
    def seg(self, n): return max(4, int(round(n * self.d)))
    def put(self, mat, chunk, g, pos=(0, 0, 0), rot=0.0, scale=1.0, rx=0.0, rz=0.0, uvs=0.25):
        P, N, I = g[:3]
        if N is None or I is None: raise ValueError
        Pw = xf(P, pos, rot, scale, rx, rz)
        Nw = rotN(N, rot, rx, rz)
        # düzensiz ölçekte normali yeniden hesapla (küre, tüp) – burada ölçek tekdüze varsayılır
        m = self.meshes.setdefault((mat, chunk), Mesh())
        uv = g[3] if len(g) > 3 else None
        m.add(Pw, Nw, I, uvs, uv)
    def put_raw(self, mat, chunk, P, N, I, uvs=0.25, uv=None):
        m = self.meshes.setdefault((mat, chunk), Mesh()); m.add(P, N, I, uvs, uv)

def chunk_of(x, z):
    # sahneyi sekiz bölgeye ayır: gölge ve görünürlük budama için ayrı mesh'ler
    a = math.atan2(z, x) if math.hypot(x, z) > 30 else None
    if a is None: return 'c'
    return 'r%d' % int(((a + math.pi) / math.tau * 8) % 8)

def rim_angles(): return [i * 45.0 for i in range(8)]

# --- ejder heykeli
def dragon_statue(S, x, z, rot, sc, base_y, ch, cast=True):
    cs = 'Cast_' + ch if cast else ch
    def lp(p): return xf(np.array(p, float) * sc, (x, base_y, z), rot)
    def tube(path, rad, mat='BlackStone', seg=8):
        P, N, I = g_tube([np.array(p) * sc for p in path], [r * sc for r in rad], S.seg(seg))
        S.put_raw(mat, cs, xf(P, (x, base_y, z), rot), rotN(N, rot), I)
    def prim(mat, g, pos, rr=0.0, sca=1.0, rx=0.0, rz=0.0):
        P, N, I = g[:3]
        P2 = xf(np.asarray(P, float) * (np.array(sca) if np.ndim(sca) else sca), (0, 0, 0), 0, 1.0, rx, rz)
        N2 = rotN(N, 0, rx, rz)
        P3 = xf((P2 + np.array(pos)) * sc, (x, base_y, z), rot); N3 = rotN(N2, rot)
        S.put_raw(mat, cs, P3, N3, I)
    # kaide
    prim('BlackStone', g_cyl(5.0, 4.0, 2.2, S.seg(10)), (0, 0, 0))
    prim('Gold', g_torus(4.6, 0.22, S.seg(24), 6), (0, 1.9, 0))
    prim('Gold', g_torus(4.0, 0.18, S.seg(24), 6), (0, 0.15, 0))
    # gövde, boyun, kuyruk
    prim('BlackStone', g_sphere(1.0, S.seg(12), S.seg(8)), (0, 3.0, 0), sca=(2.0, 1.7, 3.5))
    tube([(0, 6.0, 2.7), (0, 8.0, 4.3), (0, 10.2, 4.6), (0, 11.4, 5.2)], [1.3, 1.0, 0.85, 0.75])
    tube([(0, 5.2, -2.8), (0, 4.6, -6.0), (1.8, 3.8, -9.5), (4.4, 3.4, -12.5), (7.0, 4.2, -14.0)], [1.2, 0.9, 0.55, 0.3, 0.08])
    # baş: kama + çene + boynuzlar
    prim('BlackStone', g_box(1.5, 1.1, 2.7), (0, 11.2, 6.2), rx=-0.18)
    prim('BlackStone', g_box(1.3, 0.55, 2.3), (0, 10.4, 6.5), rx=0.32)
    prim('CrystalRed', g_sphere(0.5, S.seg(8), S.seg(6)), (0, 10.5, 6.2))                       # ağızda parlayan ateş
    for sx in (-1, 1):
        prim('Gold', g_cyl(0.28, 0.0, 2.9, S.seg(6)), (sx * 0.6, 12.0, 4.5), rx=-1.15, rz=sx * 0.25)   # boynuz
        prim('CrystalRed', g_sphere(0.17, 6, 5), (sx * 0.55, 11.9, 6.9))                       # göz
        prim('Gold', g_cyl(0.07, 0.0, 0.7, 4), (sx * 0.3, 10.9, 7.55), rx=math.pi)             # diş
        # bacaklar
        prim('BlackStone', g_cyl(0.7, 0.45, 3.2, S.seg(8)), (sx * 1.8, 1.8, 2.4), rx=0.2)
        prim('BlackStone', g_cyl(1.0, 0.7, 3.4, S.seg(8)), (sx * 1.9, 1.7, -2.2), rx=-0.15)
        for k in (-0.35, 0, 0.35):
            prim('Gold', g_cyl(0.18, 0.0, 0.9, 5), (sx * 1.8 + k, 0.45, 3.35), rx=1.2)
            prim('Gold', g_cyl(0.2, 0.0, 1.0, 5), (sx * 1.9 + k, 0.45, -1.35), rx=1.2)
        # kanat: kol kemiği, parmaklar, zar
        sh = np.array((sx * 1.9, 5.4, 0.2)); wr = np.array((sx * 7.0, 11.8, -0.8))
        tips = [np.array((sx * 14.5, 10.2, -3.5)), np.array((sx * 14.0, 6.2, -6.0)), np.array((sx * 9.5, 3.8, -7.0))]
        tube([sh, (sh + wr) / 2 + np.array((0, 0.4, 0)), wr], [0.5, 0.42, 0.34], seg=6)
        for t in tips: tube([wr, (wr + t) / 2 + np.array((0, 0.3, 0)), t], [0.28, 0.2, 0.08], seg=5)
        body = [np.array((sx * 1.6, 5.0, 0.4)), np.array((sx * 1.8, 3.6, -3.0))]
        chain = [sh, wr] + tips
        mem = [(sh, wr, tips[0]), (sh, tips[0], tips[1]), (sh, tips[1], tips[2]), (sh, tips[2], body[1]), (wr, tips[0], tips[1])]
        for a, b, c in [(chain[0], chain[1], chain[2]), (chain[0], chain[2], chain[3]), (chain[0], chain[3], chain[4]), (chain[0], chain[4], body[1])]:
            Pq, Nq, Iq = g_tri(a * sc, b * sc, c * sc)
            S.put_raw('Membrane', cs, xf(Pq, (x, base_y, z), rot), rotN(Nq, rot), Iq)
        prim('CrystalRed', g_sphere(0.22, 6, 5), (sx * 7.0, 11.8, -0.8))                     # bilekte kristal
    # sırt dikenleri
    for k in range(9):
        t = k / 8; pz = 3.0 - t * 8.0
        prim('Gold', g_cyl(0.32 - 0.1 * t, 0.0, 1.6 - 0.8 * t, 5), (0, 5.6 - t * 1.4, pz))
    prim('CrystalRed', g_cyl(0.35, 0.0, 1.5, 6), (7.0, 4.2, -14.0), rx=0.0)

def column(S, x, z, h, ch, cast=True, flame=True):
    cs = 'Cast_' + ch if cast else ch
    def put(mat, g, y=0, **kw):
        P, N, I = g[:3]; S.put_raw(mat, cs, xf(P, (x, y, z)), N, I)
    put('BlackStone', g_cyl(1.5, 1.35, 1.2, S.seg(12)))
    put('BlackStone', g_cyl(1.1, 0.95, h - 3.2, S.seg(12)), 1.2)
    for yy in (3.0, h * 0.5, h - 3.4):
        put('Gold', g_torus(1.12 if yy < h - 3.5 else 1.0, 0.1, S.seg(16), 5), yy)
    put('Gold', g_cyl(1.5, 1.2, 0.3, S.seg(12)), h - 2.0)
    put('BlackStone', g_cyl(1.4, 1.6, 0.8, S.seg(12)), h - 1.7)
    if flame:
        put('Gold', g_cyl(0.9, 1.1, 0.5, S.seg(10)), h - 0.9)
        put('Flame', g_cyl(0.7, 0.0, 1.8, S.seg(7)), h - 0.4)

def crystal_cluster(S, x, y, z, s, ch, n=5, seed=0):
    r = np.random.default_rng(seed)
    for k in range(n):
        a = r.random() * math.tau; d = r.random() * 0.9 * s; h = (0.9 + r.random() * 1.8) * s; rad = (0.18 + r.random() * 0.25) * s
        tilt = (r.random() - 0.5) * 0.7
        g1 = g_cyl(rad, rad, h, 6, cap_top=False); P, N, I = g1
        S.put_raw('CrystalRed', ch, xf(P, (x + math.cos(a) * d, y, z + math.sin(a) * d), a, 1.0, tilt, tilt * 0.5), rotN(N, a, tilt, tilt * 0.5), I)
        g2 = g_cyl(rad, 0.0, rad * 2.6, 6, cap_top=False, cap_bot=False); P, N, I = g2
        top = xf(np.array([[0, h, 0]]), (0, 0, 0), a, 1.0, tilt, tilt * 0.5)[0]
        S.put_raw('CrystalRed', ch, xf(P, (x + math.cos(a) * d + top[0], y + top[1], z + math.sin(a) * d + top[2]), a, 1.0, tilt, tilt * 0.5), rotN(N, a, tilt, tilt * 0.5), I)

def banner(S, x, y, z, rot, h=7.0, w=2.2, ch='c'):
    P, N, I = g_cyl(0.12, 0.1, h + 1.2, 6); S.put_raw('Gold', ch, xf(P, (x, y, z), rot), rotN(N, rot), I)
    P, N, I = g_box(w + 0.6, 0.25, 0.25); S.put_raw('Gold', ch, xf(P, (x, y + h + 0.9, z), rot), rotN(N, rot), I)
    a = np.array([[-w / 2, h, 0.0], [w / 2, h, 0.0], [w / 2, 1.0, 0.0], [-w / 2, 1.0, 0.0], [0, 0.2, 0]])
    tri = [(a[0], a[1], a[2]), (a[0], a[2], a[3]), (a[3], a[2], a[4])]
    for t in tri:
        Pq, Nq, Iq = g_tri(*t); S.put_raw('Banner', ch, xf(Pq, (x, y, z), rot), rotN(Nq, rot), Iq)

def build(detail):
    S = Scene(detail)
    seg = S.seg
    # ---------------- platformlar
    def platform(name, cx, cz, R, y, floor_mat='Floor', trim=True, rune=None, depth=9):
        ch = chunk_of(cx, cz) if name != 'main' else 'c'
        P, N, I = g_cyl(R, R - 1.2, y + depth, seg(48), cap_top=False); S.put_raw('BlackStone', ch, xf(P, (cx, -depth, cz)), N, I, 0.18)
        P, N, I, U = g_disc(R, seg(48)); S.put_raw(floor_mat, ch, xf(P, (cx, y, cz)), N, I, uv=(U * R * 2) * 0.18)
        if trim:
            P, N, I = g_torus(R - 0.2, 0.28, seg(48), 6); S.put_raw('Gold', ch, xf(P, (cx, y - 0.1, cz)), N, I)
            P, N, I = g_cyl(R + 0.15, R + 0.05, 0.5, seg(48), cap_top=True, cap_bot=False); S.put_raw('Gold', ch, xf(P, (cx, y - 0.9, cz)), N, I)
        if rune:
            P, N, I, U = g_disc(rune[0], seg(64))
            S.put_raw(rune[1], ch, xf(P, (cx, y + 0.08, cz)), N, I, uv=U)
        # alt kaya sarkıtları (lavın içinde parlayan uçlar)
        for k in range(int(R / 3.5) if detail > 0.7 else 0):
            a = rng.random() * math.tau; d = rng.random() * (R - 3)
            P, N, I = g_cyl(1.6 + rng.random(), 0.0, 5 + rng.random() * 5, 7, cap_bot=False); S.put_raw('Basalt', ch, xf(P, (cx + math.cos(a) * d, y - depth + 0.2, cz + math.sin(a) * d), 0, 1.0, math.pi), N, I)
    platform('main', 0, 0, MAIN[3], MAIN[4], rune=(24.5, 'RuneGlow'))
    for k, (cx, cz, R, y) in CARD.items():
        rn = (7.5, 'SpawnRuneA') if k == 'N' else (7.5, 'SpawnRuneB') if k == 'S' else (R - 3.0, 'RuneSmall') if k in 'EW' else None
        platform(k, cx, cz, R, y, rune=rn)
    for k, (cx, cz, R, y) in LOW.items(): platform(k, cx, cz, R, y, rune=(R - 2.2, 'RuneSmall'))
    for k, (cx, cz, R, y) in POCKET.items(): platform(k, cx, cz, R, y, floor_mat='Stone')

    # ---------------- bağlantılar
    for A, B, w, yA, yB, kind in LINKS:
        d, L = unit(A, B); n = np.array([-d[1], d[0]]); rot = math.atan2(d[0], d[1])
        ch = chunk_of((A[0] + B[0]) / 2, (A[1] + B[1]) / 2)
        a0, b0 = np.array(A), np.array(B)
        if kind == 'stairs':
            ns = int(max(6, (abs(yA - yB) / 0.32))); ns = max(ns, 6)
            for k in range(ns):
                t = (k + 0.5) / ns; c = a0 + (b0 - a0) * t; yy = yA + (yB - yA) * t
                hgt = yy + 3.0
                P, N, I = g_box(w, hgt, L / ns + 0.02)
                S.put_raw('Floor', ch, xf(P, (c[0], yy - hgt, c[1]), rot), rotN(N, rot), I, 0.2)
        else:
            # eğimli taş köprü: üst yüzey + yan yüzey + alt
            cA, cB = a0, b0
            corners_top = [cA + n * w / 2, cA - n * w / 2, cB - n * w / 2, cB + n * w / 2]
            def V(c, y): return (c[0], y, c[1])
            th = 1.6
            top = [V(corners_top[0], yA), V(corners_top[1], yA), V(corners_top[2], yB), V(corners_top[3], yB)]
            bot = [(p[0], p[1] - th, p[2]) for p in top]
            P = top + bot
            quad = lambda a, b, c, d2: [a, b, c, a, c, d2]
            idx = quad(0, 1, 2, 3)[::-1] + quad(4, 5, 6, 7) + quad(0, 3, 7, 4) + quad(1, 2, 6, 5)[::-1] + quad(0, 1, 5, 4) + quad(3, 2, 6, 7)[::-1]
            # güvenli sarım: üst yüzeyi iki yönlü çiz
            Pp = np.array(P, float); idxs = np.array(idx)
            S.put_raw('Floor', ch, Pp, smooth_normals(Pp, idxs), idxs, 0.2)
            S.put_raw('Floor', ch, Pp, -smooth_normals(Pp, idxs), idxs.reshape(-1, 3)[:, ::-1].ravel(), 0.2)
            # korkuluk ve altın başlık
            for sg in (-1, 1):
                nsg = max(1, int(L / 4));
                for k in range(nsg + 1):
                    t = k / nsg; c = a0 + (b0 - a0) * t + n * sg * (w / 2 - 0.2); yy = yA + (yB - yA) * t
                    if k % 2 == 0:
                        P2, N2, I2 = g_box(0.5, 1.4, 0.5); S.put_raw('BlackStone', ch, xf(P2, (c[0], yy, c[1]), rot), rotN(N2, rot), I2)
                        P2, N2, I2 = g_cyl(0.28, 0.1, 0.6, 6); S.put_raw('CrystalRed', ch, xf(P2, (c[0], yy + 1.4, c[1])), N2, I2)
                mid = (a0 + b0) / 2 + n * sg * (w / 2 - 0.2); ym = (yA + yB) / 2
                P2, N2, I2 = g_box(0.28, 0.18, L); S.put_raw('Gold', ch, xf(P2, (mid[0], ym + 1.0, mid[1]), rot, 1.0, math.atan2(yB - yA, L) * 0.0), rotN(N2, rot), I2)
            # destek: köprü ayakları
            for t in (0.33, 0.66):
                if w < 3: continue
                c = a0 + (b0 - a0) * t; yy = yA + (yB - yA) * t - th
                P2, N2, I2 = g_cyl(1.2, 1.8, yy + 6, seg(10)); S.put_raw('BlackStone', ch, xf(P2, (c[0], -6, c[1])), N2, I2)
                P2, N2, I2 = g_torus(1.35, 0.1, seg(14), 5); S.put_raw('Gold', ch, xf(P2, (c[0], yy - 1.0, c[1])), N2, I2)

    # ---------------- ana platform: sütunlar, parapet, kristaller
    openings = [i * 45.0 for i in range(8)]
    def near_open(a, half=10.5): return any(abs(((a - o + 180) % 360) - 180) < half for o in openings)
    R = MAIN[3]
    for a in np.arange(0, 360, 7.5):
        if near_open(a): continue
        ar = math.radians(a)
        # parapet duvar parçası (altın başlıklı)
        a0, a1 = math.radians(a - 3.7), math.radians(a + 3.7)
        P, N, I = g_arc(R - 1.5, R - 0.5, a0, a1, FLOOR_Y, FLOOR_Y + 0.9, 3); S.put_raw('BlackStone', 'c', P, N, I)
        P, N, I = g_arc(R - 1.6, R - 0.4, a0, a1, FLOOR_Y + 0.9, FLOOR_Y + 1.05, 3); S.put_raw('Gold', 'c', P, N, I)
    col_ang = []
    for o in openings:
        for off in (-30.0, -18.0, 18.0, 30.0) if False else (-27.0, -22.5, -18.0, 18.0, 22.5, 27.0):
            col_ang.append(o + off)
    # her sektörde 3 sütun: 12 % 22.5 ; yalnız 22.5 derecelerde büyük, yanlarda küçük
    cols = []
    for k in range(8):
        base = k * 45 + 22.5
        cols += [(base - 11, 11.5), (base, 15.5), (base + 11, 11.5)]
    for a, h in cols:
        ar = math.radians(a); column(S, math.cos(ar) * (R - 1.6), math.sin(ar) * (R - 1.6), h, 'r%d' % int(((ar + math.pi) / math.tau * 8) % 8))
    # kristal kümeleri sütun aralarında
    for k in range(8):
        ar = math.radians(k * 45 + 22.5 + 5.5); crystal_cluster(S, math.cos(ar) * (R - 2.0), FLOOR_Y, math.sin(ar) * (R - 2.0), 1.0, 'c', 4, k)
        ar = math.radians(k * 45 + 22.5 - 5.5); crystal_cluster(S, math.cos(ar) * (R - 2.0), FLOOR_Y, math.sin(ar) * (R - 2.0), 0.8, 'c', 3, k + 20)

    # ---------------- ejder heykelleri: lavdaki taş adalarda (8 adet) + iki dev
    for k in range(8):
        a = math.radians(k * 45 + 22.5); r = 34.5
        x, z = math.cos(a) * r, math.sin(a) * r
        ch = 'r%d' % int(((a + math.pi) / math.tau * 8) % 8)
        P, N, I = g_cyl(6.0, 5.0, 3.4 + 9, seg(20)); S.put_raw('BlackStone', ch, xf(P, (x, -9, z)), N, I)
        P, N, I = g_torus(5.5, 0.3, seg(24), 6); S.put_raw('Gold', ch, xf(P, (x, 3.2, z)), N, I)
        dragon_statue(S, x, z, -a + math.pi / 2 + math.pi, 1.0, 3.4, ch, True)
    # ---------------- yan platformlar: bekleme salonu (W), boss kapısı (E), spawn alanları (N,S)
    def gate(cx, cz, scale, portal_mat, ch, y0=7.0):
        # kapı düzlemi z yönünde (oyuncu -x/+x taraftan gelir); iki sütun, yarım halka kemer, alınlık, parlayan mühür
        cs = 'Cast_' + ch; s_ = scale
        for sx in (-1, 1):
            pz = cz + sx * 7.5 * s_
            P, N, I = g_box(3.6 * s_, 12 * s_, 3.6 * s_); S.put_raw('BlackStone', cs, xf(P, (cx, y0, pz)), N, I)
            for hh in (3.0, 9.0):
                P, N, I = g_torus(2.1 * s_, 0.16, seg(14), 5); S.put_raw('Gold', cs, xf(P, (cx, y0 + hh * s_, pz)), N, I)
            P, N, I = g_cyl(2.6 * s_, 2.1 * s_, 1.0 * s_, seg(10)); S.put_raw('Gold', cs, xf(P, (cx, y0 + 12 * s_, pz)), N, I)
            crystal_cluster(S, cx, y0 + 13 * s_, pz, 1.0 * s_, ch, 4, 5 + sx)
        P, N, I = g_torus(7.5 * s_, 1.5 * s_, seg(32), 8, arc=(0.0, math.pi))
        S.put_raw('BlackStone', cs, xf(P, (cx, y0 + 12 * s_ - 1.5 * s_, cz), 0, 1.0, 0.0, math.pi / 2), rotN(N, 0, 0.0, math.pi / 2), I)
        P, N, I = g_box(3.2 * s_, 3.0 * s_, 14 * s_); S.put_raw('BlackStone', cs, xf(P, (cx, y0 + 19.5 * s_, cz)), N, I)
        P, N, I = g_box(3.6 * s_, 0.5 * s_, 14.4 * s_); S.put_raw('Gold', cs, xf(P, (cx, y0 + 22.5 * s_, cz)), N, I)
        for sx in (-1, 1):                                         # alınlıkta boynuzlar
            P, N, I = g_cyl(0.8 * s_, 0.0, 6 * s_, seg(6))
            S.put_raw('Gold', cs, xf(P, (cx, y0 + 22.8 * s_, cz + sx * 5 * s_), 0, 1.0, 0.0, 0.0), N, I)
        # mühür: parlayan portal diski (iki yüzlü), kapı açıklığında
        P, N, I, U = g_disc(5.4 * s_, seg(40))
        Q = xf(P, (cx, y0 + 6.2 * s_, cz), 0, 1.0, 0.0, math.pi / 2); Nq = rotN(N, 0, 0.0, math.pi / 2)
        S.put_raw(portal_mat, ch, Q, Nq, I, uv=U)
        S.put_raw(portal_mat, ch, Q, -Nq, np.asarray(I).reshape(-1, 3)[:, ::-1].ravel(), uv=U)
    # E: boss kapısı (kapı düzlemi z yönünde: platform kenarında), iki dev heykel yanında
    gate(66.0, 0, 1.0, 'PortalBoss', 'r4')
    for sz in (-1, 1):
        dragon_statue(S, 64.0, sz * 14.0, math.pi / 2 - sz * 0.35, 1.0, 7.0, 'r4' if sz > 0 else 'r3', True)
    # W: bekleme salonu çıkış kapısı + sütun çerçevesi
    gate(-66.0, 0, 0.7, 'PortalExit', 'r0')
    for k in range(6):
        a = math.radians(200 + k * 28 - 0);
    for k in range(10):
        a = math.radians(-70 + k * 14 + 180 - 90 + 0)
    for ad in WCOL:
        a = math.radians(ad)             # W platformunda kapının iki yanında alçak sütunlar
        px, pz = -56 + math.cos(a) * 11.2, math.sin(a) * 11.2
        column(S, px, pz, 8.0, 'r0', True)
    # bekleme salonu bankları ve mangallar (platformun kenarında, merkez boş)
    for k in range(6):
        a = math.radians(105 + k * 30)
        px, pz = -56 + math.cos(a) * 9.5, math.sin(a) * 9.5
        P, N, I = g_box(3.0, 0.6, 0.9); S.put_raw('BlackStone', 'r0', xf(P, (px, 7.0, pz), -a + math.pi / 2), rotN(N, -a + math.pi / 2), I)
    for k in range(4):
        banner(S, -56 + math.cos(math.radians(120 + k * 40)) * 11.4, 7.0, math.sin(math.radians(120 + k * 40)) * 11.4, math.radians(100 + k * 40), 9.0, 2.6, 'r0')
    # spawn platformları: kristal kemerler
    for cz, sg in ((-54, 1), (54, -1)):
        for ad in SPAWN_COL[cz]:
            a = math.radians(ad)
            px, pz = math.cos(a) * 10.4, cz + math.sin(a) * 10.4
            column(S, px, pz, 8.5, 'r2' if cz < 0 else 'r6', True)
        banner(S, 8.5, 3.2, cz, 0.0, 9.0, 2.4, 'r2' if cz < 0 else 'r6'); banner(S, -8.5, 3.2, cz, 0.0, 9.0, 2.4, 'r2' if cz < 0 else 'r6')
    # alçak platformlar: kristal kümeler + küçük sütun
    for k, (cx, cz, R_, y) in LOW.items():
        ch = chunk_of(cx, cz)
        for q in range(3):
            a = rng.random() * math.tau; crystal_cluster(S, cx + math.cos(a) * (R_ - 1.5), y, cz + math.sin(a) * (R_ - 1.5), 0.9, ch, 4, q + int(abs(cx)))
        column(S, cx + 5.2, cz - 5.2 if cx > 0 else cz + 5.2, 6.0, ch, True)
    # gizli alanlar: ejder yuvası (N) ve kristal bahçesi (S)
    for k, (cx, cz, R_, y) in POCKET.items():
        ch = chunk_of(cx, cz)
        if k == 'PN':
            for q in range(5):                         # ejder yumurtaları
                a = q / 5 * math.tau
                P, N, I = g_sphere(1.0, seg(12), seg(8)); S.put_raw('Egg', ch, xf(P, (cx + math.cos(a) * 3.0, y, cz + math.sin(a) * 3.0), 0, 1.0), N * 1, I)
            P, N, I = g_torus(3.4, 0.5, seg(20), 6); S.put_raw('Gold', ch, xf(P, (cx, y, cz)), N, I)
            dragon_statue(S, cx, cz - 2.5, 0.0, 0.5, y, ch, False)
        else:
            for q in range(7):
                a = rng.random() * math.tau; crystal_cluster(S, cx + math.cos(a) * 3.5, y, cz + math.sin(a) * 3.5, 1.5, ch, 5, q + 90)
            P, N, I = g_cyl(1.6, 1.3, 1.2, seg(10)); S.put_raw('BlackStone', ch, xf(P, (cx, y, cz)), N, I)
            P, N, I = g_sphere(0.8, seg(10), seg(8)); S.put_raw('CrystalRed', ch, xf(P, (cx, y + 1.2, cz)), N, I)
    # ---------------- tribünler (diyagonallerde, arka sırada)
    for k in range(4):
        ca = math.radians(45 + 90 * k)
        ch = 'r%d' % int(((ca + math.pi) / math.tau * 8) % 8)
        rows = 9 if detail > 0.7 else 6
        for i in range(rows):
            r0 = 54.0 + 1.5 * i; hgt = 2.0 + 0.85 * i
            P, N, I = g_arc(r0, r0 + 1.5, ca - math.radians(17), ca + math.radians(17), -1.0, hgt, seg(10) if i % 2 == 0 else seg(8)); S.put_raw('Floor', 'Cast_' + ch, P, N, I, 0.2)
            P, N, I = g_arc(r0 - 0.02, r0 + 0.1, ca - math.radians(17), ca + math.radians(17), hgt, hgt + 0.18, seg(10)); S.put_raw('Gold', ch, P, N, I)
        # arka duvar ve kristal meşaleler
        P, N, I = g_arc(54.0 + 1.5 * rows, 54.0 + 1.5 * rows + 1.4, ca - math.radians(17), ca + math.radians(17), -1.0, 2.0 + 0.85 * rows + 5.0, seg(10)); S.put_raw('BlackStone', 'Cast_' + ch, P, N, I)
        for sg in (-1, 1):
            a = ca + sg * math.radians(17); r = 53.5 + 1.5 * rows * 0.5
            column(S, math.cos(a) * r, math.sin(a) * r, 11, ch, True)
            banner(S, math.cos(a + sg * -0.03) * (54 + 1.5 * rows), 2.0 + 0.85 * rows, math.sin(a + sg * -0.03) * (54 + 1.5 * rows), -a + math.pi / 2, 7.0, 2.2, ch)
        if detail > 0.7:                                  # seyirciler: küçük silüetler
            for i in range(rows):
                r0 = 54.8 + 1.5 * i; hgt = 2.0 + 0.85 * i
                for j in range(7):
                    a = ca + math.radians(-14 + j * 4.7 + rng.random() * 1.2)
                    px, pz = math.cos(a) * r0, math.sin(a) * r0
                    mat = ('CrowdA', 'CrowdB', 'CrowdC')[int(rng.random() * 3)]
                    P, N, I = g_cyl(0.32, 0.26, 1.0, 6); S.put_raw(mat, ch, xf(P, (px, hgt + 0.18, pz)), N, I)
                    P, N, I = g_sphere(0.24, 6, 5); S.put_raw('Skin', ch, xf(P, (px, hgt + 1.18, pz)), N, I)
    # ---------------- havada asılı kayalar
    for k in range(12 if detail > 0.7 else 7):
        a = rng.random() * math.tau; d = 78 + rng.random() * 40; y = 14 + rng.random() * 36; rr = 3 + rng.random() * 5
        x, z = math.cos(a) * d, math.sin(a) * d
        P, _, _ = g_rock(rr, k + 1)
        I = g_sphere(1, 12, 8)[2]
        N = smooth_normals(P, I)
        P = P + np.array([x, y, z])
        # her kaya kendi mesh'i (animasyon: istemci yavaşça sallar)
        S.put_raw('FloatRock_%d' % k, 'f%d' % k, P, N, I, 0.2)
        # parlayan kor çatlağı + altta kristal
        crystal_cluster(S, x, y - rr * 0.9, z, 0.8, 'f%d' % k, 2, k)
    # ---------------- lav (hareketli; istemci shader'ı üstüne yazar)
    return S

def lava_and_terrain(S, detail):
    # lav gölü: devasa düzlem
    P = np.array([[-400, 0.12, -400], [400, 0.12, -400], [400, 0.12, 400], [-400, 0.12, 400]], float)
    S.put_raw('Lava', 'lava', P, np.tile([0, 1, 0], (4, 1)), [0, 2, 1, 0, 3, 2], uv=P[:, [0, 2]] * 0.05)
    # kıyı arazisi (bazalt) ve lav nehirleri
    n = 96 if detail > 0.7 else 56; ext = 330
    xs = np.linspace(-ext, ext, n); X, Z = np.meshgrid(xs, xs, indexing='ij')
    r = np.hypot(X, Z); th = np.arctan2(Z, X)
    noise = tile_noise(128, 4, 5); ni = (np.clip((X + ext) / (2 * ext), 0, 1) * 127).astype(int); nj = (np.clip((Z + ext) / (2 * ext), 0, 1) * 127).astype(int)
    nz = noise[ni, nj]
    base = np.clip((r - 112) / 30, 0, 1) ** 1.3 * (7 + 11 * nz)
    carve = np.ones_like(r)
    for kk in range(6):
        t0 = kk / 6 * math.tau + 0.4
        dth = ((th - t0 - 0.25 * np.sin(r * 0.03 + kk) + math.pi) % math.tau) - math.pi
        lat = np.abs(dth) * r
        carve = np.minimum(carve, np.clip(lat / 11.0, 0, 1) ** 0.8)
    H = base * carve
    # uzak kale kayalığı
    H += 16 * np.exp(-((X / 70) ** 2 + ((Z + 205) / 42) ** 2))
    H += 5 * nz * (r > 150)
    Hh = H.copy(); Hh[Hh < 0.2] = -3.0           # nehir yatağı lavın altında
    P = np.stack([X, Hh, Z], -1).reshape(-1, 3); I = []
    for i in range(n - 1):
        for j in range(n - 1):
            a = i * n + j; b = a + n
            I += [a, a + 1, b, a + 1, b + 1, b]
    I = np.array(I); N = smooth_normals(P, I)
    S.put_raw('Terrain', 'terrain', P, N, I, uv=P[:, [0, 2]] * 0.06)
    return H, X, Z

def far_castle(S, detail):
    cz, base = -205.0, 16.0
    ch = 'castle'
    def box(w, h, d, x, y, z, mat='CastleStone'):
        P, N, I = g_box(w, h, d); S.put_raw(mat, ch, xf(P, (x, y, z)), N, I)
    def cyl(r0, r1, h, x, y, z, mat='CastleStone', sg=10):
        P, N, I = g_cyl(r0, r1, h, sg); S.put_raw(mat, ch, xf(P, (x, y, z)), N, I)
    box(150, 22, 10, 0, base, cz + 18)                         # ön sur
    box(10, 22, 70, -72, base, cz - 12); box(10, 22, 70, 72, base, cz - 12)
    for sx in (-72, -36, 0, 36, 72):                            # mazgallar
        for k in range(8):
            box(4, 3, 3, sx - 14 + k * 4, base + 22, cz + 18 if sx != 0 else cz + 18)
    cyl(18, 14, 70, 0, base, cz - 20); cyl(15, 0.0, 34, 0, base + 70, cz - 20, sg=10)        # ana kule + çatı
    for sx, sz, hh in ((-72, cz + 20, 46), (72, cz + 20, 46), (-72, cz - 46, 40), (72, cz - 46, 40), (-36, cz + 6, 32), (36, cz + 6, 32)):
        cyl(7, 6, hh, sx, base, sz); cyl(8.5, 0.0, 22, sx, base + hh, sz)
    for sx in (-30, 30):
        cyl(5, 4, 62, sx, base, cz - 30); cyl(6.5, 0.0, 26, sx, base + 62, cz - 30)
    box(24, 18, 12, 0, base, cz + 24)                           # kapı kulesi
    P, N, I, U = g_disc(6.5, 20)
    # parlayan pencereler
    for k in range(70 if detail > 0.7 else 30):
        a = rng.random() * math.tau; hgt = base + 6 + rng.random() * 58
        px, pz = math.cos(a) * 16, cz - 20 + math.sin(a) * 16
        P, N, I = g_box(1.2, 2.4, 0.4); S.put_raw('Window', ch, xf(P, (px, hgt, pz), -a + math.pi / 2), N, I)
    for k in range(18):
        box(1.6, 2.6, 0.4, -66 + k * 7.5, base + 10, cz + 23.2, 'Window')
    cyl(1.2, 0.8, 90, -20, base, cz - 70, 'CastleStone', 6); cyl(1.2, 0.8, 70, 24, base, cz - 64, 'CastleStone', 6)

# ------------------------------------------------------------------ glb yazıcı
MATS = {
    'Floor': dict(tex='floor', rough=0.55, metal=0.25),
    'Stone': dict(tex='stone', rough=0.8, metal=0.05),
    'BlackStone': dict(tex='stone', color=[0.85, 0.8, 0.9], rough=0.5, metal=0.2),
    'Basalt': dict(tex='basalt', rough=0.95, metal=0.0),
    'Terrain': dict(tex='basalt', color=[0.9, 0.8, 0.8], rough=0.95, metal=0.0),
    'CastleStone': dict(color=[0.05, 0.04, 0.07], rough=0.9, metal=0.0),
    'Gold': dict(color=[0.95, 0.68, 0.14], rough=0.28, metal=1.0),
    'CrystalRed': dict(color=[0.6, 0.02, 0.05], rough=0.12, metal=0.1, emissive=[1.0, 0.05, 0.08], estr=1.2),
    'Flame': dict(color=[1.0, 0.3, 0.05], rough=0.9, metal=0.0, emissive=[1.0, 0.3, 0.04], estr=1.5),
    'Window': dict(color=[1.0, 0.6, 0.2], rough=0.9, metal=0.0, emissive=[1.0, 0.55, 0.15], estr=3.0),
    'Membrane': dict(color=[0.09, 0.05, 0.07], rough=0.7, metal=0.15, emissive=[0.1, 0.0, 0.0], estr=1.0),
    'Banner': dict(color=[0.55, 0.04, 0.06], rough=0.85, metal=0.0, emissive=[0.12, 0.0, 0.0], estr=1.0),
    'Egg': dict(color=[0.55, 0.12, 0.08], rough=0.35, metal=0.2, emissive=[0.3, 0.03, 0.0], estr=1.0),
    'CrowdA': dict(color=[0.35, 0.05, 0.06], rough=0.9, metal=0.0), 'CrowdB': dict(color=[0.12, 0.12, 0.16], rough=0.9, metal=0.0), 'CrowdC': dict(color=[0.55, 0.42, 0.12], rough=0.9, metal=0.0),
    'Skin': dict(color=[0.55, 0.38, 0.3], rough=0.9, metal=0.0),
    'Lava': dict(tex='flow', color=[1.0, 1.0, 1.0], rough=0.8, metal=0.0, emissive=[1.0, 0.35, 0.05], etex='flow', estr=2.0),
    'RuneGlow': dict(tex='rune_a', etex='rune_a_e', rough=0.5, metal=0.3, emissive=[1, 1, 1], estr=2.2),
    'RuneSmall': dict(tex='rune_s', etex='rune_s_e', rough=0.5, metal=0.3, emissive=[1, 1, 1], estr=2.0),
    'SpawnRuneA': dict(tex='rune_s', etex='rune_s_e', rough=0.5, metal=0.3, emissive=[1, 1, 1], estr=2.2),
    'SpawnRuneB': dict(tex='rune_b', etex='rune_b_e', rough=0.5, metal=0.3, emissive=[1, 1, 1], estr=2.2),
    'PortalBoss': dict(color=[1.0, 0.1, 0.1, 0.55], rough=0.2, metal=0.0, emissive=[1.0, 0.15, 0.1], estr=2.5, blend=True),
    'PortalExit': dict(color=[0.3, 0.6, 1.0, 0.5], rough=0.2, metal=0.0, emissive=[0.3, 0.6, 1.0], estr=2.5, blend=True),
}
for k in range(24): MATS['FloatRock_%d' % k] = dict(tex='basalt', color=[1.0, 0.8, 0.8], rough=0.9, metal=0.0)

def write_glb(S, path, tex_imgs):
    bin_ = bytearray(); views = []; accs = []; images = []; textures = []; materials = []; meshes = []; nodes = []
    def blob(b, target=None):
        while len(bin_) % 4: bin_.append(0)
        off = len(bin_); bin_.extend(b); v = {'buffer': 0, 'byteOffset': off, 'byteLength': len(b)}
        if target: v['target'] = target
        views.append(v); return len(views) - 1
    img_idx = {}
    def tex_id(name):
        if name in img_idx: return img_idx[name]
        bv = blob(png(tex_imgs[name])); images.append({'bufferView': bv, 'mimeType': 'image/png'})
        textures.append({'sampler': 0, 'source': len(images) - 1}); img_idx[name] = len(textures) - 1; return img_idx[name]
    mat_idx = {}
    def mat_id(name):
        if name in mat_idx: return mat_idx[name]
        m = MATS[name]; pbr = {'metallicFactor': m.get('metal', 0.0), 'roughnessFactor': m.get('rough', 0.8), 'baseColorFactor': list(m.get('color', [1, 1, 1])) + ([1.0] if len(m.get('color', [1, 1, 1])) == 3 else [])}
        if 'tex' in m: pbr['baseColorTexture'] = {'index': tex_id(m['tex'])}
        mm = {'name': name, 'pbrMetallicRoughness': pbr, 'doubleSided': name in ('Membrane', 'Banner', 'PortalBoss', 'PortalExit', 'Lava', 'Terrain')}
        if 'emissive' in m:
            mm['emissiveFactor'] = m['emissive']
            if 'etex' in m: mm['emissiveTexture'] = {'index': tex_id(m['etex'])}
            if m.get('estr', 1) != 1: mm['extensions'] = {'KHR_materials_emissive_strength': {'emissiveStrength': m['estr']}}
        if m.get('blend'): mm['alphaMode'] = 'BLEND'
        materials.append(mm); mat_idx[name] = len(materials) - 1; return mat_idx[name]
    for (mat, chunk), M in sorted(S.meshes.items()):
        arr = M.arrays()
        if arr is None: continue
        P, N, U, I = arr
        bvP = blob(P.astype('<f4').tobytes(), 34962); bvN = blob(N.astype('<f4').tobytes(), 34962); bvU = blob(U.astype('<f4').tobytes(), 34962); bvI = blob(I.astype('<u4').tobytes(), 34963)
        a0 = len(accs)
        accs.append({'bufferView': bvP, 'componentType': 5126, 'count': len(P), 'type': 'VEC3', 'min': P.min(0).tolist(), 'max': P.max(0).tolist()})
        accs.append({'bufferView': bvN, 'componentType': 5126, 'count': len(N), 'type': 'VEC3'})
        accs.append({'bufferView': bvU, 'componentType': 5126, 'count': len(U), 'type': 'VEC2'})
        accs.append({'bufferView': bvI, 'componentType': 5125, 'count': len(I), 'type': 'SCALAR'})
        meshes.append({'name': f'{chunk}__{mat}', 'primitives': [{'attributes': {'POSITION': a0, 'NORMAL': a0 + 1, 'TEXCOORD_0': a0 + 2}, 'indices': a0 + 3, 'material': mat_id(mat)}]})
        nodes.append({'name': f'{chunk}__{mat}', 'mesh': len(meshes) - 1})
    j = {'asset': {'version': '2.0', 'generator': 'atabis arenaglb'}, 'extensionsUsed': ['KHR_materials_emissive_strength'],
         'scene': 0, 'scenes': [{'nodes': list(range(len(nodes)))}], 'nodes': nodes, 'meshes': meshes, 'materials': materials, 'accessors': accs,
         'bufferViews': views, 'buffers': [{'byteLength': len(bin_)}], 'images': images, 'textures': textures,
         'samplers': [{'magFilter': 9729, 'minFilter': 9987, 'wrapS': 10497, 'wrapT': 10497}]}
    js = json.dumps(j, separators=(',', ':')).encode()
    while len(js) % 4: js += b' '
    while len(bin_) % 4: bin_.append(0)
    total = 12 + 8 + len(js) + 8 + len(bin_)
    with open(path, 'wb') as f:
        f.write(struct.pack('<III', 0x46546C67, 2, total))
        f.write(struct.pack('<II', len(js), 0x4E4F534A)); f.write(js)
        f.write(struct.pack('<II', len(bin_), 0x004E4942)); f.write(bytes(bin_))
    return total

# ------------------------------------------------------------------ çarpışma ızgarası
def collision(cell=0.75):
    n = int(2 * HALF / cell) + 1
    xs = -HALF + (np.arange(n) + 0.5) * cell
    X, Z = np.meshgrid(xs, xs, indexing='ij')
    H = np.full((n, n), -1.0); walk = np.zeros((n, n), bool)
    for (cx, cz, R, y) in ALL_PLAT:
        m = np.hypot(X - cx, Z - cz) <= R - 0.6
        H = np.where(m, np.maximum(H, y), H); walk |= m
    for A, B, w, yA, yB, kind in LINKS:
        d, L = unit(A, B)
        t = ((X - A[0]) * d[0] + (Z - A[1]) * d[1]) / L
        side = np.abs(-(X - A[0]) * d[1] + (Z - A[1]) * d[0])
        e = 2.5 / L
        m = (t >= -e) & (t <= 1 + e) & (side <= w / 2 - 0.5)
        yy = yA + (yB - yA) * np.clip(t, 0, 1)
        H = np.where(m, np.maximum(H, yy), H); walk |= m
    block = ~walk
    # engeller: sütunlar, heykel adaları yürünmez alanda; yürünen alandakiler (sütun, parapet, kapı ayakları)
    obst = []
    for k in range(8):
        base = k * 45 + 22.5
        for off in (-11, 0, 11):
            a = math.radians(base + off); obst.append((math.cos(a) * (MAIN[3] - 1.6), math.sin(a) * (MAIN[3] - 1.6), 1.7))
    for sgn in (-1, 1):
        obst += [(sgn * 8.5, -54, 0.5), (sgn * 8.5, 54, 0.5)]
    for cz in (-54, 54):
        for ad in SPAWN_COL[cz]:
            a = math.radians(ad); obst.append((math.cos(a) * 10.4, cz + math.sin(a) * 10.4, 1.7))
    for ad in WCOL:
        a = math.radians(ad); obst.append((-56 + math.cos(a) * 11.2, math.sin(a) * 11.2, 1.7))
    for sx in (-1, 1):
        obst += [(66.0, sx * 7.5, 2.4), (-66.0, sx * 5.25, 1.9), (64.0, sx * 14.0, 5.2)]
    for (cx, cz, R, y) in LOW.values():
        obst.append((cx + 5.2, cz - 5.2 if cx > 0 else cz + 5.2, 1.7))
    for (cx, cz, R, y) in POCKET.values(): obst.append((cx, cz, 1.6))
    for (ox, oz, rr) in obst: block |= np.hypot(X - ox, Z - oz) <= rr
    # sınırda 1 hücre güvenlik payı
    block = ndimage.binary_dilation(block, iterations=1) & ~(walk & ~ndimage.binary_dilation(~walk, iterations=1) & False)
    # bağlantı kontrolü: spawn'dan ulaşılabilir alan
    lab, nl = ndimage.label(~block)
    i0, j0 = int((0 + HALF) / cell), int((-54 + HALF) / cell)
    reach = lab == lab[i0, j0]
    free = (~block).sum()
    print('yürünen hücre', int(free), 'ulaşılabilir', int(reach.sum()), 'bileşen', nl)
    block = ~reach
    H = np.where(block, 0.0, H)
    core = walk | ndimage.binary_dilation(walk, iterations=3)
    out = {'cell': cell, 'x0': float(-HALF), 'z0': float(-HALF), 'nx': int(n), 'nz': int(n), 'y0': 0.0}
    out['h'] = np.round(H * 10).astype(int).ravel().tolist(); out['hScale'] = 0.1
    def rle(mask):
        v = mask.ravel(); runs = []; cur = bool(v[0]); cnt = 0
        for x in v:
            if bool(x) == cur: cnt += 1
            else: runs.append(cnt); cur = bool(x); cnt = 1
        runs.append(cnt); return {'start': bool(v[0]), 'runs': runs}
    out['block'] = rle(block); out['core'] = rle(np.zeros_like(core))
    return out, reach

def main():
    os.makedirs(OUT, exist_ok=True)
    rb, re_ = tex_rune(1024, (255, 60, 30)); sb, se = tex_rune(512, (255, 150, 40)); bb, be_ = tex_rune(512, (255, 30, 90))
    imgs = {'floor': tex_floor(), 'stone': tex_stone(), 'basalt': tex_basalt(), 'flow': tex_flow(), 'rune_a': rb, 'rune_a_e': re_, 'rune_s': sb, 'rune_s_e': se, 'rune_b': bb, 'rune_b_e': be_}
    for name, detail in (('crimson_arena', 1.0), ('crimson_arena_lod', 0.5)):
        S = build(detail); lava_and_terrain(S, detail); far_castle(S, detail)
        if detail < 0.7:
            small = dict(imgs);
            for k in list(small): small[k] = small[k].resize((max(128, small[k].width // 2), max(128, small[k].height // 2)))
            size = write_glb(S, os.path.join(OUT, name + '.glb'), small)
        else:
            size = write_glb(S, os.path.join(OUT, name + '.glb'), imgs)
        tri = sum(len(np.concatenate(m.I)) // 3 for m in S.meshes.values() if m.I)
        print(name, 'mesh', len(S.meshes), 'üçgen', tri, 'boyut', round(size / 1e6, 2), 'MB')
    col, reach = collision()
    json.dump(col, open(os.path.join(OUT, 'crimson_arena.json'), 'w'), separators=(',', ':'))
    print('json', round(os.path.getsize(os.path.join(OUT, 'crimson_arena.json')) / 1e3), 'KB')

if __name__ == '__main__':
    main()
