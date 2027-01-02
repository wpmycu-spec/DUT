"""Three daywear patterns fitted to the mint, sunflower and daisy turnarounds.

The cutting tables use millimetres at the original standing height. Every new
panel samples the deformed clothing block, including the waist and arm chains.
Keep source indices stable until the head and complexion have been fitted.
"""
import numpy as np
from charbuild.surfaces import first_hit, transverse_pairs
from street_source import dye, grade, influences, smooth, tint, unit
from street_menswear import _seam
from street_womenswear import _bounds, _patch


def _sew(row, tri, piece):
    extra, faces = piece
    start = len(row['p'])
    for key, data in extra.items():
        row[key] = np.concatenate((row[key], data.astype(row[key].dtype)))
    return np.vstack((tri, faces + start))


def _allowance(p, tri, normal, row, support):
    """Clear creases cut across the diagonal of a coarse panel.

    Test the quantised cloth. Allowance follows the casting direction at
    each corner so the same fitting works at the shoulder and centre back.
    """
    cloth = np.rint(row['p']*16384)
    q = np.rint(p*16384)
    inside = ((cloth[support].max(1) >= q.min(0)-200) &
              (cloth[support].min(1) <= q.max(0)+200)).all(1)
    for _ in range(18):
        pairs = transverse_pairs(q, tri, cloth, support[inside])
        if not len(pairs):
            return
        ids = np.unique(tri[pairs[:, 0]])
        p[ids] += normal[ids]*.00112
        q[ids] = np.rint(p[ids]*16384)
    raise ValueError('A fold comes through the panel')


def _sheet(row, support, centre, direction, ease, colour, width=None):
    """Project a two-dimensional cut onto a curved support, in millimetres.

    Rays can turn around the shoulders and sides. The fastening direction
    is also the order check for mirrored pieces. Preserve barycentric skin
    influences even for small parts sitting over a moving shoulder seam.
    """
    c, d = np.broadcast_arrays(np.stack(np.broadcast_arrays(*centre), -1),
                               np.stack(np.broadcast_arrays(*direction), -1))
    ny, nx, _ = c.shape
    base, out = c.reshape(-1, 3)*.001, unit(d.reshape(-1, 3))
    depth, face, bary = first_hit(base+.36*out, -out, row['p'], support)
    if (face < 0).any() or (depth > .36).any():
        raise ValueError(('Cut runs off backing cloth', base[(face < 0) | (depth > .36)][:6]))
    j, w = influences(row, support[face], bary)
    relief = .001*np.broadcast_to(ease, (ny, nx)).ravel()
    points = base + (.36-depth+relief)[:, None]*out
    ids = np.arange(len(points), dtype='u4').reshape(ny, nx)
    a, b, c, d = ids[:-1, :-1], ids[:-1, 1:], ids[1:, 1:], ids[1:, :-1]
    tri = np.stack([a, b, c, a, c, d], -1).reshape(-1, 3)
    if width is not None:
        bridge = points.reshape(ny, nx, 3)
        bridge[:, :, 0] = width*.001
        bridge[:, :, 2] = np.maximum(bridge[:, :, 2], bridge[:, ::-1, 2])
    allowance = 0. if width is not None else .0015
    points -= allowance*out
    _allowance(points, tri, out, row, support)
    points += allowance*out
    dy, dx = np.gradient(points.reshape(ny, nx, 3), axis=(0, 1))
    normal = unit(np.cross(dx, dy).reshape(-1, 3))
    if (normal*out).sum() < 0:
        normal *= -1
        tri = tri[:, ::-1]
    rgb = np.broadcast_to(colour, (ny, nx, 3)).reshape(-1, 3)
    part = dict(p=points, n=normal, j=j, w=w, rgb=np.rint(rgb).clip(0, 255),
                uv=np.broadcast_to([32768, 1638], (len(points), 2)), paint=np.zeros(len(points)))
    return part, tri


# Inner facing width at each course of the fitted open jackets. Keep the
# folded lining and the cloth moving together as the two fronts close.
_TRACK = [(1024, 41.1), (1027, 41.1), (1032, 40.2), (1053, 39.), (1055, 38.9),
          (1059, 38.9), (1066, 38.8), (1079, 38.6), (1088, 38.4), (1105, 38.1),
          (1134, 39.1), (1148, 40.), (1163, 41.4), (1180, 42.6), (1202, 42.8),
          (1228, 40.5), (1256, 37.9), (1278, 37.8)]
_HOOD = [(1026, 45.8), (1029, 45.7), (1033, 44.7), (1050, 43.3), (1052, 43.2),
         (1055, 43.2), (1061, 43.1), (1071, 42.9), (1078, 42.8), (1094, 42.5),
         (1123, 42.5), (1138, 42.7), (1154, 43.), (1170, 43.4), (1193, 43.2),
         (1218, 41.8), (1245, 40.), (1268, 39.2)]


def _fasten(row, support, lod, stations, drop, edge):
    """Inset zip tape and a small raised pull at the base of the open V."""
    h = np.array(stations)[:, 0].astype(float)
    h[0] += 1.
    h = h[:-1] - drop*smooth(h[:-1], 1170., 1040.)
    if lod == 2:
        h = h[2:]
    if lod == 3:
        h = h[[2, 6, 9, 11, 14]]
    y = h[:, None]
    x = np.array([-6., -4., -2., 2., 4., 6.]) if lod < 2 else np.array([-7., 7.])
    depth = [1.6, 2.8, 3.7, 3.7, 2.8, 1.6] if lod < 2 else 3.2
    colour = [edge, 'DBCFC4', 'FEFCF4', 'E5DED6', 'D8CDC1', edge] if lod < 2 else [edge, 'FDEEDF']
    # Both tape edges sit on real cloth. Bridge the narrow slit at x=0.
    return _sheet(row, support, (np.sign(x)*abs(x).max(), y, 0), (0, 0, 1),
                  depth, [dye(c) for c in colour], width=x)


def _close(row, cloth, stations, drop):
    h, opening = np.array(stations).T

    def fit(p):
        x, y, z = (p*1000).T
        front = smooth(z, 3., 52.)*smooth(abs(x), 106.-24.*smooth(y, 1160., 1200.), 47.)
        roll = smooth(y, h[-1]+29., h[-1]+4.)
        take = (np.interp(y, h, opening)-.6)*front*roll
        x = x-np.sign(x)*take
        # Ease over the front tee and flare slightly over the waistband.
        z = z + .239*take
        band = smooth(y, 1170., 1040.)*smooth(abs(x), 152., 113.)
        waist = .024*smooth(y, 1090., 1040.)*band if stations is _TRACK else 0.
        return .001*np.column_stack((x*(1+.073*band+waist), y-drop*band, z*(1+.097*band+waist)))

    grade(row, cloth & (np.isin(row['j'][:, 0], [0, 31]) | (row['p'][:, 1] > 1.17)), fit)


def _tab(row, tri, lod, height):
    if lod >= 2:
        return tri
    support = tri[np.all((abs(row['p'][tri, 0]) < .008), 1)]
    for y, w, h, colour, depth in [(height-5, 5.6, 6., 'B6A18A', 3.),
                                    (height-15, 4.1, 9., 'FFF2CF', 5.)]:
        a = np.arange(8)*np.pi/4
        edge = np.column_stack((w*np.sin(a), y+h*np.cos(a)))
        tri = _sew(row, tri, _patch(row, support, edge,
                                    [(1., .1, '756654'), (.97, depth, colour), (.65, depth+.5, colour)]))
    return tri


def _tapes(row, tri, coat, lod):
    """Weave the twin stripes through the sleeve and around the shoulder.

    Follow the arm's front/back sweep and the middle of the upper yoke.
    A split of the actual cloth follows a bent elbow even during a wave.
    """
    if lod == 3:
        return tri
    x, y, z = (row['p']*1000).T
    guide = np.interp(y, [893, 915, 942, 975, 1016, 1044, 1070, 1104, 1206, 1241, 1324],
                      [15, 12, 7, 1, -7, -11, -16, -16, -11, -9, -5])
    root = np.interp(y, [882, 936, 1023, 1114, 1219, 1264, 1306, 1330],
                     [199, 197, 176, 158, 142, 131, 89, 67])
    outside = coat & (y > 898) & (abs(x) > root)
    station = z-guide
    levels = [-11.93, -3.23, 3.23, 11.93]
    # Leave a few position quanta on either side of each new seam.
    for level in levels:
        d = station-level
        station = level + np.where(abs(d) < .16, np.where(d >= 0, .16, -.16), d)
    return _seam(row, tri, outside, station, levels,
                 [None, 'FFFEF6', None, 'FFFEF6', None], np.ones(len(x)))


def _waist_seam(row, tri, mask, height, tuck, flex):
    """Restore the bend between the hip and the waist on reduced skirts.

    A long diagonal from hem to waistband otherwise lifts through the
    jacket when the rider raises her knee. The lining bends lower down.
    """
    start = len(row['p'])
    mask = np.pad(mask, (0, start-len(mask)))
    tri = _seam(row, tri, mask, row['p'][:, 1], [height], [], np.ones(start))
    # _seam leaves matching edges for two different dyes. Here the cloth
    # is continuous. Use the second lip to mix in Waist, then weld it.
    half = (len(row['p'])-start)//2
    edge = np.arange(start, start+half)
    row['j'][edge+half] = [31, 0, 0, 0]
    row['w'][edge+half] = [255, 0, 0, 0]
    anchors = np.column_stack((edge, edge+half))
    weights = np.broadcast_to([flex, 1.-flex], (half, 2))
    row['j'][edge], row['w'][edge] = influences(row, anchors, weights)
    tri[tri >= start+half] -= half
    for key in row:
        row[key] = row[key][:start+half]

    def draw(p):
        x, y, z = p.T
        k = 1.-tuck*smooth(y, height-.025, height)
        return np.column_stack((k*x, y, k*z))

    grade(row, np.r_[mask, np.ones(half, bool)], draw)
    return tri


def _mint(lod, row, tri, lo, hi):
    r, g, b = row['rgb'].astype(float).T
    x, y, _ = row['p'].copy().T
    coat = (lo[0] < -.2) & (hi[0] > .2)
    collar = (lo[1] > 1.25) & (hi[1] > 1.35) & (hi[1] < 1.37)
    band = (lo[1] > 1.05) & (hi[1] < 1.10) & (hi[0] > .08) & (lo[0] < -.08)
    skirt = row['paint'] == 7
    # Unpick the open teeth, the old enamel star and the polo buttons.
    retire = ((lo[1] > 1.26) & (hi[1] < 1.346)) | ((lo[1] > .99) & (hi[1] < 1.29) & ~band & (hi[2] > .025))
    tri = tri[~retire[tri[:, 0]]]
    shell = '85B5A6'
    tint(row, coat, shell, np.where(b-r < 32, g/251., b/243.).clip(.58, 1.08))
    tint(row, collar, '79A99B', (b/234.).clip(.59, 1.08))
    tint(row, band, 'FFF1D9', (.58+.44*b/105.).clip(.65, 1.02))
    tint(row, skirt, 'FFF3DF', (.594+.423*b/111.).clip(.646, 1.03))
    tint(row, skirt & (r > 136), '75A79C', (.59+.44*r/255.))
    tint(row, (hi[1] < .28) & (b > r+36), '84B6A9', b/244.)
    tint(row, (hi[1] < .04) & (r > b+70), 'A0A98E', r/219.)

    def pleat(p):
        x, y, z = p.T
        fall = smooth(y, 1.026, .797)
        return np.column_stack((x*(1+.050*fall), y-.021*fall,
                                z*(1+(.029+.135*smooth(z, -.064, .070))*fall)))

    def sleeve(p):
        x, y, z = p.T
        cuff = smooth(y, .881, .918)
        puff = .091*np.exp(-((y-.934)/.109)**2)*cuff*smooth(abs(x), .133, .165)
        cx = np.sign(x)*(.195-.174*(y-.95))
        return np.column_stack((x+(x-cx)*puff, y, z+(z-.004)*puff))

    grade(row, skirt, pleat)
    grade(row, coat & (abs(x) > .122) & (y < 1.20), sleeve)
    _close(row, coat, _TRACK, 21.)
    support = tri[coat[tri].all(1)]
    tri = _tapes(row, tri, coat, lod)
    tri = _sew(row, tri, _fasten(row, support, lod, _TRACK, 21., '758E86'))
    tri = _tab(row, tri, lod, 1255.)
    if lod < 2:
        for side in (-1, 1):
            welt = np.array([(68, 1094), (74, 1092), (81, 1068), (89, 1041),
                             (84, 1038), (75, 1067)]) * [side, 1]
            tri = _sew(row, tri, _patch(row, support, welt,
                                        [(1., -.5, shell), (.92, 1.5, '557E76'), (.66, 2.9, 'FAF5EB')]))
    if lod:
        tri = _waist_seam(row, tri, skirt, .971, .14 if lod == 3 else .03, .36)
        if lod >= 2:
            lining = (lo[1] > .76) & (lo[1] < .81) & (hi[1] > 1.01) & ~skirt
            tri = _waist_seam(row, tri, lining, .872, .18 if lod == 3 else .09, 0.)
    return row, tri


def _sunflower(row, tri, support, lod):
    """Dark seed centre and turned outer petals above the split pouch."""
    if lod == 3:
        return tri
    x, y = 73., 1195.
    if lod < 2:
        stem = [(71, 1179), (75, 1179), (76, 1164), (75, 1143), (71, 1143), (72, 1165)]
        leaf = [(0, 0), (4, 9), (11, 14), (21, 15), (18, 7), (11, 2)]
        for part in (stem, np.array(leaf)+[73, 1152], np.array(leaf)*[-1, 1]+[74, 1149]):
            tri = _sew(row, tri, _patch(row, support, part,
                                        [(1., 1., '648341'), (.91, 2., '7C9B33'), (.48, 3.4, 'BEC746')]))
    count = (12, 10, 6)[lod]
    theta = np.arange(count*2)*np.pi/count
    radius = np.where(np.arange(2*count) % 2, 18.4, 25.)
    petals = np.column_stack((x+.89*radius*np.sin(theta), y+radius*np.cos(theta)))
    courses = [(1., .1, 'D49316'), (.98, 2.7, 'FFDE21'), (.81, 3.9, 'FFF24C'),
               (.57, 4.3, 'FFCF0A'), (.42, 4.3, 'B56621'), (.35, 5.6, '804122'), (.24, 6., 'A66224')]
    return _sew(row, tri, _patch(row, support, petals, courses[::2] if lod == 2 else courses))


def _pouch(row, support, side, lod):
    y = np.array([1014, 1016, 1021, 1028, 1033, 1041, 1054, 1068, 1082, 1096,
                  1107, 1111, 1113])[:, None]
    width = np.interp(y, [1014, 1019, 1046, 1090, 1107, 1113], [88, 94, 94, 71, 64, 60])
    u = np.array([0., .04, .26, .53, .74, .90, .95, .982, 1.])
    if lod == 1:
        u, y, width = u[::2], y[::2], width[::2]
    x = side*(10+(width-10)*u)
    # Highlight the returned upper lip and darken the open sloping welt.
    shade = np.interp(u, [0., .04, .90, .95, .982, 1.], [.85, 1., .99, 1.17, .91, .68])
    shade = shade*np.interp(y, [1014, 1019, 1107, 1111, 1113], [.67, .92, 1., 1.09, .8])
    lift = np.interp(u, [0., .14, .75, .95, 1.], [2., 4., 5., 5.8, 1.45])
    return _sheet(row, support, (x, y, 0), (0, 0, 1), lift, dye('FEA349')*shade[..., None])


def _sun(lod, row, tri, lo, hi):
    r, g, b = row['rgb'].astype(float).T
    x, y, _ = row['p'].copy().T
    coat = (lo[1] > 1.02) & (lo[1] < 1.03) & (hi[1] > 1.30)
    hood = (lo[1] > 1.19) & (hi[1] < 1.345) & (lo[2] < -.120)
    sleeves = (lo[1] > 1.09) & (hi[1] > 1.29) & (hi[1] < 1.31)
    cords = (lo[1] > 1.11) & (lo[2] > .073) & ((lo[0] > .054) | (hi[0] < -.054))
    hardware = (lo[1] > 1.002) & (hi[1] < 1.26) & (lo[2] > .035) & (row['uv'][:, 0] == 32768)
    beads = (lo[1] > .84) & (hi[1] < .89)
    retire = (hardware & ~cords) | beads
    tri = tri[~retire[tri[:, 0]]]
    denim = row['uv'][:, 0] < 32768
    tint(row, coat | hood, 'FFA044', np.where(r-g < 18, .99, r/249.).clip(.54, 1.06))
    tint(row, denim & (b-r > 39), '6885A7', b/189.)
    tint(row, denim & (b > r+12) & (b-r <= 39), 'A8BBD1', b/251.)
    tint(row, (hi[1] < .18) & (r > b+68), 'FF984A', r/248.)

    def flared(p):
        x, y, z = p.T
        k = smooth(y, 1.257, 1.135)
        return np.column_stack((x+.216*(x-.136*np.sign(x))*k, y+.029*k, z+.132*(z+.014)*k))

    def turn(p):
        x, y, z = p.T
        k = smooth(y, .962, .824)
        return np.column_stack((x*(1+.024*k), y-.011*k, z*(1+.045*k)))

    def drape(p):
        x, y, z = p.T
        fold = smooth(z, -.03, -.119)
        return np.column_stack((x*(1+.053*fold), y-.010*fold, z+.007*fold))

    grade(row, hood, drape)
    grade(row, denim, turn)
    grade(row, sleeves, flared)
    _close(row, coat, _HOOD, 41.)
    support = tri[coat[tri].all(1)]
    if cords.any():
        # Keep the crimped aglets hanging as a unit, clear of the sunflower.
        p = row['p'][cords]
        p[:, 0] -= .031*np.sign(p[:, 0])
        slide = smooth(p[:, 1], 1.191, 1.119)
        p[:, 2] += .0047 - .023*slide
        row['p'][cords] = p
    tone = np.clip(g/215., .56, 1.05)
    station = y-.39*(abs(x)-.145)
    tri = _seam(row, tri, sleeves, station, [1.153], ['F9913B', 'FFF5E5'], tone)
    tri = _sew(row, tri, _fasten(row, support, lod, _HOOD, 41., 'CE8042'))
    tri = _tab(row, tri, lod, 1244.)
    tri = _sunflower(row, tri, support, lod)
    if lod < 2:
        for side in (-1., 1.):
            tri = _sew(row, tri, _pouch(row, support, side, lod))
    return row, tri


def _denim(cut):
    """Extend zhixia_knit.paint's straight grain into the bib and straps.

    Continue the trouser scale within the same atlas swatch. The extra cloth
    starts a new length of fabric so no triangle spans the atlas boundary.
    """
    part, tri = cut
    x, y, z = part['p'].T
    grain = 24200 + 5888*(y-.96)
    across = 3584 + 18240*x - 3840*z
    part['uv'] = np.rint(np.column_stack((grain, across))).astype('u2')
    return part, tri


def _bib(row, support, back, lod):
    """Front and rear bibs rise together out of one joined waist seam."""
    heights = [981, 984, 987, 993, 1004, 1010, 1018, 1027, 1034, 1041, 1056,
               1074, 1094, 1115, 1137, 1154]
    heights += [1167, 1171, 1174] if back else [1171, 1188, 1205, 1218, 1221, 1224]
    y = np.r_[heights[:-1:(1, 2, 3, 3)[lod]], heights[-1]][:, None]
    # Sides meet exactly at ±90 degrees and turn under each arm above the belt.
    opening = np.interp(y, [1027, 1041, 1074, 1115, 1154, 1174] if back else
                        [1027, 1041, 1074, 1115, 1171, 1224],
                        [90., 81., 62., 54., 48., 46.] if back else [90., 78., 61., 53., 45., 46.])
    v = np.linspace(-1., 1., (29, 19, 11, 9)[lod])
    if lod < 2:
        v = np.r_[-1., -.984, -.964, v[1:-1], .964, .984, 1.]
    a = np.deg2rad(v*opening)
    fade = 1.-.14*np.sin(a)**2
    edge = np.interp(abs(v), [0., .954, .964, .984, 1.], [1., 1., 1.32, .91, .67])
    top = np.interp(y, [981., 984., 987., 1004., heights[-3], heights[-2], heights[-1]],
                    [.68, 1.33, .89, 1., .94, 1.30, .71])
    colour = dye('7796B8')*(fade*edge*top)[..., None]
    out = (np.sin(a), 0, (-1 if back else 1)*np.cos(a))
    allowance = (3., 4., 5.5, 8.)[lod] + 2.65*smooth(y, 1077, 1041)
    return _denim(_sheet(row, support, (0, y, 0), out, allowance, colour))


def _strap(row, support, side, lod):
    # The cross sections start just under the brass hooks, roll over the top
    # of the shoulder, then return behind the rear bib. Register to the tee.
    a = np.linspace(.26, 3.34, (37, 23, 15, 12)[lod])[:, None]
    u = np.linspace(-1., 1., (7, 5, 3, 3)[lod])
    if lod == 0:
        u = np.array([-1., -.86, -.75, 0., .75, .86, 1.])
    x = side*(62.+7.*np.sin(a)-13.*smooth(a, 1.60, 2.8)+14.5*u)
    rise = np.interp(a, [.26, .52, .90, 1.45, 2.20, 2.65, 3., 3.34], [7., 7., 3., 5., 5., 3., 6., 7.])
    seam = np.interp(abs(u), [0., .75, .86, 1.], [1., .97, 1.35, .68])
    if lod >= 2:
        seam = np.ones_like(u)
    cut = _sheet(row, support, (x, 1174, 0), (0, np.sin(a), np.cos(a)), rise+lod,
                 dye('6E90B3')*seam[:, None])
    return _denim(cut)


def _chest_pocket(row, support, lod):
    y = np.array([1062., 1065., 1067., 1071., 1089., 1110., 1130., 1143., 1146.,
                  1150., 1155., 1163., 1166., 1168.])[:, None]
    u = np.r_[-1., -.97, -.93, -.84, -.8, -.775, -.50, -.24, 0., .24, .50, .775, .8, .84, .93, .97, 1.]
    if lod:
        u, y = u[::2], np.vstack([y[:-1:2], y[-1]])
    x = (58.+2.*smooth(y, 1062., 1167.))*u
    rise = 16.*abs(u)**2.5*smooth(y, 1116., 1062.)
    turn = np.interp(y, [1062, 1065, 1067, 1071, 1143, 1146, 1150, 1163, 1166, 1168],
                     [.63, 1.41, .94, 1., .76, 1.35, .96, .91, 1.44, .75])
    stitch = np.interp(abs(u), [0., .775, .80, .84, .93, .97, 1.], [1., .99, .74, 1.25, .9, 1.4, .55])
    ease = np.interp(y, [1062, 1071, 1143, 1150, 1168], [2.5, 3.8, 4., 6., 5.])
    return _denim(_sheet(row, support, (x, y+rise, 0), (0, 0, 1), ease+lod,
                         dye('7899BD')*(turn*stitch)[..., None]))


def _hardware(row, tri, support, lod):
    for side in (-1, 1):
        buckle = [(53, 1231), (56, 1235), (74, 1235), (77, 1231),
                  (77, 1210), (74, 1207), (56, 1207), (53, 1210)]
        rim = [(1., .1, '7E5019'), (1., 1.8, 'CB903B'), (.87, 3.8, 'FFE18A'),
               (.75, 3.1, 'CE942F'), (.67, 2., '724927'), (.64, 1.8, '5D7C9D')]
        tri = _sew(row, tri, _patch(row, support, np.array(buckle)*[side, 1.], rim))
        for x, y, radius in [(63, 1198, 7.6), (48, 1157, 3.8)]:
            a = np.arange(12)*np.pi/6
            stud = np.column_stack((side*(x+radius*np.sin(a)), y+radius*np.cos(a)))
            tri = _sew(row, tri, _patch(row, support, stud, [(1., 0., '704820'),
                           (.94, 1.7, 'C18026'), (.77, 3.3, 'FFE798'), (.45, 3.5, 'DA9730')]))
    if lod == 0:
        a = np.arange(16)*np.pi/8
        radius = np.where(np.arange(16) % 2, 6., 10.)
        flower = np.column_stack((np.sin(a)*radius, 1125+np.cos(a)*radius))
        tri = _sew(row, tri, _patch(row, support, flower, [(1., .5, 'FFF4DC'), (.85, 1.9, 'FFFAED'),
                                   (.39, 2.3, 'FFECB9'), (.32, 2.8, 'F5B332')]))
    return tri


def _daisy(lod, row, tri, lo, hi):
    r, g, b = row['rgb'].astype(float).T
    u = row['uv'][:, 0]
    shirt = (lo[1] > .98) & (hi[1] > 1.38)
    sleeves = (lo[1] > 1.08) & (hi[1] > 1.30) & (hi[1] < 1.34)
    denim = (u >= 22500) & (u < 32768)
    # Remove the old cardigan's button tape, all fasteners and embroidery.
    trim = (lo[1] > .98) & (hi[1] < 1.289) & (lo[2] > .04)
    tri = tri[~trim[tri[:, 0]]]
    woven = (shirt | sleeves) & (u < 22500)
    tint(row, woven, 'FFF0D7', (r/248.).clip(.70, 1.05))
    row['uv'][woven] = (32768, 1638)
    tint(row, denim & ((g > 190) | (lod >= 2)), '7796B8', g/228.)
    tint(row, (hi[1] < .105) & (r > g+30) & (b >= g-4), 'F7E8CE', r/246.)

    def tuck(p):
        x, y, z = p.T
        q = smooth(y, 1.045, .992)
        return np.column_stack((x*(1-.106*q), y, z*(1-.184*q)))

    def puff(p):
        x, y, z = p.T
        cx = np.sign(x)*(.146-.120*(y-1.145))
        a = np.arctan2(x-cx, z+.011)
        gathers = np.sin(11*a+19*y)*smooth(y, 1.245, 1.175)
        k = smooth(y, 1.129, 1.166)*np.exp(-((y-1.177)/.074)**2)*(.306+.052*gathers)
        return np.column_stack((x+(x-cx)*k, y+.013*smooth(y, 1.195, 1.123), z+(z+.011)*k))

    def trouser(p):
        x, y, z = p.T
        swing = smooth(y, .89, .42)*smooth(y, .080, .222)
        return np.column_stack((x*(1+.054*smooth(abs(x), .031, .125)*swing), y, z*(1+.078*swing)))

    grade(row, shirt & (row['p'][:, 1] < 1.05), tuck)
    grade(row, sleeves, puff)
    grade(row, denim, trouser)
    if lod == 3:
        # The far cut collapses the hip into one thigh-to-waist diagonal.
        # Restore its horizontal seat seam, keeping both lips with Torso.
        start = len(u)
        tri = _seam(row, tri, denim, row['p'][:, 1], [.926], [None, None], np.ones(start))
        row['w'][start:] = [255, 0, 0, 0]
        row['j'][start:] = 0
        denim = row['uv'][:, 0] < 32768
        shirt = np.r_[shirt, np.zeros(len(row['p'])-start, bool)]
    backing = tri[(shirt | denim)[tri].all(1) & (row['p'][tri, 1].max(1) > .968)]
    top = tri[shirt[tri].all(1)]
    start = len(tri)
    for back in (False, True):
        tri = _sew(row, tri, _bib(row, backing, back, lod))
    front = tri[start:]
    for side in (-1., 1.):
        tri = _sew(row, tri, _strap(row, top, side, lod))
    if lod < 3:
        tri = _sew(row, tri, _chest_pocket(row, front, lod))
    if lod < 2:
        tri = _hardware(row, tri, tri[start:], lod)
    return row, tri


def make(style, outfit, lod, row, tri):
    lo, hi = _bounds(row, tri)
    if (style, outfit) == ('mint', 'qinghe'):
        return _mint(lod, row, tri, lo, hi)
    if (style, outfit) == ('sun', 'xiacheng'):
        return _sun(lod, row, tri, lo, hi)
    if (style, outfit) == ('daisy', 'zhixia'):
        return _daisy(lod, row, tri, lo, hi)
    raise ValueError((style, outfit))
