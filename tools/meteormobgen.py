#!/usr/bin/env python3
"""Gökyüzünden Gelen Felaket etkinliği modelleri: kemiksiz (düğüm animasyonlu) GLB üretir.
Çıktılar client/models/mobs/: meteor_muhafiz.glb, meteor_savasci.glb, meteor_parazit.glb, meteor_lord.glb
Hepsinde Idle, Walk, Run, Atk, Hit, Death klipleri var; golemlerde (Muhafız, Savaşçı, Lord) ayrıca Roar vardır.
Siyah taş zırh (köşeli, lekeli), lav çatlakları (emissive), parlayan gözler; Lord'da göğüs çekirdeği ve yörüngede dönen kayalar.
Kullanım: python3 tools/meteormobgen.py"""
import math, os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import snowmangen as sg
from snowmangen import sphere, cone, cylinder, capsule, xf, merge, q_euler, vnoise, ss, Scene, sample_clip, write_glb

OUT = sg.OUT
LAVA = (1.0, 0.22, 0.04)


def rock_colors(V, seed, base=(0.075, 0.07, 0.075), var=0.05):
    n = vnoise(V, seed + 5, 4.0); m = vnoise(V, seed + 9, 11.0)
    k = 1.0 + var * 6 * n * 0.5 + var * 2 * m
    c = np.array(base)[None, :] * np.clip(k, 0.45, 2.2)[:, None]
    c[:, 0] += 0.012 * (0.5 + 0.5 * m)          # hafif sıcak kırmızı-kahve ton
    return np.clip(c, 0, 1)


def tube(pts, r, n=5):
    """noktalar boyunca ince boru (lav çatlağı)"""
    V = []; F = []
    pts = [np.array(p, float) for p in pts]
    for i, p in enumerate(pts):
        d = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]); d /= (np.linalg.norm(d) + 1e-9)
        a = np.cross(d, [0.3, 1.0, 0.2]); a /= (np.linalg.norm(a) + 1e-9); b = np.cross(d, a)
        rr = r * (1.0 - 0.35 * abs(i / max(1, len(pts) - 1) - 0.5))
        for k in range(n):
            t = k / n * 2 * math.pi; V.append(p + (a * math.cos(t) + b * math.sin(t)) * rr)
    for i in range(len(pts) - 1):
        for k in range(n):
            k2 = (k + 1) % n
            F += [(i * n + k, (i + 1) * n + k, (i + 1) * n + k2), (i * n + k, (i + 1) * n + k2, i * n + k2)]
    return np.array(V), np.array(F)


def cracks(center, radius, count, seed, sy=1.0, thick=0.018, steps=7, sx=1.0, sz=1.0, up=None):
    """küre yüzeyinde rastgele yürüyen lav çatlakları (yüzeyin hemen üstünde)"""
    rng = np.random.RandomState(seed); out = []
    for c in range(count):
        th = rng.uniform(0, 2 * math.pi); ph = math.acos(rng.uniform(-0.55, 0.95) if up is None else rng.uniform(*up))
        pts = []
        for s in range(steps):
            x = math.sin(ph) * math.cos(th); y = math.cos(ph); z = math.sin(ph) * math.sin(th)
            pts.append((center[0] + x * radius * sx * 1.012, center[1] + y * radius * sy * 1.012, center[2] + z * radius * sz * 1.012))
            th += rng.uniform(-0.55, 0.55); ph = min(max(ph + rng.uniform(-0.35, 0.42), 0.15), 2.8)
        out.append(tube(pts, thick))
    return merge(*out)


def rocklump(r, seed, center=(0, 0, 0), s=(1, 1, 1), lump=0.28, sub=2):
    m = sphere(r, sub, lump, seed, 1.0, (0, 0, 0))
    return xf(m, center, s=s)


def spike(r, h, t=(0, 0, 0), rx=0.0, rz=0.0, ry=0.0, n=6):
    return xf(cone(r, h, n), t, rx=rx, ry=ry, rz=rz)


# ---------------------------------------------------------------- golem
def build_golem(kind):
    """kind: 'muhafiz' | 'savasci' | 'lord'.  Model +Z'ye bakar, taban y=0."""
    S = Scene()
    seed = {'muhafiz': 11, 'savasci': 23, 'lord': 37}[kind]
    k = {'muhafiz': 1.0, 'savasci': 0.78, 'lord': 2.6}[kind]    # genel ölçek (Muhafız ≈3 m)
    lean = kind == 'savasci'
    S.mat('tas', (1, 1, 1), rough=0.93, metal=0.04)
    S.mat('lav', (0.9, 0.18, 0.03), rough=0.5, emissive=LAVA)
    S.mat('cekirdek', (1.0, 0.45, 0.1), rough=0.3, emissive=(1.0, 0.45, 0.12))
    S.mat('goz', (1.0, 0.7, 0.2), rough=0.3, emissive=(1.0, 0.62, 0.15))
    S.mat('kor', (0.15, 0.12, 0.12), rough=0.9)

    def rock(m, col_seed, base=(0.075, 0.07, 0.075)):
        mi = S.mesh(m, 'tas'); S.meshes[mi]['C'] = rock_colors(S.meshes[mi]['V'], col_seed, base); return mi

    def addrock(name, parent, m, cs, t=(0, 0, 0), base=(0.075, 0.07, 0.075)):
        S.node(name, parent, t=t, mesh=rock(m, cs, base))

    def addlava(name, parent, m, t=(0, 0, 0), mat='lav'):
        S.node(name, parent, t=t, mesh=S.mesh(m, mat, smooth=True))

    # ölçüler
    legL1, legL2 = 0.62 * k, 0.6 * k          # uyluk, baldır
    hipY = (legL1 + legL2) * (1.0 if not lean else 0.96) + 0.08 * k
    torsoY = hipY + 0.05 * k
    chestR = {'muhafiz': 0.62, 'savasci': 0.46, 'lord': 0.62}[kind] * k * (1.0 if kind != 'lord' else 1.0)
    shW = chestR * (1.28 if kind != 'savasci' else 1.1)
    armL1 = {'muhafiz': 0.8, 'savasci': 0.62, 'lord': 0.8}[kind] * k
    armL2 = {'muhafiz': 0.85, 'savasci': 0.7, 'lord': 0.85}[kind] * k

    S.node('Root')
    S.node('Hip', 'Root', t=(0, hipY, 0))
    addrock('Pelvis', 'Hip', rocklump(chestR * 0.62, seed + 1, (0, 0, 0), (1.15, 0.7, 0.85)), seed + 1)
    # gövde
    S.node('Torso', 'Hip', t=(0, 0.05 * k, 0))
    cy = chestR * 0.95                           # gövde merkezi (torso yerel)
    addrock('Chest', 'Torso', rocklump(chestR, seed + 2, (0, cy, 0), (1.18, 0.98, 0.84 if not lean else 0.78), 0.22, 3), seed + 2)
    # göğüs plakaları ve omuz kayaları
    plates = merge(*[rocklump(chestR * 0.34, seed + 20 + i, (x * chestR * 0.55, cy + y * chestR * 0.5, chestR * 0.62), (1.0, 0.75, 0.55), 0.35) for i, (x, y) in enumerate(((-1, 0.35), (1, 0.35), (-0.45, -0.4), (0.45, -0.4)))])
    addrock('Plates', 'Torso', plates, seed + 3, base=(0.06, 0.06, 0.065))
    backsp = merge(*[spike(chestR * 0.14, chestR * (0.55 + 0.2 * (i % 2)), (math.sin(i * 1.9) * chestR * 0.5, cy + chestR * (0.25 - 0.2 * (i // 2)), -chestR * 0.72), rx=-1.0 - 0.1 * i, ry=0, rz=math.sin(i * 1.9) * 0.4, n=5) for i in range(6)])
    addrock('BackSpikes', 'Torso', backsp, seed + 4, base=(0.05, 0.045, 0.05))
    addlava('ChestCracks', 'Torso', cracks((0, cy, 0), chestR, 15 if kind != 'lord' else 20, seed + 31, 0.98, thick=0.036 * k ** 0.6, steps=8, sx=1.18, sz=0.84 if not lean else 0.78))
    if kind == 'lord':
        # göğüste parlayan kırmızı çekirdek: yuvaya gömülü, ışık saçan kristal
        core_r = chestR * 0.42
        S.node('Core', 'Torso', t=(0, cy + chestR * 0.12, chestR * 0.62))
        S.node('CoreMesh', 'Core', mesh=S.mesh(sphere(core_r, 3, 0.1, seed + 8, 1.0, (0, 0, 0)), 'cekirdek'))
        ring = merge(*[spike(core_r * 0.18, core_r * 0.9, (math.cos(a) * core_r * 0.95, math.sin(a) * core_r * 0.95, 0.02), rz=a - math.pi / 2, n=5) for a in np.linspace(0, 2 * math.pi, 9)[:-1]])
        S.node('CoreRing', 'Core', mesh=rock(ring, seed + 12, (0.09, 0.07, 0.07)))
    else:
        S.node('Core', 'Torso', t=(0, cy + chestR * 0.1, chestR * 0.7))
        S.node('CoreMesh', 'Core', mesh=S.mesh(sphere(chestR * 0.16, 2, 0.1, seed + 8), 'cekirdek'))
    # baş
    hr = chestR * (0.44 if kind != 'lord' else 0.4)
    headY = cy + chestR * 0.95 + hr * 0.75
    S.node('Head', 'Torso', t=(0, headY, chestR * 0.1))
    addrock('HeadRock', 'Head', rocklump(hr, seed + 5, (0, 0, 0), (1.0, 0.92, 1.05), 0.22), seed + 5)
    horns = merge(*[spike(hr * 0.2, hr * (1.1 if kind != 'savasci' else 1.5), (sx * hr * 0.62, hr * 0.55, -hr * 0.1), rz=-sx * (0.55 if kind != 'savasci' else 0.25), rx=-0.3, n=6) for sx in (-1, 1)])
    if kind == 'lord':   # taç gibi dikenler
        horns = merge(horns, *[spike(hr * 0.12, hr * (0.9 + 0.35 * (i % 2)), (math.sin(a) * hr * 0.55, hr * 0.85, math.cos(a) * hr * 0.55 - hr * 0.15), rx=-math.cos(a) * 0.35, rz=math.sin(a) * 0.35, n=5) for i, a in enumerate(np.linspace(-1.4, 1.4, 5))])
    addrock('Horns', 'Head', horns, seed + 6, base=(0.05, 0.045, 0.05))
    eyes = merge(*[xf(sphere(hr * 0.15, 2, 0.05, 40 + sx), (sx * hr * 0.38, hr * 0.12, hr * 0.84), s=(1.4, 0.7, 0.5)) for sx in (-1, 1)])
    S.node('Eyes', 'Head', mesh=S.mesh(eyes, 'goz'))
    S.node('Jaw', 'Head', mesh=S.mesh(tube([(-hr * 0.4, -hr * 0.35, hr * 0.86), (-hr * 0.15, -hr * 0.45, hr * 0.92), (hr * 0.15, -hr * 0.45, hr * 0.92), (hr * 0.4, -hr * 0.35, hr * 0.86)], 0.022 * k ** 0.5), 'lav'))
    # kollar (omuz pivotu → ön kol pivotu)
    for side, sx in (('L', 1), ('R', -1)):
        S.node('Arm' + side, 'Torso', t=(sx * shW, cy + chestR * 0.62, 0), q=q_euler(0, 0, sx * 0.1))
        pr = chestR * (0.5 if kind != 'savasci' else 0.4)
        addrock('Shoulder' + side, 'Arm' + side, rocklump(pr, seed + 50 + sx, (sx * pr * 0.2, pr * 0.1, 0), (1.15, 0.85, 1.0), 0.32), seed + 50 + sx)
        if kind != 'savasci':
            ssp = merge(*[spike(pr * 0.14, pr * 0.9, (sx * pr * (0.3 + 0.28 * i), pr * 0.55, (i - 1) * pr * 0.25), rz=-sx * (0.5 + 0.18 * i), n=5) for i in range(3)])
            addrock('ShSpikes' + side, 'Arm' + side, ssp, seed + 60 + sx, base=(0.05, 0.045, 0.05))
        upper = xf(capsule(chestR * 0.3, chestR * 0.27, armL1 * 0.7), rx=math.pi)
        addrock('Upper' + side, 'Arm' + side, xf(upper, (0, 0, 0)), seed + 70 + sx)
        addlava('ArmCracks' + side, 'Arm' + side, cracks((0, -armL1 * 0.45, 0), chestR * 0.3, 4, seed + 80 + sx, sy=2.6, thick=0.03 * k ** 0.6, steps=6))
        S.node('Fore' + side, 'Arm' + side, t=(0, -armL1, 0))
        fr = chestR * (0.34 if kind != 'savasci' else 0.22)
        fore = merge(xf(capsule(chestR * 0.27, chestR * 0.3, armL2 * 0.6), rx=math.pi), rocklump(fr * 1.5, seed + 90 + sx, (0, -armL2 * 0.82, 0), (1.0, 0.95, 1.0), 0.3, 3))
        if kind == 'savasci':   # bilekten uzayan taş bıçak
            fore = merge(fore, spike(fr * 0.45, armL2 * 0.9, (0, -armL2 * 0.82, fr * 0.3), rx=math.pi / 2 - 0.15, n=4))
        addrock('ForeMesh' + side, 'Fore' + side, fore, seed + 91 + sx)
        addlava('ForeCracks' + side, 'Fore' + side, cracks((0, -armL2 * 0.82, 0), fr * 1.5, 4, seed + 95 + sx, thick=0.032 * k ** 0.6, steps=6))
    # bacaklar
    for side, sx in (('L', 1), ('R', -1)):
        S.node('Leg' + side, 'Hip', t=(sx * chestR * 0.5, -0.02 * k, 0))
        thigh = merge(xf(capsule(chestR * 0.3, chestR * 0.26, legL1 * 0.7), rx=math.pi), rocklump(chestR * 0.3, seed + 100 + sx, (0, -legL1, 0.02), (1.0, 0.8, 1.2)))
        addrock('Thigh' + side, 'Leg' + side, thigh, seed + 100 + sx)
        S.node('Shin' + side, 'Leg' + side, t=(0, -legL1, 0))
        shin = merge(xf(capsule(chestR * 0.24, chestR * 0.2, legL2 * 0.65), rx=math.pi), rocklump(chestR * 0.34, seed + 110 + sx, (0, -legL2 + chestR * 0.05, chestR * 0.2), (1.0, 0.45, 1.5), 0.2))
        addrock('ShinMesh' + side, 'Shin' + side, shin, seed + 110 + sx)
        addlava('LegCracks' + side, 'Leg' + side, cracks((0, -legL1 * 0.5, 0), chestR * 0.28, 3, seed + 120 + sx, sy=2.0, thick=0.03 * k ** 0.6, steps=6))
    # yörüngede dönen kayalar (yalnız Lord): enerji çemberi hissi
    if kind == 'lord':
        S.node('OrbitPivot', 'Root', t=(0, hipY + chestR * 1.2, 0))
        for i in range(6):
            a = i / 6 * 2 * math.pi
            S.node(f'Orbit{i}', 'OrbitPivot', t=(math.cos(a) * chestR * 2.05, math.sin(i * 1.7) * chestR * 0.6, math.sin(a) * chestR * 2.05))
            S.node(f'OrbitRock{i}', f'Orbit{i}', mesh=rock(merge(rocklump(chestR * 0.26, seed + 130 + i, (0, 0, 0), (1, 0.8, 1.1), 0.35), xf(sphere(chestR * 0.09, 1, 0.1, i), (chestR * 0.05, chestR * 0.1, chestR * 0.2))), seed + 130 + i))
    # ölüm kırıkları (gizli)
    chunks = []
    rng = np.random.RandomState(seed)
    for i in range(14):
        nm = f'Chunk{i}'; cr = chestR * rng.uniform(0.12, 0.26)
        S.node(nm, 'Root', t=(0, hipY + chestR, 0), s=(0.001, 0.001, 0.001))
        lav_chunk = (i % 3 == 0)
        mi = rock(rocklump(cr, seed + 200 + i, (0, 0, 0), (1, 0.8, 1.1), 0.4), seed + 200 + i) if not lav_chunk else S.mesh(rocklump(cr * 0.8, seed + 200 + i, (0, 0, 0), (1, 0.8, 1.1), 0.4), 'lav')
        S.nodes[-1]['mesh'] = mi
        a = rng.uniform(0, 2 * math.pi); sp = rng.uniform(0.7, 1.4)
        chunks.append((nm, (0, hipY + chestR, 0), np.array([math.cos(a) * sp * k ** 0.5 * 2.2, rng.uniform(2.4, 5.2) * k ** 0.5, math.sin(a) * sp * k ** 0.5 * 2.2]), rng.uniform(-6, 6, 3)))
    info = dict(kind=kind, k=k, lean=lean, hipY=hipY, chestR=chestR, legL1=legL1, armL1=armL1, chunks=chunks)
    return S, chunks, info


def golem_clips(S, chunks, info):
    kind = info['kind']; k = info['k']; lean = info['lean']
    sw = 2 * math.pi
    heavy = kind != 'savasci'
    big = kind == 'lord'
    amp = 1.0

    def idle(u, t):
        a = math.sin(u * sw); b = math.sin(u * sw + 1.2)
        d = {'Hip': {'t': (0, 0.012 * a * k, 0)}, 'Torso': {'r': (0.02 * a, 0.03 * b, 0.0)}, 'Head': {'r': (0.03 * b, 0.1 * math.sin(u * sw + 0.5), 0)},
             'ArmL': {'r': (0.05 * b, 0, 0.04 * a)}, 'ArmR': {'r': (-0.05 * b, 0, -0.04 * a)},
             'ForeL': {'r': (-0.1 + 0.04 * a, 0, 0)}, 'ForeR': {'r': (-0.1 - 0.04 * a, 0, 0)},
             'Core': {'s': (1 + 0.09 * a + 0.04, 1 + 0.09 * a + 0.04, 1 + 0.09 * a + 0.04)}}
        if big:
            d['OrbitPivot'] = {'r': (0, u * sw, 0)}
            for i in range(6): d[f'Orbit{i}'] = {'r': (u * sw * 2, 0, u * sw), 't': (0, 0.12 * math.sin(u * sw * 2 + i), 0)}
        return d

    def gait(u, t, sp):
        a = math.sin(u * sw); c = math.cos(u * sw)
        lift = lambda x: max(0.0, x)
        d = {'Hip': {'t': (0, -abs(a) * 0.07 * k * sp, 0), 'r': (0.05 * sp * (1 if lean else 0.4), 0.06 * a * sp, 0)},
             'Torso': {'r': (0.04 * sp + (0.12 if lean else 0), -0.12 * a * sp, 0.03 * c)},
             'Head': {'r': (-0.05 * sp, 0.1 * a * sp, 0)},
             'LegL': {'r': (0.62 * a * sp, 0, 0)}, 'LegR': {'r': (-0.62 * a * sp, 0, 0)},
             'ShinL': {'r': (0.15 + 0.7 * lift(-math.sin(u * sw + 0.9)) * sp, 0, 0)}, 'ShinR': {'r': (0.15 + 0.7 * lift(math.sin(u * sw + 0.9)) * sp, 0, 0)},
             'ArmL': {'r': (-0.5 * a * sp, 0, 0.06)}, 'ArmR': {'r': (0.5 * a * sp, 0, -0.06)},
             'ForeL': {'r': (-0.35 - 0.25 * a * sp, 0, 0)}, 'ForeR': {'r': (-0.35 + 0.25 * a * sp, 0, 0)},
             'Core': {'s': (1.08, 1.08, 1.08)}}
        if big:
            d['OrbitPivot'] = {'r': (0, u * sw * 1.5, 0)}
        return d

    def walk(u, t): return gait(u, t, 0.9 if heavy else 1.0)
    def run(u, t): return gait(u, t, 1.45)

    def atk(t, tt):
        # 0-0.38 kaldır, 0.39 civarı yere vur, sonra toparlan. tt: sn (süre 0.9)
        up = ss(tt / 0.38); hit = ss((tt - 0.34) / 0.07); rec = ss((tt - 0.5) / 0.4)
        p = up * (1 - hit); down = hit * (1 - rec)
        arm = -2.6 * p + 0.9 * down
        d = {'Hip': {'t': (0, -0.12 * k * down, 0.06 * k * down), 'r': (0.12 * down - 0.1 * p, 0, 0)},
             'Torso': {'r': (-0.35 * p + 0.45 * down, 0, 0)},
             'Head': {'r': (0.2 * p - 0.25 * down, 0, 0)},
             'ArmL': {'r': (arm, 0, 0.18 * p)}, 'ArmR': {'r': (arm, 0, -0.18 * p)},
             'ForeL': {'r': (-0.5 * p - 1.0 * down, 0, 0)}, 'ForeR': {'r': (-0.5 * p - 1.0 * down, 0, 0)},
             'LegL': {'r': (0.25 * down - 0.15 * p, 0, 0)}, 'LegR': {'r': (-0.1 * p + 0.35 * down, 0, 0)},
             'Core': {'s': (1 + 0.5 * hit * (1 - rec),) * 3}}
        if big:
            d['OrbitPivot'] = {'r': (0, tt * 5.0, 0)}
        return d

    def roar(t, tt):
        # 1.6 sn: geri yaslan, kollar iki yana açılır, çekirdek parlar (Kızıl Patlama / Göktaşı Yağmuru hazırlığı)
        a = ss(tt / 0.5); b = ss((tt - 1.1) / 0.5); p = a * (1 - b)
        pulse = 1 + 0.55 * p * (0.5 + 0.5 * math.sin(tt * 18))
        d = {'Torso': {'r': (-0.4 * p, 0, 0)}, 'Head': {'r': (-0.45 * p, 0, 0)},
             'ArmL': {'r': (-1.2 * p, 0, 1.1 * p)}, 'ArmR': {'r': (-1.2 * p, 0, -1.1 * p)},
             'ForeL': {'r': (-0.4 * p, 0, 0)}, 'ForeR': {'r': (-0.4 * p, 0, 0)},
             'Hip': {'t': (0, -0.06 * k * p, 0)}, 'Core': {'s': (pulse * (1 + 0.3 * p),) * 3}}
        if big:
            d['OrbitPivot'] = {'r': (0, tt * (2 + 6 * p), 0)}
        return d

    def hit(t, tt):
        a = math.sin(min(1, tt / 0.5) * math.pi)
        return {'Hip': {'t': (0, 0, -0.07 * k * a)}, 'Torso': {'r': (-0.22 * a, 0.08 * a, 0)}, 'Head': {'r': (-0.25 * a, 0, 0.1 * a)},
                'ArmL': {'r': (0.3 * a, 0, 0)}, 'ArmR': {'r': (0.3 * a, 0, 0)}, 'Core': {'s': (1 + 0.25 * a,) * 3}}

    parts = {'Torso': ((0.4, 2.0, 0.2), (-1.0, 0.4, 0.6)), 'Head': ((-0.6, 3.6, 0.5), (3.0, 1.0, 2.0)),
             'ArmL': ((2.2, 2.0, 0.4), (2.0, 0.3, 3.0)), 'ArmR': ((-2.2, 2.2, 0.3), (2.0, -0.3, -3.0)),
             'LegL': ((0.9, 1.0, 0.5), (-1.0, 0, 0.5)), 'LegR': ((-0.9, 1.2, -0.4), (-1.0, 0, -0.5))}
    G = -9.0
    dur = 1.8 if not big else 2.2

    def death(t, tt):
        out = {}
        shake = math.sin(tt * 90) * 0.045 * k * (1 - min(1, tt / 0.35)) if tt < 0.35 else 0.0
        crumble = ss((tt - 0.3) / 0.5)
        burst = ss((tt - 0.3) / 0.1)
        fade = ss((tt - (dur - 0.55)) / 0.5); sc = max(0.001, 1 - fade)
        out['Hip'] = {'t': (shake, -info['hipY'] * 0.55 * crumble, 0), 'r': (0.25 * crumble, 0, 0.1 * crumble), 's': (sc, sc, sc)}
        out['Core'] = {'s': (1 + 0.8 * ss(tt / 0.3) * (1 - burst),) * 3}
        tb = max(0.0, tt - 0.3)
        for nm, (vel, spin) in parts.items():
            y = vel[1] * 0.5 * k ** 0.5 * tb + 0.5 * G * tb * tb
            y = max(y, -info['hipY'] * 0.5)
            out[nm] = {'t': (vel[0] * 0.5 * k ** 0.5 * tb * burst, y * burst, vel[2] * 0.5 * k ** 0.5 * tb * burst), 'r': (spin[0] * tb * 0.6, spin[1] * tb * 0.6, spin[2] * tb * 0.6)}
        for nm in ('ForeL', 'ForeR', 'ShinL', 'ShinR'):
            out[nm] = {'r': (0.9 * crumble, 0, 0)}
        for name_, start, vel, spin in chunks:
            pos = np.array([0.0, 0.0, 0.0])
            if tt > 0.3:
                pos = vel * np.array([0.5, 0.8, 0.5]) * tb + np.array([0, 0.5 * G * k ** 0.4 * tb * tb, 0])
                pos[1] = max(pos[1], -(start[1] - 0.12))
            appear = ss((tt - 0.3) / 0.05); s = max(0.001, appear * (1 - fade))
            out[name_] = {'t': tuple(pos), 'r': tuple(spin * tb), 's': (s, s, s)}
        if big:
            out['OrbitPivot'] = {'r': (0, tt * 4, 0)}
            for i in range(6): out[f'Orbit{i}'] = {'s': (sc, sc, sc)}
        return out

    clips = [sample_clip(S, chunks, 'Idle', 2.6, idle), sample_clip(S, chunks, 'Walk', 1.3 if heavy else 1.0, walk), sample_clip(S, chunks, 'Run', 0.8 if not heavy else 1.0, run),
             sample_clip(S, chunks, 'Atk', 0.9, atk), sample_clip(S, chunks, 'Roar', 1.6, roar), sample_clip(S, chunks, 'Hit', 0.5, hit), sample_clip(S, chunks, 'Death', dur, death)]
    return clips


# ---------------------------------------------------------------- parazit
def build_parazit():
    S = Scene(); seed = 77
    S.mat('tas', (1, 1, 1), rough=0.9, metal=0.05)
    S.mat('lav', (0.9, 0.18, 0.03), rough=0.5, emissive=LAVA)
    S.mat('goz', (1.0, 0.8, 0.2), rough=0.3, emissive=(1.0, 0.7, 0.2))

    def rock(m, cs, base=(0.07, 0.065, 0.07)):
        mi = S.mesh(m, 'tas'); S.meshes[mi]['C'] = rock_colors(S.meshes[mi]['V'], cs, base); return mi
    S.node('Root'); S.node('Body', 'Root', t=(0, 0.3, 0))
    S.node('Shell', 'Body', mesh=rock(rocklump(0.3, seed, (0, 0.04, 0), (1.0, 0.7, 1.35), 0.3, 3), seed))
    S.node('ShellCracks', 'Body', mesh=S.mesh(cracks((0, 0.04, 0), 0.3, 6, seed + 3, sy=0.7, sz=1.35, thick=0.012, steps=6, up=(0.1, 0.95)), 'lav'))
    S.node('Head', 'Body', t=(0, 0.0, 0.36))
    S.node('HeadMesh', 'Head', mesh=rock(rocklump(0.17, seed + 1, (0, 0, 0.04), (1.0, 0.8, 1.1), 0.3), seed + 1))
    S.node('Eyes', 'Head', mesh=S.mesh(merge(*[xf(sphere(0.04, 2, 0.05, 9 + s), (s * 0.08, 0.04, 0.17), s=(1.3, 0.8, 0.6)) for s in (-1, 1)]), 'goz'))
    S.node('Fangs', 'Head', mesh=rock(merge(*[spike(0.03, 0.15, (s * 0.06, -0.06, 0.18), rx=math.pi / 2 + 0.2, n=4) for s in (-1, 1)]), seed + 4, (0.12, 0.1, 0.1)))
    S.node('Spikes', 'Body', mesh=rock(merge(*[spike(0.045, 0.28 - 0.03 * i, (0, 0.2 - 0.02 * i, -0.15 + i * 0.12), rx=-0.5, n=5) for i in range(5)]), seed + 5, (0.05, 0.045, 0.05)))
    legs = []
    for i, (z, sx) in enumerate([(0.22, 1), (0.22, -1), (0.0, 1), (0.0, -1), (-0.22, 1), (-0.22, -1)]):
        nm = f'Leg{i}'
        S.node(nm, 'Body', t=(sx * 0.22, -0.05, z), q=q_euler(0, 0, 0))
        S.node(nm + 'M', nm, mesh=rock(merge(xf(capsule(0.035, 0.025, 0.22), rz=-sx * 1.05, t=(sx * 0.0, 0, 0)), xf(capsule(0.025, 0.018, 0.2), rz=sx * 0.6, t=(sx * 0.18, -0.15, 0))), seed + 20 + i, (0.06, 0.06, 0.065)))
        legs.append((nm, sx, i))
    rng = np.random.RandomState(seed); chunks = []
    for i in range(7):
        nm = f'Chunk{i}'; S.node(nm, 'Root', t=(0, 0.3, 0), s=(0.001,) * 3)
        S.nodes[-1]['mesh'] = S.mesh(rocklump(rng.uniform(0.05, 0.1), seed + 40 + i, (0, 0, 0), (1, 0.8, 1), 0.4), 'lav' if i % 2 == 0 else 'tas')
        a = rng.uniform(0, 2 * math.pi)
        chunks.append((nm, (0, 0.3, 0), np.array([math.cos(a) * rng.uniform(1.2, 2.4), rng.uniform(1.8, 3.2), math.sin(a) * rng.uniform(1.2, 2.4)]), rng.uniform(-8, 8, 3)))
    return S, chunks, dict(legs=legs)


def parazit_clips(S, chunks, info):
    legs = info['legs']; sw = 2 * math.pi

    def legpose(u, sp, lift):
        d = {}
        for nm, sx, i in legs:
            ph = u * sw + (0 if i in (0, 3, 4) else math.pi)
            d[nm] = {'r': (0.5 * math.sin(ph) * sp, 0.25 * math.cos(ph) * sp * sx, 0.5 * max(0, math.sin(ph + 1.5)) * lift * sx)}
        return d

    def idle(u, t):
        a = math.sin(u * sw)
        d = legpose(u, 0.05, 0.02); d['Body'] = {'s': (1, 1 + 0.03 * a, 1), 't': (0, 0.006 * a, 0)}; d['Head'] = {'r': (0.05 * a, 0.12 * math.sin(u * sw + 1), 0)}
        return d

    def walk(u, t):
        d = legpose(u, 1.0, 1.0); d['Body'] = {'t': (0, 0.018 * abs(math.sin(u * sw * 2)), 0), 'r': (0, 0.07 * math.sin(u * sw), 0)}; return d

    def run(u, t):
        d = legpose(u, 1.6, 1.3); d['Body'] = {'t': (0, 0.03 * abs(math.sin(u * sw * 2)), 0), 'r': (-0.1, 0.1 * math.sin(u * sw), 0)}; return d

    def atk(t, tt):
        w = ss(tt / 0.25); l = ss((tt - 0.28) / 0.07) * (1 - ss((tt - 0.4) / 0.3))
        d = legpose(0.0, 0.1, 0.0)
        d['Body'] = {'t': (0, 0.05 * w + 0.08 * l, 0.5 * l - 0.14 * w), 'r': (-0.35 * w + 0.55 * l, 0, 0)}
        d['Head'] = {'r': (0.3 * w - 0.7 * l, 0, 0)}
        return d

    def hit(t, tt):
        a = math.sin(min(1, tt / 0.4) * math.pi)
        return {'Body': {'t': (0, 0, -0.15 * a), 'r': (-0.35 * a, 0.1 * a, 0)}}

    G = -9.0

    def death(t, tt):
        flip = ss(tt / 0.3); burst = ss((tt - 0.3) / 0.06); fade = ss((tt - 0.85) / 0.3); sc = max(0.001, 1 - fade * 0.999)
        out = {'Body': {'r': (0, 0, math.pi * flip), 't': (0, 0.12 * math.sin(flip * math.pi), 0), 's': (sc * (1 + 0.2 * (1 - burst)),) * 3}}
        for nm, sx, i in legs: out[nm] = {'r': (0.6 * flip, 0, 0.9 * flip * sx)}
        tb = max(0.0, tt - 0.3)
        for name_, start, vel, spin in chunks:
            pos = vel * np.array([0.45, 0.6, 0.45]) * tb + np.array([0, 0.5 * G * tb * tb, 0]) if tt > 0.3 else np.zeros(3)
            if tt > 0.3: pos[1] = max(pos[1], -0.2)
            appear = ss((tt - 0.3) / 0.05); s = max(0.001, appear * (1 - fade))
            out[name_] = {'t': tuple(pos), 'r': tuple(spin * tb), 's': (s, s, s)}
        return out

    return [sample_clip(S, chunks, 'Idle', 1.6, idle), sample_clip(S, chunks, 'Walk', 0.6, walk), sample_clip(S, chunks, 'Run', 0.4, run),
            sample_clip(S, chunks, 'Atk', 0.8, atk), sample_clip(S, chunks, 'Hit', 0.4, hit), sample_clip(S, chunks, 'Death', 1.3, death)]


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    for kind, fn in (('muhafiz', 'meteor_muhafiz'), ('savasci', 'meteor_savasci'), ('lord', 'meteor_lord')):
        S, chunks, info = build_golem(kind)
        clips = golem_clips(S, chunks, info)
        size, tris = write_glb(os.path.join(OUT, fn + '.glb'), S, clips)
        print(f'{fn}.glb  {size // 1024} KB  {tris} üçgen  {[c["name"] for c in clips]}')
    S, chunks, info = build_parazit()
    size, tris = write_glb(os.path.join(OUT, 'meteor_parazit.glb'), S, parazit_clips(S, chunks, info))
    print(f'meteor_parazit.glb  {size // 1024} KB  {tris} üçgen')
