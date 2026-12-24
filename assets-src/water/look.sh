#!/usr/bin/env bash
# Pictures of the last near bake in one sheet: shots/m.png (left: shaded ground and water; right: speed, foam)
cd "$(dirname "$0")/../.."; python3 - "$@" <<'P'
import sys
from PIL import Image
c=[float(x) for x in sys.argv[1:5]] if len(sys.argv)>4 else [0,0,1,1]
a=[Image.open('assets-src/cache/world/'+n+'.pgm').convert('L') for n in ('near','near-speed','near-depth')]
a=[i.crop((int(c[0]*i.width),int(c[1]*i.height),int(c[2]*i.width),int(c[3]*i.height))) for i in a]
s=Image.new('L',(1500,1000)); s.paste(a[0].resize((1000,1000)),(0,0)); s.paste(a[1].resize((500,500)),(1000,0)); s.paste(a[2].resize((500,500)),(1000,500)); s.save('shots/m.png')
P
