"""Framed prints. The pictures come from tex.py."""
from props import *
mat('art_mount', 'f3f0e8', .45); mat('art_linen', 'e9e3d6', .8, normal='weave_n.png')
for _n in 'abcdefgh': mat(f'art_print_{_n}', '9a9488', .42, tex=f'art_{_n}.png')
mat('art_gallery', '9a9488', .42, tex='gallery.png')
def framed(m, w, h, pic, asp, fr='lib_oak_light', fw=.018, d=.026, mount=.06, x=0, y=0, uv=None, bottom=0.):
    """asp: picture width / height. mount: border of the mount in metres at the tightest side (0 = the picture fills the frame)."""
    with m.at(x, y, 0):
        b = .0018; m.add(frame(w, h, [(0, 0), (0, d - b), (b, d), (fw - b, d), (fw, d - b), (fw, .004)]), fr, smooth=30); iw, ih = w - 2 * fw, h - 2 * fw; aw, ah = iw - 2 * mount, ih - 2 * mount - bottom
        if mount: pw, ph = (ah * asp, ah) if ah * asp <= aw else (aw, aw / asp)
        else: pw, ph = iw, ih
        cy = h / 2 + bottom / 2; z = d - .009; q = quad(pw + .004, ph + .004)
        if uv: q.UV = [[(uv[0] + a * (uv[2] - uv[0]), uv[1] + c * (uv[3] - uv[1])) for a, c in q.UV[0]]]
        m.add(q, pic, at=(0, cy - ph / 2 - .002, z - .0016))
        if mount:
            o = [(-iw / 2 - .002, h / 2 - ih / 2 - .002), (iw / 2 + .002, h / 2 - ih / 2 - .002), (iw / 2 + .002, h / 2 + ih / 2 + .002), (-iw / 2 - .002, h / 2 + ih / 2 + .002)]; e = lambda g: [(-pw / 2 - g, cy - ph / 2 - g), (pw / 2 + g, cy - ph / 2 - g), (pw / 2 + g, cy + ph / 2 + g), (-pw / 2 - g, cy + ph / 2 + g)]
            V = [(*p, z) for p in o] + [(*p, z) for p in e(.0018)] + [(*p, z - .0018) for p in e(0)]; F = [(a + i, a + (i + 1) % 4, a + 4 + (i + 1) % 4, a + 4 + i) for a in (0, 4) for i in range(4)]; m.add(Part(V, F).uvbox(), 'art_mount', smooth=20)
        m.add(quad(w - .006, h - .006).rot(0, 180, 0), 'art_mount', at=(0, .003, .001))
ART = dict(cat='art')
def art(n, w, h, asp, tags, **k):
    @model(f'art_{n}', 'wall', 'art', '--tex 1024 --proxy 60', tags=['picture', *tags], mount=round(1.52 - h / 2, 2))
    def _(m): framed(m, w, h, f'art_print_{n}', asp, **k)
art('a', .50, .70, 740 / 1024, ['abstract', 'warm'], mount=.045)
art('b', .80, .60, 1024 / 768, ['mountain', 'black and white'], fr='lib_steel_black', fw=.012, d=.028, mount=.085)
art('c', .30, .40, .75, ['botanical', 'green'], fw=.014, mount=.03)
art('d', 1.0, .70, 1024 / 716, ['landscape', 'hills', 'blue'], fr='lib_oak_light', fw=.010, d=.036, mount=0)
art('e', .50, .60, .80, ['line', 'graphic'], fr='lib_steel_black', fw=.014, mount=.03)
art('f', .60, .80, .75, ['sun', 'graphic', 'warm'], fr='lib_walnut', fw=.020, d=.030, mount=.05)
art('g', .50, .50, 1., ['ink', 'circle'], fr='lib_brass', fw=.008, d=.022, mount=.05)
art('h', .50, .70, 700 / 1024, ['forest', 'black and white'], fr='lib_steel_black', fw=.016, mount=.055)
@model('art_gallery_150', 'wall', 'art', '--tex 1024 --proxy 160', tags=['picture', 'group'], mount=1.02)
def _(m):
    U = lambda c, r: (c / 3 + .002, (1 - r) / 2 + .002, (c + 1) / 3 - .002, (2 - r) / 2 - .002); A = 2 / 3; O, B, W = 'lib_oak_light', 'lib_steel_black', 'lib_walnut'
    for x, y, w, h, c, r, fr, fw, mo in ((-.575, .30, .35, .50, 1, 0, B, .014, .04), (-.605, .0, .29, .26, 2, 1, O, .014, .02), (-.18, .19, .38, .54, 2, 0, O, .016, .035), (.235, .42, .37, .48, 0, 1, B, .014, .04), (.215, .07, .33, .31, 1, 1, W, .014, .022), (.60, .24, .30, .42, 0, 0, O, .014, .03)): framed(m, w, h, 'art_gallery', A, fr, fw, .024, mo, x, y, U(c, r))
