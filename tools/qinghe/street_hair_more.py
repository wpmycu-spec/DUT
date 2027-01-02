"""Restyle five pedestrian haircuts and make matching pins in bind space."""
import numpy as np

from charbuild.locks import sweep_lock
from charbuild.surfaces import first_hit
from street_hair import _spans
from street_source import compact, dye, grade, smooth, unit


# The combs, bow, and trailing front strands are separate objects at
# the end of the hair sections. These cuts are checked against mesh seams.
_END = {'mint': (18787, 3980, 683, 239), 'sun': (16066, 3916, 717, 268),
        'daisy': (16346, 3770, 797, 313)}

# Shadow, local colour and edge light. The fitted locks already contain
# separate return, ink and crest strokes. Preserve their relative values.
_RAMP = {'coast': (45, '261A22', '3A2B2A', '835944'),
         'oat': (52, '271D27', '4B3431', '8B634F'),
         'mint': (96, '39232A', '714A40', 'C08B70'),
         'sun': (74, '301C27', '573834', 'AA7561'),
         'daisy': (56, '211625', '433033', '815954')}


def _comb(style, face, lod, src, origin):
    row, tri = src.part(face, 1, lod)
    if style in _END:
        end = _END[style][lod]
        if end not in _spans(row['p'], tri):
            raise ValueError((face, lod, 'hair cut breaks a lock'))
        row = {k: v[:end] for k, v in row.items()}
        tri = tri[tri[:, 0] < end]
    # Use the original eye plane as the horizontal datum. Units below
    # are mm. Leave the fringe clear of the lashes and the frame temples.
    def fit(p):
        x, y, z = (p*1000.-origin).T
        top = smooth(y, 23., 114.)
        front = smooth(z, 14., 82.)
        if style == 'coast':
            # Bring the split closer to the centre and open a fuller wave
            # over the temple. Turn the short nape in toward the collar.
            nape = smooth(-y, 8., 112.) * smooth(-z, 4., 40.)
            dx = .077*x*top - 8.*front*top + 6.*np.sin(.041*y)*front*smooth(y, 8., 45.)
            dy = 8.*top + 15.*nape
            dz = 5.*front*top + 7.*nape
        elif style == 'oat':
            # Tuck the outer ends and let a softer peak fall over the part.
            turn = np.exp(-((y-62.)/50.)**2)*front*smooth(y, 11., 46.)
            dx = x*(.094*top-.02*turn) - 13.*turn + 9.*front*top
            dy = 13.*top - 4.*turn
            dz = 4.*top + 3.*turn
        elif style == 'mint':
            # Turn up the underside of the bob, out of the collar as the
            # rider raises her chin. Keep the outer layer at jaw height.
            tips = smooth(-y, 0., 88.)
            nape = smooth(-y, 5., 92.)*smooth(-z, -8., 38.)
            flair = np.exp(-((y+46.)/36.)**2)
            dx = x*(.055*flair-.032*top)*smooth(abs(y), 12., 52.)
            dx += 7.*top*front - 4.*smooth(y, 0., 62.)*front
            dy = 4.*tips + 19.*nape + 7.*smooth(y, 94., 162.)
            dz = 8.*smooth(-z, 74., 163.) + 4.*tips - 54.*nape*smooth(z, -172., -55.)
        elif style == 'sun':
            # Wave and shorten the *free* ponytail, fading displacement
            # to zero at its hinge. Leave the Skull/Tail transition sewn.
            tail = smooth(-z, 101., 178.)*smooth(-y, -155., 43.)
            curl = np.sin(.025*y+.010*x)
            cheek = smooth(z, 16., 56.)*smooth(-y, 14., 62.)
            dx = tail*(16.*curl + .047*x) + .09*x*cheek*np.sin(.065*y)
            dy = -.118*y*tail
            dz = tail*(12.*np.sin(.023*y+1.4)-9.) + 4.*np.sin(.07*y)*cheek
            # Roll the underside away from the hood at the back.
            dz -= 31.*smooth(-y, 18., 115.)*smooth(-z, 32., 92.)*smooth(z, -237., -138.)
        else:
            # A gently staggered S-curve down the back with wisps at
            # the temples. Preserve the full depth around the shoulders.
            wave = smooth(-y, -10., 185.)
            dx = x*wave*(.086*np.sin(.031*y)-.131)+5.*top*front
            # Preserve cover where L1 drops a layer over the left brow.
            dy = (3. if lod == 1 else -4.)*top - wave*(24.+11.*np.cos(x*.045))*smooth(-y, 208., 433.)
            dz = wave*(10.*np.sin(.029*y+.003*x)-16.)
            back = smooth(-y, -15., 142.)*smooth(z, -238., -75.)
            dz -= back*(38.+17.*np.exp(-((y+115.)/92.)**2))
        return p + np.column_stack((dx, dy, dz))*.001

    grade(row, slice(None), fit)
    mid, *colors = _RAMP[style]
    ramp = np.array([dye(c) for c in colors])
    scale = row['rgb'][:, 0].astype(float)/mid
    colors = [np.interp(scale, [.54, 1., 2.24], channel) for channel in ramp.T]
    row['rgb'][:] = np.rint(np.column_stack(colors))
    return row, tri


def _sweep(guide, width, thickness, across, sides, samples, color, profile='ellipse', roll=0.):
    lock = sweep_lock(guide, width, thickness, across, sides=sides, samples=samples,
                      profile=profile, roll=roll)
    if not lock['diagnostics']['ok']:
        raise ValueError(lock['diagnostics'])
    v, f = lock['vertices'], lock['faces']
    a, b, c = v[f].transpose(1, 0, 2)
    n = np.zeros_like(v)
    np.add.at(n, f, unit(np.cross(b-a, c-a))[:, None])
    # Pigment wraps around the section without a camera-facing plane.
    rings = lock['rings'][:-1] if lock['pointed'] else lock['rings']
    angle = np.arange(sides)[None, :]*(2*np.pi/sides)
    s = lock['s'][:len(rings), None]
    light = np.sin(angle)
    base, shine = map(dye, color)
    rgb = np.tile(.78*base, (len(v), 1))
    crest = np.clip((light+.6)*.53-.15*np.cos(2.*np.pi*s), 0., 1.)
    rgb[rings] = base + (shine-base)*crest[:, :, None]
    return v, unit(n), np.rint(rgb).astype('u1'), f.astype('u4')


def _surface(p, tri, base, dirs):
    ray = unit(dirs)
    d, face, _ = first_hit(base+300.*ray, -ray, p, tri)
    if np.any(face < 0):
        raise ValueError('hair pin misses the hair')
    return base + (300.-d[:, None])*ray


# Directions from just behind the eye plane. Each light lock springs out
# of the dark crest, follows its curve and narrows toward a different tip.
_LOCKS = {
    'coast': [
        ((10, 108, 36), (-22, 130, 111), (-91, 52, 35), 9., 4.),
        ((15, 91, 66), (-10, 108, 137), (-39, 21, 109), 8., 3.),
        ((15, 101, 43), (45, 116, 107), (95, 55, 16), 10., 4.),
        ((10, 110, 25), (39, 136, 48), (78, 94, -34), 5., 3.),
        ((4, 122, 11), (-55, 113, -29), (-74, 63, -68), 7., 4.),
        ((23, 122, 5), (24, 130, -73), (19, 76, -95), 8., 4.),
    ],
    'oat': [
        ((9, 106, 39), (-34, 109, 82), (-83, 34, 50), 13., 5.),
        ((8, 106, 43), (-12, 101, 106), (-31, 34, 108), 9., 3.),
        ((8, 113, 23), (34, 116, 105), (87, 36, 66), 18., 4.),
        ((12, 110, 36), (58, 134, 72), (99, 49, 4), 8., 5.),
    ],
}


def _fringe(style, p, tri, lod):
    u = np.linspace(0., 1., 29)
    blend = np.column_stack(((1.-u)**2, 2.*u*(1.-u), u**2))
    guides = _LOCKS[style]
    rays = np.vstack([unit(blend @ np.array(ctrl)) for *ctrl, _, _ in guides])
    root = np.array([0., 10., -5.])
    points = _surface(p, tri, root, rays)
    height = ((points-root)*rays).sum(1).reshape(-1,len(u))
    for i, (_, _, _, width, lift) in enumerate(guides):
        path = rays.reshape(-1, len(u), 3)[i, ::4]
        # Bridge the valleys between combed strands. Keep the roots
        # below the surface even where a flyaway crosses the guide.
        distance = np.abs(u[::4, None]-u[None, :])
        h = np.max(height[i] - 45.*distance, axis=1)
        h[1:-1] = .17*h[:-2]+.66*h[1:-1]+.17*h[2:]
        h[0] = height[i, 0]
        h += [-4., .3, lift*.92, lift*1.45, lift*1.46, lift*1.33, lift*1.06, 1.4]
        line = root + path*h[:, None]
        line[1:-1] += .15*(line[:-2]+line[2:]-2.*line[1:-1])
        span = width*np.array([.25,.63,.93,1.,.9,.68,.38,0.])
        across = np.cross(path[0], line[1]-line[0])
        gold = ('72462D', 'D2A168') if i < 3 else ('5D3826', 'B28758')
        color = gold if style == 'coast' else ('382430','916452')
        yield _sweep(line, span, span*.35, across, 8 if not lod else 4,
                     13 if not lod else 8, color, 'lens')


def _clips(p, tri, lod):
    for i in range(2):
        # The bars splay slightly towards the ear. Smooth out grooves in
        # the supporting fringe, keeping the clasp under the enamel.
        t = np.linspace(0., 1., 7)
        angle = -.99 + .46*t + .055*i
        ray = np.column_stack((np.sin(angle), np.zeros_like(t), np.cos(angle)))
        base = np.column_stack((0.*t, 76.+21.*i-(13.+4.*i)*t, 0.*t))
        path = _surface(p, tri, base, ray)
        r = ((path-base)*ray).sum(1)
        r = np.max(r[None, :]-np.abs(t[:, None]-t[None, :])*12., axis=1)
        # The reduced side locks sit deeper. Tuck the closed end of
        # each slide through the remaining groove at its stored LOD.
        tuck = (0., 2.4, 5., 11.)[lod] * (1.-.6*t)
        path = base + (r + 1.25 - tuck)[:, None]*ray
        path[1:-1] += .23*(path[:-2]+path[2:]-2.*path[1:-1])
        spans = np.array([.54,1.,1.,1.,1.,1.,.54])
        if lod >= 2:
            path, spans = path[::3], spans[::3]
        yield _sweep(path, 12.*spans, 6.*spans, [0, 1, 0], 8 if not lod else 4,
                     12 if not lod else len(path), ('427B70','C8FFDE'))


def _bow(lod):
    # Short folded grosgrain loops in front of the original tie pivot.
    sides = (12, 8, 4, 4)[lod]
    n = (12, 6, 3, 3)[lod]
    band = [[0., 160., -78.], [0., 170., -94.], [0., 180., -110.]]
    yield _sweep(band, [50., 63., 49.], [54., 66., 56.], [1., 0., 0.], sides,
                 min(5, n), ('B35212','FFAC30'))
    for side in (-1, 1):
        path = np.array([[4., 193., -75.], [36., 203., -76.], [63., 209., -84.]])
        path[:, 0] *= side
        path[:, 1] += side*np.array([0., 1., 3.])
        yield _sweep(path, [17., 38., 39.], [14., 29., 21.], [0, side, .18],
                     sides, n, ('DC6510', 'FFBF4F'), 'lens', side*np.array([.1, -.4, -.2]))
        if lod < 2:
            path = np.array([[6., 185., -76.], [34., 176., -76.], [67., 162., -80.]])
            path[:, 0] *= side
            yield _sweep(path, [21., 24., 30.], [9., 14., 9.], [0., side, .35],
                         sides, n, ('B4520D', 'FFAD36'), 'lens')
    path = [[0.,176.,-71.],[0.,189.,-69.],[0.,201.,-70.]]
    yield _sweep(path, [15., 24., 17.], [17., 25., 16.], [-1., 0., 0.], sides, n,
                 ('C65B0D','FFD776'))


def _daisy(p, tri, lod):
    # A daisy pin set into the swept lock just above the temple.
    out = unit(np.array([[.73, .19, .70]]))[0]
    along = unit(np.cross([[0., 1., 0.]], out))[0]
    up = np.cross(out, along)
    center = _surface(p, tri, [0., 45., 0.], out[None])[0]
    if lod < 2:
        for i in range(11):
            a = 2.*np.pi*i/11. + .24
            u = along*np.cos(a)+up*np.sin(a)
            rise = 1.3*np.sin(2.6*i)
            path = center + np.outer([4., 20., 26.], u)+np.outer([2., 5., 6.+rise], out)
            yield _sweep(path, [5., 12., 6.], [3., 5., 3.], np.cross(out, u),
                         8 if not lod else 4, 7 if not lod else 3, ('D0B29E', 'FFFFFA'))
    else:
        yield _sweep(center+np.outer([-1., 4., 6.], out), [38., 48., 33.], [38., 48., 33.],
                     along, 8, 3, ('FFF1DF','FFFFFA'))
    # Keep the stud sunk through the simplified temple on the far mesh.
    path = center + np.outer([(-3., -3., -6., -13.)[lod], 6., 11.], out)
    yield _sweep(path, [11., 20., 12.], [11., 20., 12.], along, (12, 8, 4, 4)[lod],
                 (5, 3, 3, 3)[lod], ('E38B11', 'FFD242'))


def make(style, face, lod, src):
    """Keep root weights and use L0 support for identical accessory positions."""
    origin = np.array([0., src.meta['models'][face]['eye']*1000., 0.])
    row, tri = _comb(style, face, lod, src, origin)
    if style == 'sun':
        extra = _bow(lod)
    elif style in ('mint', 'daisy') or lod < 2:
        support, triangles = _comb(style, face, 0, src, origin) if lod else (row, tri)
        points = support['p']*1000.-origin
        if style in _LOCKS:
            extra = _fringe(style, points, triangles, lod)
        else:
            build = _clips if style == 'mint' else _daisy
            extra = build(points, triangles, lod)
    else:
        extra = ()
    pieces, indices, count = [row], [tri], len(row['p'])
    # New pins and short forelocks ride rigidly with the skull.
    for p, n, rgb, triangles in extra:
        piece = {k: np.repeat(v[:1], len(p), axis=0) for k, v in row.items()}
        piece.update(p=(p+origin)*.001, n=n, rgb=rgb)
        pieces.append(piece)
        indices.append(triangles+count)
        count += len(p)
    row = {k: np.concatenate([r[k] for r in pieces]) for k in row}
    tri = np.vstack(indices)
    # Recheck tiny split-normal strokes at the archive's actual resolution.
    p = np.rint(row['p']*16384).astype('i8')
    n = np.rint(row['n']*127).astype('i8')
    a, b, c = p[tri].transpose(1, 0, 2)
    dot = (np.cross(b-a, c-a)*n[tri].sum(1)).sum(1)
    tri[dot < 0] = tri[dot < 0][:, [0, 2, 1]]
    return compact(row, tri[dot != 0])
