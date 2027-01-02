"""Restore hair under the four work hats for pedestrian portraits only."""
import numpy as np

from charbuild.locks import sweep_lock
from charbuild.surfaces import first_hit
from street_source import compact, grade, smooth, unit


def _spans(vertices, faces):
    # pack.cut emits each object contiguously. Recover boundaries by crossing
    # every triangle span AND split-normal duplicates, without welding either.
    _, first, index = np.unique(vertices, axis=0, return_index=True, return_inverse=True)
    spans = np.full(len(vertices), -1, dtype=int)
    np.add.at(spans, first[index.ravel()], 1)
    np.add.at(spans, faces.min(axis=1), 1)
    np.add.at(spans, faces.max(axis=1), -1)
    return np.flatnonzero(spans.cumsum() == 0) + 1


# The part in mm, sweep toward each temple, twist at the back, and
# the midtone in DUTC square-root RGB. Follow the palette in locks.py.
_CUT = {
    'guard':  (25, .28, .24, (53, 53, 67)),
    'guardF': (-26, .52, .41, (78, 55, 66)),
    'chef':   (-8, -.22, -.18, (50, 47, 58)),
    'baker':  (23, .34, .34, (115, 65, 57)),
}

# Each curve meets a specific lock of the original fringe. The three
# directions are root, control and tip, relative to a point 8 mm above
# and behind eye centre. The last two values are width and rise in mm.
_FRINGE = {
    'guard': [
        ((18, 124, 11), (63, 100, 71), (69, 30, 73), 39, 9),
        ((20, 111, 23), (41, 98, 96), (47, 45, 85), 31, 12),
        ((16, 112, 5), (-12, 111, 88), (-64, 34, 79), 43, 8),
        ((22, 115, 17), (17, 96, 98), (-21, 41, 104), 33, 11),
        ((26, 100, 38), (36, 78, 98), (40, 45, 98), 20, 6),
        ((26, 102, 34), (37, 82, 104), (15, 35, 104), 20, 9),
        ((23, 114, 27), (13, 99, 102), (-32, 52, 101), 12, 11),
    ],
    'guardF': [
        ((-20, 110, 29), (-74, 88, 73), (-79, 21, 72), 38, 7),
        ((-25, 112, 34), (-40, 86, 99), (-61, 29, 91), 35, 10),
        ((-22, 115, 12), (46, 106, 98), (87, 22, 64), 43, 8),
        ((-24, 115, 22), (19, 90, 100), (76, 33, 98), 39, 11),
        ((-24, 105, 34), (-6, 97, 130), (46, 30, 113), 33, 12),
        ((-24, 107, 31), (-22, 89, 107), (9, 34, 108), 24, 10),
        ((-22, 101, 42), (-19, 88, 119), (-43, 40, 104), 18, 11),
    ],
    'chef': [
        ((-14, 120, 14), (-66, 108, 70), (-76, 32, 63), 38, 7),
        ((-14, 117, 8), (-26, 105, 92), (-69, 38, 89), 36, 13),
        ((-15, 102, 34), (-6, 107, 104), (-35, 34, 103), 35, 14),
        ((-7, 123, 12), (65, 118, 68), (78, 26, 73), 40, 9),
        ((-7, 117, 16), (29, 104, 98), (67, 39, 91), 37, 13),
        ((-12, 110, 26), (6, 111, 103), (41, 42, 102), 29, 13),
        ((-11, 117, 19), (11, 99, 106), (-10, 45, 103), 29, 14),
        ((-9, 111, 30), (32, 96, 101), (39, 52, 101), 14, 17),
    ],
    'baker': [
        ((31, 134, 12), (91, 93, 56), (91, 33, 68), 35, 7),
        ((23, 144, 20), (-68, 137, 70), (-102, 53, 57), 30, 6),
    ],
}


def _uncover(face, row, tri, eye, lod):
    spans = _spans(row['p'], tri)
    # The cap of counter.py and the kerchief in baker.py are the last
    # objects, with linen or apricot highlights outside the hair ramp.
    if face in ('chef', 'baker'):
        cloth = np.flatnonzero(row['rgb'][:, 1] > 145)
        if not len(cloth) or cloth[0] < spans[0]:
            raise ValueError((face, lod, 'unrecognised hat'))
        cloth = cloth[0]
        end = spans[spans <= cloth][-1]
        row = {key: value[:end] for key, value in row.items()}
        tri = tri[tri[:, 0] < end]
    # All four start with locks.shell, under the forehead and the nape.
    shell = np.arange(len(row['p'])) < spans[0]
    underlay = (~shell) & (np.arange(len(shell)) < spans[1])

    def place(p):
        x, y, z = (p*1000 - [0., eye, 0.]).T
        fore = smooth(z, 0, 55)
        upper = smooth(y, 10, 65)
        top = smooth(y, 22, 97)
        if face == 'chef':
            # Compressing the crop under the cotton cap put its centre
            # 11.5 mm below the crown. Lift it without moving the tips.
            up = smooth(y, -12, 40)
            dx = .061 * x * up
            dy = .245 * y * up
            dz = (.085 * (z+9) + 6*fore) * up
            dy -= np.where(shell, 16 * fore * (1.-top), 0.)
        else:
            su = face == 'guardF'
            dx = x * upper * (.026 if su else .012)
            dy = np.where(shell, -fore * (1.-top) * (15 if su else 6),
                          top * (9 if su else 7))
            dz = fore * upper * (11 if su else 5)
            if face == 'guard':
                # Tuck the cut edge of the lining inside the nape.
                dz += 5 * smooth(-z, 41, 95) * underlay
        part = _CUT[face][0]
        w = top**2 * ~shell
        if face == 'baker':
            w *= 1.-fore  # The uncompressed fringe already reaches the part.
        dx += (part-x)*.18*w
        dz -= (z+6)*.16*w
        dy += 13*w
        if lod >= 2:
            # At crowd distances compensate for the missing thickness of
            # the outer locks on the surviving shell, at no triangle cost.
            cover = smooth(y+dy, 30., 96.) * shell
            dx += x*.044*cover
            lift = {'guard': 4., 'guardF': 3., 'chef': 7., 'baker': 10. if lod == 3 else 4.}
            dy += lift[face]*cover
            dz += z*.035*cover
        return p + np.column_stack([dx, dy, dz])*.001

    # grade transports every split normal by the inverse transpose.
    grade(row, slice(None), place)
    if lod >= 2:
        x, y, z = (row['p'][shell]*1000 - [0., eye, 0.]).T
        tone = .82 + .14*np.cos(6.*np.arctan2(x, z)+y*.026)
        tone += .26*smooth(z, 0., 70.)*np.exp(-((y-75.)/40.)**2)
        weight = smooth(y, 10., 66.)[:, None]
        rgb = tone[:, None]*_CUT[face][3]
        row['rgb'][shell] = np.rint((1.-weight)*row['rgb'][shell] + weight*rgb)
    # Match pack._finalize at the actual stored precision. A few tiny
    # strokes and decimated corners change orientation at this scale.
    p = np.rint(row['p']*16384).astype('i8')
    n = np.rint(row['n']*127).astype('i8')
    a, b, c = p[tri].transpose(1, 0, 2)
    dot = (np.cross(b-a, c-a)*n[tri].sum(1)).sum(1)
    tri[dot < 0] = tri[dot < 0][:, [0, 2, 1]]
    row, tri = compact(row, tri[dot != 0])
    return row, tri, spans[0]


def _guides(face):
    # Spherical arcs from the part to staggered tips above the ears and
    # behind the nape. Gradually turn pinned hair toward the bun.
    part, sweep, twist, _ = _CUT[face]
    u = np.linspace(0., 1., 8)
    angles = (51, 67, 78, 92, 105, 118, 132, 144, 158, 172)
    for side in (-1, 1):
        for i, degrees in enumerate(angles, start=3):
            seed = 2.73*i + 1.4*side + part*.6
            q = degrees/180.
            az = np.deg2rad(side*degrees - 5*np.sin(seed))
            el = np.deg2rad(22*max(0., 1.-q*2.5) + 14. - 15.*q + 14.*np.sin(seed))
            if degrees in (78, 92):
                el = max(el, .155)
            end = [np.sin(az)*np.cos(el), np.sin(el), np.cos(az)*np.cos(el)]
            begin = np.array([part*(1.-q)*.009 + twist*.21*np.sin(seed), 1., .26-.76*q+sweep*.15])
            begin /= np.linalg.norm(begin)
            theta = np.arccos(np.dot(begin, end))
            path = np.outer(np.sin(theta*(1.-u)), begin) + np.outer(np.sin(theta*u), end)
            path /= np.sin(theta)
            curl = -side*sweep*np.sin(q*np.pi)*(1.-u)*2.
            curl += np.sin(np.pi*u)*(.12*np.sin(seed) + twist*q)
            x, _, z = path.T.copy()
            path[:, 0] = x*np.cos(curl) + z*np.sin(curl)
            path[:, 2] = z*np.cos(curl) - x*np.sin(curl)
            yield path, seed, 37. + 8.*np.sin(seed), 4.5 + 1.8*np.cos(seed)
    curve = np.column_stack(((1.-u)**2, 2.*u*(1.-u), u**2))
    for i, (root, bend, end, width, rise) in enumerate(_FRINGE[face]):
        yield unit(curve @ np.array([root, bend, end])), 1.8*i, width, rise


def _locks(face, lod, hair, tri, shell, eye, src):
    # Both near tiers sample the same dense source to keep the roots sewn
    # to the original hair as the mesh changes. All projections are in mm.
    start = np.array([0., eye+8., -8.])
    guides = list(_guides(face))
    rays = np.vstack([path for path, *_ in guides])

    def radius(points, triangles):
        d, _, _ = first_hit(start+300*rays, -rays, points*1000, triangles)
        return 300.-d

    head, faces = src.part(face, 0, 0)
    skin = radius(head['p'], faces[head['paint'][faces[:, 0]] == 1])
    if not (skin > 0).all():
        raise ValueError((face, 'guide misses the head'))
    cap = radius(hair['p'], tri[tri[:, 0] < shell])
    outer = radius(hair['p'], tri)
    # Follow the original fringe without climbing onto a bun or tucking
    # through the scalp at the temples, where the shell stops.
    size = np.maximum(skin+8., np.minimum(outer, np.maximum(skin+19., cap+18.)))
    for (path, seed, span, rise), r in zip(guides, size.reshape(len(guides), -1)):
        lift = np.array([0., 1.4, 3.5, 5., 5.2, 4.6, 3.4, .3])*(rise/5.)
        lift[0] = -3.
        r[1:-1] = .32*r[:-2] + .36*r[1:-1] + .32*r[2:]
        p = start + path*(r+lift)[:, None]
        p[1:-1] += .17*(p[2:]+p[:-2]-2*p[1:-1])
        width = span*np.array([.22, .62, .96, 1., .96, .70, .27, 0.])
        thick = width*(.30 + .06*np.sin(seed+.9))
        across = np.cross(path[0], p[1]-p[0])
        lock = sweep_lock(p, width, thick, across, samples=8 if lod else 13, sides=4 if lod else 8)
        if not lock['diagnostics']['ok']:
            raise ValueError((face, seed, lock['diagnostics']))
        v, f, rings = lock['vertices'], lock['faces'], lock['rings'][:-1]
        # Equal face weights keep the four-sided L1 tips from shading
        # backwards where the corner angles differ sharply.
        n = np.zeros_like(v)
        x, y, z = v[f].transpose(1, 0, 2)
        np.add.at(n, f, unit(np.cross(y-x, z-x))[:, None])

        # Stagger the painted crest across neighbouring locks and darken
        # the return side. The last two vertices are the end poles.
        rgb = np.full_like(v, _CUT[face][3])
        depth = np.linspace(0., 2*np.pi, rings.shape[1], endpoint=False)[None, :]
        light = np.maximum(np.sin(depth), 0.)
        front = np.clip((v[rings, 2]+80.)/160., 0., 1.)
        fall = v[rings, 1]-eye - (81 if face in ('guardF', 'baker') else 74)
        streak = np.exp(-((fall-7.*np.sin(seed+depth))/16.)**2)
        tone = .71 + .36*light + .077*np.cos(seed) + .059*np.cos(depth)
        tone = tone + .47*light*streak*front - .09*(1.-front)
        rgb[rings] *= tone[:, :, None]
        rgb[-2:] *= .70
        yield v*.001, unit(n), np.rint(rgb).astype('u1'), f.astype('u4')


def make(face, lod, src):
    """Return the local hair section in bind space at its original eye height."""
    eye = 1000.*src.meta['models'][face]['eye']
    row, tri, shell = _uncover(face, *src.part(face, 1, lod), eye, lod)
    if lod >= 2:
        return row, tri
    surface = (row, tri, shell) if lod == 0 else _uncover(face, *src.part(face, 1, 0), eye, 0)
    pieces, meshes, count = [row], [tri], len(row['p'])
    for p, n, c, f in _locks(face, lod, *surface, eye, src):
        # Inherit the shell's rigid Skull joint, paint ID and UV swatch.
        new = {k: np.repeat(v[:1], len(p), axis=0) for k, v in row.items()}
        new.update(p=p, n=n, rgb=c)
        pieces.append(new)
        meshes.append(f+count)
        count += len(p)
    return {k: np.concatenate([r[k] for r in pieces]) for k in row}, np.vstack(meshes)
