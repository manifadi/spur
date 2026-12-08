"""Vordergrund einer Szene aus dem Unterschied zwischen voller Szene und Hintergrund.

Wenn Apple Vision das Falsche freistellt (z. B. eine Pflanze statt der Kartons), ist der
Unterschied zwischen <ort>.png und <ort>-hinten.png verlässlicher: Gemini ändert beim
Entfernen nur den Vordergrund. Ergebnis: design-assets/raw/scenes/<ort>-vorne.png (RGBA),
das scene-assets.mjs dann statt der Vision-Maske nimmt.

Aufruf: python3 scripts/vorne-diff.py <ort> [schwelle=40] [ab_hoehe=0.4]
"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter

ort = sys.argv[1]
thr = float(sys.argv[2]) if len(sys.argv) > 2 else 40
top = float(sys.argv[3]) if len(sys.argv) > 3 else 0.4
d = Path(__file__).resolve().parent.parent / 'design-assets/raw/scenes'
full = Image.open(d / f'{ort}.png').convert('RGB')
back = Image.open(d / f'{ort}-hinten.png').convert('RGB').resize(full.size)
a, b = np.asarray(full, dtype=np.int16), np.asarray(back, dtype=np.int16)
diff = np.abs(a - b).sum(axis=2)
mask = (diff > thr).astype(np.uint8) * 255
mask[: int(full.height * top)] = 0  # Vordergrund liegt unten
# Lücken schließen: Ab der Oberkante des Vordergrunds ist jede Spalte bis unten deckend. Die
# volle Szene zeigt dort ohnehin Boden, so scheint nichts von der Figur durch.
h = mask.shape[0]
for x in range(mask.shape[1]):
    ys = np.flatnonzero(mask[:, x])
    if len(ys) and (mask[ys[0]:, x] > 0).mean() > 0.3:
        mask[ys[0]:, x] = 255
m = Image.fromarray(mask)
# Löcher schließen, Krümel weg, Kante weich.
m = m.filter(ImageFilter.MaxFilter(7)).filter(ImageFilter.MinFilter(7))
m = m.filter(ImageFilter.MinFilter(5)).filter(ImageFilter.MaxFilter(5))
m = m.filter(ImageFilter.GaussianBlur(1.2))
out = full.convert('RGBA')
out.putalpha(m)
out.save(d / f'{ort}-vorne.png')
print(f'{ort}-vorne.png: {(np.asarray(m) > 128).mean() * 100:.1f} % Vordergrund')
