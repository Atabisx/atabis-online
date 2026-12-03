# Yılbaşı Şenliği müziği: "Jingle Bells" (1857, kamu malı), sıfırdan sentezlendi.
# Çalıştır: python3 tools/music/yilbasi.py  -> client/audio/music/yilbasi.mp3
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from compose import seq, save, arp, chords_pad
from synth import *
bpm = 150; b = 60 / bpm
A = ('E5:1 E5:1 E5:2 E5:1 E5:1 E5:2 E5:1 G5:1 C5:1.5 D5:0.5 E5:4 '
     'F5:1 F5:1 F5:1.5 F5:0.5 F5:1 E5:1 E5:1 E5:0.5 E5:0.5 E5:1 D5:1 D5:1 E5:1 D5:2 G5:2 ')
A2 = ('E5:1 E5:1 E5:2 E5:1 E5:1 E5:2 E5:1 G5:1 C5:1.5 D5:0.5 E5:4 '
      'F5:1 F5:1 F5:1.5 F5:0.5 F5:1 E5:1 E5:1 E5:0.5 E5:0.5 G5:1 G5:1 F5:1 D5:1 C5:4 ')
mel = A + A2                      # 16 ölçü
mx = Mix(32 * 4 * b)
ch = [('C3 G3 C4 E4'), ('C3 G3 C4 E4'), ('C3 G3 C4 E4'), ('C3 G3 C4 E4'), ('F3 C4 F4 A4'), ('C3 G3 C4 E4'), ('G3 D4 G4 B4'), ('G3 D4 G4 B4'),
      ('C3 G3 C4 E4'), ('C3 G3 C4 E4'), ('C3 G3 C4 E4'), ('C3 G3 C4 E4'), ('F3 C4 F4 A4'), ('C3 G3 C4 E4'), ('G3 D4 G4 B4'), ('C3 G3 C4 E4')]
ch = ch * 2
chords_pad(mx, bpm, [' '.join(c.split()[1:]) for c in ch], vol=0.16, cut=1400)
seq(mx, bpm, 0, ' '.join(f'{c.split()[0]}:2 {c.split()[0].replace("3","2") if False else c.split()[0]}:2' for c in ch), bass, vol=0.3, rev=0.15)
arp(mx, bpm, ch, [0, 1, 2, 3, 2, 1, 3, 2], vol=0.12, pan=-0.35, bright=0.5, oct_up=1, step=0.5)
seq(mx, bpm, 0, mel, bell, vol=0.55, pan=0.05, rev=0.35)                       # ilk tur: çan
seq(mx, bpm, 64, mel, flute, vol=0.4, pan=0.05, rev=0.35)                      # ikinci tur: flüt
seq(mx, bpm, 64, mel, bell, vol=0.25, pan=0.05, rev=0.35)
for k in range(32 * 4 * 2):                                                    # kızak çıngırakları
    mx.add(shaker(), k * 0.5 * b, 0.28 if k % 2 == 0 else 0.18, 0.3 if k % 4 else -0.3, 0.2)
save('yilbasi', mx.render(2.0) * 0.5)   # köy müziğiyle aynı gürlük
