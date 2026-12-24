"""Lamps. Bulbs are emit_bulb, cloth and paper shades emit_shade / emit_paper (dim), diffusers emit_panel; each lists its light in the sidecar."""
from props import *; from tables import OAK, WAL, BLK, PLY, leg
def bulb(m, x, y, z, r=.028, up=1, mt='emit_bulb', base=True):
    """LED globe bulb with its screw base; (x, y, z) is the centre of the globe, up = 1 when the base is above."""
    P = [(0, -r)] + [(r * cos(a), r * sin(a)) for a in np.linspace(-pi / 2, pi * .30, 9)[1:]] + [(r * .48, r * 1.25), (r * .46, r * 1.45)]; p = lathe(P, 16); m.add(p if up > 0 else p.rot(180, 0, 0), mt, at=(x, y, z), smooth=70)
    if base: q = lathe([(r * .46, r * 1.40), (r * .47, r * 2.1), (r * .3, r * 2.25), (0, r * 2.25)], 14); m.add(q if up > 0 else q.rot(180, 0, 0), 'lib_brass', at=(x, y, z))
def shade_cloth(m, r0, r1, h, y, at=(0, 0), mt='emit_shade', n=48):
    """Cloth drum: r0 at the bottom, r1 at the top; the texture runs over the height so that it glows around the bulb."""
    for rr, inner in ((0, 0), (.0015, 1)):
        p = grid(lambda u, v: ((r0 + (r1 - r0) * v - rr) * cos(tau * u), y + h * v, (r0 + (r1 - r0) * v - rr) * sin(tau * u)), n, 4, lambda u, v: (u, v), closed_u=True); m.add(p if inner else p.flip(), mt, at=(at[0], 0, at[1]), smooth=60)
    for r, yy in ((r0, y), (r1, y + h)): m.add(tube(arc_pts((at[0], yy, at[1]), r - .0008, 0, 360, n, 'xz')[:-1], .0022, 5, closed=True), 'lib_linen')
def cord(m, y0, y1, r=.0028, mt='lib_plastic_black', x=0, z=0): m.add(tube([(x, y0, z), (x, y1, z)], r, 6), mt)
def canopy(m, r=.05, h=.022, mt='lib_paint_satin@a'): m.add(lathe([(0, -h), (r * .5, -h), (r - .004, -h + .003), (r, -h + .008), (r, 0), (0, 0)], 32), mt)
@model('floor_lamp_a', 'floor', 'lighting', '--proxy 500', tags=['floor lamp', 'tripod', 'cloth shade'])
def _(m):
    hy = 1.10
    for i in range(3): a = rad(90 + 120 * i); leg(m, (.034 * cos(a), hy, .034 * sin(a)), (.255 * cos(a), .255 * sin(a)), .0145, .0095, OAK, 12)
    m.add(lathe([(0, hy - .045), (.050, hy - .045), (.053, hy - .042), (.053, hy + .002), (.050, hy + .005), (.012, hy + .006), (.010, hy + .02), (.0065, hy + .03), (.0065, hy + .20), (.017, hy + .205), (.017, hy + .245), (0, hy + .245)], 32), BLK); m.add(tube(arc_pts((0, .42, 0), .172, 0, 360, 40, 'xz')[:-1], .004, 6, closed=True), BLK)
    shade_cloth(m, .225, .190, .30, hy + .13); y = hy + .40
    for i in range(3): a = rad(30 + 120 * i); m.add(tube([(.012 * cos(a), y - .02, .012 * sin(a)), (.1925 * cos(a), y - .02, .1925 * sin(a))], .0018, 5), 'lib_brass')
    m.add(tube([(0, hy + .24, 0), (0, y + .004, 0)], .004, 6), 'lib_brass'); bulb(m, 0, hy + .29, 0, .030, -1); m.light((0, hy + .29, 0), 900)
