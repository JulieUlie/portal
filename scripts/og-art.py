"""Cuts one picture per app for the share banner (og.html): the app itself, as little text as possible.
Run from the project root: py apps/portal/scripts/og-art.py <folder>   -> apps/portal/scripts/og-art/*.jpg
<folder> holds webcave-art.png and liefvosje-art.png, the banners without text:
node banners/render.mjs webcave-art <folder>/webcave-art.png (and the same for liefvosje-art)"""
import os, sys
from PIL import Image
IMG, SHOTS, ART, OUT = 'banners/assets/og-art-src/', 'banners/assets/shots/', sys.argv[1].rstrip('/') + '/', 'apps/portal/scripts/og-art/'
W, H = 684, 402  # three times the size on the banner
os.makedirs(OUT, exist_ok=True)
# app: (picture, left, top, width) of the part to show
CUTS = {
    'pruneybird': (IMG + 'pruneybird.jpg', 450, 40, 740),
    'goingrate': (IMG + 'goingrate-mechanics.jpg', 640, 40, 560),
    'job-scanner': (IMG + 'job-scanner.jpg', 622, 72, 560),
    'riddlestorm': (IMG + 'riddlestorm.jpg', 270, 0, 520),
    'applytrack': (IMG + 'applytrack-mechanics.jpg', 536, 56, 620),
    'presence-audit': (IMG + 'presence-audit.png', 570, 120, 630),
    'webcave': (ART + 'webcave-art.png', 210, 165, 785),
    'schatkaart': (IMG + 'schatkaart.png', 645, 200, 535),
    'liefvosje': (ART + 'liefvosje-art.png', 300, 106, 890),
    'maskountability': (IMG + 'maskountability.png', 605, 270, 560),
    'uptime-city': (SHOTS + 'uptime-city.png', 330, 180, 720),
}
for name, (src, x, y, w) in CUTS.items():
    im = Image.open(src).convert('RGB')
    h = round(w * H / W)
    assert x + w <= im.width and y + h <= im.height, (name, im.size, x + w, y + h)
    im.crop((x, y, x + w, y + h)).resize((W, H), Image.LANCZOS).save(OUT + name + '.jpg', quality=92)
# portfolio: only the drawing of the test setup, centred on its own background
rig = Image.open('banners/assets/pf-rig.png').convert('RGB')
art = rig.crop((30, 235, 805, 940))
art = art.resize((round(art.width * 0.92 * H / art.height), round(0.92 * H)), Image.LANCZOS)
card = Image.new('RGB', (W, H), rig.getpixel((12, 1040)))
card.paste(art, ((W - art.width) // 2 + 60, round(0.03 * H)))
card.save(OUT + 'portfolio.jpg', quality=92)
