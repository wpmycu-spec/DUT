"""Read the fitted DUTC meshes without running the sculpt or face pass again."""
import gzip
import json
from pathlib import Path
import struct

import meshoptimizer as opt
import numpy as np


ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / 'assets' / 'campus.cast'
# Match pack.cut and readCampusArchive. UVs start at byte 13. The last
# influence is implicit, and the colour channels are square-root encoded.
VERTEX = np.dtype([('p', '<i2', 3), ('n', 'i1', 3), ('paint', 'u1'),
                   ('rgb', 'u1', 3), ('uv', '<u2', 2), ('j', 'u1', 4), ('w', 'u1', 3)])


class Cast:
    def __init__(self, path=SOURCE):
        self.path = Path(path)
        raw = gzip.decompress(self.path.read_bytes())
        tag, size = struct.unpack_from('<4sI', raw)
        self.meta = json.loads(raw[8:8+size])
        if tag != b'DUTC' or self.meta['version'] != 1 or self.meta['step'] != 16384:
            raise ValueError('Expected a fitted DUTC v1 character archive')
        self.data = raw[8+size:]

    def part(self, key, piece, lod):
        """Return an editable copy in metres, with indices local to this part."""
        section = self.meta['models'][key]['pieces'][piece]
        n, m, v, nv, i, ni = self.meta['sections'][section][lod]
        a = opt.decode_vertex_buffer(n, VERTEX.itemsize, self.data[v:v+nv], VERTEX)
        tri = opt.decode_index_buffer(m, 4, self.data[i:i+ni]).reshape(-1, 3)
        row = {field: a[field].copy() for field in ('paint', 'rgb', 'uv', 'j')}
        row['p'] = a['p'] / self.meta['step']
        row['n'] = a['n'] / 127.
        last = 255 - a['w'].sum(axis=1)
        if (last > 255).any() or tri.max() >= n:
            raise ValueError((key, piece, lod, 'invalid influence or index'))
        row['w'] = np.column_stack([a['w'], last.astype('u1')])
        return row, tri


def vertices(row):
    """Quantise a completed part. Fail before a write can wrap or lose a joint."""
    dst = np.empty(len(row['p']), VERTEX)
    if not np.isfinite(row['p']).all() or np.abs(row['p']).max() >= 1.999:
        raise ValueError('Position outside DUTC range')
    if not np.isfinite(row['n']).all() or np.abs(row['n']).max() > 1.001:
        raise ValueError('Normal outside DUTC range')
    if not (row['w'].sum(axis=1) == 255).all() or row['paint'].max() > 7:
        raise ValueError('Invalid skin or material')
    dst['p'] = np.rint(row['p'] * 16384)
    dst['n'] = np.rint(row['n'] * 127)
    for key in ('paint', 'rgb', 'uv', 'j'):
        dst[key] = row[key]
    dst['w'] = row['w'][:, :3]
    return dst.view('u1').reshape(-1, VERTEX.itemsize)


def smooth(x, a=0., b=1.):
    u = np.clip((x-a)/(b-a), 0, 1)
    return u*u*(3-2*u)


def unit(n):
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1.e-12)


def dye(c):
    # sRGB from the colour sheet to the game's sqrt(linear) vertex colour.
    u = np.array(list(bytes.fromhex(c)))/255.
    return 255*np.where(u <= .04045, u/12.92, ((u+.055)/1.055)**2.4)**.5


def tint(row, mask, color, shade):
    row['rgb'][mask] = np.rint(dye(color)*shade[mask, None]).clip(0, 255)


def grade(row, mask, fit):
    """The same smooth cut moves cloth, seams and fastenings at all levels."""
    p = row['p'][mask]
    if not len(p):
        raise ValueError('Missing fabric block')
    step = .00002
    jac = np.stack([(fit(p+a)-fit(p-a))/(2*step) for a in np.eye(3)*step], axis=2)
    if np.min(np.linalg.det(jac)) <= .1:
        raise ValueError('reversed cloth')
    changed = fit(p)
    normals = np.linalg.solve(jac.transpose(0, 2, 1), row['n'][mask, :, None])[:, :, 0]
    row['p'][mask] = changed
    row['n'][mask] = unit(normals)


def influences(row, corners, factors):
    """Interpolate by joint name slot, then round once to the four-influence skin."""
    weights = np.zeros((len(corners), int(row['j'].max()) + 1))
    np.add.at(weights, (np.arange(len(corners))[:, None, None], row['j'][corners]),
              row['w'][corners] * factors[..., None])
    joints = np.argsort(-weights, axis=1, kind='stable')[:, :4]
    values = np.take_along_axis(weights, joints, axis=1)
    w = np.rint(values * (255/values.sum(axis=1, keepdims=True))).astype(int)
    w[:, 0] += 255-w.sum(axis=1)
    joints[w == 0] = 0
    return joints.astype('u1'), w.astype('u1')


def anchor(row, support, xy):
    """Register an appliqué and its weights to the first visible cloth surface."""
    from charbuild.surfaces import first_hit
    origin = np.column_stack((xy, np.full(len(xy), .35)))
    rays = np.broadcast_to([0., 0., -1.], origin.shape)
    d, face, bary = first_hit(origin, rays, row['p'], support)
    if (face < 0).any() or (d > .35).any():
        raise ValueError('Pattern runs off the front panel')
    return .35-d, *influences(row, support[face], bary)


def compact(row, tri):
    """Retire badges and pockets. Move only the vertices needed to fill holes."""
    used = np.zeros(len(row['p']), bool)
    used[tri] = True
    if not used.all():
        count = int(used.sum())
        gaps = np.flatnonzero(~used[:count])
        moved = np.flatnonzero(used[count:]) + count
        src, dst = np.arange(count), np.arange(len(used), dtype='u4')
        src[gaps], dst[moved] = moved, gaps
        row = {key: value[src] for key, value in row.items()}
        tri = dst[tri]
    return row, tri
