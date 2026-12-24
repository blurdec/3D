"""Turn the finished photos into the small files the app uses: v/bin/python art/webp.py out/ src/ui/animals/"""
import sys
from pathlib import Path
from PIL import Image
for f in Path(sys.argv[1]).glob('*-photo.png'): Image.open(f).save(Path(sys.argv[2]) / f'{f.stem[:-6]}.webp', quality=84, method=6)
