"""Xiyu's dress sleeves, hands, stockings and Mary Janes, in sheet coordinates.

The positive-X side is laid out in a straight bind pose.  Its hand is an
extension of the forearm, with shared finger webs and a separate thumb loop.
Soles, straps and cuffs refer to the same sections as their supporting form.
"""
from math import atan2, cos, exp, pi, sin, tau
from mathutils import Vector
import lowpoly as lp


SHOULDER = 77.0
HIP = 43.5
PALETTE = {
    'skin': '#FFE9E3', 'nail': '#F5B7BA', 'pearl': '#FFE6DD',
    'satin': '#FFF9F2', 'silk': '#E1EAF5', 'sock': '#FFF9F4',
    'ink': '#18213E', 'navy': '#263357', 'ribbon': '#425681',
    'binding': '#41517D', 'sail': '#82E2D8',
    'pants': '#1B2545', 'cuff': '#25355D', 'lining': '#58648A',
    'shadow': '#131A34', 'leather': '#243253',
    'sole': '#14192F', 'rubber': '#313653',
    'heel': '#25283E', 'gold': '#EDC477', 'light': '#FFEEB3',
    'rim': '#A87645', 'stone': '#42BBB7', 'facet': '#AAF5DE'
}
COLORS = {'XY.L.' + name: color for name, color in PALETTE.items()}


def _clamp(x):
    return max(0, min(x, 1))


def _center(row, lift=0):
    x, y, z = (sum(c) / len(row) for c in zip(*row))
    return (x, y, z + lift)


def _loft(mesh, rows, bands, cap=True):
    """Ring to ring quads, with colours on bands rather than on section lines."""
    if isinstance(bands, str):
        bands = [bands] * (len(rows) - 1)
    assert len(bands) == len(rows) - 1
    ids = mesh.grid(rows, lambda i, j: bands[i])
    if cap:
        mesh.tip(ids[0], _center(rows[0]), bands[0])
        mesh.tip(ids[-1], _center(rows[-1]), bands[-1])
    return ids


def _chain(mesh, a, b, mat):
    n = len(a)
    for j in range(n):
        k = (j + 1) % n
        mesh.face([a[j], a[k], b[k], b[j]], mat,
                  [(j / n, 0), ((j + 1) / n, 0), ((j + 1) / n, 1), (j / n, 1)])
    mesh.seams.append((a[0], b[0]))


def _toroid(mesh, rows, bands):
    ids = _loft(mesh, rows, bands[:-1], False)
    _chain(mesh, ids[-1], ids[0], bands[-1])


def _piping(mesh, points, radius, mat, closed=True, sides=5):
    pts = list(map(Vector, points))
    rows = []
    for i, p in enumerate(pts):
        n = len(pts)
        before = pts[(i - 1) % n if closed else max(i - 1, 0)]
        after = pts[(i + 1) % n if closed else min(i + 1, n - 1)]
        d = (after - before).normalized()
        axis = Vector((1, 0, 0)) if abs(d.x) < .9 else Vector((0, 0, 1))
        if rows:
            axis = (rows[-1][0] - pts[i - 1]).normalized()
        a = (axis - d * d.dot(axis)).normalized()
        b = d.cross(a).normalized()
        rows.append([p + radius * (a * cos(j * tau / sides) + b * sin(j * tau / sides))
                     for j in range(sides)])
    if closed:
        _toroid(mesh, rows, [mat] * len(rows))
    else:
        _loft(mesh, rows, mat)


def _stone(mesh, center, normal, w, h, depth, star=False):
    """Small faceted bezel with a bright chamfer and a blue-green inset."""
    p, n = Vector(center), Vector(normal).normalized()
    u = Vector((-n.y, n.x, 0)).normalized()
    v = n.cross(u)
    rows = []
    for scale, d in [(1, -.33), (1, .32), (.79, .49), (.62, .49), (.48, .80)]:
        ring = []
        for j in range(8):
            a = j * pi / 4
            radius = scale * (.44 if star and j % 2 else 1)
            ring.append(p + n * d * depth + u * (radius * w * sin(a)) + v * (radius * h * cos(a)))
        rows.append(ring)
    ids = _loft(mesh, rows, ['rim', 'gold', 'light', 'stone'], False)
    mesh.tip(ids[0], _center(rows[0]), 'rim')
    top = mesh.add([p + n * depth])[0]
    for i in range(8):
        mesh.face((ids[-1][i], ids[-1][(i + 1) % 8], top), 'facet' if i in (0, 6, 7) else 'stone')


def _sleeve():
    mesh = lp.Shape('Xiyu · gathered sleeves')
    # The cap rolls inwards as it meets the collar.  Small scalloped gathers
    # radiate from the sleeve band, becoming shallower towards the shoulder.
    cap = [(642.5, 4, 5, -4, .2), (639.5, 14, 15, -3, .55),
           (635, 21.8, 23, -2, .78), (627, 28, 28.5, -1, .72),
           (617, 31.2, 31.2, 0, .5), (604, 32.1, 32.5, .6, .45),
           (591, 33.1, 33.1, 1, .6), (580, 33.5, 32.8, 1.6, 1.3),
           (573, 32.8, 31.7, 1.2, 1.9), (568, 31.0, 30.6, 1.2, 2.2),
           (564, 27.4, 27, 1.1, 1.6), (562, 21, 22, .7, .4)]
    rows = []
    for z, w, d, x, fullness in cap:
        row = []
        for i in range(32):
            a = i * tau / 32
            fold = cos(8 * a + .023 * z) * .86 + sin(5 * a - .046 * z) * .36
            bias = cos(2 * a) * .8 + sin(a) * .72
            row.append((SHOULDER + x + (w + fullness * fold) * sin(a),
                        -.5 - (d + fullness * fold) * cos(a),
                        z + _clamp(w / 22) * (bias + .6 * fullness * sin(8 * a))))
        rows.append(row)
    _loft(mesh, rows, ['satin'] * 10 + ['silk'])
    # A turned cuff, not a disk crossing the arm. All stripes are on a
    # shared surface, so an elbow bend cannot unseat a separate piece.
    cuff = [(565, 21), (564, 23.5), (562, 23.6), (560.7, 23.35),
            (555.2, 22.8), (554, 22.9), (552, 23.0), (551, 22.6),
            (551.4, 20.5), (565.2, 19.9)]
    rows = [[(SHOULDER + .8 + w * sin(a), -(w + 1) * cos(a), z + .75 * sin(a))
             for a in (i * tau / 24 for i in range(24))] for z, w in cuff]
    _toroid(mesh, rows, ['ink', 'binding', 'gold', 'cuff', 'gold',
                         'navy', 'binding', 'ink', 'lining', 'lining'])
    _stone(mesh, (SHOULDER + 19, -15.3, 558.1), (.79, -.61, 0), 4.6, 5.8, 2.1, True)
    return mesh


def _arm():
    mesh = lp.Shape('Xiyu · arms and hands')
    # z, transverse radius, depth, lateral and posterior offsets.
    # The ulna ends a little higher on the thumb side. The forearm swells
    # below the outer elbow and rolls towards a thin, slightly oblong wrist.
    sections = [(574, 21.3, 21.5, 0, 0), (558, 20.7, 21.8, .8, 0),
                (551, 20.4, 21.7, .85, 0), (547, 20.2, 21.7, 1, .2),
                (538, 19, 20.6, .55, 1), (525, 17.2, 18.3, .15, 1),
                (518, 16.3, 17.2, .1, 1.2), (513, 16.3, 17.8, .1, 1.6),
                (507, 16.7, 18.2, .4, 1.8), (496, 17.6, 19.1, 1, 1.6),
                (482, 18.1, 19.8, 2, 1.1), (471, 17.8, 19.2, 2.4, .6),
                (450, 15.8, 17.6, 1.8, .2), (429, 13.4, 15.1, .6, -.15),
                (410, 11.2, 13.7, .1, 0), (401, 10, 13.4, .2, 0),
                (393, 9.2, 13.1, .3, .1), (389, 9.1, 13.3, .7, .4),
                (386, 8.55, 13.25, .6, .3), (383, 8, 13.45, .45, -.1),
                (378, 7.75, 14.9, .05, -.9), (370, 7.6, 16.4, -.5, -1.3),
                (361, 7, 16.6, -.6, -.8), (356.5, 6.1, 16, -.9, -.3)]
    rows = []
    for z, w, d, x, y in sections:
        row = lp.oval(20, SHOULDER + x - w, SHOULDER + x + w, y - d, y + d, z, 2.08)
        # Open the elliptical forearm into a rectangular palm. Retain a
        # low knuckle arc and extra volume in the thenar pad.
        t = _clamp((388 - z) / 28)
        for i, (px, py, pz) in enumerate(row):
            j = min(i, 20 - i)
            b = (j - 5) / 4.35
            if j in (0, 10):
                qx = SHOULDER + x - 1
                qy = y + d * (1 if j else -1)
            else:
                pad = 1 + .18 * exp(-((z - 373) / 8) ** 2) * (j < 5 and i > 10)
                qx = SHOULDER + x + (1 if i < 10 else -1) * w * (1 - .46 * b * b) * pad
                qy = y + d * b
                if j % 2 == 0 and i < 10:
                    qx += .65 * _clamp((369 - z) / 10)
            pz += t * (2.1 * b * b + 1.25 * b)
            row[i] = (px + t * (qx - px), py + t * (qy - py), pz)
        rows.append(row)
    # A hole two quads high and wide on the palm side supplies the thumb
    # root.  Skip its interior vertex rather than leaving a loose point.
    idx = []
    hole = 20
    for k, row in enumerate(rows):
        if k == hole + 1:
            idx.append(mesh.add(row[:19]) + [None])
        else:
            idx.append(mesh.add(row))
    mesh.tip(idx[0], _center(rows[0]), 'skin')
    for k, (r, nxt) in enumerate(zip(idx, idx[1:])):
        for i in range(20):
            if hole <= k < hole + 2 and i >= 18:
                continue
            j = (i + 1) % 20
            mesh.face((r[i], r[j], nxt[j], nxt[i]), 'skin',
                      [(u / 20, v / len(rows)) for u, v in
                       [(i, k), (i + 1, k), (i + 1, k + 1), (i, k + 1)]])
        mesh.seams.append((r[10], nxt[10]))
    # Looking down the thumb axis the root runs around the window. Its
    # eight positions ease from the oblique opening into a circular section.
    window = [idx[hole][0], idx[hole + 1][0], idx[hole + 2][0],
              idx[hole + 2][19], idx[hole + 2][18], idx[hole + 1][18],
              idx[hole][18], idx[hole][19]]
    smooth = set(window) | set(idx[-1])
    smooth.update(range(len(mesh.v), len(mesh.v) + 8))
    _thumb(mesh, window)

    # The index and ring finger crotches sit above the middle one, and
    # the fifth digit sits slightly out and farther up towards the wrist.
    web = [(-15.45, 352.6), (-7.45, 350), (.5, 349.7), (8.2, 351.3), (15.3, 354.6)]
    ring = [None] * 20
    centers = []
    for j in range(9):
        y0, z0 = web[j // 2]
        y1, z1 = web[min(j // 2 + 1, 4)]
        y, z = (y0, z0) if not j % 2 else ((y0 + y1) / 2, (z0 + z1) / 2)
        x = SHOULDER - 1.45 - .009 * y * y
        half = (4.85 if j % 2 else 3.5) * (1 - .15 * abs(y / 16))
        if j in (0, 8):
            half *= .76
        ring[1 + j], ring[19 - j] = mesh.add([(x + half, y, z), (x - half, y, z)])
        if not j % 2:
            centers += mesh.add([(x, y, z - 1)])
    ring[0], ring[10] = centers[0], centers[-1]
    _chain(mesh, idx[-1], ring, 'skin')
    smooth.update(ring)
    for i in range(4):
        j = 1 + 2 * i
        root = [centers[i], ring[j], ring[j + 1], ring[j + 2],
                centers[i + 1], ring[18 - j], ring[19 - j], ring[20 - j]]
        y0, z0 = web[i]
        y1, z1 = web[i + 1]
        _finger(mesh, root, i, (y0 + y1) / 2, (z0 + z1) / 2)
    # Fair the transitions from the palm into the five knuckles. Moving
    # only the shared loops preserves the articulating spans of each digit.
    neighbors = {k: set() for k in smooth}
    for face in mesh.f:
        for i, k in enumerate(face):
            if k in smooth:
                neighbors[k].update((face[i - 1], face[(i + 1) % len(face)]))
    for _ in range(2):
        before = list(mesh.v)
        for k, near in neighbors.items():
            target = Vector(_center([before[i] for i in sorted(near)]))
            mesh.v[k] = tuple(Vector(before[k]).lerp(target, .36))
    return mesh


def _digit(mesh, root, stations, roll=0, nail_axis=2):
    """Interpolate eight-sided rings along a relaxed, tapering finger."""
    pts = [Vector(c) for c, _, _ in stations]
    side = Vector((1, 0, 0))
    nail = []
    last = root
    for k, (p, w, h) in enumerate(stations):
        tangent = (pts[min(len(pts) - 1, k + 1)] - pts[max(0, k - 1)]).normalized()
        axis = (side - tangent * tangent.dot(side)).normalized()
        cross = axis.cross(tangent).normalized()
        row = []
        for n in range(8):
            a = n * pi / 4 + roll
            v = pts[k] + axis * (sin(a) * w) - cross * (cos(a) * h)
            if k == 0:
                v = Vector(mesh.v[root[n]]).lerp(v, .75)
            row.append(v)
        ids = mesh.add(row)
        _chain(mesh, last, ids, 'skin')
        last = ids
        # A curved shell following the distal phalanx, with the two side
        # edges set into the skin and a pale crescent towards the fingertip.
        if 2 <= len(pts) - k <= 5:
            f = (.33, .86, .9, .66)[len(nail)]
            p = row[nail_axis]
            normal = (p - pts[k]).normalized()
            a = p.lerp(row[nail_axis - 1], f)
            b = p.lerp(row[nail_axis + 1], f)
            edge = (.55, 0, 0, -.18)[len(nail)] * tangent
            nail.append([a + normal * .11 + edge, p + normal * .25, b + normal * .11 + edge,
                         b - normal * .44, p - normal * .75, a - normal * .44])
    mesh.tip(last, pts[-1] + tangent * .43, 'skin')
    _loft(mesh, nail, ['nail', 'nail', 'pearl'])


def _finger(mesh, root, j, y, z):
    length = (31.8, 35.9, 33.5, 26.1)[j]
    curl = (6.8, 9.2, 11, 10.6)[j]
    spread = (-2.3, -.7, .65, 2.1)[j]
    w = (3.62, 3.7, 3.44, 3.05)[j]
    stations = []
    for t, b in [(0.073, 1.04), (.22, .96), (.38, .95), (.46, .98), (.55, .9),
                 (.69, .825), (.75, .85), (.86, .76), (.934, .65), (.978, .45), (1, .23)]:
        x = SHOULDER - 1.45 - .009 * y * y - curl * (.22 * t + .78 * t * t)
        p = (x, y + spread * t, z - length * t)
        stations.append((p, w * b * 1.09, w * b))
    _digit(mesh, root, stations)


def _thumb(mesh, root):
    path = [(-7.2, -18.6, 369, 5.25), (-7.6, -20.2, 365, 4.98),
            (-7.7, -21.3, 361, 4.68), (-7.75, -21.9, 356, 4.45),
            (-7.85, -22.3, 352.7, 4.4), (-8, -22.5, 349.9, 4.08),
            (-8.45, -22.3, 346, 3.7), (-9, -21.7, 343.1, 3.36),
            (-9.45, -21.1, 341.1, 2.58), (-9.8, -20.55, 340.2, 1.28)]
    stations = [((SHOULDER + x, y, z), w * 1.1, w) for x, y, z, w in path]
    _digit(mesh, root, stations, roll=.18, nail_axis=1)


def _bangle():
    mesh = lp.Shape('Xiyu · wristlets')
    rows = []
    for dz, radius in [(1.35, 1), (.93, 1.95), (-.86, 1.95), (-1.35, 1), (-.8, 0), (.8, 0)]:
        row = []
        for i in range(20):
            a = tau * i / 20
            row.append((SHOULDER + .45 + (10.1 + radius) * sin(a),
                        -(13.55 + radius) * cos(a), 398 + .96 * cos(a) + dz))
        rows.append(row)
    _toroid(mesh, rows, ['light', 'gold', 'rim', 'gold', 'rim', 'gold'])
    _stone(mesh, (SHOULDER + 11.9, -3.8, 398.9), (.98, -.21, 0), 3.8, 4.1, 1.89)
    return mesh


def _leg(*,sections=False):
    mesh = lp.Shape('Xiyu · stockings')
    # Continuous curve from the stocking's instep to the hip. The forward
    # tibia and rear calf bulge peak at different heights. Keep the patella
    # relaxed in the vertical rest pose instead of baking in a bent knee.
    profile = [
        (429, 29, -22, 27, -2), (412, 32, -28, 31, -1.8),
        (389, 35.5, -34, 37, -1.3), (365, 37.2, -39, 38.4, -.9),
        (346, 37.1, -40.8, 36.8, -1.2), (329, 35.4, -39.3, 34.5, -1.35),
        (302, 32.8, -36.1, 30.5, -1.55), (278, 29.8, -31.8, 27.1, -1.3),
        (254, 26.15, -27.5, 23.4, -.88), (245, 24.85, -26.9, 21.7, -.6),
        (237, 24.7, -27.4, 20.9, -.35), (231.2, 24.35, -26.75, 20.7, -.4),
        (224, 23, -24.4, 21.7, -.55), (218, 22.5, -22.4, 22.2, -.8),
        (211, 22.45, -21.1, 22.9, -.58), (203, 22.3, -20.3, 23.25, -.19),
        (197, 22.25, -19.9, 23.6, .15), (190, 23.4, -20.45, 24.9, .68),
        (175, 24.75, -20.7, 28.35, 1.78), (156, 24.9, -20.5, 29.8, 2.23),
        (137, 22.76, -19.13, 28.55, 2.2), (116, 19.64, -17.3, 25.52, 1.6),
        (89, 15.25, -14.5, 20, .5), (72, 13.05, -13.62, 17.82, .12),
        (63, 12.6, -13.5, 16.85, -.12), (56, 12.65, -14.62, 16.83, -.22),
        (52, 12.37, -15.25, 17.1, -.21), (48, 12.3, -16.6, 17.91, -.18),
        (44.3, 12.8, -19.4, 19.39, 0), (40, 13.27, -23.75, 20.52, .02),
        (36, 13.56, -29.7, 21.22, 0), (32, 14.6, -36, 20.87, 0),
        (28, 15.8, -42, 19.6, 0), (23, 16.25, -50, 13.3, -.25),
        (18.7, 16.5, -55, -6, -.4)]
    rows = []
    for z, width, front, back, dx in profile:
        row = []
        for j in range(20):
            a = tau * j / 20
            q, c = sin(a), cos(a)
            ext = .93 * exp(-((z - 247 + 8 * q) / 11) ** 2) * (q ** 2) \
                + 1.23 * exp(-((z - 51 + 4 * q) / 5.4) ** 2) * (q ** 2)
            x = HIP + dx + (width + ext) * q
            y = (front + back) * .5 - (back - front) * .5 * c
            # Angular highlights across the shin, rounder on the back.
            y -= max(c, 0) ** 7 * (.77 * exp(-((z - 237) / 9) ** 2)
                                   + .65 * exp(-((z - 149) / 55) ** 2))
            nz = z + (_clamp((62 - z) / 25) * .6 * sin(a + 1.8))
            row.append((x, y, nz))
        rows.append(row)
    if sections:
        return profile, rows
    _loft(mesh, rows, ['pants'] * 4 + ['skin'] * 11 + ['sock'] * (len(rows) - 16))

    # Tailored inner shorts and their reinforced hem.  The outside cuff
    # points follow the upper thigh so their transition stays flush.
    def edge(z, amount):
        w, f, b, x = lp.table(profile[:7], z)
        return lp.oval(20, HIP + x - w - amount, HIP + x + w + amount,
                       f - amount, b + amount, z)
    _toroid(mesh, [edge(z, r) for z, r in [(355, -.68), (354, 1.1), (349, 1.35),
                                           (347.8, 1.42), (344.3, 1.36), (344, -.6)]],
            ['pants', 'navy', 'lining', 'pants', 'shadow', 'pants'])

    # Fold-over sock welt, with a thin mint stripe below the navy ribbon.
    def welt(z, amount):
        w, f, b, x = lp.table(profile[12:19], z)
        return [(u, v, h + 1.1 * cos(a * tau / 20))
                for a, (u, v, h) in enumerate(lp.oval(20, HIP + x - w - amount, HIP + x + w + amount,
                                                       f - amount, b + amount, z))]
    _toroid(mesh, [welt(z, e) for z, e in [(213, -.5), (213.6, .75), (212, 1.85),
                                           (208.5, 1.98), (205, 1.9), (204, 1.84),
                                           (201.5, 1.73), (199.6, 1.61), (196, 1.52),
                                           (194.3, .99), (194, -.36)]],
            ['silk', 'sock', 'sock', 'navy', 'gold', 'navy', 'sock', 'sail', 'silk',
             'silk', 'silk'])
    _ribbon(mesh)
    return mesh


def _ribbon(mesh):
    # One dark bow per outer calf, tied around a little compass rose.
    n = Vector((.84, -.55, 0))
    side = Vector((.55, .84, 0))
    center = Vector((HIP + 20.2, -11.8, 204.8))

    def local(x, y, z):
        return center + side * x + n * y + Vector((0, 0, z))
    for sign in (-1, 1):
        rows = []
        for x, height, width, lift in [(1, .8, 1.75, 2.1), (4.3, 1.8, 3.2, 2.6),
                                       (8.1, 3, 4.9, 2.7), (10.9, 3.6, 5.45, 2.4),
                                       (12.5, 4.1, 4.5, 1.75)]:
            rows.append([local(sign * x, lift + 1.75 * cos(tau * j / 8),
                               height + width * sin(tau * j / 8)) for j in range(8)])
        _loft(mesh, rows, ['navy', 'ribbon', 'navy', 'binding'])
        rows = []
        for z, x, f in [(.5, 1, 2), (-3.7, 3.5, 2.4), (-8, 5.7, 2.6),
                        (-11, 6, 3.3), (-12.4, 6.4, 3.55)]:
            rows.append([local((x + f * k) * sign, 1.52 + y,
                               z + (z < -9) * (1 - abs(k)) * 1.8)
                         for k, y in [(-1, 0), (0, .75), (1, 0), (0, -.67)]])
        _loft(mesh, rows, ['navy', 'navy', 'binding', 'gold'])
    # Bind the two loops to the sock band under the setting.
    rows = [[local(w * cos(tau * k / 8), d, h * sin(tau * k / 8)) for k in range(8)]
            for d, w, h in [(-1, 2.2, 3), (2.1, 3.28, 4.45), (4.75, 2.75, 3.8)]]
    _loft(mesh, rows, ['navy', 'binding'])
    _stone(mesh, center + n * 4.82, n, 4.45, 5.6, 2.15, True)


def _shoe():
    mesh = lp.Shape('Xiyu · starlit Mary Janes')
    # Last stations run round the outside from toe to heel. Each row gives
    # the outer edge and the matching point at the shoe's oval opening.
    # An asymmetric inner arch keeps the heel behind the ball of the foot.
    last = [(0, -77, 0, -42, 26.6), (6.9, -76.4, 4.3, -41.3, 26),
            (12.8, -74.2, 8.45, -39, 24.8), (17.8, -69.8, 12.5, -35.4, 23.8),
            (21.3, -62.4, 16.1, -30.0, 23.7), (22.9, -54, 17.8, -23.6, 24.1),
            (23.1, -46, 18.4, -17.3, 24.8), (22.4, -36, 18.15, -12.6, 25.6),
            (21.6, -26, 17.6, -8.1, 27), (20.5, -14, 16.95, -4.4, 28.6),
            (19.25, -2.1, 16.4, -.3, 31.2), (18.2, 8, 15.9, 5.6, 35),
            (17.35, 17, 14.7, 12.2, 38.8), (15.1, 23, 13.4, 16.4, 41.2),
            (11.3, 27.3, 10.3, 19.5, 42.7), (6.15, 30, 5.55, 21.7, 43.9),
            (0, 30.8, 0, 22.2, 44.3)]
    for x, y, u, v, h in reversed(last[1:-1]):
        arch = exp(-((y + 15) / 22) ** 2)
        last.append((-x + arch * 2.5, y - .86 * exp(-((y + 70) / 8) ** 2),
                     -u + arch * 1.1, v, h + .6 * arch))

    def base(x, y):
        toe = (_clamp((-y - 56) / 22)) ** 2 * 4.45
        arch = _clamp((y + 45) / 54)
        return toe + 13.4 * arch * arch * (3 - 2 * arch) \
            + 2.25 * exp(-((y + 16) / 18) ** 2) * _clamp(-x / 21)

    def footprint(amount, thick):
        row = []
        for x, y, _, _, _ in last:
            row.append((HIP + x * amount, -21 + (y + 21) * amount, base(x, y) + thick))
        return row
    rows = [footprint(w, h) for w, h in [(.965, 0), (1.022, .87), (1.034, 2.2),
                                         (1.035, 5.7), (1.028, 6.65), (1.012, 7.5), (.977, 8.3)]]
    # A concave sole should not be capped with a planar centroid fan.
    # Span the bottom with transverse strips instead, following the arch.
    ids = _loft(mesh, rows, ['rubber', 'sole', 'sole', 'rubber', 'rim', 'ink'], False)
    for ring, mat in ((ids[0], 'sole'), (ids[-1], 'ink')):
        for j in range(16):
            quad = [ring[j], ring[j + 1]]
            if j != 15:
                quad.append(ring[-j - 1])
            if j:
                quad.append(ring[-j])
            mesh.face(quad, mat)

    rows = [lp.oval(16, HIP - w, HIP + w, f, b, z, 2.95)
            for z, w, f, b in [(0, 12.8, 2.7, 26), (.9, 13.75, 1.8, 26.9),
                               (2.8, 13.75, 1.6, 26.9), (3.4, 13.4, 1.8, 26.8),
                               (12.7, 15.7, -.1, 28.3), (15, 15.8, -.7, 28.5)]]
    _loft(mesh, rows, ['sole', 'rubber', 'gold', 'heel', 'ink'])

    # Use separate curves for the toe crown and upper quarters. At the
    # toe most of the height builds early, leaving a softly rolling vamp.
    rows = []
    for t, fullness, rise in [(0, .968, .0), (.012, .994, .19), (.068, 1.006, .46),
                              (.18, 1, .69), (.43, 1, .89), (.70, 1, .97),
                              (.88, 1, .975), (.96, 1, .995), (1, 1, 1)]:
        row = []
        for x, y, u, v, h in last:
            start = base(x, y) + 7.7
            toe = _clamp((-y - 34) / 34)
            lift = .99 * rise * toe + t * (1 - toe)
            xt = x * fullness * (1 - t) + t * u
            yt = (-21 + (y + 21) * fullness) * (1 - t) + t * v
            z = start + lift * (h - start) + 1.25 * sin(pi * t) * toe
            row.append((HIP + xt, yt, z))
        rows.append(row)
    rows.extend([[(HIP + .95 * u, -12 + .968 * (v + 12), h - .35) for _, _, u, v, h in last],
                 [(HIP + .86 * u, -12 + .89 * (v + 12), h - 5) for _, _, u, v, h in last],
                 [(HIP + .59 * u, -12 + .54 * (v + 12), .58 * h + .42 * (base(x, y) + 7))
                  for x, y, u, v, h in last]])
    _loft(mesh, rows, ['ink', 'leather', 'leather', 'leather', 'leather', 'leather',
                       'binding', 'ink', 'rim', 'ink', 'shadow'])
    _strap(mesh)
    return mesh


def _strap(mesh):
    # The upper strap follows the slope of the instep. Each cross-section
    # has a shallow bevel. Its gold edges meet the buckle at the outer ankle.
    path = [(19.6, -21, 20.2), (19.2, -21, 25), (16.75, -20.7, 33),
            (11.1, -20.2, 41.2), (5.9, -19.45, 45.4), (0, -19.1, 46.7),
            (-6.4, -19, 45.5), (-11.3, -18.35, 41.1), (-15, -17.9, 35.4),
            (-17.7, -17.6, 28), (-18, -17.4, 21)]
    rows = []
    pts = list(map(Vector, path))
    for i, p in enumerate(pts):
        d = pts[min(i + 1, len(pts) - 1)] - pts[max(0, i - 1)]
        outward = Vector((d.z, -.32 * d.length, -d.x)).normalized()
        width = d.cross(outward).normalized()
        row = [p + Vector((HIP, 0, 0)) + width * w + outward * r
               for w, r in [(-4.5, -.34), (-4.5, .78), (-3.9, 1.26), (3.9, 1.26),
                            (4.5, .78), (4.5, -.34), (3.9, -.8), (-3.9, -.8)]]
        rows.append(row)
    ids = mesh.grid(rows, lambda i, j: ['navy', 'gold', 'leather', 'gold', 'navy', 'ink', 'ink', 'ink'][j])
    mesh.ladder(ids[0], 'navy')
    mesh.ladder(ids[-1], 'navy')
    # Skew the clasp to match the outer quarter of the leather.
    center = Vector((HIP + 18.1, -21.15, 33.55))
    axis = Vector((.8, -.3, .53)).normalized()
    u = Vector((.24, .93, .17)).normalized()
    v = axis.cross(u).normalized()
    corner = [(-4.6, -5), (-6.15, -3.5), (-6.15, 3.5), (-4.6, 5),
              (4.6, 5), (6.15, 3.5), (6.15, -3.5), (4.6, -5)]
    _piping(mesh, [center + u * a + v * b for a, b in corner], .91, 'gold')
    _piping(mesh, [center - u * 6, center + u * 1.5], .78, 'light', False)


def _shade(name, x, y, z, part):
    """Bake broad colour keys on the actual cloth and skin loops.

    These are pigment and local contact shadows. Directional lighting is
    intentionally left to the campus renderer rather than fixed to a camera.
    """
    rgb = PALETTE[name]
    r, g, b = [int(rgb[k:k + 2], 16) for k in (1, 3, 5)]
    if name == 'skin':
        if part == 'arm':
            edge = _clamp((z - 537) / 15)
            warm = .73 * exp(-((z - 516) / 14) ** 2) + .5 * exp(-((z - 387) / 11) ** 2)
            warm += .81 * _clamp((359 - z) / 24)
            edge += .16 * exp(-((z - 398) / 3.3) ** 2)
        else:
            edge = _clamp((z - 285) / 41) * .9
            edge += _clamp((218 - z) / 6) * .46
            warm = (.9 + .1 * cos(x * .08)) * exp(-((z - 236) / 19) ** 2)
        inner = .45 * _clamp(-x / 22)
        r -= 15 * edge + 3 * inner
        g -= 21 * warm + 41 * edge + 12 * inner
        b -= 15 * warm + 24 * edge + 9 * inner
    elif name in ('sock', 'silk'):
        rim = _clamp((60 - z) / 24) + .12 * exp(-((z - 194) / 5) ** 2)
        body = .38 + .32 * _clamp(abs(x) / 23) + .30 * _clamp((y + 19) / 30)
        r -= 24 * body + 42 * rim
        g -= 22 * body + 37 * rim
        b -= 6 * body + 27 * rim
    elif name == 'satin':
        az = (x / 31, y / 32)
        fold = (cos(8 * atan2(az[0], -az[1]) + z * .023) + 1) * .5
        shade = .19 + .34 * _clamp(-x / 17) + .51 * _clamp((595 - z) / 33)
        shade += .46 * _clamp((599 - z) / 24) * (1 - fold)
        r -= 39 * shade
        g -= 35 * shade
        b -= 18 * shade
    elif name == 'leather':
        top = _clamp((z - 11) / 14)
        light = exp(-((y + 64) / 9) ** 2 - ((x - 4) / 13) ** 2)
        light += .48 * exp(-((y + 71) / 7) ** 2 - ((x + 8) / 9) ** 2)
        r += light * 35 + top * 8
        g += light * 39 + top * 10
        b += light * 42 + top * 14
    elif name == 'gold':
        shine = sin(.226 * x + .12 * y + .145 * z)
        r += 18 * shine
        g += 22 * shine
        b += 27 * shine
    return (*[lp.linear(_clamp(c / 255)) for c in (r, g, b)], 1.0)


def _finish(mesh, part):
    mesh.m[:] = ['XY.L.' + m for m in mesh.m]
    obj = mesh.mirror().build(COLORS, angle=51)
    obj['part'] = part
    me = obj.data
    tint = me.color_attributes.new(name='Tint', type='FLOAT_COLOR', domain='CORNER')
    anchor = SHOULDER if part == 'arm' else HIP
    points = [(abs(v.co.x) / lp.SCALE - anchor, v.co.y / lp.SCALE, v.co.z / lp.SCALE)
              for v in me.vertices]
    cache = {}
    for face in me.polygons:
        name = me.materials[face.material_index].name[5:]
        for li in face.loop_indices:
            i = me.loops[li].vertex_index
            key = (name, i)
            if key not in cache:
                cache[key] = _shade(name, *points[i], part)
            tint.data[li].color = cache[key]
    return obj


def build():
    """Return linked, identity-transform meshes with the two limb rig tags."""
    return [_finish(factory(), part) for factory, part in (
        (_sleeve, 'arm'), (_arm, 'arm'), (_bangle, 'arm'),
        (_leg, 'leg'), (_shoe, 'leg'))]
