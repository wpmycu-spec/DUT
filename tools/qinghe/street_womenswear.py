"""Campus daywear on the three fitted student blocks, in metres, facing +Z.

Keep the live arm, wrist, foot and skirt chains. Tailoring acts on connected
pieces (including UV splits) and the embroidery travels with its backing.
The inset patterns are drawn in millimetres on the front orthographic view.
"""
import numpy as np

from street_source import anchor, dye, grade, smooth, tint, unit
from pack import _islands


def _bounds(row, tri):
    """Keep paint and joint splits. Only use welds to identify a sewn piece."""
    p = row['p']
    groups = _islands(np.ascontiguousarray(p, dtype='f'), tri)
    island = np.empty(len(p), dtype=int)
    island[tri] = groups[:, None]
    lo = np.full((groups.max() + 1, 3), np.inf)
    hi = -lo.copy()
    np.minimum.at(lo, island, p)
    np.maximum.at(hi, island, p)
    return lo[island].T, hi[island].T


def _patch(row, support, edge, courses):
    """A turned edge, raised welt and face on the registered clothing.

    Courses go from the hidden return to the centre. Each ring follows the
    cloth independently, including the yoke at the high end of the collar.
    """
    edge = np.asarray(edge, float) * .001
    centre = edge.mean(axis=0)
    a = edge - centre
    if np.linalg.det(a[:2]) < 0:
        a = a[::-1]
    count = len(a)
    rings = [centre + scale*a for scale, depth, colour in courses]
    xy = np.vstack(rings + [centre])
    depth = np.repeat([d for _, d, _ in courses], count)
    pigment = np.repeat([dye(c) for _, _, c in courses], count, axis=0)
    z, j, w = anchor(row, support, xy)
    p = np.column_stack((xy, z + .001*np.r_[depth, depth[-1]]))
    i = np.arange(len(depth)).reshape(-1, count)
    q = np.roll(i, -1, axis=1)
    tri = np.vstack([np.column_stack([i[:-1].ravel(), q[:-1].ravel(), i[1:].ravel()]),
                     np.column_stack([i[1:].ravel(), q[:-1].ravel(), q[1:].ravel()]),
                     np.column_stack([i[-1], q[-1], np.full(count, len(depth))])])
    a, b, c = p[tri].transpose(1, 0, 2)
    normal = np.zeros_like(p)
    np.add.at(normal, tri, np.cross(b-a, c-a)[:, None])
    normal = unit(normal)
    added = dict(p=p, n=normal, j=j, w=w, rgb=np.rint(np.vstack([pigment, pigment[-1]])).astype('u1'),
                 uv=np.tile(np.array([32768, 1638], 'u2'), (len(p), 1)), paint=np.zeros(len(p), 'u1'))
    return added, tri.astype('u4')


def _letterman(face, lod, row, tri, lo, hi):
    """Dropped shoulder, gathered balloon sleeves and a two-star patch."""
    blue = face == 'barista'
    shell, accent = ('47719B', 'FFDC68') if blue else ('875F79', 'FFB690')
    r, g, b = row['rgb'].astype(float).T
    jacket = (lo[1] > .93) & (hi[1] < 1.39)
    torso = jacket & (lo[0] < -.13) & (hi[0] > .13)
    collar = jacket & (lo[1] > 1.27)
    badge = jacket & (lo[0] > .060) & (hi[0] < .12) & (lo[1] > 1.18) & (hi[1] < 1.25)
    sleeves = (lo[1] > .87) & (hi[1] > 1.30) & ((lo[0] < -.225) | (hi[0] > .225))
    cuffs = (lo[1] > .83) & (hi[1] < .91)
    shorts = (lo[1] > .77) & (hi[1] < 1.09) & (lo[1] < .83) & (r < 100)
    # Turn out the right pocket welt. It was mirrored with its face inward.
    right = (lo[1] > 1.04) & (hi[1] < 1.14) & (lo[0] > .07) & (hi[0]-lo[0] > .03)
    inside = right[tri[:, 0]]
    tri[inside] = tri[inside, ::-1]
    row['n'][right] *= -1
    # Both the visible and the return faces of the panel move as one. The
    # snap fasteners follow the moving placket but the rib collar stays put.
    def crop(p):
        x, y, z = p.T
        k = smooth((1.21-y)/.22)
        return np.column_stack((x*(1+.033*k), y+(.009 if blue else .024)*k, z*(1+.048*k)))

    def balloon(p):
        x, y, z = p.T
        cx = np.sign(x)*(.199 - .129*(y-.95))
        fullness = (.16 if blue else .12)*np.exp(-((y-.96)/.108)**2)*smooth((y-.882)/.047)
        drop = .009*smooth((abs(x)-.124)/.074)*smooth((y-1.20)/.095)
        # Draw the inner fold clear of the shorts at the relaxed wrist.
        side = x + (x-cx)*fullness
        tuck = smooth(abs(side), .217, .155)*smooth(y, .88, .91)*smooth(y, 1.01, .946)
        return np.column_stack((side + .010*np.sign(x)*tuck, y-drop, z+(z+.004)*fullness))

    grade(row, jacket & ~collar, crop)
    grade(row, sleeves, balloon)
    tint(row, (jacket | cuffs) & (r > 1.65*g), shell, r/157.)
    tint(row, (hi[1] < .28) & (r > 1.63*g), shell, r/194.)
    tint(row, (hi[1] < .17) & (r > g+30) & (b < g-8), 'D7E3EF' if blue else 'E7CBBD', r/221.)
    tint(row, shorts, '302E43' if blue else '49394C', r/41.)
    tint(row, sleeves, 'FFF2E3', r/252.)
    # Remove the whole cherry appliqué so the new stitches sit on clean cloth.
    support = tri[torso[tri].all(axis=1)]
    extras = []
    stars = [(83., 1209., 25., .18), (102., 1177., 10., -.32)]
    for cx, cy, radius, turn in stars[:(2, 1, 1, 0)[lod]]:
        theta = np.arange(10)*np.pi/5 + turn
        radii = radius * np.where(np.arange(10) % 2, .54, 1.)
        edge = np.column_stack((cx-radii*np.sin(theta), cy+radii*np.cos(theta)))
        bands = [(1., -.65, shell), (1., 1.4, 'EFE2CB'), (.90, 2.1, 'FFF9DF'),
                 (.77, 2.2, accent), (.46, 2.8, accent)]
        extras.append(_patch(row, support, edge, bands if lod < 2 else [(1., 3., accent)]))
    return tri[~badge[tri[:, 0]]], extras


def _cardigan(face, lod, row, tri, lo, hi):
    """Ribbed cardigan with a paired round collar and two patch pockets."""
    sage = face == 'guardF'
    knit, denim = ('C1D4B3', '516585') if sage else ('D3C3E9', '6A687E')
    r, g, b = row['rgb'].astype(float).T
    y = row['p'][:, 1]
    # On the shared cloth atlas knit and denim occupy separate U ranges.
    u = row['uv'][:, 0]
    woven = u < 22500
    pants = (u >= 22500) & (u < 32768)
    panels = (lo[1] > .95) & (hi[1] > 1.00)
    chest = panels & (hi[1] > 1.38)
    sleeves = panels & (lo[1] > 1.08) & (hi[1] > 1.30)
    cables = panels & (lo[1] > 1.01) & (hi[1] < 1.285) & ((lo[0] > .025) | (hi[0] < -.025))
    # Carry the ribbed hem down over the upper denim edge. Keep the waist
    # button clear of the placket and let it taper out at the centre front.
    def rib(p):
        x, y, z = p.T
        k = smooth((1.20-y)/.185)
        split = .008*np.exp(-(x/.021)**2)*smooth((1.009-y)/.024)*smooth(z/.06)
        flare = smooth((1.082-y)/.071)
        back = smooth((.06-z)/.075)
        return np.column_stack((x*(1+.068*k+.093*flare), y-.026*k+split,
                                z*(1+.086*k+(.025+.10*back)*flare)))

    def sleeve(p):
        x, y, z = p.T
        k = .078*np.exp(-((y-1.205)/.068)**2)
        return np.column_stack((x+(x-.137*np.sign(x))*k, y, z+(z+.012)*k))

    # Raise the lower button above the split before tailoring the rib.
    bottom = (lo[1] > .99) & (hi[1] < 1.012) & (lo[0] > -.010) & (hi[0] < .010)
    row['p'][bottom, 1] += .010
    grade(row, panels & ~sleeves & (y < 1.20), rib)
    grade(row, sleeves, sleeve)
    placket = (lo[1] < 1.) & (hi[1] > 1.26) & (lo[0] > -.017) & (hi[0] < .017)
    buttons = panels & (lo[0] > -.010) & (hi[0] < .010)
    ribbing = (chest & (y < 1.02)) | placket
    tint(row, woven & panels & ((r > g+34) & (b > g-9) | ribbing), knit, r/251.)
    tint(row, cables, knit, r/245.)
    tint(row, buttons & (b > g-9), 'FFEFCC', r/252.)
    # The far cuts collapse the stitch loops into the denim. Keep the
    # thread as a dark seam there to avoid interpolating pale wedges.
    tint(row, pants & ((g > 190) | (lod >= 2)), denim, g/228.)
    tint(row, (hi[1] < .105) & (r > g+30) & (b >= g-4), 'F7E7D7', r/246.)
    # Sink the end of each cable into the knit where the pocket will sit.
    def tuck(p):
        x, y, z = p.T
        rise = smooth((1.117-y)/.036) + smooth((y-1.213)/.020)
        return np.column_stack((x, y, z-.019*rise))

    if cables.any():
        grade(row, cables, tuck)
    support = tri[chest[tri].all(axis=1)]
    collar = [(7, 1282), (19, 1284), (41, 1290), (58, 1297), (68, 1301), (79, 1291),
              (78, 1282), (74, 1270), (69, 1260), (56, 1250), (44, 1246), (31, 1246),
              (21, 1251), (13, 1259), (8, 1267)]
    pocket = [(47, 1078), (62, 1076), (77, 1076), (93, 1078), (94, 1057), (95, 1033),
              (92, 1024), (84, 1016), (70, 1012), (58, 1014), (49, 1022), (47, 1033), (47, 1058)]
    extras = []
    for side in (-1., 1.):
        for edge, middle in ((collar, 'FFF1DA'), (pocket, knit)):
            if lod == 3 or (lod == 2 and edge is pocket):
                continue
            points = np.asarray(edge)[::1+lod]*[side, 1.]
            bands = [(1., -.7, '9B8871'), (1., 1., 'C6AD90'), (.955, 2.7, 'FFF9E8'),
                     (.87, 2.9, 'FCEAD0'), (.83, 3.1, middle), (.65, 3.9, middle),
                     (.35, 4.1, middle)]
            extras.append(_patch(row, support, points, bands if lod < 2 else [(1., 4., middle)]))
    return tri, extras


def _dress(row, tri, lo, hi):
    """Layered coral voile: cut on the bias, short flutter sleeves, front tie."""
    r, g, b = row['rgb'].astype(float).T
    y = row['p'][:, 1]
    skirt = row['paint'] == 7
    belt = (lo[1] > 1.04) & (hi[1] < 1.09) & (hi[0] > .078) & (lo[0] < -.078)
    bow = (skirt & (lo[1] > .79) & (hi[1] < 1.052) & (hi[2] < -.05)
           & (((hi[0]-lo[0]) > .05) | ((lo[1] > 1.00) & (hi[1] > 1.032))))
    sleeve = (lo[1] > 1.10) & ((lo[0] > .08) | (hi[0] < -.08))
    # proportions.Grade lowered the 532 mm knee to 489 mm only on
    # Calf-primary vertices. Carry that same grade through the neighbouring
    # Front/Back panels so the piping and daisies do not step at that seam.
    def hem(p):
        x, y, z = p.T
        k = smooth(y, .167, .532) * smooth(y, .868, .532)
        return np.column_stack((x, y-.043*k, z))

    grade(row, skirt & (y < .868) & ~np.isin(row['j'][:, 0], [12, 23]), hem)
    # Transfer the new cut to both lips, lining and the embroidered flowers.
    # Lift the overlap with the overskirt and leave the waist fixed.
    def bias(p):
        x, y, z = p.T
        angle = np.arctan2(x, z)
        lift = .114 - .062*np.sin(angle) + .017*np.sin(2*angle)
        k = smooth((.865-y)/.355)
        return np.column_stack((x*(1-.036*k), y+lift*k, z*(1-.036*k)))

    def overskirt(p):
        q = bias(p)
        # Float the lace edge outside the second tier even at the rolled
        # back of the knee. Spread the allowance into the rear pleats.
        ease = smooth(q[:, 1], .775, .49)*(.109+.065*smooth(q[:, 2], -.06, -.16))
        q[:, (0, 2)] *= 1+ease[:, None]
        return q

    def lining(p):
        y = p[:, 1]
        q = bias(p)
        q = p+(q-p)*smooth((y-.355)/.159)[:, None]
        # Ease the lower flounce over the backs of the calves in stride.
        ease = smooth(q[:, 1], .685, .47)*(.068+.020*smooth(p[:, 2], -.06, -.16))
        q[:, (0, 2)] *= 1+ease[:, None]
        return q

    def flutter(p):
        x, y, z = p.T
        k = smooth((1.281-y)/.102)
        a = np.abs(x)-.142
        return np.column_stack((x + .163*a*np.sign(x)*k, y-.010*k,
                                z+.096*(z+.011)*k))

    grade(row, skirt & ~bow & (lo[1] > .38), overskirt)
    grade(row, skirt & (lo[1] <= .38), lining)
    grade(row, sleeve, flutter)
    tint(row, (g > r+8) & (g > b+5), 'F49B90', g/207.)
    tint(row, belt | bow, 'FFF0D7', .42 + .58*g/213.)
    # Reuse the tied fabric's own cross sections. The trailing ends now
    # follow the front skirt bones and the two loops meet the waistband.
    def tie(p):
        x, y, z = p.T
        return np.column_stack((-.83*x, 1.055+1.16*(y-1.022),
                                -z-.013-.009*smooth((1.012-y)/.138)))

    grade(row, bow, tie)
    base = (skirt & (lo[1] < .4) & (hi[1] > 1.05)) | belt | (hi[1] > 1.38)
    support = tri[base[tri].all(axis=1)]
    points = row['p'][bow]
    depth, j, w = anchor(row, support, points[:, :2])
    points[:, 2] = np.maximum(depth+.002, points[:, 2])
    # The free ends turn over the lap a little earlier than the panel
    # below. Keep the knot and both loops registered to the waist itself.
    tails = lo[1, bow] < .90
    follow = points[tails, :2].copy()
    points[tails, 2] += .0085*smooth(follow[:, 1], 1.045, .998)
    follow[:, 1] -= .019*smooth(follow[:, 1], 1.047, .955)
    follow[:, 1] = np.maximum(follow[:, 1], .796)
    _, j[tails], w[tails] = anchor(row, support, follow)
    row['p'][bow], row['j'][bow], row['w'][bow] = points, j, w
    return tri, []


def make(face, outfit, lod, row, tri):
    """Tailor a body copy. The face, the joint palette and the UV atlas stay separate."""
    lo, hi = _bounds(row, tri)
    if outfit == 'taotao':
        tri, patches = _letterman(face, lod, row, tri, lo, hi)
    elif outfit == 'zhixia':
        tri, patches = _cardigan(face, lod, row, tri, lo, hi)
    elif outfit == 'yuning':
        tri, patches = _dress(row, tri, lo, hi)
    else:
        raise ValueError(outfit)
    for piece, faces in patches:
        tri = np.concatenate([tri, faces + len(row['p'])])
        row = {key: np.concatenate([row[key], piece[key]]) for key in row}
    return row, tri
