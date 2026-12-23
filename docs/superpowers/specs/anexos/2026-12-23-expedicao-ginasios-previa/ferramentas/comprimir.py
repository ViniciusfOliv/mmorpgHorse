"""Recomprime as folhas exportadas (mapa e cena) em PNG de paleta. Rodar depois do exportar-assets.mjs, na pasta da prévia."""
import glob, os
from PIL import Image
antes = depois = 0
for f in glob.glob('assets/mapa/*.png') + glob.glob('assets/cena/*.png'):
    antes += os.path.getsize(f)
    Image.open(f).convert('RGB').quantize(256, dither=0).save(f, optimize=True)
    depois += os.path.getsize(f)
print(antes // 1024, 'KB ->', depois // 1024, 'KB')
