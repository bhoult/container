#!/usr/bin/env python3
# sheet.py out.png cols cell_width in-*.png   -> one contact sheet
import sys, os; from PIL import Image, ImageDraw
out, cols, w, fs = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4:]; ims = [Image.open(f).convert('RGB') for f in fs]; h = max(int(i.height * w / i.width) for i in ims); rows = -(-len(ims) // cols); S = Image.new('RGB', (cols * w, rows * h), 'white'); d = ImageDraw.Draw(S)
for k, (f, i) in enumerate(zip(fs, ims)): x, y = k % cols * w, k // cols * h; S.paste(i.resize((w, int(i.height * w / i.width)), Image.LANCZOS), (x, y)); d.text((x + 5, y + 3), os.path.basename(f)[:-4].split('-', 1)[-1], fill='black')
S.save(out)
