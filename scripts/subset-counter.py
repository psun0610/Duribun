"""Run at the repo root with fonttools[woff] 4.69.1. See pairBooks/Gaegu-OFL.txt."""
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont

source = Path("src/features/v2/ui/pairBooks/Gaegu-Regular.ttf")
target = Path("src/app/fonts/counter.woff2")
chars = "0123456789,일%"
font = TTFont(source, recalcTimestamp=False)
options = subset.Options()
options.name_IDs = ["*"]
options.name_languages = ["*"]
subsetter = subset.Subsetter(options=options)
subsetter.populate(text=chars)
subsetter.subset(font)
for record in font["name"].names:
    if record.nameID in (1, 3, 4, 6, 16):
        record.string = record.toUnicode().replace("Gaegu", "DuriCounter").encode(record.getEncoding())
font.flavor = "woff2"
font.save(target)
assert set(TTFont(target).getBestCmap()) == set(map(ord, chars))
print(target, target.stat().st_size)
