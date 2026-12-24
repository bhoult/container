# Cabinet parts shared by every kitchen module. One table of heights and depths, so neighbours always line up.
from kit import *
KICK, KICK_Z = .100, .545          # toe kick height, and how far forward its board stands
CARC, FRONT = .578, .600           # carcass front, face of doors
TOP, UND, TOPZ = .910, .885, .620  # worktop top, underside, front edge
F0, F1, GAP = .103, .8815, .003    # fronts from, to, reveal
WALL_D, TALL = .340, 2.200         # wall unit depth, tall unit height (1.40 + 0.80 = 2.20: wall units line up with tall ones)
P, T_, H = 'lib_paint_satin@a', 'lib_quartz_white@b', 'metal_satin@c'
OAK, STEEL, BLACK = 'lib_oak_light', 'lib_steel_brushed', 'lib_plastic_black'
IMG.update({'hob_60': dict(img='hob60.png', rough=.05), 'hob_30': dict(img='hob30.png', rough=.05), 'oven_face': dict(img='oven.png', emit='oven_e.png', rough=.07), 'micro_face': dict(img='micro.png', emit='micro_e.png', rough=.07), 'machine_panel': dict(img='panels.png', emit='panels_e.png', rough=.3), 'machine_labels': dict(img='machine_labels.png', emit='machine_labels_e.png', rough=.4), 'drum': dict(img='drum.png', rough=.45, metal=.4)})

class Kit(Model):
    def __init__(s, name, wood=False): super().__init__(name); s.wood = wood; s.fm = OAK if wood else P; s.fo = 0
    # ---- fronts and handles
    def front(s, x0, x1, y0, y1, z=FRONT, t=.020, slab=None, grain='y', off=None):
        """One door or drawer front between x0..x1, y0..y1 (cell edges; the reveal is taken off here). Painted ones are slim shaker, oak ones plain slabs."""
        g = GAP / 2; x0 += g; x1 -= g; y0 += g; y1 -= g
        if off is None: s.fo += 1; off = (.37 * s.fo, .23 * s.fo + .05)
        if slab if slab is not None else s.wood: return s.box(s.fm, (x0, x1), (y0, y1), (z - t, z), r=.0012, grain=grain, off=off)
        w, d, b = .034, .006, .0012; R = lambda i, zz: [(x0 + i, y0 + i, zz), (x1 - i, y0 + i, zz), (x1 - i, y1 - i, zz), (x0 + i, y1 - i, zz)]
        return s.loft(s.fm, [R(0, z - t), R(0, z - b), R(b, z), R(w, z), R(w + .0008, z - .0008), R(w + .0026, z - d), R(w + .0040, z - d - .0006)], smooth=60, uv='box', grain=grain, off=off)
    def pull(s, x, y, ln=.18, vert=False, z=FRONT):
        """Slim bar on two posts, centred at (x, y)."""
        e = A(0, 1, 0) if vert else A(1, 0, 0); c = A(x, y, z + .028); s.rod(H, c - e * ln / 2, c + e * ln / 2, .0048, 10)
        for k in (-1, 1): p = A(x, y, z) + e * k * (ln / 2 - .022); s.tube(H, [p, p + A(0, 0, .028)], .0038, 8, caps=False)
    def lip(s, x, y, ln=.16, z=FRONT, up=True):
        """Edge pull: a thin folded plate hooked over the edge of a slab front at height y."""
        q = 1 if up else -1; ys = sorted((y - q * .0002, y + q * .0014)); s.box(H, (x - ln / 2, x + ln / 2), ys, (z - .014, z + .016), r=.0005); ys = sorted((y + q * .0014, y - q * .011)); s.box(H, (x - ln / 2, x + ln / 2), ys, (z + .0145, z + .0163), r=.0005)
    def grip(s, x, y_top, w, z=FRONT, ln=None):  # handle of a drawer or a flap
        ln = ln or min(.20, w * .5)
        s.lip(x, y_top - GAP / 2, ln, z) if s.wood else s.pull(x, y_top - .040, ln, z=z)
    def door(s, x0, x1, y0, y1, side, at='top', z=FRONT):
        """Hinged door; side = which edge carries the handle ('l' or 'r'); at = 'top' for base units, 'bottom' for wall units, 'mid' for tall ones."""
        s.front(x0, x1, y0, y1, z); hx = x0 + .036 if side == 'l' else x1 - .036
        if s.wood:
            if at == 'mid':  # slim vertical edge plate
                xe = x0 + GAP / 2 if side == 'l' else x1 - GAP / 2; k = 1 if side == 'l' else -1; yc = 1.05; s.box(H, sorted((xe - k * .0012, xe + k * .0004)), (yc - .10, yc + .10), (z - .014, z + .016), r=.0005); s.box(H, sorted((xe - k * .0012, xe + k * .011)), (yc - .10, yc + .10), (z + .0145, z + .0163), r=.0005)
            else: hx = x0 + .075 if side == 'l' else x1 - .075; s.lip(hx, y1 - GAP / 2 if at == 'top' else y0 + GAP / 2, .10, z, up=at == 'top')
        else: s.pull(hx, {'top': y1 - .13, 'bottom': y0 + .13, 'mid': 1.05}[at], .18, True, z)
    def drawers(s, x0, x1, hs=(.145, None, None), y0=F0, y1=F1):
        """Stack of drawer fronts from the top; None shares what is left. The grain runs through the stack."""
        free = (y1 - y0 - sum(h for h in hs if h)) / max(1, sum(h is None for h in hs)); y = y1; s.fo += 1; o = (.37 * s.fo, .23 * s.fo)
        for h in hs: h = h or free; s.front(x0, x1, y - h, y, off=o); s.grip((x0 + x1) / 2, y, x1 - x0); y -= h
    # ---- bodies
    def body(s, x0, x1, y0=KICK, y1=UND, z1=CARC, kick=True, mat=None, lid=False):
        """Closed carcass with a dark front plane, so the reveals read as gaps, and its toe kick."""
        s.box(mat or s.fm, (x0, x1), (y0, y1), (0, z1), r=0, grain='y', skip='+z' if lid else '+z+y'); s.card(BLACK, (x0, x1), (y0, y1), z1)
        if kick: s.box(BLACK if s.wood else s.fm, (x0, x1), (0, KICK), (0, KICK_Z), r=0, skip='-y+y')
    def top(s, x0, x1, holes=(), ends='', z1=TOPZ, mat=T_):
        """Worktop: only the front edge is eased, so that neighbours meet without a line. ends: 'l', 'r' for eased free ends. holes: outlines cut for sinks."""
        r = .0025; n = 3; a0 = x0; a1 = x1; zb = z1 - .02
        arc = [(zb, UND), (z1 - r, UND)] + [(z1 - r + r * math.sin(t), UND + r - r * math.cos(t)) for t in np.linspace(0, pi / 2, n + 1)[1:]] + [(z1 - r + r * math.cos(t), TOP - r + r * math.sin(t)) for t in np.linspace(0, pi / 2, n + 1)] + [(zb, TOP)]
        eL, eR = 'l' in ends, 'r' in ends; prof = np.array(arc)
        ring = lambda x, i=0.: [(x, min(max(y, UND + i), TOP - i), z - (i if z > zb else 0)) for z, y in arc] + [(x, TOP - i, 0), (x, UND + i, 0)]
        xs = ([(x0, r), (x0 + r * .3, r * .3), (x0 + r, 0)] if eL else [(x0, 0)]) + ([(x1 - r, 0), (x1 - r * .3, r * .3), (x1, r)] if eR else [(x1, 0)])
        if not holes: s.loft(mat, [ring(x, i) for x, i in xs], smooth=50, uv='box'); return
        R = np.array([ring(x, i) for x, i in xs]); k = R.shape[1]; V = R.reshape(-1, 3); T = []
        for i in range(len(xs) - 1):
            for j in range(k):
                if j >= k - 3 and xs[i][1] == xs[i + 1][1] == 0: continue   # flat top, back and underside are made with the holes below
                j2 = (j + 1) % k; T += [(i * k + j, i * k + j2, (i + 1) * k + j2), (i * k + j, (i + 1) * k + j2, (i + 1) * k + j)]
        for i, fl in ((0, 0), (len(xs) - 1, 1)):
            for j in range(1, k - 1): t = (i * k, i * k + j, i * k + j + 1); T.append(t[::-1] if fl else t)
        c = V[T[0][1]] - V[T[0][0]], V[T[0][2]] - V[T[0][0]]; s.add(mat, V, T, smooth=50, flip=np.cross(*c)[1] > 0)
        for y, up in ((TOP, 1), (UND, -1)):
            i = r if up > 0 else 0; ls = [ccw(rect(x0 + (r if eL else 0), x1 - (r if eR else 0), 0, zb))] + [offset(ccw(h)[::-1], .0015 if up > 0 else 0) for h in holes]; p = np.concatenate(ls); T = np.array(tessellate_polygon([[Vector((q[0], q[1], 0)) for q in l] for l in ls])); V = np.stack([p[:, 0], np.full(len(p), y), p[:, 1]], 1); n = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])[:, 1]; T = np.where((n * up > 0)[:, None], T, T[:, ::-1]); s.add(mat, V, T, N=np.broadcast_to(A(0, up, 0), (len(T), 3, 3)))
        for h in holes:
            h = ccw(h); w = offset(h, -.0015); f = lambda q, y: np.stack([q[:, 0], np.full(len(q), y), q[:, 1]], 1); s.loft(mat, [f(w, TOP), f(h, TOP - .0015), f(h, UND)], (False, False), 50, flip=False, uv='box'); s._in(mat)
    def _in(s, mat):  # make the last piece face its own axis (holes, bowls)
        P, N, UV, c = s.parts[(s.node, mat)][-1]; q = P.reshape(-1, 3); ce = (q.min(0) + q.max(0)) / 2; g = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]); d = P.mean(1) - ce; d[:, 1] = 0
        if (g * d).sum() > 0: s.parts[(s.node, mat)][-1] = (P[:, ::-1], -N[:, ::-1], UV[:, ::-1], None if c is None else c[:, ::-1])
    # ---- things set into the worktop
    def bowl(s, cx, cz, w, d, h=.185, r=.018):
        """Undermounted steel bowl; returns the outline to cut."""
        f = lambda i, y, rr: [(p[0], y, p[1]) for p in rrect(w + .006 - 2 * i, d + .006 - 2 * i, rr, 4, (cx, cz))]; b = UND - h; q = .022
        rings = [f(-.012, UND - .0005, r + .012), f(0, UND - .0005, r), f(.0015, UND - .004, r)] + [f(.004 + q * (1 - math.cos(t)), b + q - q * math.sin(t), r + .004) for t in np.linspace(0, pi / 2, 5)] + [f(.10, b - .003, r + .004)]
        s.loft(STEEL, rings, (False, True), 45, flip=False, uv='box'); P, N, UV, c = s.parts[(s.node, STEEL)][-1]; g = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0])
        if (g[:, 1]).sum() < 0: s.parts[(s.node, STEEL)][-1] = (P[:, ::-1], -N[:, ::-1], UV[:, ::-1], c)
        with s.at(tr(cx, b - .003, cz)): s.lathe(STEEL, [(.045, .0005), (.044, .0025), (.036, .002), (.033, -.004), (0, -.005)], 28, caps=(False, False), flip=False); s._up(STEEL); s.lathe(BLACK, [(.012, -.002), (.010, 0), (0, .0005)], 12, caps=(False, False), flip=False); s._up(BLACK)
        return rrect(w, d, r, 4, (cx, cz))
    def _up(s, mat):
        P, N, UV, c = s.parts[(s.node, mat)][-1]; g = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0])
        if g[:, 1].sum() < 0: s.parts[(s.node, mat)][-1] = (P[:, ::-1], -N[:, ::-1], UV[:, ::-1], c)
    def tap(s, x, z, h=.30, reach=.19, mat=H):
        with s.at(tr(x, TOP, z)):
            s.lathe(mat, [(0, 0), (.0255, 0), (.0255, .005), (.0245, .0065), (.0175, .0075), (.0175, .095), (.0165, .0965), (0, .097)], 28); R = reach / 2; p = [(0, .09, 0), (0, h, 0)] + [(0, h + R * math.sin(t), R - R * math.cos(t)) for t in np.linspace(0, pi, 15)[1:]] + [(0, h - .045, reach)]
            s.tube(mat, p, .0108, 14); s.lathe_at(mat, (0, h - .085, reach), [(0, 0), (.0115, 0), (.0135, .002), (.0135, .042), (.0125, .045), (0, .045)], 18)
            s.tube(mat, [(.012, .062, 0), (.036, .062, 0)], .0085, 14); s.rod(mat, (.030, .062, 0), (.042, .150, .012), .0042, 10)
    def lathe_at(s, mat, p, prof, n=24, **k):
        with s.at(tr(*p)): s.lathe(mat, prof, n, **k)
    def soap(s, x, z, col='7a3d12', label='efe8da'):
        """Pump bottle with a plain paper label."""
        with s.at(tr(x, TOP, z), rot('y', 25)):
            s.lathe('det_gloss', [(0, 0), (.031, 0), (.034, .003), (.034, .118), (.031, .128), (.018, .138), (.0135, .142), (.0135, .152), (0, .152)], 24, col=col); s.lathe('det_matte', [(.0343, .030), (.0346, .031), (.0346, .095), (.0343, .096)], 24, caps=(False, False), flip=False, col=label); s._out('det_matte')
            s.lathe(BLACK, [(0, .150), (.0155, .150), (.0155, .166), (.013, .168), (.0045, .169), (.0045, .186), (0, .186)], 16); s.tube(BLACK, [(0, .188, -.008), (0, .190, .010), (0, .189, .030), (0, .180, .042)], [.0085, .0085, .0055, .0040], 10)
    def _out(s, mat):
        P, N, UV, c = s.parts[(s.node, mat)][-1]; ce = P.reshape(-1, 3).mean(0); g = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]); d = P.mean(1) - ce; d[:, 1] = 0
        if (g * d).sum() < 0: s.parts[(s.node, mat)][-1] = (P[:, ::-1], -N[:, ::-1], UV[:, ::-1], None if c is None else c[:, ::-1])
    def drape(s, mat, line, x, w, folds=2.2, amp=.006, t=.003, nu=26, nv=22, col=None, seed=0, stripes=None):
        """Cloth hung over something: 'line' is its section (z, y) from the front hem over the top to the back hem; folds deepen away from the top."""
        rng = np.random.default_rng(seed + 5); L = fillet([(0, p[1], p[0]) for p in line], .012, 5); d = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(L, axis=0), axis=1))]); tp = np.interp(d, d, d)[L[:, 1].argmax()]; e = min(.03, tp * .3); k_ = max(6, nu // 4); r_ = max(3, round((nu - k_) * tp / d[-1])); q = np.concatenate([np.linspace(0, tp - e, r_, endpoint=False), np.linspace(tp - e, tp + e, k_), np.linspace(tp + e, d[-1], max(2, nu - k_ - r_) + 1)[1:]]); nu = len(q); C = np.stack([np.interp(q, d, L[:, k]) for k in range(3)], 1); top = q[C[:, 1].argmax()]; ph = rng.uniform(0, 6); G = np.zeros((nu, nv, 3))
        for i in range(nu):
            far = abs(q[i] - top) / max(top, d[-1] - top); a = amp * min(1, .25 + 1.0 * far); front = q[i] < top; k = 1 if front else -1; shr = .93 + .07 * far
            for j in range(nv):
                v = j / (nv - 1) - .5; f = math.sin(v * folds * 2 * pi + ph + .5 * far) * .7 + .4 * math.sin(v * folds * 4.7 + ph * 2 + far); G[i, j] = (x + v * w * shr + .004 * math.sin(far * 4 + ph) * far, C[i, 1] + (.004 * f * far if far > .9 else 0), C[i, 2] + k * (a * (f + 1.0)))
        s.sheet(mat, G, t, col=col)
        if stripes:  # woven bands near the front hem: (distance from hem, width) ...
            for a, b in stripes[1]:
                g = np.array([[[np.interp(d_, q, G[:, j, e]) for e in range(3)] for j in range(nv)] for d_ in (a, a + b)]); s.surf('det_matte', g + A(0, 0, t / 2 + .0007), col=stripes[0]); s.face('det_matte', (0, 0, 1))
        return G
    def tea_towel(s, x, ybar, z, w=.30, front=.40, back=.26, mat='lib_linen', gap=.010, seed=0, stripes=('#4c6172', ((.030, .010), (.046, .003), (.055, .003)))):
        """Over a horizontal bar at (ybar, z)."""
        s.drape(mat, [(z + gap, ybar - front), (z + gap, ybar), (z + gap * .75, ybar + gap * .75), (z, ybar + gap), (z - gap * .75, ybar + gap * .75), (z - gap, ybar), (z - gap, ybar - back)], x, w, seed=seed, amp=.0075, nu=30, nv=18, folds=1.7, stripes=stripes)
    # ---- appliances
    def oven_face(s, y0, w=.595, h=.595, z=FRONT, towel=False):
        x = w / 2; yd = y0 + h - .108; k = lambda y: (y - y0) / h
        s.box(BLACK, (-x, x), (y0, y0 + h), (z - .02, z - .0025), r=.001, skip='-z')
        for a, b in ((y0 + .0015, yd - .0015), (yd + .0015, y0 + h)): s.glasspanel('oven_face', -x + .0005, x - .0005, a, b, z - .0025, z + .004, (0, k(a), 1, k(b)))
        for sx in (-1, 1):
            with s.at(tr(sx * .205, yd + .054, z + .004), rot('x', 90)): s.lathe(STEEL, [(.0225, 0), (.0225, .003), (.0205, .0035), (.0198, .024), (.0185, .0255), (0, .0258)], 32, caps=(False, False), flip=False); s._up2(STEEL); s.box(BLACK, (-.0008, .0008), (.0258, .0262), (-.018, -.008), r=0)
        c = A(0, yd - .040, z + .046); s.rod(STEEL, c - A(.245, 0, 0), c + A(.245, 0, 0), .0085, 14)
        for sx in (-1, 1): s.rod(STEEL, (sx * .215, yd - .040, z + .003), (sx * .215, yd - .040, z + .044), .0065, 10)
        if towel: s.tea_towel(.095, yd - .040, z + .046, w=.22, front=.33, back=.24, seed=3)
    def _up2(s, mat):  # last lathe piece: faces away from its own axis/centre
        P, N, UV, c = s.parts[(s.node, mat)][-1]; ce = P.reshape(-1, 3).mean(0) - (s.M[:3, 1] * .01); g = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0])
        if (g * (P.mean(1) - ce)).sum() < 0: s.parts[(s.node, mat)][-1] = (P[:, ::-1], -N[:, ::-1], UV[:, ::-1], c)
    def glasspanel(s, mat, x0, x1, y0, y1, z0, z1, uv, r=.0015):
        """Slab whose picture is planar over the front (also on the eased edges)."""
        s.box(mat, (x0, x1), (y0, y1), (z0, z1), r=r, skip='-z'); P, N, UV, c = s.parts[(s.node, mat)].pop(); q = (P - s.M[:3, 3]) @ s.M[:3, :3]; U = np.stack([uv[0] + (q[..., 0] - x0) / (x1 - x0) * (uv[2] - uv[0]), uv[1] + (q[..., 1] - y0) / (y1 - y0) * (uv[3] - uv[1])], 2); s.parts[(s.node, mat)].append((P, N, U, c))
    def hob(s, cx, cz, w, d, mat):
        with s.at(tr(cx, TOP, cz), rot('x', -90)): s.glasspanel(mat, -w / 2, w / 2, -d / 2, d / 2, -.001, .006, (0, 0, 1, 1), r=.0018)
    def vents(s, x0, x1, z=KICK_Z, y=.05):  # grille in the toe kick
        n = int((x1 - x0) / .022)
        for i in range(n): x = x0 + (i + .5) * (x1 - x0) / n; s.box(BLACK, (x - .007, x + .007), (y - .018, y + .018), (z - .002, z + .0006), r=0, skip='-z')
