"""Subset the two brand fonts to the glyphs the site uses and trim variable axes.

Run: python3 scripts/subset-fonts.py
Output: public/fonts/*.woff2 (committed; rerun only when fonts or charset change).
"""
import io
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
from fontTools import subset

FS = "node_modules/@fontsource-variable"
# Basic Latin + punctuation used in US construction copy (quotes, dashes, inch/foot marks, ×, °, ø, →).
UNICODES = list(range(0x20, 0x7F)) + [
    0xA0, 0xA9, 0xAE, 0xB0, 0xB7, 0xD7, 0xF8, 0xD8, 0x2013, 0x2014, 0x2018, 0x2019,
    0x201C, 0x201D, 0x2022, 0x2026, 0x2032, 0x2033, 0x2122, 0x2190, 0x2192, 0x2193, 0x2191,
    0x2264, 0x2265, 0x00BD, 0x00BC, 0x00BE, 0x2044,
]

def build(src, dst, axes):
    font = TTFont(src, lazy=False)
    if axes:
        font = instancer.instantiateVariableFont(font, axes)
    opts = subset.Options()
    opts.flavor = "woff2"
    opts.layout_features = ["kern", "liga", "tnum", "case"]
    opts.name_IDs = ["*"]
    opts.notdef_outline = True
    opts.hinting = False
    sub = subset.Subsetter(opts)
    cmap = font.getBestCmap()
    sub.populate(unicodes=[u for u in UNICODES if u in cmap])
    sub.subset(font)
    font.flavor = "woff2"
    font.save(dst)
    import os
    print(dst, os.path.getsize(dst), "bytes")

build(f"{FS}/archivo/files/archivo-latin-wdth-normal.woff2", "public/fonts/archivo-var.woff2",
      {"wght": (400, 720), "wdth": (100, 125)})
build(f"{FS}/jetbrains-mono/files/jetbrains-mono-latin-wght-normal.woff2", "public/fonts/jetbrains-mono-500.woff2",
      {"wght": 500})
