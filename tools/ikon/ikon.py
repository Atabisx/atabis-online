# Beceri simgelerini üretir: client/img/beceri/<beceri>.webp (oyun) ve ayrı PNG'ler (128 ve 256).
# Önce: sunulan kökte /client, /three, /tools olmalı. Karakter portreleri: sona --portre. Kullanım: python3 tools/ikon/ikon.py http://127.0.0.1:8123 cikti_klasoru [beceri,beceri]
import sys, os, io, re, base64
from PIL import Image
from playwright.sync_api import sync_playwright
here = os.path.dirname(os.path.abspath(__file__)); kok, out = sys.argv[1:3]; PT = '--portre' in sys.argv; ks = next((x for x in sys.argv[3:] if x[0] != '-'), '')
ad = [(x, x) for x in re.findall(r"K\('(\w+)'", open(here + '/tarif.js').read())] if PT else re.findall(r"k: '(\w+)', ad: '(\w+)'", open(here + '/tarif.js').read()); os.makedirs(here + '/../../client/img/' + ('portre' if PT else 'beceri'), exist_ok=True)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-proxy-server']); g = b.new_page(viewport={'width': 1760, 'height': 1260})
    g.on('console', lambda m: None if 'ReadPixels' in m.text or '404' in m.text else print(m.text[:500])); g.on('pageerror', lambda e: print('ERR', str(e)[:500]))
    g.goto(kok + '/tools/ikon/ikon.html' + '?t=' + ('portre' if PT else '') + ('&k=' + ks if ks else '')); g.wait_for_function('window.done===1', timeout=int(os.environ.get("SURE", 560)) * 1000); d = g.evaluate('window.ikon'); b.close()
for i, (k, n) in enumerate(ad):
    if k not in d: continue
    if PT: Image.open(io.BytesIO(base64.b64decode(d[k][0].split(',')[1]))).convert('RGB').save(f'{here}/../../client/img/portre/{k}.webp', quality=88, method=6); continue
    for z, u in zip((256, 128), d[k]):
        x = Image.open(io.BytesIO(base64.b64decode(u.split(',')[1]))).convert('RGB'); os.makedirs(f'{out}/{z}x{z}', exist_ok=True); x.save(f'{out}/{z}x{z}/{i + 1:02d}_{n}_{z}.png', optimize=True)
        if z == 128: x.save(f'{here}/../../client/img/beceri/{k}.webp', quality=88, method=6)
print(len(d), 'simge yazıldı')
