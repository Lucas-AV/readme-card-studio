"""Turn variable fonts into small static TTFs (Latin) for the browser.

Usage: python tools/build_fonts.py <folder with the variable .ttf files>
Needs: pip install fonttools
"""
import sys
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

FAMILIES = {
    "Fraunces": dict(opsz=72, SOFT=0, WONK=0), "Inter": dict(opsz=14),
    "SpaceGrotesk": {}, "JetBrainsMono": {}, "Sora": {},
    "Outfit": {}, "BricolageGrotesque": dict(opsz=48, wdth=100), "Caveat": {},
}
UNICODES = [*range(0x20, 0x7F), *range(0xA0, 0x180), *range(0x2010, 0x2027), 0x2030, 0x2039, 0x203A, 0x20AC, 0x2122,
            *range(0x2190, 0x219A), 0x2212, 0x2248, 0x2260, 0x2264, 0x2265, 0x2605, 0x2713]

src, out = Path(sys.argv[1]), Path(__file__).resolve().parent.parent / "fonts"
for family, axes in FAMILIES.items():
    for weight in (400, 500, 700):
        font = instancer.instantiateVariableFont(TTFont(src / f"{family}.ttf"), dict(axes, wght=weight))
        # only kerning: the page lays out glyph by glyph and does not read GSUB
        sub = subset.Subsetter(subset.Options(layout_features=["kern"], hinting=False))
        sub.populate(unicodes=UNICODES)
        sub.subset(font)
        path = out / f"{family}-{weight}.ttf"
        font.save(path)
        print(path.name, path.stat().st_size)
