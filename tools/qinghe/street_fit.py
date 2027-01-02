"""Fit new collars to the real jaw of each campus portrait, in bind space."""
import numpy as np
from charbuild.surfaces import first_hit


def jaw(src, key, lod=0):
    """Return the lower face. Exclude lenses, ears, eyes and mouth strokes."""
    row, tri = src.part(key, 0, lod)
    p = row['p']
    low = p[tri, 1].min(1) < p[:, 1].min() + .126
    return p, tri[(row['paint'][tri] == 1).all(1) & low]


def underside(q, mesh):
    origin = q.copy()
    origin[:, 1] = 1.1
    distance, _, _ = first_hit(origin, np.broadcast_to((0., 1., 0.), q.shape), *mesh)
    if not np.isfinite(distance).all():
        raise ValueError('A neck ring misses the jaw')
    return origin[:, 1] + distance


def seam(row, tri):
    # In neckline.py the two last rings follow Skull completely. Only the
    # hidden end ring has no edge to a partially blended vertex.
    rigid = (row['paint'] == 1) & (row['j'][:, 0] == 1) & (row['w'][:, 0] == 255)
    last = rigid.copy()
    last[tri[~rigid[tri].all(1)]] = False
    if last.sum() < 20 or 2 * last.sum() != rigid.sum():
        raise ValueError('Unrecognised L0 neck fan')
    return last


def normals(row, tri, selection, height):
    """Transport authored normals by the local change in tangent planes."""
    p = row['p']
    faces = tri[selection[tri].any(1)]
    def surface():
        a, b, c = p[faces].transpose(1, 0, 2)
        n = np.zeros_like(p)
        np.add.at(n, faces, np.cross(b-a, c-a)[:, None])
        n = n[selection]
        return n / np.linalg.norm(n, axis=1, keepdims=True)
    before = surface()
    p[selection, 1] += height
    after = surface()
    dot = (before*after).sum(axis=1, keepdims=True)
    if (dot <= 0).any():
        raise ValueError('Folded collar')
    axis = np.cross(before, after)
    n = row['n'][selection]
    v = np.cross(axis, n)
    n += v + np.cross(axis, v)/(1+dot)
    row['n'][selection] = n/np.linalg.norm(n, axis=1, keepdims=True)


def component(seed, tri):
    mask = seed.copy()
    while True:
        n = mask.sum()
        mask[tri[mask[tri].any(1)]] = True
        if n == mask.sum():
            return mask


def position_keys(xyz):
    return np.ascontiguousarray(xyz).view('V24').ravel()


def tuck_hoodie_neck(row, tri, bridge, faces):
    # The far hood has an inward fold below the borrowed front edge.
    # Sample the full edge so its centre also reaches into the fabric.
    p = bridge['p']
    front = (bridge['j'][:, 0] == 0) & (p[:, 2] > .04)
    a, b = p[front]
    origin = np.linspace(a, b, 65)
    ray = np.broadcast_to((0., -1., 0.), origin.shape)
    depth, _, _ = first_hit(origin, ray, row['p'], tri)
    if not np.isfinite(depth).all() or depth.max() > .05:
        raise ValueError('Check far hoodie throat')
    height = np.zeros(len(p))
    height[front] = -depth.max() - .0025
    affected = np.zeros(len(p), dtype=bool)
    affected[faces[front[faces].any(1)]] = True
    normals(bridge, faces, affected, height[affected])


class Collar:
    def __init__(self, src, face, outfit, shorten=0.):
        self.face = jaw(src, face)
        self.donor = jaw(src, outfit)
        body, tri = src.part(outfit, 2, 0)
        rim = body['p'][seam(body, tri)]
        # Least-squares vertical registration. Keep the same integer offset
        # at every tier; a change of camera must never move the eyes.
        shift = (underside(rim, self.donor)-underside(rim, self.face)).mean()
        step = src.meta['step']
        self.shorten = round(shorten * step) / step
        self.shift = round(shift * step) / step - self.shorten
        # The coarse meshes sometimes weld a collar to the neck. Transfer
        # the L0 boundary by its surviving bind points, not coarse adjacency.
        skin = body['p'][component(body['paint'] == 1, tri)]
        self.neck = position_keys(skin)
        self.base = skin[:, 1].min()
        self.chin = rim[:, 1].min() - .007
        self.outfit = outfit
        self.bridge = None
        # The far windbreaker has no neck at all. Keep the next tier's
        # small, separate throat and fit its hidden rim to the far jaw.
        if outfit == 'wenyu':
            self.far = jaw(src, face, 3)
        own, _ = src.part(face, 2, 0)
        def complexion(row):
            fingers = row['j'][:, 0] == src.meta['names'].index('DigitsL')
            throat = (row['paint'] == 1) & (row['w'][:, 0] == 255)
            return np.array([np.median(row['rgb'][m], axis=0) for m in (fingers, throat)])
        self.tint = complexion(own) - complexion(body)

    def apply(self, row, tri, lod, base):
        p = row['p']
        x, y, z = p.T
        follow = ((row['j'] == 1)*row['w']).sum(1) / 255.
        # Reshape only the throat and preserve the spread and hidden overlap
        # of the original six rings. Use L0 surfaces for every simplification.
        throat = (abs(x) < .065) & (abs(z) < .068) & (follow > .18)
        if throat.any():
            q = p[throat]
            height = underside(q, self.face) + self.shift + self.shorten - underside(q, self.donor)
            t = np.clip((follow[throat]-.18)/.82, 0., 1.)
            normals(row, tri, throat, height*t*t*(3-2*t))
        if self.shorten:
            # Distribute the change from the collarbone to the jaw. Moving
            # only the six upper rings would bunch them under the chin.
            neck = np.zeros(len(p), dtype=bool)
            neck[:len(base['p'])] = np.isin(position_keys(base['p']), self.neck) | (base['paint'] == 1)
            if neck.any():
                t = np.clip((p[neck, 1]-self.base)/(self.chin-self.base), 0., 1.)
                normals(row, tri, neck, -self.shorten*t)
        if lod == 0:
            rim = p[seam(row, tri)]
            cover = rim[:, 1] - underside(rim, self.face) - self.shift
            if cover.min() < .005 or cover.max() > .007:
                raise ValueError(('Check neck overlap', cover.min(), cover.max()))
        # Only original, untouched skin can inherit the portrait's tone.
        # Appended trims and new fabrics (even pink ones) are out of scope.
        count = len(base['p'])
        rgb = row['rgb'][:count]
        x, y, z = base['p'].T
        original = (rgb == base['rgb']).all(1)
        r, g, b = base['rgb'].astype('i2').T
        warm = (r > 182) & (r > g+14) & (g > b-10) & (b > 105)
        neck = np.isin(position_keys(base['p']), self.neck) | (base['paint'] == 1)
        if self.outfit == 'linyue':
            # The jersey's white swatch at (1216,62911) lands on blush in
            # the other portraits. Remap the whole isolated throat island
            # so no triangle interpolates across an unintended UV boundary.
            island = component(row['paint'] == 1, tri)
            if not (row['uv'][island] == (1216, 62911)).all():
                raise ValueError('Check jersey neckline atlas')
            row['uv'][island] = (32768, 1638)
        arm = (abs(x) > .132) & (y > .66) & (y < 1.21)
        leg = (y > .18) & (y < .67) & (self.outfit in ('linyue', 'taotao', 'yuning', 'qinghe', 'xiacheng'))
        limbs = warm & (arm | leg) & np.isin(base['j'][:, 0], [5,6,7,8,9,10,11,12,16,17,18,19,20,21,22,23])
        for mask, delta in zip((limbs, neck), self.tint):
            mask &= original
            rgb[mask] = np.rint(np.clip(rgb[mask] + delta, 0., 255.))
        if self.outfit == 'wenyu' and lod == 2:
            keep = component(row['paint'] == 1, tri)
            ids = np.flatnonzero(keep)
            if len(ids) != 14:
                raise ValueError('Check windbreaker neck topology')
            extra = {k: v[ids] for k, v in row.items()}
            faces = np.searchsorted(ids, tri[keep[tri].all(1)]).astype('u4')
            rim = extra['paint'] == 1
            q = extra['p'][rim]
            normals(extra, faces, rim, underside(q, self.far) + self.shift + .006 - q[:, 1])
            self.bridge = extra, faces
        if self.bridge is not None and lod == 3:
            if (row['paint'] == 1).any():
                raise ValueError('Windbreaker already has a far neckline')
            extra, faces = self.bridge
            if self.shorten:
                tuck_hoodie_neck(row, tri, extra, faces)
            tri = np.vstack((tri, faces+len(p)))
            row = {k: np.concatenate((v, extra[k])) for k, v in row.items()}
        return row, tri
