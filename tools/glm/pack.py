"""Build a self-contained campus rig from GLM v003 (not the v002b study).

Midolan Atelier · Copyright (c) 2026 Asakitan
SPDX-License-Identifier: LicenseRef-MITNC-1.1
Full licence in ../xiyu/ATELIER-LICENSE.txt and asset.extras.license.
"""
import argparse
import gzip
import hashlib
import json
from pathlib import Path
import shutil
import struct
import subprocess
import tempfile
import numpy as np

ROOT = Path(__file__).resolve().parents[2]
REV = 'bb17ec519b8ba65817f1a81504ebd23a53aae639'
HASH = 'b5688509baab0ae5237619468ea10ff94a8524093602b44006d634ed7e1bda02'
SOURCE = 'https://github.com/Asakitan/midolan-atelier-skills/blob/' + REV + '/docs/assets/glm.glb.gz'
DTYPE = {5121: 'u1', 5123: '<u2', 5125: '<u4', 5126: '<f4'}
NAMES = ['GlmSurface', 'GlmLocks', 'GlmContour', 'GlmTrim', 'GlmLining', 'GlmInk']
CLIPS = ['Idle', 'Walk', 'Run', 'Turn', 'Heart', 'Tails', 'Eyes', 'Arrival']


class Source:
    def __init__(self, path):
        raw = path.read_bytes()
        if raw.startswith(b'\x1f\x8b'):
            raw = gzip.decompress(raw)
        if hashlib.sha256(raw).hexdigest() != HASH:
            raise ValueError('Expected the GLM v003 web rig published at ' + SOURCE)
        self.raw = raw
        n, = struct.unpack_from('<I', raw, 12)
        self.doc = json.loads(raw[20:20+n])
        self.data = memoryview(raw)[28+n:]

    def view(self, i):
        v = self.doc['bufferViews'][i]
        start = v.get('byteOffset', 0)
        assert not v.get('byteStride')
        return self.data[start:start+v['byteLength']]

    def read(self, i):
        a = self.doc['accessors'][i]
        return np.frombuffer(self.view(a['bufferView']), DTYPE[a['componentType']],
                             offset=a.get('byteOffset', 0)).reshape(a['count'], -1)


class Rig:
    def __init__(self, src):
        self.blob = bytearray()
        self.cache = {}
        self.src = src
        license_text = (ROOT/'tools/xiyu/ATELIER-LICENSE.txt').read_text(encoding='utf-8')
        asset = dict(version='2.0', generator='DUT GLM v003 campus exporter',
                     copyright='Midolan Atelier · Copyright (c) 2026 Asakitan',
                     extras=dict(license=license_text, spdx='LicenseRef-MITNC-1.1',
                                 source=SOURCE, sha256=HASH))
        skin, = src.doc['skins']
        assert skin['joints'] == list(range(292))
        self.doc = dict(asset=asset, scene=0, scenes=[dict(name='GLM', nodes=[0])],
                        nodes=src.doc['nodes'][:292], meshes=[], animations=[],
                        accessors=[], bufferViews=[], extensionsUsed=['KHR_materials_unlit'])
        self.doc['skins'] = [dict(skin, inverseBindMatrices=self.add(src.read(skin['inverseBindMatrices'])))]

    def store(self, chunk, target=None):
        self.blob.extend(b'\0' * (-len(self.blob) % 4))
        v = dict(buffer=0, byteOffset=len(self.blob), byteLength=len(chunk))
        if target:
            v['target'] = target
        self.doc['bufferViews'].append(v)
        self.blob.extend(chunk)
        return len(self.doc['bufferViews']) - 1

    def add(self, array, *, target=None, bounds=False, normalized=False):
        a = np.ascontiguousarray(array).reshape(len(array), -1)
        fmt = {1:'SCALAR', 2:'VEC2', 3:'VEC3', 4:'VEC4', 16:'MAT4'}[a.shape[1]]
        kind = next(t for t, dtype in DTYPE.items() if a.dtype == np.dtype(dtype))
        raw = a.tobytes()
        # Thousands of skirt and hair channels share key times, stationary
        # values, finger curls, and the deltas of left and right sleeve ink.
        key = (kind, fmt, bounds, raw) if target is None else None
        if key in self.cache:
            return self.cache[key]
        item = dict(type=fmt, componentType=kind, count=len(a), bufferView=self.store(raw, target))
        if bounds:
            item.update(min=a.min(axis=0).tolist(), max=a.max(axis=0).tolist())
        if normalized:
            item['normalized'] = True
        self.doc['accessors'].append(item)
        index = len(self.doc['accessors'])-1
        if key is not None:
            self.cache[key] = index
        return index

    def textures(self, ffmpeg):
        # A straight 2x2 area average keeps the hard-edged ink and flat
        # colour swatches free of halos and avoids chroma subsampling.
        d = self.doc
        d['images'], d['textures'], d['samplers'] = [], [], self.src.doc['samplers']
        for i, im in enumerate(self.src.doc['images']):
            size = 2048
            cmd = [ffmpeg, '-hide_banner', '-loglevel', 'error', '-i', 'pipe:0',
                   '-vf', f'scale={size}:{size}:flags=area,setsar=1,format=rgb24',
                   '-threads', '1', '-c:v', 'png', '-pred', 'mixed',
                   '-compression_level', '7', '-f', 'image2pipe', 'pipe:1']
            data = subprocess.run(cmd, input=self.src.view(im['bufferView']),
                                  check=True, stdout=subprocess.PIPE).stdout
            assert data[1:4] == b'PNG' and struct.unpack_from('>II',data,16) == (size,size)
            d['images'].append(dict(name='GLM_%d' % i, mimeType='image/png', bufferView=self.store(data)))
            d['textures'].append(dict(sampler=0, source=i))
            print('atlas', i, size, len(data), flush=True)
        # Nine different unlit inks become one vertex-colour pass. The
        # sleeve ink keeps its original material and own shape key.
        d['materials'] = self.src.doc['materials'][:5] + [
            dict(name='GlmInk', extensions={'KHR_materials_unlit':{}}), self.src.doc['materials'][10]]

    def geometry(self, raw):
        # Group all rigidly named subparts sharing the same material. Keep
        # morph nodes (even multi-primitive heads) separate for glTF tracks.
        src, doc = self.src.doc, self.doc
        groups = {name:[[]] for name in NAMES}
        remap = {i:i for i in range(292)}
        moving = {}
        stockings = {}
        offset = 0
        for node_id, node in enumerate(src['nodes'][292:], start=292):
            mesh = src['meshes'][node['mesh']]
            if 'weights' in mesh:
                moving[node['name']] = (node_id, mesh)
                groups[node['name']] = [[] for _ in mesh['primitives']]
            for i, p in enumerate(mesh['primitives']):
                levels = [self.src.read(p['indices']).ravel().astype('u4')]
                for _ in range(3):
                    n, = struct.unpack_from('<I', raw, offset)
                    levels.append(np.frombuffer(raw, '<u4', n, offset+4))
                    offset += 4+n*4
                if node['name'].startswith('Legs.Stocking.'):
                    stockings[node['name']] = (self.src.read(p['attributes']['POSITION']), levels)
                if node['name'].startswith('Pen.Legs.Stocking.'):
                    # Keep a dark edge even on a sunlit path. The authored
                    # outline has one vertex for each unique position on
                    # the stocking. Reuse the simplified triangles with
                    # opposite winding, so the two never decimate apart.
                    surface, base = stockings[node['name'][4:]]
                    shell = self.src.read(p['attributes']['POSITION'])
                    linked = []
                    for row in np.array_split(surface,32):
                        distance = ((row[:,None,:]-shell[None,:,:])**2).sum(axis=2)
                        linked.extend(np.argmin(distance,axis=1))
                    linked = np.asarray(linked, dtype='u4')
                    assert len(np.unique(linked)) == len(shell)
                    for i in (1,2,3):
                        levels[i] = linked[base[i].reshape(-1,3)[:,::-1]].ravel()
                if 'weights' in mesh:
                    group = groups[node['name']][i]
                else:
                    group = groups[NAMES[min(p['material'], 5)]][0]
                group.append((p, levels))
        assert offset == len(raw)
        counts = np.zeros(4, dtype=int)
        for name, pieces in groups.items():
            prims = []
            mesh = dict(name=name, primitives=prims)
            if name in moving:
                old, original = moving[name]
                remap[old] = len(doc['nodes'])
                mesh.update(extras=original['extras'], weights=original['weights'])
            doc['scenes'][0]['nodes'].append(len(doc['nodes']))
            doc['nodes'].append(dict(name=name, skin=0, mesh=len(doc['meshes'])))
            doc['meshes'].append(mesh)
            for parts in pieces:
                arrays = {}
                indices = [[],[],[],[]]
                base = 0
                material = parts[0][0]['material']
                for p, levels in parts:
                    assert (name in moving) == ('targets' in p)
                    assert name == 'GlmInk' or p['material'] == material
                    rows = {key:self.src.read(j) for key,j in p['attributes'].items()}
                    n = len(rows['POSITION'])
                    # Keep the exact integer partition of unity after
                    # quantisation and clear any unused joint indices.
                    w = np.rint(rows['WEIGHTS_0'].astype(float)*65535).astype('i4')
                    w[np.arange(n), w.argmax(axis=1)] += 65535 - w.sum(axis=1).astype('i4')
                    assert w.min() >= 0 and w.max() <= 65535
                    rows['WEIGHTS_0'] = w.astype('<u2')
                    rows['JOINTS_0'] = np.where(w == 0, 0, rows['JOINTS_0']).astype('<u2')
                    if name == 'GlmInk':
                        col = src['materials'][p['material']]['pbrMetallicRoughness']['baseColorFactor']
                        rows['COLOR_0'] = np.tile(np.rint(np.array(col)*65535).astype('<u2'), (n,1))
                    for k, a in rows.items():
                        arrays.setdefault(k, []).append(a)
                    for k, idx in enumerate(levels):
                        if len(idx):
                            assert len(idx)%3 == 0 and idx.max() < n
                            indices[k].append(base+idx)
                    base += n
                assert base < 65535
                attrs = {}
                for k, chunks in arrays.items():
                    a = np.concatenate(chunks)
                    assert len(a) == base
                    if k == 'TEXCOORD_0':
                        assert 0 <= a.min() and a.max() <= 1
                        a = np.rint(a * 65535).astype('<u2')
                    attrs[k] = self.add(a, target=34962, bounds=k=='POSITION',
                                        normalized=k in ('TEXCOORD_0','WEIGHTS_0','COLOR_0'))
                lod = []
                for i, batches in enumerate(indices):
                    if not batches:
                        lod.append(None)
                        continue
                    idx = np.concatenate(batches).astype('<u2')
                    counts[i] += len(idx)//3
                    lod.append(self.add(idx, target=34963))
                mat = min(material, 6) if name != 'GlmInk' else 5
                prim = dict(attributes=attrs, indices=lod[0], material=mat, extras=dict(lod=lod[1:]))
                if name in moving:
                    assert len(parts) == 1
                    prim['targets'] = [{k:self.add(self.src.read(v), bounds=True, target=34962)
                                        for k,v in target.items()} for target in parts[0][0]['targets']]
                prims.append(prim)
        print('distance tiers', counts.tolist(), flush=True)
        assert counts[0] == 317944 and (np.diff(counts)<0).all()
        return remap

    def animation(self, remap):
        for clip in self.src.doc['animations']:
            samplers, channels, original, kept = [], [], 0, 0
            for channel in clip['channels']:
                target = channel['target']
                k, path = target['node'], target['path']
                name = self.src.doc['nodes'][k]['name']
                s = clip['samplers'][channel['sampler']]
                assert s.get('interpolation','LINEAR') == 'LINEAR'
                times, samples = self.src.read(s['input']).ravel(), self.src.read(s['output'])
                original += len(times)
                if k >= 24 and path in ('translation','rotation') and len(times)>2:
                    # All authored keys remain on the root, trunk, arms,
                    # legs, eyes, face and sleeve bend/ink tracks.
                    keys = reduce_keys(times, samples, name)
                    times, samples = times[keys], samples[keys]
                kept += len(times)
                channels.append(dict(sampler=len(samplers), target=dict(node=remap[k], path=path)))
                samplers.append(dict(input=self.add(times,bounds=True), output=self.add(samples)))
            self.doc['animations'].append(dict(name=clip['name'], samplers=samplers, channels=channels))
            print(clip['name'], len(channels), 'tracks', original, '->', kept, 'keys', flush=True)
        assert [a['name'] for a in self.doc['animations']] == CLIPS

    def write(self, out):
        self.blob.extend(b'\0' * (-len(self.blob) % 4))
        self.doc['buffers'] = [dict(byteLength=len(self.blob))]
        meta = json.dumps(self.doc, ensure_ascii=False, separators=(',',':'), allow_nan=False).encode()
        meta += b' ' * (-len(meta) % 4)
        head = struct.pack('<4sIII4s', b'glTF',2,28+len(meta)+len(self.blob),len(meta),b'JSON')
        payload = head + meta + struct.pack('<I4s', len(self.blob),b'BIN\0') + self.blob
        out.write_bytes(payload)
        print(out, len(payload), 'bytes, gzip', len(gzip.compress(payload, compresslevel=7, mtime=0)))


def reduce_keys(time, values, name):
    """Bound all authored samples using linear positions or shortest-arc slerp."""
    t = time.astype(float)
    x = values.astype(float)
    quat = x.shape[1] == 4
    if quat:
        x /= np.linalg.norm(x, axis=1)[:,None]
        # Distance between the closest quaternion representatives equals
        # 2 sin(angle/4), hence the half-angle (radians) bounds below.
        # Preserve the last segment of each long chain after accumulating
        # parent rotations. The 12-joint tail is the longest lever here.
        tol = .00006 if name.startswith('Tail.') else .000086 if name.startswith('Hair.') else .00021
    else:
        tol = .000025
    keys = np.zeros(len(t), dtype=bool)
    keys[[0,-1]] = True
    # Split all active intervals simultaneously. Batching avoids thousands
    # of allocation-heavy recursive calls on 120 Hz fabric samples.
    idx = np.arange(1,len(t)-1)
    while idx.size:
        selected = np.flatnonzero(keys)
        slots = np.searchsorted(selected,idx)
        lo, hi = selected[slots-1], selected[slots]
        fraction = ((t[idx]-t[lo])/(t[hi]-t[lo]))[:,None]
        a,b = x[lo],x[hi]
        if quat:
            dot = (a*b).sum(axis=1, keepdims=True)
            b = np.where(dot<0,-b,b)
            theta = np.arccos(np.clip(np.abs(dot),0.,1.))
            # sinc implements the correct limiting weights at zero angle.
            phase = theta/np.pi
            interp = (a*(1-fraction)*np.sinc(phase*(1-fraction)) +
                      b*fraction*np.sinc(phase*fraction))/np.sinc(phase)
            target = np.where((interp*x[idx]).sum(axis=1,keepdims=True)<0,-x[idx],x[idx])
        else:
            interp = a + (b-a)*fraction
            target = x[idx]
        err = ((interp-target)**2).sum(axis=1)
        maxima = np.zeros(len(selected))
        np.maximum.at(maxima,slots,err)
        live = maxima[slots] > tol*tol
        if not live.any():
            break
        keys[idx[live & (err == maxima[slots])]] = True
        idx = idx[live & ~keys[idx]]
    return keys


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('source', type=Path)
    p.add_argument('--out', type=Path, default=ROOT/'assets/glm.glb')
    p.add_argument('--work', type=Path, help='Parent of the temporary build folder')
    p.add_argument('--meshopt', type=Path, help='Path to a local meshoptimizer npm module')
    p.add_argument('--ffmpeg', default=shutil.which('ffmpeg'))
    args = p.parse_args()
    if not args.ffmpeg:
        import imageio_ffmpeg
        args.ffmpeg = imageio_ffmpeg.get_ffmpeg_exe()
    src = Source(args.source)
    with tempfile.TemporaryDirectory(dir=args.work) as folder:
        glb, idx = Path(folder)/'source.glb', Path(folder)/'tiers.bin'
        glb.write_bytes(src.raw)
        cmd = ['node', Path(__file__).with_name('tiers.mjs'), glb, idx]
        if args.meshopt:
            cmd.append(args.meshopt)
        subprocess.run(cmd, check=True)
        rig = Rig(src)
        rig.textures(args.ffmpeg)
        remap = rig.geometry(idx.read_bytes())
        rig.animation(remap)
        rig.write(args.out)


if __name__ == '__main__':
    main()
