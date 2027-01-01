"""Offline index-only LODs for v015. The original surface is kept for close views.

No vertex transfer between garments, UV islands, the eye socket and the iris.
The browser shares positions, skin, albedo and animation across all four tiers.
"""
import meshoptimizer as opt
import numpy as np

# Target faces per piece. Keep the eyes, eyelids and cuff topology much
# longer than the broad solid panels. Hair silk is below a pixel beyond L1.
TARGET = {
    'EyeRight': (440, 126, 46), 'EyeLeft': (440, 126, 46),
    'Bangs': (1220, 430, 184), 'Collar': (462, 185, 82),
    'Cuffs': (640, 180, 76), 'Ears': (288, 80, 34),
    'HairBack': (2570, 793, 320), 'HairFront': (2160, 694, 290),
    'HairShell': (521, 182, 72), 'HairSilk': (448, 0, 0),
    'Hands': (820, 238, 83), 'Head': (3340, 842, 285),
    'Horns': (630, 243, 106), 'Jabot': (282, 93, 0),
    'Lashes': (900, 302, 110), 'Legs': (1510, 430, 165),
    'Neck': (111, 48, 21), 'Placket': (682, 144, 0),
    'Skirt': (980, 434, 178), 'Sleeves': (1024, 378, 142),
    'Torso': (910, 298, 122),
}


def levels(parts, props, triangles):
    """Return three index buffers into the existing neutral vertex range."""
    assert parts.keys() == TARGET.keys()
    for tier, error in enumerate((.029, .096, .21)):
        result = []
        for key, (offset, count) in parts.items():
            goal = TARGET[key][tier]
            if not goal:
                continue
            keep = (triangles[:, 0] >= offset) & (triangles[:, 0] < offset+count)
            faces = triangles[keep] - offset
            assert faces.min() >= 0 and faces.max() < count
            index = np.ascontiguousarray(faces.ravel(), dtype='u4')
            pos = np.ascontiguousarray(props['POSITION'][offset:offset+count], dtype='f')
            dest = np.empty_like(index)
            n = opt.simplify(dest, index, pos, target_index_count=goal*3, target_error=error,
                             options=opt.SIMPLIFY_SPARSE | opt.SIMPLIFY_PRUNE)
            if n:
                ordered = np.empty(n, 'u4')
                opt.optimize_vertex_cache(ordered, dest[:n], vertex_count=count)
                result.append(ordered+offset)
        merged = np.concatenate(result)
        assert 0 < merged.max() < len(props['POSITION']) <= 65535
        yield merged.astype('<u2')
