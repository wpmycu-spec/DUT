"""Three casual cuts for the outdoor cast, in the 165 cm fitting space.

The archive has one surface per outfit. These are the boundaries of the
*objects* written by pack.cut at each LOD, after vertex-fetch optimisation.
Two folds can share a seam while their normals, swatches and weights differ.
Keep those vertices separate. New cloth is inserted only in the walker's copy.
"""
import numpy as np
from street_source import anchor, dye, grade, influences, smooth, tint, unit


# Jersey, embroidered ball, shorts, skin/socks, shoes.
COURT = [(4092, 12409, 13157, 17485, 20941), (1053, 3699, 3840, 5291, 6383),
         (149, 628, 628, 960, 1163), (31, 206, 206, 297, 348)]
# Shell, pants, hood, cargo pockets, zips, boots.
HIKE = [(2656, 14870, 24733, 28374, 29962, 32197),
        (251, 3080, 5107, 5705, 6079, 6604),
        (86, 664, 1044, 1125, 1177, 1204),
        (30, 253, 349, 372, 394, 394)]
# Oxford, buttons, pointed pocket, collar, sleeves, arms, chinos.
OXFORD = [(2112, 5590, 6412, 6714, 7150, 8882, 18964),
          (891, 2281, 2558, 2684, 3005, 3581, 6337),
          (167, 447, 472, 481, 521, 625, 911),
          (40, 112, 112, 116, 127, 154, 238)]


def _seam(row, tri, mask, station, levels, dyes, shade):
    """Cut through actual triangles and split the corner colours on each seam.

    Both sides get identical positions and joint influences. In the standing
    and bent poses a narrow stripe therefore stays part of the sleeve.
    """
    level = np.searchsorted(levels, station)
    for k, h in enumerate(levels):
        high = station[tri] > h
        split = mask[tri].all(1) & high.any(1) & ~high.all(1)
        if not split.any():
            continue
        # Start the triangle at the only point on its side of the cut.
        flags = high[split]
        odd = (flags.sum(1) == 1)
        first = np.argmax(flags == odd[:, None], 1)
        a, b, c = np.take_along_axis(tri[split], (first[:, None]+np.arange(3))%3, 1).T
        edges = np.stack((np.r_[a, a], np.r_[b, c]), 1)
        edges, inverse = np.unique(np.sort(edges, axis=1), axis=0, return_inverse=True)
        i, j = edges.T
        t = (h-station[i])/(station[j]-station[i])
        n, m = len(station), len(i)
        u, v = inverse.ravel().reshape(2, -1)+n
        d, e = u+m*odd, v+m*odd
        f, g = u+m*(~odd), v+m*(~odd)
        tri[split] = np.column_stack((a, d, e))
        rest = np.stack([f, b, c, f, c, g], 1).reshape(-1, 3)
        tri = np.concatenate((tri, rest.astype('u4')))

        def interp(array):
            return (1-t[:, None])*array[i]+t[:, None]*array[j]
        joints, w = influences(row, edges, np.column_stack((1-t, t)))
        extra = dict(p=interp(row['p']), n=unit(interp(row['n'])),
                     rgb=np.rint(interp(row['rgb'])), uv=np.rint(interp(row['uv'])),
                     j=joints, w=w, paint=row['paint'][i])
        for name, v in extra.items():
            v = v.astype(row[name].dtype)
            row[name] = np.concatenate((row[name], v, v))
        tone = interp(shade[:, None]).ravel()
        shade = np.r_[shade, tone, tone]
        mask = np.r_[mask, np.ones(2*m, bool)]
        level = np.r_[level, np.full(m, k), np.full(m, k+1)]
        station = np.r_[station, np.full(2*m, h)]
    for k, color in enumerate(dyes):
        if color:
            tint(row, mask & (level == k), color, shade)
    return tri


def _rugby(face, lod, row, tri):
    a, badge, shorts, legs, shoes = COURT[lod]
    i = np.arange(len(row['p']))
    x, y, z = row['p'].T
    r, g, b = row['rgb'].astype(float).T
    base, cream, trim, navy = (
        ('7c2a40', 'f8e8d7', 'dda451', '33384f') if face == 'guard' else
        ('28516d', 'e5f2ed', '5ec3b0', '2d3d47'))
    top = (i >= a) & (i < badge) & (r-g < 40)
    chest = top & (g-r > 14)
    short = (i >= shorts) & (i < legs)
    shoe = (i >= shoes) & (g-r > 8)
    # The old basketball crest was sewn above the knit on its own mesh.
    tri = tri[(tri[:, 0] < badge) | (tri[:, 0] >= shorts)]
    tint(row, top & ~chest, cream, np.clip(g/244., .70, 1.04))
    hem = top & (y < .91)
    tint(row, chest, base, np.clip(g/79., .67, 1.17))
    tint(row, hem & ~chest, base, np.clip(g/248., .71, 1.01))
    collar = top & (abs(x) < .081) & (y > 1.3)
    tint(row, collar & (r-g > 11), base, np.clip(g/226., .65, 1.04))
    if lod < 2:
        cuff = top & (abs(x) > .125) & (y > 1.121) & (y < 1.184) & (b-g > 4)
        tint(row, cuff, base, np.clip(g/230., .59, 1.04))
    tint(row, short & (r < 180), navy, np.clip(b/51., .67, 1.24))
    tint(row, short & (r >= 180), cream, g/250.)
    tint(row, shoe, base, np.clip(g/74., .67, 1.04))
    tint(row, (i >= shoes) & (r > 198), cream, np.clip(g/245., .73, 1.05))

    def cut(p):
        x, y, z = p.T
        side = smooth(abs(x), .113, .15)
        cuff = side*smooth(y, 1.32, 1.185)
        low = smooth(y, 1.11, .886)
        # End the flare below the inside return of the shorts at 653 mm.
        knee = smooth(y, .648, .592)
        dx = x*.048*smooth(y, .854, 1.)*smooth(y, 1.11, 1.015)
        # Allow room at the inner elbow when the cuff sits lower. The
        # coarsest mesh joins the armpit to the cuff with a single face.
        inner = smooth(abs(x), .158, .143)*smooth(abs(x), .117, .134)
        dx -= .0024*np.sign(x)*inner*smooth(y, 1.24, 1.17)*smooth(y, 1.09, 1.13)
        dx += .006*np.sign(x)*cuff*smooth(abs(x), .164, .219)
        dz = z*(.066*cuff+.037*low+.044*knee)
        drop = (.048, .046, .042, .008)[lod]
        dy = -.036*low-drop*cuff*smooth(y, 1., 1.135)
        dy += knee*(.001-.65*(y-.572))
        return p+np.stack((dx, dy, dz), 1)

    grade(row, top | short, cut)
    x, y, z = row['p'].T
    # The contrast band stops at the side seams. The cream raglan panels
    # continue over the shoulders, leaving the centre back plain.
    panel = chest & ((z > -.008) | (y > 1.27))
    height = y+.005*(x/.125)**2
    height += .64*(abs(x)-.062)*smooth(y, 1.258, 1.312)
    if lod < 2:
        lines = ([1.113, 1.123, 1.14, 1.223, 1.237, 1.247] if face == 'guard' else
                 [1.111, 1.129, 1.155, 1.214, 1.225, 1.231])
        tri = _seam(row, tri, panel, height, [*lines, 1.36],
                    [None, trim, base, cream, base, trim, None, cream], np.clip(g/79., .77, 1.06))
    else:
        tri = _seam(row, tri, panel, height, [1.136, 1.228],
                    [None, cream, None], np.clip(g/79., .80, 1.04))
    return tri


def _settle(p, faces, row, tri):
    """Clear raised zippers, buttons and folds between projected corners.

    Work at DUTC precision and check against the panels already stitched on.
    Move each affected corner once per pass, by 1/1024 metre.
    """
    from charbuild.surfaces import transverse_pairs
    cloth = np.rint(row['p']*16384)
    panel = np.rint(p*16384)
    nearby = cloth[tri]
    upper = panel.max(0) + [0, 0, 128]
    overlap = (nearby.min(1) < upper) & (nearby.max(1) > panel.min(0))
    below = tri[overlap.all(1)]
    for _ in range(8):
        pairs = transverse_pairs(panel, faces, cloth, below)
        if not len(pairs):
            return
        corners = np.unique(faces[pairs[:, 0]])
        p[corners, 2] += 1/1024
        panel[corners, 2] += 16
    raise ValueError('Trim catches the underlying garment')


def _panel(row, tri, x, y, z, rgb, support=None):
    """A small gridded pattern, wound from bottom left. With a support mesh,
    z denotes clearance and skinning is sampled directly from the old cloth.
    The high collar is drafted in 3D and shares the rigid hood attachment.
    """
    x, y, z = np.broadcast_arrays(x, y, z)
    n = x.size
    ids = np.arange(n, dtype='u4').reshape(x.shape)
    a, b, c, d = ids[:-1, :-1], ids[:-1, 1:], ids[1:, 1:], ids[1:, :-1]
    faces = np.stack([a, b, c, a, c, d], -1).reshape(-1, 3)
    xy = np.column_stack((x.ravel(), y.ravel()))
    if support is not None:
        depth, j, w = anchor(row, support, xy)
        z = z + depth.reshape(x.shape)
    else:
        j = np.zeros((n, 4), 'u1')
        w = np.zeros_like(j)
        w[:, 0] = 255
    p = np.stack((x, y, z), axis=-1)
    if support is not None:
        _settle(p.reshape(n, 3), faces, row, tri)
    dy, dx = np.gradient(p, axis=(0, 1))
    normal = unit(np.cross(dx, dy).reshape(n, 3))
    rgb = np.broadcast_to(rgb, (*x.shape, 3))
    values = dict(p=p.reshape(n, 3), n=normal, j=j, w=w, paint=np.zeros(n, 'u1'),
                  rgb=np.rint(rgb.reshape(n, 3)).clip(0, 255),
                  uv=np.broadcast_to([32768, 1638], (n, 2)))
    start = len(row['p'])
    for key, v in values.items():
        row[key] = np.concatenate((row[key], v.astype(row[key].dtype)))
    return np.concatenate((tri, faces+start))


def _stand(row, tri, lod, color):
    # Rise, half-width, front and side depths (mm), lining shade. Fold the
    # last two rows back towards the neck to give the upper edge a return.
    shape = np.array([
        [1283, 26, 105, 101, .71], [1305, 46, 118, 89, .90],
        [1324, 67, 121, 78, .95], [1355, 88, 121, 64, 1.00],
        [1381, 97, 116, 49, 1.02], [1386, 98, 113, 48, .84],
        [1391, 98, 112, 45, 1.02], [1395, 96, 108, 41, 1.10],
        [1392, 90, 100, 41, .71], [1355, 58, 67, 34, .55]])
    if lod >= 2:
        shape = shape[[0, 1, 3, 6, 9]]
    height, width, centre, edge, shade = shape.T[:, :, None]
    mid = np.linspace(0., 1., (6, 4, 3, 2)[lod])[None, :]
    half = 7 + (width-7)*mid
    x = np.column_stack((-half[:, ::-1], np.full(len(half), -4.5),
                        np.full(len(half), 4.5), half))
    u = abs(x)/width
    # Tuck the lining into the hood on both sides of the neck.
    y = height + 12*u*u - 21*smooth(u, .70, 1.)
    zipline = abs(x) < 5
    z = centre + (edge-centre)*u**2.25 + zipline
    tone = np.where(zipline[..., None], dye('39353a'), dye(color))
    return _panel(row, tri, x*.001, y*.001, z*.001, tone*shade[..., None])


def _pulls(row, tri, lod, support, color):
    # Woven tabs fold over the sliders and hang clear of the ripstop panel.
    if lod == 3:
        return tri
    u = np.linspace(-1., 1., (5, 3, 2)[lod])[None, :]
    t = np.linspace(0., 1., (10, 6, 4)[lod])[:, None]
    for x0, x1, y0, y1 in ((.042, .051, 1.166, 1.251),
                           (.094, .079, .953, 1.047), (-.094, -.079, .953, 1.047)):
        x = (1-t)*x0 + t*x1 + u*(.006-.002*t**4)
        y = (1-t)*y0 + t*y1 + .002*abs(u)**4*(1-t)
        z = .0035 + .002*(1-t) + .001*(1-u*u)
        tone = (1.04-.16*abs(u)**4)*(1-.12*t**4)
        tri = _panel(row, tri, x, y, z, dye(color)*tone[..., None], support)
    return tri


def _windbreaker(face, lod, row, tri):
    a, pants, hood, pockets, zips, boots = HIKE[lod]
    i = np.arange(len(row['p']))
    x, y, z = row['p'].T
    r, g, b = row['rgb'].astype(float).T
    shell, yoke, cord, cargo = (
        ('325344', 'aeb696', 'ffb637', '535d74') if face == 'coach' else
        ('304762', '97b7c4', 'ff8454', '535560'))
    coat = (i >= a) & (i < pants) & ~((y > 1.35) & (r-g > 40) & (r-g < 77))
    leg = (i >= pants) & (i < hood) & (r-g < 30)
    cowl = (i >= hood) & (i < pockets)
    bag = (i >= pockets) & (i < zips)
    zipper = (i >= zips) & (i < boots)
    # Retire the old stitched mountain emblem alongside the breast zip.
    badge = zipper & (x > .064) & (y > 1.25)
    tri = tri[~badge[tri].all(1)]
    rib = coat & (abs(x) < .010) & (z > .095) & (r-g < 20)
    neck = coat & (y > 1.30) & (abs(x) < .093) & (r-g > 75)
    # The two distant tiers fold the zip into the jacket body. Re-cut
    # those faces too, or the yoke would interpolate all the way to the hem.
    if lod >= 2:
        rib[:] = False
    fabric = coat & ~rib & ~neck
    shade = np.where(r-g > 75, .32+.68*r/248., .80+.20*g/71.)
    tint(row, coat & ~rib, shell, shade)
    tint(row, cowl, shell, np.clip(g/74., .52, 1.08))
    tape = cowl & (abs(x) > .071) & (z > .086) & (y < 1.351)
    tint(row, tape, cord, np.clip(.7+g/180., .77, 1.04))
    tint(row, zipper & (r-g > 65), shell, np.clip(r/245., .55, .93))
    tint(row, leg | (bag & (r-g < 25)), cargo, np.clip(g/75., .53, 1.13))

    def shell_cut(p):
        x, y, z = p.T
        side = smooth(abs(x), .138, .169)
        hem = smooth(y, 1.155, .897)*(1-side)
        fullness = smooth(y, 1.32, 1.15)*smooth(y, .926, .982)
        dx = .003*np.sign(x)*side*fullness + x*.038*hem
        dx -= .0015*np.sign(x)*side*smooth(y, .947, .911)*smooth(abs(x), .193, .177)
        dy = -.022*hem
        dz = z*(.041*hem+.048*fullness)
        return p+np.stack((dx, dy, dz), 1)

    def hood_cut(p):
        x, y, z = p.T
        rear = smooth(z, -.036, -.146)
        fall = rear*smooth(y, 1.383, 1.234)
        return p+np.stack((x*.07*fall, -.021*fall, -.011*rear), 1)

    def leg_cut(p):
        x, y, z = p.T
        knee = y-.466-.37*(abs(x)-.085)
        calf = smooth(y, .65, .43)*smooth(y, .165, .228)
        pleat = .055*np.exp(-((knee-.021)/.018)**2)-.043*np.exp(-(knee/.014)**2)
        dx = (x-.083*np.sign(x))*.10*calf
        dz = (z+.006)*(.081*calf+pleat)
        return p+np.stack((dx, 0*y, dz), 1)

    grade(row, coat | zipper, shell_cut)
    grade(row, cowl, hood_cut)
    grade(row, leg | bag, leg_cut)
    support = tri[(coat | zipper)[tri].all(1)]
    x, y, z = row['p'].T
    # A single bias-cut yoke wraps the shoulders and drops into two points
    # over the upper arms. Its seam continues across the back below the hood.
    arm = smooth(abs(x), .126, .185)
    bodice = 1.204+(.46 if face == 'coach' else -.38)*np.clip(x, -.135, .135)
    station = y - (bodice*(1-arm)+(1.105+.95*abs(z+.016))*arm)
    tri = _seam(row, tri, fabric, station, [0.], [None, yoke], shade)
    if lod == 2:
        # At this tier the tape lies on the seven surviving torso rings.
        x = np.array([-.006, .006])[None, :]
        y = np.linspace(.871, 1.29, 7)[:, None]
        tri = _panel(row, tri, x, y, .005, dye('35393f'), support)
    tri = _stand(row, tri, lod, shell)
    return _pulls(row, tri, lod, support, cord)


def _patch_pockets(row, tri, lod, support, cloth, trim, dip):
    # Two bellows pockets with turned-under edges. The folded flap overlaps
    # the top of each pocket, so its short shadow follows the lifted fabric.
    for sign in (1, -1):
        width = (.042, .042, .040, .034)[lod]
        mid = sign*.093
        u = np.array(([-1, -.965, -.88, -.67, -.4, 0, .4, .67, .88, .965, 1],
                      [-1, -.90, -.62, 0, .62, .90, 1],
                      [-1, -.74, 0, .74, 1], [-1, 0, 1])[lod])[None, :]
        v = np.array(([0, .014, .048, .13, .29, .48, .67, .86, 1],
                      [0, .05, .18, .45, .73, 1], [0, .17, .61, 1], [0, .5, 1])[lod])[:, None]
        rim = np.minimum(1-abs(u), v*2.)
        x = mid + u*(width-.001*(1-v))
        y = 1.089+.121*v + .007*abs(u)**6*(1-v)**6 - .003*sign*u
        z = .001 + .0029*smooth(rim, 0, .095) + .0016*(1-u*u)
        tone = .79+.22*smooth(rim, 0, .115)-.11*smooth(v, .75, .94)
        tri = _panel(row, tri, x, y, z, dye(cloth)*tone[..., None], support)
        if lod == 3:
            continue
        v = np.array(([0, .05, .16, .44, .81, .95, 1],
                      [0, .14, .64, 1], [0, .26, 1])[lod])[:, None]
        x = mid + u*(width+.002)
        y = 1.189 + .044*v - dip*(1-abs(u))*(1-v) - .003*sign*u
        edge = np.minimum(np.minimum(v, 1-v), 1-abs(u))
        z = .0067+.0029*smooth(edge, 0, .13)-.005*v**4
        tone = .79+.20*smooth(edge, 0, .1)+.11*v
        tri = _panel(row, tri, x, y, z, dye(trim)*tone[..., None], support)
        if lod < 2:
            # A small domed horn stud above the pointed edge.
            a = np.linspace(-1., 1., 5 if lod == 0 else 3)
            u, v = np.meshgrid(a, a)
            x = mid + .0036*u*np.sqrt(1-.5*v*v)
            y = 1.195 + .0036*v*np.sqrt(1-.5*u*u)
            dome = (1-u*u)*(1-v*v)
            color = dye('d7ab76')*(.72+.37*dome[..., None])
            tri = _panel(row, tri, x, y, .010+.002*dome, color, support)
    return tri


def _overshirt(face, lod, row, tri):
    a, buttons, pocket, collar, sleeve, arms, jeans = OXFORD[lod]
    i = np.arange(len(row['p']))
    x, y, z = row['p'].T
    r, g, b = row['rgb'].astype(float).T
    cloth, turnup, denim, tee = (
        ('a36740', 'b77c4d', '364259', 'fff1db') if face == 'shirt' else
        ('597568', '759182', '474949', 'eae6d3'))
    outer = (i >= a) & (i < arms)
    # Replace the single high breast pocket without changing body indices.
    tri = tri[(tri[:, 0] < pocket) | (tri[:, 0] >= collar)]
    support = tri[(tri[:, 0] >= a) & (tri[:, 0] < buttons)]
    twill = outer & (b-r > 14)
    shade = np.clip(b/219., .54, 1.15)
    tint(row, twill, cloth, shade)
    tint(row, twill & (i >= sleeve) & (y < 1.048), turnup, shade)
    tint(row, outer & ~twill, cloth, np.clip(r/224., .54, 1.08))
    tint(row, (i < a) & (r-g < 15), tee, np.clip(g/249., .65, 1.04))
    tint(row, i >= jeans, denim, np.clip(r/225., .62, 1.15))

    def cut(p):
        x, y, z = p.T
        sleeve = smooth(abs(x), .113, .158)*smooth(y, 1.27, 1.071)*smooth(y, .891, .983)
        hem = smooth(y, .997, .825)
        opening = smooth(abs(x), .122, .060)*smooth(z, .034, .085)*smooth(y, 1.33, 1.19)
        dx = x*.027*hem - .009*np.sign(x)*opening
        dx += (.006*np.sign(x)+.08*(x-.181*np.sign(x)))*sleeve
        dy = -.020*smooth(abs(x), .07, .151)*hem - .007*sleeve
        dz = z*(.026*hem+.066*sleeve)
        return p+np.stack((dx, dy, dz), 1)

    def straight(p):
        x, y, z = p.T
        calf = smooth(y, .683, .396)
        dx = (x-.078*np.sign(x))*.118*calf
        dz = z*.069*calf
        return p+np.stack((dx, .003*calf, dz), 1)

    grade(row, outer, cut)
    grade(row, i >= jeans, straight)
    return _patch_pockets(row, tri, lod, support, cloth, turnup,
                          .010 if face == 'shirt' else .002)


def make(face, outfit, lod, row, tri):
    """Dress the supplied body copy. The outer adapter owns head and skin."""
    build, cuts = {'linyue': (_rugby, COURT), 'wenyu': (_windbreaker, HIKE),
                   'chenzhou': (_overshirt, OXFORD)}[outfit]
    blocks = np.searchsorted(cuts[lod], tri, side='right')
    if (blocks != blocks[:, :1]).any() or cuts[lod][-1] >= len(row['p']):
        raise ValueError((outfit, lod, 'Archive layout has changed'))
    tri = build(face, lod, row, tri)
    # Discard triangles whose inserted edge vanishes at archive precision.
    a, b, c = np.rint(row['p']*16384)[tri].transpose(1, 0, 2)
    return row, tri[np.any(np.cross(b-a, c-a), axis=1)]
