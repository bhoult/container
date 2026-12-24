# _bathroom: one composed small bathroom to judge the models together (not shipped: the leading underscore keeps it out of the index).
# 2.24 m wide container room, 2.60 m along it, 2.45 high; only the back and the left wall, so the preview camera can look in.
from kit import *
import bath
REG = {}
def _bathroom():
    m = Model('_bathroom', 'test', 'floor', 'test', proxy=100); W, D, H = 2.60, 2.24, 2.45; x0, z0 = -W / 2, -D / 2
    m.add(bx(x0 - .05, -.05, z0 - .05, W / 2, 0, D / 2, 0), 'lib_floor_terrazzo'); m.add(bx(x0 - .05, 0, z0 - .05, W / 2, H, z0, 0), 'lib_tile_zellige@b'); m.add(bx(x0 - .05, 0, z0, x0, H, D / 2, 0), 'lib_tile_zellige@b')
    def put(n, x, y, z, yaw=0):
        s = bath.REG[n](); M = T(x, y, z) @ RY(yaw)
        for node, parts in s.nodes.items():
            for me, mat in parts: me.transform(M); m.nodes.setdefault('body', []).append((me, mat))
    put('shower_90x90', x0 + .45, 0, z0); put('toilet_wall', x0 + 1.31, 0, z0); put('vanity_90', x0 + 2.12, 0, z0); put('mirror_rect_90', x0 + 2.12, 1.12, z0); put('bath_mat', x0 + 1.95, 0, z0 + .85); put('towel_hooks', x0, .78, z0 + 1.30, 90); put('bath_stool', x0 + .30, 0, z0 + 1.98, 78); put('toilet_roll', x0 + .905 + .60, .60, z0 + .0) if False else None; put('toilet_brush', x0 + 1.0, 0, z0 + .24); put('bath_plant_shelf', x0 + 1.31, 1.10, z0); return m
MATS['lib_floor_terrazzo'] = ((.6, .58, .55), .3, 0); REG['_bathroom'] = _bathroom
