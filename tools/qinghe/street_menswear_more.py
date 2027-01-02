"""Two additional campus outfits. All patterns are fitted in the 1.65 m rest pose."""
import numpy as np
from street_source import dye, grade, influences, smooth, tint, unit
from street_menswear import HIKE, _panel, _seam, _settle


# Placket, buttons, breast pocket, collar, old accessories, sleeves, arms, jeans.
CAMP = [(2112, 5590, 6412, 6714, 7150, 7809, 9041, 18713),
        (901, 2084, 2305, 2417, 2710, 3001, 3472, 6712),
        (167, 422, 442, 451, 490, 500, 664, 961),
        (40, 110, 110, 114, 123, 123, 174, 262)]


def _palm(lod):
    # Tapered brush strokes in mm. Each frond curls down from the crown.
    strokes = [(-5, -39, -1, -22, 0, 0), (0, 0, -16, 11, -22, -4),
               (0, 0, 16, 11, 22, -6), (0, 0, -12, 0, -14, -17),
               (0, 0, 12, 1, 15, -15), (0, 0, -2, 15, -13, 15),
               (0, 0, 6, 17, 14, 13)]
    t = np.linspace(0, 1, (5, 3, 3)[lod])[None, :, None]
    a, b, c = np.array(strokes).reshape(-1, 3, 2).transpose(1, 0, 2)[:, :, None, :]
    mid = (1-t)**2*a+2*t*(1-t)*b+t*t*c
    dx, dy = ((1-t)*(b-a)+t*(c-b)).transpose(2, 0, 1)
    normal = np.stack((-dy, dx), 2) / np.hypot(dx, dy)[..., None]
    radius = np.broadcast_to(1.3+2.1*np.sin(np.pi*t)-.94*t, dx.shape+(1,)).copy()
    radius[0] = 3.1-1.47*t[0]
    p = np.stack((mid+normal*radius, mid-normal*radius), 2)
    left = np.arange(p.size//4).reshape(dx.shape)[:, :-1, None]*2
    return p.reshape(-1, 2), (left+[0, 1, 2, 1, 3, 2]).reshape(-1, 3)


def _print(row, tri, support, lod, patterns, direction):
    """Wrap the motifs around the front, back and curved sleeve panels.

    Sample the supporting triangle's normals and bone weights at each stroke.
    The same brush shape then follows the shirt as the arm rises.
    """
    from charbuild.surfaces import first_hit
    pattern, faces = _palm(lod)
    points = []
    for u, y, scale, tilt in patterns:
        c, s = np.cos(tilt), np.sin(tilt)
        points.append(pattern @ [[c, s], [-s, c]]*scale+[u, y])
    xy = np.concatenate(points)*.001
    n = len(xy)
    faces = (faces[None, :, :]+len(pattern)*np.arange(len(points))[:, None, None])
    faces = faces.reshape(-1, 3).astype('u4')
    # Work in a front-facing local frame, including on the outward sleeves.
    up = [0., 1., 0.]
    basis = np.array((np.cross(up, direction), up, direction))
    base = row['p'] @ basis.T
    origin = np.column_stack((xy, np.full(n, .35)))
    rays = np.broadcast_to([0., 0., -1.], origin.shape)
    d, face, bary = first_hit(origin, rays, base, support)
    if (face < 0).any() or (d > .35).any():
        raise ValueError(('Palm outside the fabric', xy[(face < 0) | (d > .35)][0]))
    p = np.column_stack((xy, .351-d))
    _settle(p, faces, {'p': base}, support)
    j, w = influences(row, support[face], bary)
    normals = unit((row['n'][support[face]]*bary[..., None]).sum(1))
    ink = np.broadcast_to(dye('895c40'), (n, 3))
    patch = dict(p=p @ basis, n=normals, j=j, w=w, paint=np.zeros(n, 'u1'),
                 rgb=np.rint(ink), uv=np.broadcast_to([32768, 1638], (n, 2)))
    start = len(row['p'])
    for key, v in patch.items():
        row[key] = np.concatenate((row[key], v.astype(row[key].dtype)))
    return np.concatenate((tri, faces+start))


def _coast(lod, row, tri):
    a, buttons, pocket, collar, pins, sleeve, arms, jeans = CAMP[lod]
    i = np.arange(len(row['p']))
    x, y, z = row['p'].T
    r, g, b = row['rgb'].astype(float).T
    outer = (i >= a) & (i < arms)
    shoe = (i >= arms) & (i < jeans) & (y < .14)
    tri = tri[(tri[:, 0] < pins) | (tri[:, 0] >= sleeve)]
    tint(row, outer, 'becfc3', np.clip(.65+.35*g/66., .65, 1.12))
    tint(row, (i >= buttons) & (i < pocket), 'e3cc9c', np.clip(.67+g/220., .56, 1.1))
    tint(row, i >= jeans, 'dac6a9', np.clip(.34+.66*g/133., .66, 1.12))
    tint(row, shoe, 'f0ebe2', np.clip(.77+.23*g/65., .68, 1.04))

    def roomy(p):
        x, y, z = p.T
        low = smooth(y, 1.055, .861)
        opening = smooth(abs(x), .124, .064)*smooth(z, .035, .087)*smooth(y, 1.344, 1.19)
        cuff = smooth(abs(x), .148, .184)*smooth(y, 1.272, 1.113)*smooth(y, 1., 1.075)
        dx = .005*np.clip(x/.03, -1., 1.)*cuff*smooth(abs(x), .18, .222)-.006*np.clip(x/.03, -1., 1.)*opening
        dy = -.021*low+.018*cuff
        return p+np.stack((dx, dy, z*(.031*low+.05*cuff)), 1)

    def wide(p):
        x, y, z = p.T
        calf = smooth(y, .65, .37)
        return p+np.stack(((x-.079*np.clip(x/.03, -1., 1.))*.075*calf, 0*y, z*.055*calf), 1)

    grade(row, outer, roomy)
    grade(row, i >= jeans, wide)
    if lod == 3:
        return tri
    body = (i >= a) & (i < buttons)
    breast = (i >= pocket) & (i < collar)
    sleeves = (i >= sleeve) & (i < arms)
    front = [(-102, 1271, .80, -.22), (93, 1236, .86, .27),
             (-78, 1198, .96, -.27), (68, 1151, .79, .32),
             (-86, 1078, .86, -.03), (98, 1026, 1., .09),
             (-105, 919, 1., -.19), (115, 916, .79, .28)]
    back = [(-97, 1325, .81, .14), (74, 1311, .93, -.19),
            (-33, 1222, 1., .15), (87, 1179, .88, -.19),
            (-68, 1111, .92, -.31), (34, 1083, .97, .24),
            (-102, 989, .89, .07), (104, 1024, .82, -.23),
            (-15, 964, .99, .31), (-76, 887, .94, -.24), (83, 902, .76, .11)]
    tri = _print(row, tri, tri[(body | breast)[tri].all(1)], lod, front, (0, 0, 1))
    backs = np.flatnonzero((tri[:, 0] >= a) & (tri[:, 0] < buttons))
    tri = _print(row, tri, tri[backs], lod, back, (0, 0, -1))
    sides = tri[(tri[:, 0] >= sleeve) & (tri[:, 0] < arms)]
    for side in (1, -1):
        stamps = [(187*side, 1219, .89, .15*side), (159*side, 1300, .72, -.11*side)]
        tri = _print(row, tri, sides, lod, stamps, (0, 0, 1))
        tri = _print(row, tri, sides, lod, [(-2, 1190, .96, -.27)], (side, 0, 0))
    return tri


def _kangaroo(row, tri, lod, support):
    # Fold the two slash openings out from the pouch. Their rolled edges
    # catch a light strip above a deeper shadow at the return.
    u = np.array(([-1, -.977, -.94, -.91, -.88, -.79, -.61, -.37, 0,
                   .37, .61, .79, .88, .91, .94, .977, 1],
                  [-1, -.94, -.88, -.72, -.41, 0, .41, .72, .88, .94, 1],
                  [-1, -.89, -.49, 0, .49, .89, 1],
                  [-1, -.84, 0, .84, 1])[lod])[None, :]
    v = np.array(([0, .02, .056, .12, .22, .35, .49, .63, .80, .92, .97, .99, 1],
                  [0, .05, .19, .34, .57, .78, .93, .97, 1],
                  [0, .07, .31, .67, .92, 1], [0, .32, .67, 1])[lod])[:, None]
    rim = np.minimum(np.minimum(v, 1-v), 1-abs(u))
    x = u*(.121-.037*smooth(v, .13, 1.08))
    y = .915+.179*v+.004*abs(u)**6*(1-v)**6
    lip = np.exp(-((abs(u)-.94)/.05)**2)*smooth(v, .13, .29)*smooth(v, 1., .94)
    z = (.001, .002, .005, .009)[lod]+.004*smooth(rim, 0, .065)+.005*lip+.008*(1-u*u)*np.sin(np.pi*v)
    z += .004*smooth(abs(u), .8, 1.)*smooth(v, .55, .28)
    tone = .77+.22*smooth(rim, 0, .07)+.07*lip
    return _panel(row, tri, x, y, z, dye('fae8d2')*tone[..., None], support)


def _cords(row, tri, lod):
    if lod == 3:
        return tri
    u = np.linspace(-1, 1, (5, 3, 3)[lod])[None, :]
    v = np.array(([0, .012, .089, .095, .11, .21, .35, .51, .67, .79, .86, .92, 1],
                  [0, .08, .105, .34, .64, .83, .93, 1],
                  [0, .09, .14, .66, 1])[lod])[:, None]
    for side in (1, -1):
        x = side*(.045-.006*v+.0015*np.sin(v*5))+u*(.0047-.0009*(v > .09))
        y = 1.151+.007*side+v*(.199-.007*side)
        z = .114+.013*smooth(y, 1.31, 1.165)+.0026*(1-u*u)
        tip = np.where(v[..., None] < .095, dye('85776a'), dye('fff4de'))
        tri = _panel(row, tri, x, y, z, tip*(1.04-.25*u*u)[..., None])
    return tri


def _oat(lod, row, tri):
    a, pants, hood, pockets, zips, boots = HIKE[lod]
    i = np.arange(len(row['p']))
    x, y, z = row['p'].T
    r, g, b = row['rgb'].astype(float).T
    coat = (i >= a) & (i < pants) & ~((y > 1.35) & (r-g > 40) & (r-g < 77))
    leg = (i >= pants) & (i < hood) & (r-g < 30)
    cowl = (i >= hood) & (i < pockets)
    toggles = cowl & (abs(x) > .066) & (z > .086) & (y < 1.364)
    tri = tri[((tri[:, 0] < pockets) | (tri[:, 0] >= boots)) & ~toggles[tri].all(1)]
    shade = np.where(r-g > 75, .38+.62*r/248., .85+.15*g/71.)
    tint(row, coat, 'fae8d2', shade)
    tint(row, cowl, 'f9e6cd', np.clip(.29+.71*g/72., .65, 1.08))
    tint(row, leg, '707659', np.clip(.21+.79*g/74., .56, 1.13))
    tint(row, i >= boots, 'f3e9d6', np.clip(.55+.45*r/197., .71, 1.08))
    tint(row, (i >= boots) & (g < 92), '536553', np.clip(.48+.52*g/60., .73, 1.13))

    def fleece(p):
        x, y, z = p.T
        side = smooth(abs(x), .145, .173)
        rib = smooth(y, 1.12, .889)*(1-side)
        cuff = side*smooth(y, .88, .94)*smooth(y, 1.28, 1.09)
        full = smooth(y, 1.32, 1.17)*smooth(y, .893, .983)
        dx = .005*np.clip(x/.03, -1., 1.)*cuff+x*.022*rib
        dz = z*(.061*full+.029*rib+.076*cuff)
        return p+np.stack((dx, -.023*rib, dz), 1)

    def jogger(p):
        x, y, z = p.T
        calf = smooth(y, .78, .48)*smooth(y, .17, .25)
        dx = (x-.087*np.clip(x/.03, -1., 1.))*.133*calf
        dz = (z+.009)*.123*calf
        return p+np.stack((dx, -.032*smooth(y, .39, .159), dz), 1)

    grade(row, coat, fleece)
    grade(row, leg, jogger)
    support = tri[coat[tri].all(1)]
    x, y, z = row['p'].T
    station = z+.012-.019*smooth(y, .26, .65)
    piping = [-.016, -.009, .009, .016] if lod < 2 else [-.012, .012]
    trim = [None, 'f5e7d2', None, 'f5e7d2', None] if lod < 2 else [None, 'f5e7d2', None]
    tri = _seam(row, tri, leg & (abs(x) > .089), station, piping, trim, np.clip(.4+.6*g/74., .7, 1.08))
    tri = _kangaroo(row, tri, lod, support)
    return _cords(row, tri, lod)


def make(style, outfit, lod, row, tri):
    expected, cuts, build = {'coast': ('jiangxu', CAMP, _coast),
                             'oat': ('wenyu', HIKE, _oat)}[style]
    blocks = np.searchsorted(cuts[lod], tri, side='right')
    if outfit != expected or (blocks != blocks[:, :1]).any() or cuts[lod][-1] >= len(row['p']):
        raise ValueError((outfit, lod, 'Archive layout has changed'))
    tri = build(lod, row, tri)
    a, b, c = np.rint(row['p']*16384)[tri].transpose(1, 0, 2)
    return row, tri[np.any(np.cross(b-a, c-a), axis=1)]
