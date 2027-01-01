# Kenarları uyuşmayan üstten resmi dikişsiz yapar: karşılıklı kenar şeritleri üst üste bindirilir, en az fark eden kıvrımlı hattan kesilir (a/r/h/n aynı hattan).
# Kullanım: python3 tools/zemin/dikis.py <girdi öneki> <çıktı öneki> [şerit=0.18]
import sys, numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
pre, out = sys.argv[1:3]; K = float(sys.argv[3]) if len(sys.argv) > 3 else .18
T = np.concatenate([np.asarray(Image.open(f'{pre}{k}.png').convert('RGB')).astype(np.float32) for k in 'arhn'], -1)
def wrap(T):   # x yönünde: sağ şerit sol şeride dikilir
    S = T.shape[1]; w = int(S * K); L, R = T[:, :w], T[:, S - w:]
    e = gaussian_filter(((L[..., :3] - R[..., :3]) ** 2).sum(-1) + .3 * ((L[..., 9:] - R[..., 9:]) ** 2).sum(-1), 2); c = e.copy()
    for y in range(1, len(c)):
        p = np.pad(c[y - 1], 1, constant_values=1e18); c[y] += np.minimum(np.minimum(p[:-2], p[1:-1]), p[2:])
    x = np.zeros(len(c), int); x[-1] = c[-1].argmin()
    for y in range(len(c) - 2, -1, -1): a = max(0, x[y + 1] - 1); x[y] = a + c[y, a:x[y + 1] + 2].argmin()
    m = (np.arange(w)[None] >= x[:, None]).astype(np.float32); m = np.clip(gaussian_filter(m, 3), 0, 1)[..., None]
    o = T[:, :S - w].copy(); o[:, :w] = R * (1 - m) + L * m; return o
T = wrap(T); T = wrap(T.transpose(1, 0, 2)).transpose(1, 0, 2); print(T.shape)
for i, k in enumerate('arhn'): Image.fromarray(T[..., i * 3:i * 3 + 3].clip(0, 255).astype(np.uint8)).resize((2048, 2048), Image.LANCZOS).save(f'{out}{k}.png')
