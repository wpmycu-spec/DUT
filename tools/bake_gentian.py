"""Pack the Gentian and Reen atelier studies for the campus clothing rig (offline only).

Run with Python 3.12, numpy, scipy and meshoptimizer 0.2.30a0:
    python tools/bake_gentian.py /path/to/Gentian.glb /path/to/Reen.glb
Inputs are the --as-drawn Gentian and standard Reen paper + lowpoly builds
from Asakitan/midolan-atelier-skills, revision ef98b89217eb99556e544047e918d16b665309f6.
The bundled records need no external library or network at runtime.
"""

import base64
import gzip
import json
import struct
import sys
from pathlib import Path

import meshoptimizer as mo
import numpy as np
from scipy.spatial import cKDTree


class Model:
    def __init__(self, source):
        with Path(source).open("rb") as f:
            magic, version, _size, n, section = struct.unpack("<4sIII4s", f.read(20))
            assert magic == b"glTF" and version == 2 and section == b"JSON"
            self.doc = json.loads(f.read(n))
            n, kind = struct.unpack("<I4s", f.read(8))
            assert kind == b"BIN\x00"
            self.raw = f.read(n)
        self.mesh = {m["name"]: m for m in self.doc["meshes"]}

    def view(self, ref):
        a = self.doc["bufferViews"][ref]
        assert not a.get("byteStride")
        start = a.get("byteOffset", 0)
        return memoryview(self.raw)[start : start + a["byteLength"]]

    def read(self, ref):
        info = self.doc["accessors"][ref]
        typ = {5121: "u1", 5123: "<u2", 5125: "<u4", 5126: "<f4"}
        shape = (info["count"], {"SCALAR": 1, "VEC3": 3, "VEC2": 2}[info["type"]])
        dtype = typ[info["componentType"]]
        out = (
            np.frombuffer(
                self.view(info["bufferView"]), dtype, offset=info.get("byteOffset", 0)
            ).reshape(shape)
            if "bufferView" in info
            else np.zeros(shape, dtype)
        )
        if "sparse" in info:
            s = info["sparse"]
            off = s["indices"]
            ids = np.frombuffer(self.view(off["bufferView"]), typ[off["componentType"]])
            out = out.copy()
            out[ids] = np.frombuffer(self.view(s["values"]["bufferView"]), dtype).reshape(
                -1, shape[1]
            )
        return out

    def surface(self, name):
        mesh = self.mesh[name]
        p, n, t, c, uv, keys = [], [], [], [], [], []
        offset = 0
        for rec in mesh["primitives"]:
            a = rec["attributes"]
            xyz = self.read(a["POSITION"])
            p.append(xyz)
            n.append(self.read(a["NORMAL"]))
            uv.append(self.read(a["TEXCOORD_0"]))
            c.extend([rec["material"]] * len(xyz))
            t.append(self.read(rec["indices"]).reshape(-1, 3).astype(np.uint32) + offset)
            offset += len(xyz)
            if name == "Face":
                targets = dict(zip(mesh["extras"]["targetNames"], rec["targets"]))
                keys.append(
                    np.hstack(
                        [
                            self.read(targets["Seal." + side + "." + frame]["POSITION"])
                            for frame in ("050", "100")
                            for side in ("R", "L")
                        ]
                    )
                )
        return (
            np.vstack(p),
            np.vstack(n),
            np.vstack(t),
            np.array(c),
            np.vstack(uv),
            np.vstack(keys) if keys else None,
        )


def ink(m, name, p, n):
    q, _, _, tone, _, _ = m.surface("Stroke." + name)
    tree = cKDTree(q)
    d, i = tree.query(p, k=min(12, len(q)))
    v = q[i] - p[:, None]
    proj = (v * n[:, None]).sum(axis=2)
    side = np.linalg.norm(np.cross(v, n[:, None]), axis=2)
    bad = (proj < -0.00001) | (proj > 0.0028)
    score = side + d * 0.002 + bad
    indices = np.arange(len(p)), score.argmin(axis=1)
    good = score[indices] < 0.000035
    widths = np.where(good, proj[indices], 0)
    return widths, n * widths[:, None], int(tone[0])


def joint(name):
    part = name.split(".")[0]
    side = "L" if name.endswith(".L") else "R"
    if part in ("Cap", "Bead", "Flick", "SideLock", "Wing"):
        return "head"
    if part in ("Curl", "Dress", "Wrap", "Coat"):
        return "Wrap" if part == "Coat" else part
    if part in ("Bunch", "Leg", "Bow", "Lacing"):
        return ("Sleeve" if part in ("Bow", "Lacing") else part) + side
    if part in ("Jacket", "Garment", "Sailor", "Pleat"):
        return "trunk"
    if part in ("Coif", "Plume", "Wisp", "Ribbon", "Fringe", "Chain", "Tile", "Face"):
        return "head"
    if part in ("Globe", "Boot", "Buckle", "Calf", "Glove", "Puff", "Sleeve"):
        return ("Boot" if part == "Buckle" else part) + side
    if part in ("Tail", "Tier", "Neck", "Brooch"):
        return part
    assert part in ("Bodice", "Button", "Pearls", "Corset", "Ruff"), name
    return "trunk"


def encode(raw):
    return base64.b64encode(raw).decode("ascii")


def prep(model, name, lod):
    part = name.split(".")[0]
    if part in ("Cornea", "Stroke"):
        return
    if lod == 2 and part in ("Button", "Buckle", "Chain", "Pearls", "Corset", "Ruff", "Tile"):
        return
    p, normals, triangles, colors, uv, keys = model.surface(name)
    painted = part in ("Face", "Globe")
    # Weld Blender's incidental UV cuts, preserving the painted charts,
    # colour boundaries and both halves of the real eye openings.
    records = np.c_[p, colors, uv] if painted else (np.c_[p, colors] if not lod else p)
    _, first, rev = np.unique(records, axis=0, return_index=True, return_inverse=True)
    t = rev.ravel()[triangles].astype(np.uint32).ravel()
    out = np.empty_like(t)
    ratio = (0.27, 0.062, 0.015)[lod]
    if part == "Globe":
        ratio = (1.0, 0.065, 0.012)[lod]
    elif part == "Face":
        ratio = (0.58, 0.07, 0.011)[lod]
    elif part in ("Coif", "Sleeve", "Puff", "Bodice"):
        ratio *= 0.64
    elif part in ("Tail", "Fringe", "Plume", "Chain", "Tile", "Brooch", "Wisp", "Curl", "Wing", "Wrap", "Dress"):
        ratio *= 1.38
    if not lod:
        if name.startswith("Coif.Loop.") or part in ("Pearls", "Chain", "Tile"):
            ratio = 0.82
        elif part in ("Fringe", "Button", "Wisp", "Sleeve") and name != "Sleeve.L" and name != "Sleeve.R":
            ratio = 0.58
        elif name == "Coif.Crown":
            ratio = 0.36
    goal = max(24, int(t.size * ratio))
    if part in ("Face", "Tier", "Dress", "Wrap") and not lod:
        # Preserve eye apertures during a blink and the close-spaced
        # rows that flex on the lap. A long, flat triangle between the
        # waistband and a flounce would slice through the inner skirt.
        face = t.reshape(-1, 3)
        if part == "Face":
            moves = np.any(keys[first] != 0, axis=1)[face].any(1)
        else:
            moves = (p[first, 1][face] > -0.682).any(1)
            goal += int(moves.sum() * 2)

        keep = face[moves].ravel()
        out[: keep.size] = keep
        count = keep.size + mo.simplify(
            out[keep.size :],
            face[~moves].ravel(),
            p[first],
            target_index_count=max(0, goal - keep.size),
            target_error=0.03,
            options=mo.SIMPLIFY_LOCK_BORDER,
        )
    else:
        count = mo.simplify(
            out, t, p[first], target_index_count=goal, target_error=(0.03, 0.12, 0.22)[lod]
        )
    if not count:
        return
    # The low-detail models collapse very thin seams. Pick a single
    # original pigment for each resulting triangle, never a muddy average.
    reduced = first[out[:count]].reshape(-1, 3)
    if lod and not painted and len(np.unique(colors)) > 1:
        near = cKDTree(p[triangles].mean(1)).query(p[reduced].mean(1))[1]
        tone = colors[triangles[near, 0]]
        pairs = np.c_[reduced.ravel(), np.repeat(tone, 3)]
        distinct, ids = np.unique(pairs, axis=0, return_inverse=True)
        used, paint = distinct.T
    else:
        used, ids = np.unique(reduced.ravel(), return_inverse=True)
        paint = colors[used]
    ids = ids.ravel()
    assert len(used) < 65536 and max(paint) < 256
    # Fixed point in metres about a plane partway down the torso.
    xyz = p[used].copy()
    xyz[:, 1] += 0.65
    assert abs(xyz).max() < 1
    raw = bytearray(np.rint(xyz * 32767).astype("<i2").tobytes())
    raw.extend(paint.astype("u1").tobytes())
    if painted:
        raw.extend(np.rint(uv[used] * 65535).astype("<u2").tobytes())
    if keys is not None and not lod:
        # Per eye, retain two measured closures. A single straight chord
        # through the globe makes the lash intersect the eye at half blink.
        for i in (0, 1):
            curve = np.c_[keys[used, 3 * i : 3 * i + 3], keys[used, 6 + 3 * i : 9 + 3 * i]]
            moving = np.nonzero(np.any(curve != 0, axis=1))[0]
            raw.extend(struct.pack("<H", len(moving)))
            raw.extend(moving.astype("<u2").tobytes())
            assert abs(curve).max() < 0.032
            raw.extend(np.rint(curve[moving] * 1e6).astype("<i2").tobytes())
    # Pair the actual variable-width ink cage to the same simplification.
    # An independently decimated outline can cut across a thin curl.
    stroke = -1
    if "Stroke." + name in model.mesh and not lod:
        _, offset, stroke = ink(model, name, p[used], normals[used])
        raw.extend(np.rint(offset * 44000).astype("i1").tobytes())
    raw.extend(ids.astype("<u2").tobytes())
    return [joint(name), len(used), count, stroke, part if painted else "", encode(raw)]


def bake(path):
    model = Model(path)
    key = "reen" if "Dress.Pressed" in model.mesh else "gentian"
    output = Path(__file__).resolve().parents[1] / "assets" / (key + ".cast")
    materials = []
    for m in model.doc["materials"]:
        linear = m["pbrMetallicRoughness"].get("baseColorFactor", [1] * 4)
        rgb = np.asarray(linear[:3])
        srgb = np.where(rgb <= 0.0031308, 12.92 * rgb, 1.055 * rgb ** (1 / 2.4) - 0.055)
        materials.append(int.from_bytes(np.rint(srgb * 255).astype("u1").tobytes(), "big"))
    images = {i["name"]: model.view(i["bufferView"]) for i in model.doc["images"]}
    charts = ["Complexion", "Iris.L"]
    if images["Iris.L"] != images["Iris.R"]:
        charts.append("Iris.R")
    result = {
        "key": key,
        "credit": "© 2026 Asakitan · LicenseRef-MITNC-1.1 · see THIRD_PARTY_NOTICES.md",
        "palette": materials,
        "paint": [encode(images[k]) for k in charts],
        "meshes": [],
    }
    for lod in range(3):
        parts = [record for name in sorted(model.mesh) if (record := prep(model, name, lod))]
        print(
            lod,
            sum(i[1] for i in parts),
            "vertices,",
            sum(i[2] for i in parts) // 3,
            "triangles before ink",
        )
        result["meshes"].append(parts)
    packed = json.dumps(result, separators=(",", ":")).encode()
    output.write_bytes(gzip.compress(packed, compresslevel=7, mtime=0))


if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit("Supply Gentian.glb or Reen.glb, or both")
    for source in sys.argv[1:]:
        bake(source)
