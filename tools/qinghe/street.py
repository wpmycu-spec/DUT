"""Sew the exhibition plates onto the existing DUT rigs. Write only the extras."""
import argparse
import gzip
import hashlib
import json
import os
from pathlib import Path
import struct
import sys

import meshoptimizer as opt
import numpy as np

from street_source import Cast, SOURCE, compact, vertices

# Only daywear can be a sewing pattern. A portrait provides skin and hair,
# never a uniform, apron, hat or ceremonial garment.
CUTS = {
    'guard': 'linyue', 'graduate': 'linyue',
    'coach': 'wenyu', 'chef': 'wenyu',
    'shirt': 'chenzhou', 'groom': 'chenzhou',
    'barista': 'taotao', 'baker': 'taotao',
    'guardF': 'zhixia', 'bride': 'zhixia',
    'alumna': 'yuning',
}
UNCOVER = {'guard', 'guardF', 'chef', 'baker'}
LOOKS = {
    'coast': ('linyue', 'jiangxu'),
    'oat': ('chenzhou', 'wenyu'),
    'mint': ('xiacheng', 'qinghe'),
    'sun': ('qinghe', 'xiacheng'),
    'daisy': ('yuning', 'zhixia'),
}


def atelier():
    path = Path(os.environ['ATELIER_HOME']) / 'lowpoly-character' / 'scripts'
    if not (path / 'charbuild/surfaces.py').is_file():
        raise ValueError('Check ATELIER_HOME')
    sys.path.insert(0, str(path))


class Wardrobe:
    """Store only changed packed bytes and revised triangle streams.

    The decoder joins a delta to its own base section on first use. A
    replacement may be shorter (hats) or longer (pockets and new panels).
    A new vertex has an implicit zero base. Two colourways can share the
    same tailoring pass. Each record is independent of NPC loading order.
    """
    def __init__(self, src):
        self.src = src
        self.data = bytearray()
        self.styles = {}
        self.patterns = {}
        self.stored = {}

    def put(self, raw):
        if raw in self.stored:
            return self.stored[raw]
        span = [len(self.data), len(raw)]
        self.data.extend(raw)
        self.stored[raw] = span
        return span

    def patch(self, original, fitted, pattern=None):
        from charbuild.motion import validate_weights
        base, old = original
        row, idx = fitted
        validate_weights(row['w'].astype(float)/255., max_influences=4)
        if idx.ndim != 2 or idx.shape[1] != 3 or not idx.size or idx.max() >= len(row['p']):
            raise ValueError('Invalid outfit indices')
        a, b = vertices(base), vertices(row)
        # Modular byte differences preserve runs of similar displacements
        # across sleeves and panels even when the packed normal changes.
        def encode(source):
            delta = b.copy()
            count = min(len(source), len(b))
            delta[:count] -= source[:count]
            return opt.encode_vertex_buffer(delta)
        packed, shared = encode(a), []
        if pattern in self.patterns:
            first, span = self.patterns[pattern]
            combined = encode(first)
            if len(combined) < len(packed):
                packed, shared = combined, [[len(first), *span]]
        v = self.put(packed)
        if pattern is not None and not shared:
            self.patterns[pattern] = b, v
        # A new detail often only appends triangles (e.g. the swept locks).
        # In that case the original stream fits directly in the final buffer.
        keep = 0
        if len(idx) >= len(old):
            changed = np.flatnonzero((idx[:len(old)] != old).any(1))
            keep = int(changed[0]) if changed.size else len(old)
        i = self.put(opt.encode_index_buffer(idx[keep:].ravel())) if keep < len(idx) else [0, 0]
        return [len(b), idx.size, *v, *i, keep*3, *shared]

    def fit(self, key, make, uncover):
        from street_fit import Collar
        face, outfit = LOOKS[key] if key in LOOKS else (key, CUTS[key])
        src = self.src
        fit = Collar(src, face, outfit, shorten=.012 if key == 'oat' else 0.)
        style = self.styles[key] = dict(face=face, outfit=outfit, shift=fit.shift, body=[])
        if fit.shorten:
            style['shorten'] = fit.shorten
        if key in UNCOVER or key in LOOKS:
            style['hair'] = []
        start = len(self.data)
        sizes = []
        for lod in range(4):
            if 'hair' in style:
                hair = uncover(key, face, lod, src) if key in LOOKS else uncover(face, lod, src)
                style['hair'].append(self.patch(src.part(face, 1, lod), hair))
            else:
                hair = src.part(face, 1, lod)
            if lod == 0:
                style['top'] = round(float(hair[0]['p'][hair[1], 1].max()) + fit.shift, 6)
            original = src.part(outfit, 2, lod)
            body = make(key, outfit, lod, *src.part(outfit, 2, lod))
            body = compact(*fit.apply(*body, lod, original[0]))
            style['body'].append(self.patch(original, body, (key in LOOKS, outfit, lod)))
            sizes.append(len(body[1]))
            uv = body[0]['uv']
            if np.any(uv != (32768, 1638)):
                style['fabric'] = True
        print(key, face, outfit, round(1000*fit.shift, 2), 'mm', sizes,
              round((len(self.data)-start)/1024, 1), 'KiB', flush=True)

    def write(self, dest):
        if self.src.path.resolve() == dest.resolve():
            raise ValueError('Select an independent wardrobe file')
        record = dict(version=1, base=hashlib.sha256(self.src.path.read_bytes()).hexdigest(),
                      styles=self.styles)
        head = json.dumps(record, separators=(',', ':'), allow_nan=False).encode()
        blob = struct.pack('<4sI', b'DUTW', len(head)) + head + self.data
        result = gzip.compress(blob, compresslevel=7, mtime=0)
        dest.write_bytes(result)
        print('DUTW', len(result), 'bytes', dest)


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('dest', type=Path)
    ap.add_argument('--cast', type=Path, default=SOURCE)
    args = ap.parse_args()
    atelier()
    import street_menswear, street_womenswear, street_hair
    pack = Wardrobe(Cast(args.cast))
    for face, pattern in CUTS.items():
        tailor = street_menswear if pattern in ('linyue', 'wenyu', 'chenzhou') else street_womenswear
        pack.fit(face, tailor.make, street_hair.make)
    import street_menswear_more, street_womenswear_more, street_hair_more
    for key, (_, pattern) in LOOKS.items():
        tailor = street_menswear_more if pattern in ('jiangxu', 'wenyu') else street_womenswear_more
        pack.fit(key, tailor.make, street_hair_more.make)
    pack.write(args.dest)


if __name__ == '__main__':
    main()
