"""Batch the v015 rig for the offline campus. Preserve the original close mesh.

Midolan Atelier · Copyright (c) 2026 Asakitan
SPDX-License-Identifier: LicenseRef-MITNC-1.1
The original ink weights in stage.mjs are used to bake a smooth outline.
Full terms in ../xiyu/ATELIER-LICENSE.txt, also stored in the generated GLB.
"""
import argparse
import json
from pathlib import Path
import struct
import subprocess
import numpy as np

ROOT = Path(__file__).resolve().parents[2]
WIDTH = dict(Head=53, Neck=45, HairShell=53, Bangs=29, HairFront=38, HairBack=44,
             Hands=27, Cuffs=35, Legs=25, Jabot=34, Horns=52, Ears=39)
# The collar doubles back on itself. A conventional hull inks its fold.
OMIT = {'EyeLeft', 'EyeRight', 'Lashes', 'HairSilk', 'Placket', 'Collar'}
TYPES = {5126: '<f4', 5123: '<u2', 5121: 'u1', 5125: '<u4'}


def ink(name, pos, tri, meta):
    """Weld split UV normals per piece. _INK.w holds 2 palette and 6 width bits."""
    out = np.zeros((len(pos), 4), dtype='u1')
    if name in OMIT:
        return out
    _, weld = np.unique(np.rint(pos * 1e7).astype('i4'), axis=0, return_inverse=True)
    weld = weld.ravel()
    a, b, c = pos[tri].transpose(1, 0, 2)
    face = np.cross(b - a, c - a)
    normal = np.zeros((len(pos), 3))
    for index in tri.T:
        np.add.at(normal, weld[index], face)
    normal = normal[weld]
    normal /= np.maximum(1e-14, np.linalg.norm(normal, axis=1, keepdims=True))
    if name == 'Head':
        def smooth(x, lo, hi):
            t = np.clip((x - lo) / (hi - lo), 0, 1)
            return t * t * (3 - 2 * t)
        unit = meta['sphere_radius_m'] / 205
        x, _, z = ((pos - meta['cranium_origin_m']) / unit).T
        y = (meta['eye_line_m'] - pos[:, 1]) / unit + 75
        fade = smooth(y, 18, 42) * (1 - smooth(y, 128, 168))
        normal *= (1 - fade * smooth(z, 48, 88) * smooth(abs(x), 2, 10))[:, None]
    tone = (1 if name in {'Head', 'Neck', 'Ears'} else 2 if name.startswith('Hair') or name == 'Bangs'
            else 3 if name in {'Hands', 'Legs', 'Cuffs', 'Jabot'} else 0)
    out[:, :3] = np.rint(normal * 127 + 128).clip(0, 255)
    out[:, 3] = 64 * tone + WIDTH.get(name, 49)
    return out


def pack(source, target):
    raw = source.read_bytes()
    n, = struct.unpack_from('<I', raw, 12)
    src = json.loads(raw[20:20+n])
    if 'license' not in src['asset'].get('extras', {}):
        raise ValueError('Use the credited GLB from produce.py')
    data = memoryview(raw)[28+n:]
    nodes = src['nodes']
    skin, = src['skins']
    slots = {node: i for i, node in enumerate(skin['joints'])}
    assert len(slots) == 175
    bones = [dict(nodes[j]) for j in slots]
    for node in bones:
        if 'children' in node:
            children = [slots[j] for j in node.pop('children') if j in slots]
            if children:
                node['children'] = children
    doc = dict(asset=src['asset'], scene=0, nodes=bones, accessors=[], bufferViews=[], animations=[])
    blob = bytearray()

    def read_view(view):
        v = src['bufferViews'][view]
        assert not v.get('byteStride')
        start = v.get('byteOffset', 0)
        return data[start:start+v['byteLength']]

    def read(i):
        a = src['accessors'][i]
        return np.frombuffer(read_view(a['bufferView']), TYPES[a['componentType']],
                             offset=a.get('byteOffset', 0)).reshape(a['count'], -1)

    def store(chunk):
        blob.extend(b'\0' * (-len(blob) % 4))
        doc['bufferViews'].append(dict(buffer=0, byteOffset=len(blob), byteLength=len(chunk)))
        blob.extend(chunk)
        return len(doc['bufferViews']) - 1

    def add(a, bounds=False):
        a = np.ascontiguousarray(a).reshape(len(a), -1)
        fmt = {1:'SCALAR', 2:'VEC2', 3:'VEC3', 4:'VEC4', 16:'MAT4'}[a.shape[1]]
        key = next(t for t, dtype in TYPES.items() if a.dtype == np.dtype(dtype))
        acc = dict(bufferView=store(a.tobytes()), count=len(a), type=fmt, componentType=key)
        if bounds:
            acc.update(min=a.min(axis=0).tolist(), max=a.max(axis=0).tolist())
        doc['accessors'].append(acc)
        return len(doc['accessors']) - 1

    ibm = read(skin['inverseBindMatrices'])
    assert bones[0]['name'] == 'Root'
    count = len(bones)
    doc['skins'] = [dict(joints=list(range(count)), skeleton=0, inverseBindMatrices=add(ibm))]
    doc['scenes'] = [dict(nodes=[0, count], name='Midolan')]
    bones.append(dict(mesh=0, skin=0, name='MidolanSurface'))
    props = {k: [] for k in ['POSITION', 'NORMAL', 'TEXCOORD_0', 'JOINTS_0', 'WEIGHTS_0', '_INK']}
    indices, offset, spans = [], 0, {}
    for index, node in enumerate(nodes):
        if 'mesh' not in node:
            continue
        name = node['name']
        prim, = src['meshes'][node['mesh']]['primitives']
        attrs = {k: read(v) for k, v in prim['attributes'].items()}
        tri = read(prim['indices']).astype('i4').reshape(-1, 3)
        if 'skin' not in node:
            # Rigid globes: move the bind transform into the surface and keep
            # each original eye joint as its sole influence, even during gaze.
            assert name in ('EyeLeft', 'EyeRight')
            j = next(j for j, b in enumerate(nodes) if index in b.get('children', []))
            joint = slots[j]
            mat = np.linalg.inv(ibm[joint].reshape(4, 4).T)
            x, y, z, w = node['rotation']
            cross = np.array([[0, -z, y], [z, 0, -x], [-y, x, 0]])
            rot = mat[:3, :3] @ (np.eye(3) + 2*w*cross + 2*cross@cross)
            center = mat[:3, 3] + mat[:3, :3] @ node['translation']
            attrs['POSITION'] = (attrs['POSITION'] @ rot.T + center).astype('<f4')
            attrs['NORMAL'] = (attrs['NORMAL'] @ rot.T).astype('<f4')
            attrs['JOINTS_0'] = np.tile(np.array([joint, 0, 0, 0], 'u1'), (len(attrs['POSITION']), 1))
            attrs['WEIGHTS_0'] = np.tile(np.array([1, 0, 0, 0], '<f4'), (len(attrs['POSITION']), 1))
        attrs['_INK'] = ink(name, attrs['POSITION'], tri, node.get('extras'))
        for k in props:
            props[k].append(attrs[k])
        indices.append(tri + offset)
        spans[name] = [offset, len(attrs['POSITION'])]
        offset += len(attrs['POSITION'])
    tri = np.concatenate(indices)
    assert len(tri) == 76842 and offset <= 65535 and len(spans) == 21
    from distance import levels
    flat = {k: np.concatenate(v) for k, v in props.items()}
    merged = {k: add(v, k == 'POSITION') for k, v in flat.items()}
    primitive = dict(attributes=merged, indices=add(tri.ravel().astype('<u2')), material=0)
    for key in [*merged.values(), primitive['indices']]:
        view = doc['accessors'][key]['bufferView']
        doc['bufferViews'][view]['target'] = 34963 if key == primitive['indices'] else 34962
    lod = []
    for level in levels(spans, flat, tri):
        index = add(level)
        doc['bufferViews'][doc['accessors'][index]['bufferView']]['target'] = 34963
        lod.append(index)
        print('LOD', len(lod), len(level)//3, 'triangles')
    doc['meshes'] = [dict(name='MidolanSurface', primitives=[primitive], extras=dict(parts=spans, lod=lod))]
    base = next(i for i in src['images'] if i['name'] == 'Midolan_BaseColor')
    # Encode the original 4096-square albedo losslessly. Lighting maps remain
    # available in the complete project, but are unused by the anime shader.
    webp = subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-i', 'pipe:0',
                           '-c:v', 'libwebp', '-lossless', '1', '-f', 'webp', 'pipe:1'],
                          input=read_view(base['bufferView']), stdout=subprocess.PIPE, check=True).stdout
    doc['images'] = [dict(name=base['name'], mimeType='image/webp', bufferView=store(webp))]
    doc['textures'] = [dict(extensions={'EXT_texture_webp': dict(source=0)})]
    doc['extensionsUsed'] = ['EXT_texture_webp', 'KHR_materials_unlit']
    doc['extensionsRequired'] = ['EXT_texture_webp']
    doc['materials'] = [dict(name='Midolan', doubleSided=True, extensions={'KHR_materials_unlit': {}},
                              pbrMetallicRoughness=dict(baseColorTexture=dict(index=0)))]
    # Skip only channels that remain at the bind pose throughout that clip.
    # Three's action mixer restores the rest transform when a track ends.
    inputs = {}
    defaults = {'scale': [1]*3, 'translation': [0]*3, 'rotation': [0,0,0,1]}
    for clip in src['animations']:
        samplers, channels = [], []
        for chan in clip['channels']:
            tgt = chan['target']
            joint, path = slots[tgt['node']], tgt['path']
            samp = clip['samplers'][chan['sampler']]
            assert samp['interpolation'] == 'LINEAR'
            a = read(samp['output'])
            rest = np.asarray(bones[joint].get(path, defaults[path]))
            if np.max(abs(a - rest)) < 1e-6:
                continue
            key = samp['input']
            if key not in inputs:
                inputs[key] = add(read(key), True)
            channels.append(dict(sampler=len(samplers), target=dict(node=joint, path=path)))
            samplers.append(dict(input=inputs[key], output=add(a)))
        doc['animations'].append(dict(name=clip['name'], channels=channels, samplers=samplers))
    blob.extend(b'\0' * (-len(blob) % 4))
    doc['buffers'] = [dict(byteLength=len(blob))]
    encoded = json.dumps(doc, ensure_ascii=False, allow_nan=False, separators=(',', ':')).encode()
    encoded += b' ' * (-len(encoded) % 4)
    header = struct.pack('<4sIII4s', b'glTF', 2, 28 + len(encoded) + len(blob), len(encoded), b'JSON')
    target.parent.mkdir(exist_ok=True, parents=True)
    target.write_bytes(header + encoded + struct.pack('<I4s', len(blob), b'BIN\x00') + blob)
    print(target, target.stat().st_size, 'bytes,', len(tri), 'triangles,', count, 'joints,',
          sum(len(a['channels']) for a in doc['animations']), 'tracks')


if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('source', type=Path)
    p.add_argument('--out', type=Path, default=ROOT / 'assets/midolan.glb')
    args = p.parse_args()
    pack(args.source, args.out)
