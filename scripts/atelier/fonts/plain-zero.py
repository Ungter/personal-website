"""Smythe draws its zero with a slash that reads as a theta. This swaps in a
narrowed O and renames the family, as the Open Font License asks of changes.

    python scripts/atelier/fonts/plain-zero.py
"""
from pathlib import Path

from fontTools.pens.transformPen import TransformPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont

here = Path(__file__).parent
root = here.parents[2]
font = TTFont(here / "Smythe-Regular.ttf")
glyphs = font.getGlyphSet()
names = font.getBestCmap()
zero, letter = names[ord("0")], names[ord("O")]
squeeze = 0.7

pen = TTGlyphPen(glyphs)
glyphs[letter].draw(TransformPen(pen, (squeeze, 0, 0, 1, 0, 0)))
font["glyf"][zero] = pen.glyph()
width, bearing = font["hmtx"][letter]
font["hmtx"][zero] = (round(width * squeeze), round(bearing * squeeze))

for record in font["name"].names:
    if record.nameID in (1, 3, 4, 6, 16):
        record.string = "ShaDisplay" if record.nameID == 6 else "Sha Display"

font.save(here / "ShaDisplay-Regular.ttf")
font.flavor = "woff2"
(root / "app" / "fonts").mkdir(parents=True, exist_ok=True)
font.save(root / "app" / "fonts" / "ShaDisplay-Regular.woff2")
print("ok", zero, letter)
