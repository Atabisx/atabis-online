# Meshy zemin karosunu (Crimson Ruins) oyun zemini dokusuna çevirir: ust.html'in üstten çektiği a/r/h/n resimleri -> renk + (normal xy, pürüz) dokusu.
# Kullanım: python3 tools/zemin/zemin.py <resimlerin öneki> <çıktı klasörü/ad> [parlaklık=1.7] [harç rengi r,g,b ya da -: taşların arası boşsa doldurulur] [duz: dikis.py'den geçmiş, kenarı yumuşatma]
import sys, numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
pre, out = sys.argv[1:3]; GAIN = float(sys.argv[3]) if len(sys.argv) > 3 else 1.7; MORTAR = np.array([float(v) for v in sys.argv[4].split(',')]) if len(sys.argv) > 4 and sys.argv[4] != '-' else None; DUZ = 'duz' in sys.argv[5:]
L = lambda k: np.asarray(Image.open(f'{pre}{k}.png').convert('RGB')).astype(np.float32) / 255
a, r, h, n = L('a'), L('r'), L('h')[..., 0], L('n')
# derz ve çukurlar biraz koyu (kabartmadan gelen gölge)
cav = np.clip(1 - 9 * np.clip(gaussian_filter(h, 14) - h, 0, .06), .5, 1)
lin = a ** 2.2 * GAIN * cav[..., None]
if MORTAR is not None:   # taşlar ayrı ayrı: arası boş kalan yere harç
    bos = np.clip(gaussian_filter((h < .01).astype(np.float32), 1.5) * 1.3, 0, 1)[..., None]; rs = np.random.default_rng(3); nz = gaussian_filter(rs.random(h.shape).astype(np.float32), 2); nz = .75 + .5 * (nz - nz.min()) / np.ptp(nz)
    lin = lin * (1 - bos) + MORTAR * nz[..., None] * bos; r = r * (1 - bos) + .92 * bos; n = n * (1 - bos) + np.array([.5, .5, 1]) * bos
nx, ny = n[..., 0] * 2 - 1, n[..., 1] * 2 - 1
# kenarlar: her yöne dönebilsin diye derz rengine ve düz kabartmaya yumuşar
S = a.shape[0]; i = np.arange(S); e = np.minimum(i, S - 1 - i); d = np.minimum(e[:, None], e[None, :]) / S
w = np.clip(1 - d / .006, 0, 1)[..., None] * (not DUZ)
lin = lin * (1 - w) + (np.array([.02, .012, .008]) if MORTAR is None else MORTAR) * w
nx, ny = nx * (1 - w[..., 0]), ny * (1 - w[..., 0])
c = Image.fromarray((np.clip(lin, 0, 1) ** (1 / 2.2) * 255).astype(np.uint8))
m = Image.fromarray((np.clip(np.stack([nx * .5 + .5, ny * .5 + .5, r[..., 1]], -1), 0, 1) * 255).astype(np.uint8))
c.save(out + '.webp', quality=82, method=6); c.resize((1024, 1024), Image.LANCZOS).save(out + '_k.webp', quality=82, method=6)
m.resize((1024, 1024), Image.LANCZOS).save(out + '_n.jpg', quality=90, subsampling=0); print(np.mean(lin, (0, 1)), r[..., 1].mean())
