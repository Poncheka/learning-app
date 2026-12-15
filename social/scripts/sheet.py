# Joins the peak frames into one contact sheet, five across, each numbered.
import sys, glob
from PIL import Image, ImageDraw
slug = sys.argv[1]; files = sorted(f for f in glob.glob(f'out/peaks/{slug}-*.jpg') if not f.endswith('-sheet.jpg')); cols = 5; w, h = 432, 768
rows = (len(files) + cols - 1) // cols
sheet = Image.new('RGB', (cols * (w + 12) + 12, rows * (h + 12) + 12), '#17191B')
for i, f in enumerate(files):
    im = Image.open(f).resize((w, h), Image.LANCZOS); x = 12 + (i % cols) * (w + 12); y = 12 + (i // cols) * (h + 12)
    sheet.paste(im, (x, y)); d = ImageDraw.Draw(sheet); d.rectangle([x, y, x + 44, y + 34], fill='#17191B'); d.text((x + 12, y + 10), str(i + 1), fill='#F7F7F4')
sheet.save(f'out/peaks/{slug}-sheet.jpg', quality=90); print(len(files), 'frames')
