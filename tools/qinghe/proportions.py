"""Grade the individual cuts after simplification, before meshopt encoding.

Measurements are in the 165 cm drawing space. The same fit goes into every
LOD, including the support cast, so changing the camera cannot move a joint.
"""

import numpy as np


# Knee height, elbow height and extra sleeve length (mm), width of head.
# Keep Qinghe's final 495 mm knee from the 1a0042d fitting. Place the others
# from their own hip and ankle heights, including the hiking boot and heels.
FIT = {
    "qinghe":   (495, 1060, 16, 1.000),
    "xiacheng": (497, 1050, 22, .982),
    "linyue":   (490, 1077, 23, 1.043),
    "yuning":   (489, 1058, 15, 1.000),
    "chenzhou": (458, 1070, 24, 1.068),
    "zhixia":   (493, 1050, 19, .995),
    "jiangxu":  (453, 1074,  9, 1.048),
    "taotao":   (495, 1064, 16, 1.013),
    "wenyu":    (482, 1078, 20, 1.056),
    "bride":    (475, 1032,  6, 1.000),
    "groom":    (458, 1064, 15, 1.068),
    "guard":    (464, 1064,  5, 1.044),
    "guardF":   (468, 1069, 16, 1.017),
    "coach":    (460, 1065,  7, 1.051),
    "graduate": (458, 1064, 13, 1.068),
    "alumna":   (489, 1058, 15, 1.000),
    "shirt":    (464, 1057, 12, 1.031),
    "chef":     (456, 1053, 20, 1.024),
    "barista":  (469, 1050, 21, 1.009),
    "baker":    (452, 1041, 16, 1.000),
}


def ramp(y, start, end):
    u = np.clip((y - start) / (end - start), 0, 1)
    return u*u*(3 - 2*u), 6*u*(1 - u)/(end - start)


class Grade:
    """Move both the bind anchors and the skin, including narrow trim."""

    def __init__(self, key, names, model):
        knee, elbow, sleeve, width = FIT[key]
        self.width = width
        joint = names.index
        points = np.array(model["anchors"], dtype=float).reshape(-1, 3)
        self.leg, self.arm = [], []
        self.head = [joint(n) for n in ("Skull", "Tail", "Lengths", "Tips", "CapTop") if n in names]
        points[self.head, 0] *= width
        for side in ("L", "R"):
            leg = [joint(n + side) for n in ("Thigh", "Calf", "Shoe")]
            hip, old, ankle = points[leg, 1]
            # Rolled trouser legs have a separate knee panel. The free
            # back of a skirt or robe hangs from the waist instead.
            panel = joint("Back" + side)
            if abs(points[panel, 1]-old) < .002:
                leg.append(panel)
                points[panel, 1] = knee * .001
            self.leg.append((leg, hip, old, ankle, knee * .001 - old))
            points[leg[1], 1] = knee * .001
            arm = [joint(n + side) for n in ("Upper", "Lower", "Hand", "Knuckles", "Digits", "Thumb")]
            shoulder, old, wrist = points[arm[:3], 1]
            self.arm.append((arm, shoulder, old, wrist, elbow * .001 - old, -sleeve * .001))
            points[arm[1], 1] = elbow * .001
            points[arm[2:], 1] -= sleeve * .001
        model["anchors"] = points.round(6).ravel().tolist()

    def apply(self, packed, step):
        # Anchor the shoe and the hip. Ease the change out on both sides
        # of the kneecap instead of moving the shin as a separate piece.
        xyz = packed[:, :6].view("<i2")
        normals = packed[:, 6:9].view("i1")
        y = xyz[:, 1] / step
        primary = packed[:, 17]
        dy = np.zeros(len(y))
        slope = np.ones(len(y))
        for ids, hip, knee, ankle, delta in self.leg:
            if not delta:
                continue
            index = np.isin(primary, ids)
            v = y[index]
            a, da = ramp(v, ankle + .063, knee)
            b, db = ramp(v, hip - .034, knee)
            dy[index] = delta * a * b
            slope[index] += delta * (da*b + db*a)
        for ids, upper, elbow, wrist, shift, reach in self.arm:
            index = np.isin(primary, ids)
            v = y[index]
            a, da = ramp(v, upper - .048, elbow)
            b, db = ramp(v, elbow, wrist + .043)
            dy[index] = shift*a + (reach-shift)*b
            slope[index] += shift*da + (reach-shift)*db
        # Widen only the skull and its fittings, leaving eye height and
        # the collar seam fixed. Include the mixed throat vertices.
        head = np.isin(primary, self.head)
        sx = np.where(head, self.width, 1.0)
        xyz[:, 0] = np.rint(xyz[:, 0] * sx)
        xyz[:, 1] += np.rint(dy * step).astype("<i2")
        assert slope.min() > .55
        # Inverse transpose of the deformation, retaining artist normals.
        active = (slope != 1) | (sx != 1)
        n = normals[active].astype(float)
        n[:, 0] /= sx[active]
        n[:, 1] /= slope[active]
        n /= np.maximum(1, np.linalg.norm(n, axis=1, keepdims=True))
        normals[active] = np.rint(127*n).astype("i1")
