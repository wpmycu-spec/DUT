"""Offline GLB garment checks for campus outfits, in Blender.

    blender -b --factory-startup --disable-autoexec --python-exit-code 1 \
        -P tools/qinghe/check_cloth.py -- qinghe.glb samples.json [--strict]

Use an uncompressed atelier export with the matching motions.cjs sample.
The report covers the selected triangle pairs and sleeve inversions before
the seat shader. A clean report cannot certify every visible surface.
"""
import json
from pathlib import Path
import struct
import sys

from mathutils.bvhtree import BVHTree
import numpy as np


# GLB object labels can have a character prefix. Match the pattern name.
COMMON = {'leg': 'Anatomical leg', 'arm': 'Forearms and'}
SHORTS = dict(COMMON, knit='Combed cotton tee', shorts='Shorts')
SEAMS = ['arm:jacket', 'arm:shorts', 'leg:shorts', 'arm:coat', 'shorts:jacket', 'leg:jacket']
CUTS = {
    'qinghe': (
        dict(COMMON, coat='Track jacket', knit='Ribbed polo', skirt='Navy knife',
             shorts='Practice shorts', hair='Chestnut ponytail', waist='School skirt waistband'),
        ['knit:coat', 'coat:skirt', 'skirt:leg', 'hair:coat', 'hair:skirt', 'arm:coat',
         'arm:skirt', 'leg:coat', 'shorts:skirt', 'shorts:leg', 'shorts:coat', 'shorts:waist'],
        1.115),
    'xiacheng': (
        dict(SHORTS, coat='Set in sleeves', jacket='Track jacket', hood='Buttercream hood', zip='Silver tape'),
        SEAMS + ['arm:hood', 'coat:zip'], .97),
    'taotao': (
        dict(SHORTS, jacket='Cherry letter', coat='Tailored long sleeves'),
        SEAMS + ['arm:leg', 'coat:shorts', 'coat:leg', 'arm:knit'], .81),
    # The basketball jersey includes the sleeve heads in the same mesh.
    # Include even a one-byte contribution from either shoulder so that a
    # folded triangle at a seam cannot be hidden by a fixed height cutoff.
    'linyue': (dict(coat='Pine practice jersey'), [], None),
}


def load_model(path, patterns, joint_names):
    data = path.read_bytes()
    size = struct.unpack_from('<I', data, 12)[0]
    doc = json.loads(data[20:20 + size])
    stream = memoryview(data)[28 + size:]
    dimensions = {'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'SCALAR': 1, 'MAT4': 16}
    formats = {5126: '<f4', 5123: '<u2', 5125: '<u4', 5121: 'u1'}

    def array(index):
        a = doc['accessors'][index]
        v = doc['bufferViews'][a['bufferView']]
        if 'byteStride' in v:
            raise ValueError('Use a plain GLB from sculpt.py')
        dim = dimensions[a['type']]
        offset = v.get('byteOffset', 0) + a.get('byteOffset', 0)
        return np.frombuffer(stream, formats[a['componentType']], a['count'] * dim, offset).reshape(-1, dim)

    skin = doc['skins'][0]
    names = [doc['nodes'][i]['name'] for i in skin['joints']]
    if joint_names != names:
        raise ValueError('The clips and export have different joints')
    bind = array(skin['inverseBindMatrices']).reshape(-1, 4, 4)
    pieces = {}
    for node in doc['nodes']:
        if 'mesh' not in node:
            continue
        for name, label in patterns.items():
            if label.lower() not in node['name'].lower():
                continue
            if name in pieces:
                raise ValueError('Ambiguous pattern ' + label)
            prim = doc['meshes'][node['mesh']]['primitives'][0]
            attr = prim['attributes']
            p = array(attr['POSITION']).astype('d')
            weights = array(attr['WEIGHTS_0'])
            if weights.dtype.kind == 'u':
                weights = weights / np.iinfo(weights.dtype).max
            pieces[name] = (np.column_stack((p, np.ones(len(p)))),
                            array(prim['indices']).reshape(-1, 3), array(attr['JOINTS_0']), weights)
    if pieces.keys() != patterns.keys():
        raise ValueError(f'Missing objects {patterns.keys() - pieces.keys()}')
    return bind, pieces


def cross(points, indices):
    tri = points[indices, :3]
    return np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0])


def check(path, samples):
    pattern, contacts, shoulder = CUTS[samples['key']]
    pairs = [c.split(':') for c in contacts]
    bind, parts = load_model(path, pattern, samples['names'])
    p, f, joint, weight = parts['coat']
    if shoulder is None:
        indices = [samples['names'].index(b + side) for b in ('Upper', 'Cap', 'Yoke') for side in 'LR']
        influence = (np.isin(joint, indices) & (weight > 0)).any(1)
        sleeve = f[influence[f].any(1)]
    else:
        sleeve = f[(p[f, 1].mean(1) > shoulder) & (abs(p[f, 0].mean(1)) > .072)]
    if not len(sleeve):
        raise ValueError('No triangles on the sleeve')
    reference = cross(p, sleeve)
    if 'skirt' in parts:
        p, f = parts['skirt'][:2]
        # Ignore faces sharing an edge, including duplicate UV vertices.
        neighbors = np.unique(p.round(6), axis=0, return_inverse=True)[1].ravel()[f]
    for frame in samples['frames']:
        result = dict(action=frame['name'], frame=frame['frame'])
        matrices = bind @ np.asarray(frame['world']).reshape(-1, 4, 4)
        shapes = {}
        for name, (p, f, joints, weights) in parts.items():
            contact = any(name in pair for pair in pairs)
            if name != 'coat' and not contact:
                continue
            m = (matrices[joints] * weights[:, :, None, None]).sum(1)
            v = np.einsum('ij,ijk->ik', p, m)[:, :3]
            if contact:
                shapes[name] = BVHTree.FromPolygons(v.tolist(), f.tolist(), all_triangles=True)
            if name == 'coat':
                expected = np.einsum('ij,ijk->ik', reference, m[sleeve, :3, :3].mean(1))
                actual = cross(v, sleeve)
                flips = np.sum(actual * expected, axis=1) < 0
                result['flips'] = int(flips.sum())
                result['area_mm2'] = round(float(np.linalg.norm(actual[flips], axis=1).sum() * 5e5), 2)
        for a, b in pairs:
            result[a + '_' + b] = len(shapes[a].overlap(shapes[b]))
        if 'skirt' in shapes:
            tree = shapes['skirt']
            overlaps = np.asarray(tree.overlap(tree), dtype=np.int32).reshape(-1, 2)
            hits = neighbors[overlaps[overlaps[:, 0] < overlaps[:, 1]]]
            result['folds'] = int((~np.any(hits[:, 0, :, None] == hits[:, 1, None, :], axis=(1, 2))).sum())
        yield result


if __name__ == '__main__':
    src, refs, *options = sys.argv[sys.argv.index('--') + 1:]
    data = json.loads(Path(refs).read_text())
    report = list(check(Path(src), data))
    Path(refs).with_suffix('.contacts.json').write_text(json.dumps(report, indent=1) + '\n')
    maxima = {k: max(row[k] for row in report) for k in report[0] if k not in ('action', 'frame')}
    print(data['key'], len(report), 'frames, maxima', maxima)
    if '--strict' in options and any(maxima.values()):
        raise ValueError('Review frames in samples.contacts.json')
