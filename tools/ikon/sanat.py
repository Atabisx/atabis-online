# Savaş Sanatları simgeleri: çıktı klasörüne 512x512 PNG, oyuna client/img/beceri/<beceri>.webp (128).
# Kökte /client, /three, /tools sunulmalı: python3 tools/ikon/sanat.py http://127.0.0.1:8123 cikti_klasoru [k_dalga,k_ates]
import sys, os, io, base64
from PIL import Image
from playwright.sync_api import sync_playwright
kok, out = sys.argv[1:3]; ks = sys.argv[3] if len(sys.argv) > 3 else ''; here = os.path.dirname(os.path.abspath(__file__)); os.makedirs(out, exist_ok=True)
AD = {'k_dalga': '01_kizil_dalga', 'k_ates': '02_ates_seli', 'k_sutun': '03_cehennem_sutunlari', 'k_buz': '04_buz_kiyameti', 'k_zincir': '05_yildirim_zinciri', 'k_halka': '06_ruh_carki', 'k_sok': '07_yer_sarsan', 'k_gok': '08_goksel_yikim', 'k_ejder': '09_kizil_ejder', 'k_savur': '10_goge_savuran'}
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-proxy-server']); g = b.new_page()
    g.on('console', lambda m: None if 'ReadPixels' in m.text or '404' in m.text else print(m.text[:500]))
    g.goto(kok + '/tools/ikon/sanat.html' + ('?k=' + ks if ks else '')); g.wait_for_function('window.done===1', timeout=400000); d = g.evaluate('window.ikon'); b.close()
for k, u in d.items():
    x = Image.open(io.BytesIO(base64.b64decode(u.split(',')[1]))).convert('RGB'); x.save(f'{out}/{AD[k]}.png', optimize=True); x.resize((128, 128), Image.LANCZOS).save(f'{here}/../../client/img/beceri/{k}.webp', quality=90, method=6)
print(len(d), 'simge')
