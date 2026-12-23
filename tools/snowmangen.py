#!/usr/bin/env python3
"""Kardan Adam Avı etkinliği modelleri: parçalı (kemiksiz) animasyonlu GLB üretir.
Çıktılar client/models/mobs/: kardan_adam.glb (normal), buz_kardan.glb (buz), dev_kardan.glb (boss).
Her dosyada Idle, Walk, Atk, Hit, Death klipleri var; düğüm (node) dönüşümleriyle çalışır, iskelet gerekmez.
Death klibinde gövde parçaları ve ayrıca saklı kar/buz kırıkları dağılır.
Kullanım: python3 tools/snowmangen.py"""
import json, math, os, struct
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'client', 'models', 'mobs')
FPS = 30


# ---------------------------------------------------------------- geometri
def icosphere(sub):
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
    return np.array(V), np.array(F)


def vnoise(P, seed=0, f=3.0):
    """yumuşak, tekrarlanabilir 3B değer gürültüsü benzeri (sinüs toplamı)"""
    x, y, z = P[:, 0] * f, P[:, 1] * f, P[:, 2] * f
    s = seed * 1.7
    return (np.sin(x * 1.3 + y * 0.9 + s) * np.cos(z * 1.1 - y * 1.4 + s * 0.7) + 0.5 * np.sin(x * 2.9 - z * 2.3 + y * 1.7 + s) + 0.25 * np.sin(y * 5.1 + z * 4.3 - x * 3.7 + s * 1.3)) / 1.75


def sphere(r, sub=3, lump=0.04, seed=0, sy=1.0, center=(0, 0, 0)):
    V, F = icosphere(sub)
    n = vnoise(V, seed, 3.2)
    V = V * (r * (1 + lump * n))[:, None]
    V[:, 1] *= sy
    return V + np.array(center, float), F


def cone(r, h, n=12, base=0.0, tipx=0.0, tipy=0.0):
    """+Y yönünde koni; tabanı y=base"""
    V = [(0, base, 0), (tipx, base + h, tipy)]; F = []
    for i in range(n):
        a = i / n * 2 * math.pi; V.append((math.cos(a) * r, base, math.sin(a) * r))
    for i in range(n):
        j = (i + 1) % n
        F += [(0, 2 + j, 2 + i), (1, 2 + i, 2 + j)]
    return np.array(V, float), np.array(F)


def prism_crystal(r, h, n=6, tip=0.35):
    """altıgen sütun + sivri uç (buz kristali), tabanı y=0"""
    V = []; F = []
    for i in range(n):
        a = i / n * 2 * math.pi; V.append((math.cos(a) * r, 0, math.sin(a) * r))
    for i in range(n):
        a = i / n * 2 * math.pi; V.append((math.cos(a) * r * 0.92, h * (1 - tip), math.sin(a) * r * 0.92))
    V.append((0, 0, 0)); V.append((0, h, 0))
    bc, tc = 2 * n, 2 * n + 1
    for i in range(n):
        j = (i + 1) % n
        F += [(i, j, n + j), (i, n + j, n + i), (bc, j, i), (n + i, n + j, tc)]
    return np.array(V, float), np.array(F)


def cylinder(r0, r1, h, n=20, y0=0.0):
    V = []; F = []
    for i in range(n):
        a = i / n * 2 * math.pi; V.append((math.cos(a) * r0, y0, math.sin(a) * r0))
    for i in range(n):
        a = i / n * 2 * math.pi; V.append((math.cos(a) * r1, y0 + h, math.sin(a) * r1))
    V.append((0, y0, 0)); V.append((0, y0 + h, 0))
    bc, tc = 2 * n, 2 * n + 1
    for i in range(n):
        j = (i + 1) % n
        F += [(i, j, n + j), (i, n + j, n + i), (bc, j, i), (n + i, n + j, tc)]
    return np.array(V, float), np.array(F)


def torus(R, r, nu=28, nv=10):
    V = []; F = []
    for i in range(nu):
        u = i / nu * 2 * math.pi
        for j in range(nv):
            v = j / nv * 2 * math.pi
            V.append(((R + r * math.cos(v)) * math.cos(u), r * math.sin(v), (R + r * math.cos(v)) * math.sin(u)))
    for i in range(nu):
        for j in range(nv):
            a = i * nv + j; b = ((i + 1) % nu) * nv + j; c = ((i + 1) % nu) * nv + (j + 1) % nv; d = i * nv + (j + 1) % nv
            F += [(a, d, c), (a, c, b)]
    return np.array(V, float), np.array(F)


def capsule(r0, r1, length, n=14, ring=6):
    """+Y boyunca kalınlaşan/incelen yuvarlak uçlu kol: y=0..length"""
    prof = []
    for k in range(ring + 1):  # alt yarım küre
        a = -math.pi / 2 + (k / ring) * (math.pi / 2)
        prof.append((r0 * math.cos(a), r0 * math.sin(a)))
    for k in range(1, ring + 1):  # üst yarım küre
        a = (k / ring) * (math.pi / 2)
        prof.append((r1 * math.cos(a), length + r1 * math.sin(a)))
    V = []; F = []
    m = len(prof)
    for rr, yy in prof:
        for i in range(n):
            a = i / n * 2 * math.pi; V.append((math.cos(a) * rr, yy + r0, math.sin(a) * rr))
    for k in range(m - 1):
        for i in range(n):
            j = (i + 1) % n
            F += [(k * n + i, (k + 1) * n + i, (k + 1) * n + j), (k * n + i, (k + 1) * n + j, k * n + j)]
    return np.array(V, float), np.array(F)


def xf(m, t=(0, 0, 0), rx=0.0, ry=0.0, rz=0.0, s=(1, 1, 1)):
    V, F = m
    V = V * np.array(s, float)
    if rx: c, d = math.cos(rx), math.sin(rx); V = V @ np.array([[1, 0, 0], [0, c, -d], [0, d, c]]).T
    if rz: c, d = math.cos(rz), math.sin(rz); V = V @ np.array([[c, -d, 0], [d, c, 0], [0, 0, 1]]).T
    if ry: c, d = math.cos(ry), math.sin(ry); V = V @ np.array([[c, 0, d], [0, 1, 0], [-d, 0, c]]).T
    return V + np.array(t, float), F


def merge(*ms):
    V = []; F = []; o = 0
    for v, f in ms: V.append(v); F.append(f + o); o += len(v)
    return np.vstack(V), np.vstack(F)


def smooth_normals(V, F):
    tri = V[F]; fn = np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0])
    N = np.zeros_like(V)
    for c in range(3): np.add.at(N, F[:, c], fn)
    ln = np.linalg.norm(N, axis=1, keepdims=True); ln[ln < 1e-9] = 1
    return N / ln


# ---------------------------------------------------------------- quaternion
def q_euler(rx, ry, rz):
    """XYZ sırası (three.js Euler 'XYZ') -> [x,y,z,w]"""
    cx, sx = math.cos(rx / 2), math.sin(rx / 2); cy, sy = math.cos(ry / 2), math.sin(ry / 2); cz, sz = math.cos(rz / 2), math.sin(rz / 2)
    return np.array([sx * cy * cz + cx * sy * sz, cx * sy * cz - sx * cy * sz, cx * cy * sz + sx * sy * cz, cx * cy * cz - sx * sy * sz])


def q_mul(a, b):
    ax, ay, az, aw = a; bx, by, bz, bw = b
    return np.array([aw * bx + ax * bw + ay * bz - az * by, aw * by - ax * bz + ay * bw + az * bx, aw * bz + ax * by - ay * bx + az * bw, aw * bw - ax * bx - ay * by - az * bz])


# ---------------------------------------------------------------- sahne
class Scene:
    def __init__(self):
        self.nodes = []      # {name, parent, t, q, s, mesh}
        self.meshes = []     # {V,F,C,mat}
        self.mats = {}

    def mat(self, name, color, rough=0.9, metal=0.0, emissive=(0, 0, 0), alpha=1.0):
        self.mats[name] = {'name': name, 'pbrMetallicRoughness': {'baseColorFactor': list(color) + [alpha], 'roughnessFactor': rough, 'metallicFactor': metal},
                           'emissiveFactor': list(emissive), 'doubleSided': alpha < 1.0, **({'alphaMode': 'BLEND'} if alpha < 1.0 else {})}

    def node(self, name, parent=None, t=(0, 0, 0), q=(0, 0, 0, 1), s=(1, 1, 1), mesh=None):
        self.nodes.append({'name': name, 'parent': parent, 't': np.array(t, float), 'q': np.array(q, float), 's': np.array(s, float), 'mesh': mesh})
        return name

    def mesh(self, m, mat, colors=None, smooth=True):
        V, F = m
        N = smooth_normals(V, F) if smooth else None
        if N is None:
            tri = V[F]; n = np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0]); n /= (np.linalg.norm(n, axis=1, keepdims=True) + 1e-9)
            V = tri.reshape(-1, 3); N = np.repeat(n, 3, axis=0); F = np.arange(len(V)).reshape(-1, 3)
            if colors is not None: colors = np.repeat(colors[F.reshape(-1, 3)[:, 0] // 3 * 0:1], 1, axis=0) if False else None
        self.meshes.append({'V': V, 'F': F, 'N': N, 'C': colors, 'mat': mat})
        return len(self.meshes) - 1


def snow_colors(V, base, seed, tint=(0.0, 0.0, 0.0), amount=0.07):
    """kar yüzeyi: hafif parlak/gölgeli lekeler, aşağı doğru hafif mavi-gri"""
    n = vnoise(V, seed + 11, 5.0)
    g = np.clip(0.5 - V[:, 1] * 0.12, 0, 0.4)  # aşağı doğru gölgelenme (yerel y)
    k = 1.0 - amount * (0.5 - 0.5 * n) - g * 0.25
    c = np.array(base)[None, :] * k[:, None]
    c += np.array(tint)[None, :] * (0.5 - 0.5 * n)[:, None]
    return np.clip(c, 0, 1)


def build_snowman(kind):
    """kind: 'normal' | 'buz' | 'dev'"""
    ice = kind in ('buz', 'dev')
    big = kind == 'dev'
    S = Scene()
    snow_base = (0.96, 0.98, 1.0) if kind == 'normal' else (0.62, 0.84, 1.0) if kind == 'buz' else (0.86, 0.93, 1.0)
    snow_tint = (0.0, 0.0, 0.0) if kind == 'normal' else (-0.05, 0.02, 0.08)
    S.mat('kar', (1, 1, 1), rough=0.92 if kind == 'normal' else 0.28, metal=0.0, emissive=(0.0, 0.0, 0.0) if kind == 'normal' else (0.04, 0.09, 0.16))
    S.mat('komur', (0.05, 0.05, 0.06), rough=0.55)
    S.mat('sapka', (0.045, 0.045, 0.055), rough=0.5, metal=0.05)
    S.mat('sapka_bant', (0.62, 0.05, 0.07) if kind != 'buz' else (0.18, 0.4, 0.8), rough=0.7)
    S.mat('atki', (0.78, 0.06, 0.09) if kind != 'buz' else (0.9, 0.95, 1.0), rough=0.85)
    S.mat('havuc', (1.0, 0.42, 0.04), rough=0.55)
    S.mat('dal', (0.27, 0.16, 0.07), rough=0.9)
    S.mat('buz', (0.68, 0.9, 1.0), rough=0.12, metal=0.1, emissive=(0.09, 0.26, 0.42), alpha=0.82)
    S.mat('goz_isik', (0.4, 0.9, 1.0), rough=0.3, emissive=(0.35, 0.95, 1.0))
    S.mat('kor', (0.85, 0.95, 1.0), rough=0.9)

    seed = {'normal': 1, 'buz': 2, 'dev': 3}[kind]
    # ölçüler (metre; model +Z'ye bakar, taban y=0)
    rb, rm, rh = 0.56, 0.43, 0.32
    yb, ym, yh = 0.52, 1.30, 1.86   # küre merkezleri
    yTorso = 0.95                    # gövde pivotu
    yHead = 1.62 - yTorso            # baş pivotu (torso yerel)

    S.node('Root')
    S.node('Hip', 'Root')
    mi = S.mesh(sphere(rb, 3, 0.05, seed, 0.92, (0, yb, 0)), 'kar'); S.meshes[mi]['C'] = snow_colors(S.meshes[mi]['V'], snow_base, seed, snow_tint)
    S.node('Bottom', 'Hip', mesh=mi)
    S.node('Torso', 'Hip', t=(0, yTorso, 0))
    mi = S.mesh(sphere(rm, 3, 0.05, seed + 3, 0.95, (0, ym - yTorso, 0)), 'kar'); S.meshes[mi]['C'] = snow_colors(S.meshes[mi]['V'] + np.array([0, yTorso, 0]), snow_base, seed + 3, snow_tint)
    S.node('Mid', 'Torso', mesh=mi)
    # düğmeler (kömür)
    bt = merge(*[xf(sphere(0.045, 1, 0.1, k), (0, ym - yTorso + 0.18 - i * 0.16, rm * 0.93 - i * 0.012)) for i, k in enumerate((1, 2, 3))])
    S.node('Buttons', 'Torso', mesh=S.mesh(bt, 'komur'))
    # baş
    S.node('Head', 'Torso', t=(0, yHead, 0))
    mi = S.mesh(sphere(rh, 3, 0.045, seed + 7, 0.98, (0, yh - yHead - yTorso, 0)), 'kar'); S.meshes[mi]['C'] = snow_colors(S.meshes[mi]['V'] + np.array([0, 1.4, 0]), snow_base, seed + 7, snow_tint)
    S.node('HeadBall', 'Head', mesh=mi)
    hy = yh - yHead - yTorso   # baş merkezi (baş yerel)
    eye_m = 'goz_isik' if ice else 'komur'
    er = 0.062 if not big else 0.075
    eyes = merge(xf(sphere(er, 2, 0.1, 5), (-0.115, hy + 0.07, rh * 0.9)), xf(sphere(er, 2, 0.1, 6), (0.115, hy + 0.07, rh * 0.9)))
    S.node('Eyes', 'Head', mesh=S.mesh(eyes, eye_m))
    mouth = merge(*[xf(sphere(0.032, 1, 0.1, 9 + i), (math.sin(a) * 0.16, hy - 0.1 + (1 - math.cos(a)) * 0.07 - 0.0, rh * 0.88 * math.cos(a * 0.55) + 0.01)) for i, a in enumerate(np.linspace(-1.0, 1.0, 5))])
    S.node('Mouth', 'Head', mesh=S.mesh(mouth, 'komur'))
    nose = xf(cone(0.075, 0.46, 14), (0, hy - 0.03, rh * 0.8), rx=math.pi / 2 + 0.1)
    S.node('Nose', 'Head', mesh=S.mesh(nose, 'havuc'))
    # şapka
    S.node('Hat', 'Head', t=(0, hy + rh * 0.78, 0), q=q_euler(-0.06, 0, 0.1))
    brim = cylinder(0.31, 0.31, 0.04, 28, 0.0); crown = cylinder(0.205, 0.185, 0.3, 28, 0.04); top = xf(sphere(0.185, 2, 0.0, 1, 0.12), (0, 0.34, 0))
    band = cylinder(0.212, 0.212, 0.06, 28, 0.045)
    S.node('HatBody', 'Hat', mesh=S.mesh(merge(brim, crown, top), 'sapka'))
    S.node('HatBand', 'Hat', mesh=S.mesh(band, 'sapka_bant'))
    # atkı
    scarf = torus(0.285 if not big else 0.29, 0.075, 30, 10)
    sc_c = np.zeros((len(scarf[0]), 3)); sc_c[:] = 1.0
    S.node('Scarf', 'Head', t=(0, hy - rh * 0.95, 0), mesh=S.mesh(xf(scarf, s=(1, 1, 1)), 'atki'))
    S.node('ScarfTail', 'Head', t=(0.2, hy - rh * 0.95 - 0.02, 0.2))
    tail = merge(xf(cylinder(0.085, 0.07, 0.5, 8), (0, -0.5, 0), s=(1, 1, 0.35)), xf(cylinder(0.07, 0.07, 0.12, 8), (0, -0.62, 0), s=(1, 1, 0.35)))
    S.node('ScarfTailMesh', 'ScarfTail', mesh=S.mesh(tail, 'atki'))
    # kollar: kalın kardan kollar + yumruk + dal parmaklar
    for side, sx in (('L', 1), ('R', -1)):
        S.node('Arm' + side, 'Torso', t=(sx * 0.4, ym - yTorso + 0.1, 0), q=q_euler(0, 0, sx * 0.55))
        # kol +Y yönünde değil -Y (aşağı) uzansın: aşağı bakan kapsül
        arm = xf(capsule(0.185, 0.15, 0.5), (0, 0, 0), rz=math.pi)
        arm = (arm[0] * np.array([1, 1, 1]) + np.array([0, 0.0, 0]), arm[1])
        mi = S.mesh(arm, 'kar'); S.meshes[mi]['C'] = snow_colors(S.meshes[mi]['V'] + np.array([0, 1.0, 0]), snow_base, seed + 20 + sx, snow_tint)
        S.node('ArmMesh' + side, 'Arm' + side, mesh=mi)
        fist = xf(sphere(0.235 if not big else 0.245, 2, 0.06, 30 + sx), (0, -0.8, 0))
        mi = S.mesh(fist, 'kar'); S.meshes[mi]['C'] = snow_colors(S.meshes[mi]['V'] + np.array([0, 0.5, 0]), snow_base, seed + 30 + sx, snow_tint)
        S.node('Fist' + side, 'Arm' + side, mesh=mi)
        twigs = merge(*[xf(cone(0.018, 0.22, 5), (math.sin(a) * 0.09, -0.86, 0.05 + math.cos(a) * 0.06), rx=math.pi + 0.0, rz=a * 0.5) for a in (-0.7, 0.0, 0.7)])
        S.node('Twigs' + side, 'Arm' + side, mesh=S.mesh(twigs, 'dal'))
    # buz kristalleri
    cr = []
    if kind == 'normal':
        spec = [((-0.18, ym - yTorso + 0.05, -rm * 0.9), 0.07, 0.3, -0.45, 0.0), ((0.2, ym - yTorso + 0.0, -rm * 0.9), 0.06, 0.26, -0.5, 0.3), ((0.0, ym - yTorso + 0.2, -rm * 0.92), 0.05, 0.24, -0.35, 0.0),
                ((-0.3, ym - yTorso + 0.3, 0.12), 0.055, 0.26, 0.15, 0.75), ((0.3, ym - yTorso + 0.3, 0.12), 0.055, 0.26, 0.15, -0.75), ((0.0, 0.62 - 0.52 + 0.0, rb * 0.85), 0.05, 0.2, 1.1, 0.0)]
    elif kind == 'buz':
        spec = [((-0.22, ym - yTorso + 0.1, -rm * 0.85), 0.1, 0.55, -0.6, -0.15), ((0.24, ym - yTorso + 0.05, -rm * 0.85), 0.09, 0.5, -0.65, 0.2), ((0.0, ym - yTorso + 0.28, -rm * 0.9), 0.1, 0.62, -0.45, 0.0),
                ((-0.42, ym - yTorso + 0.3, -0.1), 0.08, 0.4, 0.2, -0.9), ((0.42, ym - yTorso + 0.3, -0.1), 0.08, 0.4, 0.2, 0.9), ((0.0, 0.1, -rb * 0.8), 0.09, 0.4, -0.9, 0.0)]
    else:
        spec = [((-0.25, ym - yTorso + 0.15, -rm * 0.85), 0.12, 0.8, -0.55, -0.2), ((0.26, ym - yTorso + 0.1, -rm * 0.85), 0.11, 0.72, -0.6, 0.25), ((0.0, ym - yTorso + 0.34, -rm * 0.9), 0.13, 0.9, -0.4, 0.0),
                ((-0.5, ym - yTorso + 0.38, 0.0), 0.11, 0.7, 0.1, -1.0), ((0.5, ym - yTorso + 0.38, 0.0), 0.11, 0.7, 0.1, 1.0), ((-0.34, ym - yTorso + 0.5, 0.18), 0.08, 0.5, 0.4, -0.6),
                ((0.34, ym - yTorso + 0.5, 0.18), 0.08, 0.5, 0.4, 0.6), ((0.0, 0.1, -rb * 0.8), 0.11, 0.55, -0.9, 0.0)]
    for i, (pos, r, h, rx, rz) in enumerate(spec):
        cr.append(xf(prism_crystal(r, h, 6), pos, rx=rx, rz=rz))
    torso_cr = [c for c, sp in zip(cr, spec) if sp[0][1] > 0.0 or True]
    S.node('Crystals', 'Torso', mesh=S.mesh(merge(*torso_cr), 'buz', smooth=False))
    # buz gerçek taç (boss): şapkanın etrafında buz dikenleri
    if big:
        spikes = merge(*[xf(prism_crystal(0.05, 0.3, 5), (math.sin(a) * 0.27, 0.02, math.cos(a) * 0.27), rx=math.cos(a) * 0.5, rz=-math.sin(a) * 0.5) for a in np.linspace(0, 2 * math.pi, 9)[:-1]])
        S.node('HatSpikes', 'Hat', mesh=S.mesh(spikes, 'buz', smooth=False))
    # ölüm kırıkları: boşta görünmez (ölçek ~0); Death klibinde dağılır
    rng = np.random.RandomState(100 + seed)
    chunks = []
    for i in range(16):
        isice = i % 3 == 0
        r = rng.uniform(0.1, 0.2)
        if isice:
            m = xf(prism_crystal(r * 0.5, r * 2.6, 5), (0, 0, 0), rx=rng.uniform(-1, 1), rz=rng.uniform(-1, 1))
            mi = S.mesh(m, 'buz', smooth=False)
        else:
            m = sphere(r, 1, 0.12, i)
            mi = S.mesh(m, 'kar'); S.meshes[mi]['C'] = snow_colors(m[0], snow_base, i, snow_tint)
        start = np.array([rng.uniform(-0.35, 0.35), rng.uniform(0.3, 1.9), rng.uniform(-0.3, 0.3)])
        ang = rng.uniform(0, 2 * math.pi)
        vel = np.array([math.cos(ang) * rng.uniform(1.2, 2.8), rng.uniform(1.8, 3.6), math.sin(ang) * rng.uniform(1.2, 2.8)])
        name = f'Chunk{i}'
        S.node(name, 'Root', t=start, s=(0.001, 0.001, 0.001), mesh=mi)
        chunks.append((name, start, vel, rng.uniform(-6, 6, 3)))
    return S, chunks, dict(ym=ym, yTorso=yTorso, yb=yb, rb=rb, big=big)


# ---------------------------------------------------------------- animasyon
def ss(x):
    x = min(1.0, max(0.0, x)); return x * x * (3 - 2 * x)


def sample_clip(S, chunks, name, dur, fn, big=False):
    """fn(t, nd) nd: ad -> dict(t=(x,y,z), r=(x,y,z), s=(x,y,z)) göreli değişimler"""
    n = max(2, int(round(dur * FPS)) + 1)
    times = np.linspace(0, dur, n)
    rest = {nd['name']: nd for nd in S.nodes}
    tracks = {}
    for ti, t in enumerate(times):
        d = fn(t / dur if name in ('Idle', 'Walk') else t, t)
        for nm, v in d.items():
            tr = tracks.setdefault(nm, {'t': [], 'r': [], 's': []})
            nd = rest[nm]
            tt = nd['t'] + np.array(v.get('t', (0, 0, 0)), float)
            qq = q_mul(nd['q'], q_euler(*v.get('r', (0, 0, 0))))
            ssn = nd['s'] * np.array(v.get('s', (1, 1, 1)), float)
            tr['t'].append(tt); tr['r'].append(qq); tr['s'].append(ssn)
    return {'name': name, 'times': times.astype(np.float32), 'tracks': tracks}


def make_clips(S, chunks, info):
    big = info['big']
    sw = 2 * math.pi
    clips = []

    def idle(u, t):
        a = math.sin(u * sw); b = math.sin(u * sw + 1.1); c = math.sin(u * sw * 2 + 0.5)
        return {
            'Hip': {'s': (1 + 0.008 * a, 1 - 0.012 * a, 1 + 0.008 * a)},
            'Torso': {'r': (0.02 * b, 0.0, 0.03 * a), 't': (0, 0.006 * a, 0)},
            'Head': {'r': (0.03 * c, 0.14 * math.sin(u * sw), 0.025 * b)},
            'Hat': {'r': (0.02 * c, 0, 0.03 * a)},
            'ArmL': {'r': (0.04 * b, 0, 0.05 * a)}, 'ArmR': {'r': (0.04 * b, 0, -0.05 * a)},
            'ScarfTail': {'r': (0.12 * a + 0.08, 0, 0.05 * b)},
        }

    def walk(u, t):
        a = math.sin(u * sw); hop = abs(math.sin(u * sw))     # iki adım / döngü: ağır zıplayarak yürüme
        land = max(0.0, -math.cos(u * sw * 2))
        return {
            'Hip': {'t': (0.04 * a, 0.085 * hop, 0), 'r': (0.05, 0.0, 0.13 * a), 's': (1 + 0.05 * land, 1 - 0.07 * land, 1 + 0.05 * land)},
            'Torso': {'r': (0.1, -0.06 * a, -0.08 * a), 't': (0, 0.01 * hop, 0)},
            'Head': {'r': (-0.08, 0.1 * a, 0.05 * a)},
            'Hat': {'r': (0.03 * math.sin(u * sw * 2), 0, 0.05 * a)},
            'ArmL': {'r': (0.55 * a, 0, 0.12 * hop)}, 'ArmR': {'r': (-0.55 * a, 0, -0.12 * hop)},
            'ScarfTail': {'r': (-0.55 + 0.12 * math.sin(u * sw * 2), 0, 0.1 * a)},
        }

    def atk(t, tt):
        # 0-0.32 kollar havaya, 0.32-0.46 sert iniş, 0.46-0.66 bekleme, 0.66-0.9 toparlanma
        up = ss(tt / 0.32); down = ss((tt - 0.32) / 0.14); rec = ss((tt - 0.66) / 0.24)
        arm = -2.85 * up * (1 - down) + 0.35 * down * (1 - rec) - 0.0
        arm = -2.85 * (up if tt < 0.32 else 1) if tt < 0.32 else (-2.85 + (2.85 + 0.45) * down if tt < 0.66 else -2.85 + 2.85 + 0.45 - 0.45 * rec - 0.0)
        pitch = -0.38 * up * (1 - down) + 0.62 * down * (1 - rec)
        hipz = 0.22 * down * (1 - rec)
        squash = 0.12 * up * (1 - down) + 0.1 * down * (1 - rec)
        spread = 0.5 * (1 - up) + 0.08
        return {
            'Hip': {'t': (0, 0.05 * down * (1 - rec), hipz), 's': (1 + squash, 1 - squash * 1.2, 1 + squash)},
            'Torso': {'r': (pitch, 0, 0)},
            'Head': {'r': (0.2 * (down * (1 - rec)) - 0.15 * up * (1 - down), 0, 0)},
            'Hat': {'r': (0.15 * down * (1 - rec), 0, 0)},
            'ArmL': {'r': (arm, 0, 0.4 * spread)}, 'ArmR': {'r': (arm, 0, -0.4 * spread)},
            'ScarfTail': {'r': (0.4 * down * (1 - rec) - 0.4 * up, 0, 0)},
        }

    def hit(t, tt):
        k = math.exp(-tt * 6.0) ; w = math.sin(tt * 38) * k
        return {
            'Hip': {'t': (0, 0, -0.07 * k), 's': (1 + 0.1 * k, 1 - 0.12 * k, 1 + 0.1 * k), 'r': (0, 0, 0.08 * w)},
            'Torso': {'r': (-0.42 * k, 0, 0.12 * w)},
            'Head': {'r': (-0.28 * k, 0.2 * w, 0)},
            'Hat': {'r': (-0.2 * k, 0, 0.3 * w)},
            'ArmL': {'r': (0.3 * k, 0, 0.5 * k)}, 'ArmR': {'r': (0.3 * k, 0, -0.5 * k)},
            'ScarfTail': {'r': (0.7 * k, 0, 0)},
        }

    parts = {  # parça -> (hız vektörü, dönüş hızı)
        'Torso': ((0.0, 2.6, 0.5), (1.8, 0.3, 1.2)),
        'Head': ((0.7, 3.8, 1.1), (3.5, 2.0, 2.5)),
        'ArmL': ((2.4, 2.4, 0.4), (3.0, 0.5, 4.0)), 'ArmR': ((-2.4, 2.4, 0.4), (3.0, -0.5, -4.0)),
        'Hat': ((-0.6, 5.2, 0.6), (5.0, 1.0, 3.0)),
        'ScarfTail': ((1.1, 3.0, -0.8), (4.0, 0, 3.0)),
    }
    G = -9.0

    def death(t, tt):
        out = {}
        shake = 0.0 if tt > 0.22 else math.sin(tt * 80) * 0.05 * (1 - tt / 0.22)
        burst = ss((tt - 0.2) / 0.08)
        fade = ss((tt - 1.15) / 0.35)   # sonunda her şey küçülüp kaybolur
        sc = max(0.001, 1 - fade)
        sw0 = 1 + 0.12 * ss(tt / 0.2) * (1 - burst)
        out['Hip'] = {'t': (shake, -0.2 * ss((tt - 0.2) / 0.5), 0), 's': (sw0 * sc, (sw0 - 0.35 * ss((tt - 0.2) / 0.5)) * sc, sw0 * sc)}
        tb = max(0.0, tt - 0.2)
        for nm, (vel, spin) in parts.items():
            y = vel[1] * 0.8 * tb + 0.5 * G * tb * tb
            floor_y = -0.9 if nm in ('Torso',) else -1.4
            y = max(y, floor_y)
            out[nm] = {'t': (vel[0] * 0.62 * tb * burst, y * burst, vel[2] * 0.62 * tb * burst), 'r': (spin[0] * tb, spin[1] * tb, spin[2] * tb), 's': (1, 1, 1)}
        # kırıklar: patlama anında belirir, balistik uçar, yere düşünce yatar, sonunda küçülür
        for name_, start, vel, spin in chunks:
            pos = np.array([0.0, 0.0, 0.0])
            if tt > 0.2:
                pos = vel * np.array([0.62, 0.85, 0.62]) * tb + np.array([0, 0.5 * G * tb * tb, 0])
                pos[1] = max(pos[1], -(start[1] - 0.12))
            appear = ss((tt - 0.2) / 0.05)
            s = max(0.001, appear * (1 - fade))
            out[name_] = {'t': tuple(pos), 'r': tuple(spin * tb), 's': (s, s, s)}
        return out

    clips.append(sample_clip(S, chunks, 'Idle', 2.4, idle))
    clips.append(sample_clip(S, chunks, 'Walk', 1.1, walk))
    clips.append(sample_clip(S, chunks, 'Atk', 0.9, atk))
    clips.append(sample_clip(S, chunks, 'Hit', 0.5, hit))
    clips.append(sample_clip(S, chunks, 'Death', 1.6, death))
    return clips


# ---------------------------------------------------------------- glTF yazımı
def write_glb(path, S, clips):
    buf = bytearray(); views = []; accs = []

    def addv(a, typ, comp, target=None, mm=False):
        while len(buf) % 4: buf.append(0)
        a = np.ascontiguousarray(a); o = len(buf); buf.extend(a.tobytes())
        v = {'buffer': 0, 'byteOffset': o, 'byteLength': a.nbytes}
        if target: v['target'] = target
        views.append(v)
        ac = {'bufferView': len(views) - 1, 'componentType': comp, 'count': len(a), 'type': typ}
        if mm: ac['min'] = a.min(0).tolist(); ac['max'] = a.max(0).tolist()
        accs.append(ac); return len(accs) - 1

    mat_names = list(S.mats.keys())
    gmeshes = []
    for m in S.meshes:
        attrs = {'POSITION': addv(m['V'].astype(np.float32), 'VEC3', 5126, 34962, True), 'NORMAL': addv(m['N'].astype(np.float32), 'VEC3', 5126, 34962)}
        if m['C'] is not None: attrs['COLOR_0'] = addv(m['C'].astype(np.float32), 'VEC3', 5126, 34962)
        idx = addv(m['F'].astype(np.uint32).reshape(-1), 'SCALAR', 5125, 34963)
        gmeshes.append({'primitives': [{'attributes': attrs, 'indices': idx, 'material': mat_names.index(m['mat'])}]})
    # düğümler
    index = {nd['name']: i for i, nd in enumerate(S.nodes)}
    gnodes = []
    for nd in S.nodes:
        g = {'name': nd['name']}
        if np.any(nd['t'] != 0): g['translation'] = nd['t'].tolist()
        if not np.allclose(nd['q'], [0, 0, 0, 1]): g['rotation'] = nd['q'].tolist()
        if not np.allclose(nd['s'], 1): g['scale'] = nd['s'].tolist()
        if nd['mesh'] is not None: g['mesh'] = nd['mesh']
        gnodes.append(g)
    for nd in S.nodes:
        if nd['parent'] is not None: gnodes[index[nd['parent']]].setdefault('children', []).append(index[nd['name']])
    anims = []
    for c in clips:
        samplers = []; channels = []
        tin = addv(c['times'], 'SCALAR', 5126, None, True)
        for nm, tr in c['tracks'].items():
            for path_, key, typ in (('translation', 't', 'VEC3'), ('rotation', 'r', 'VEC4'), ('scale', 's', 'VEC3')):
                arr = np.array(tr[key], np.float32)
                if path_ == 'rotation':   # q ve -q aynı dönüş: kısa yol için ardışık işaretleri hizala
                    for i in range(1, len(arr)):
                        if np.dot(arr[i], arr[i - 1]) < 0: arr[i] = -arr[i]
                out = addv(arr, typ, 5126)
                samplers.append({'input': tin, 'output': out, 'interpolation': 'LINEAR'})
                channels.append({'sampler': len(samplers) - 1, 'target': {'node': index[nm], 'path': path_}})
        anims.append({'name': c['name'], 'samplers': samplers, 'channels': channels})
    g = {'asset': {'version': '2.0', 'generator': 'atabis snowmangen'}, 'scene': 0, 'scenes': [{'nodes': [index['Root']]}], 'nodes': gnodes, 'meshes': gmeshes,
         'materials': [S.mats[k] for k in mat_names], 'animations': anims, 'accessors': accs, 'bufferViews': views, 'buffers': [{'byteLength': len(buf)}]}
    js = json.dumps(g).encode(); js += b' ' * (-len(js) % 4)
    out = struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(buf)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(buf), 0x004E4942) + bytes(buf)
    open(path, 'wb').write(out)
    return len(out), sum(len(m['F']) for m in S.meshes)


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    for kind, fn in (('normal', 'kardan_adam'), ('buz', 'buz_kardan'), ('dev', 'dev_kardan')):
        S, chunks, info = build_snowman(kind)
        clips = make_clips(S, chunks, info)
        size, tris = write_glb(os.path.join(OUT, fn + '.glb'), S, clips)
        print(f'{fn}.glb  {size // 1024} KB  {tris} üçgen  klipler: {[c["name"] for c in clips]}')
