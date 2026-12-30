"""Condition the GEDTM30 window for the walkable Lingshui campus, in metres.

The 4 m mesh resolves road edges and landings. It does not increase the
resolution of the source. Local constraints combine published spot heights
and landscape estimates. Sources and sections are in campus/地形.md.
"""
from math import cos, sin

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd

from crop_gedtm import CROP, MISSING, WINDOWS

# The same local tangent plane as geo.xy. Use pixel centres, not tile edges.
LON, LAT = 121.52302, 38.87890
EAST, SOUTH = 86776, 111014
STEP, X0, Z0, NX, NZ = 4, -1500, -1360, 641, 551
Z, X = np.mgrid[:NZ, :NX] * STEP
X += X0
Z += Z0
# Nominal site datum at the Main Building stair toe (about 12.8 m).
DATUM = 12.8
# West-bank courts need a level apron both before and after the shore blend.
RIVER_COURTS = (-564, -632, -516, -548, 12.65)


def indices(x, z, kind="m"):
    east, south = WINDOWS[kind][:2]
    return ((39 - LAT + z / SOUTH) * 3600 - south,
            (LON - 121 + x / EAST) * 3600 - east)


def raster(polygons, shape, project):
    image = Image.new("1", shape[::-1])
    pen = ImageDraw.Draw(image)
    for poly in polygons:
        pen.polygon([project(x, z) for x, z in poly], fill=1)
    return np.asarray(image)


def terrain_source(buildings):
    with np.load(CROP, allow_pickle=False) as data:
        raw = data["m"]
        height = raw.astype(float) / WINDOWS["m"][-1]
        std = data["std"].astype(float) / WINDOWS["std"][-1]
    # The missing pixels in this window are offshore, beyond the near mesh.
    # Do not carry the last row/column of the old tiles into the distant hills.
    height[raw == MISSING] = 0
    height = np.maximum(height, 0)
    far_z, far_x = np.mgrid[-4800:4801:60, -4800:4801:60]
    far = nd.map_coordinates(nd.gaussian_filter(height, (.68, .87)),
                             indices(far_x, far_z), order=1) - DATUM

    # Work on the native grid before interpolation. The smaller uncertainty
    # crop extends beyond the walkable mesh on all sides.
    east, south, width, depth, _ = WINDOWS["std"]
    i, j = east - WINDOWS["m"][0], south - WINDOWS["m"][1]
    ground = height[j:j + depth, i:i + width]
    # Fraction of each pixel covered by a building, including mixed edges.
    # A stadium roof can leave a false hill even in a predicted bare-earth DEM.
    def project(x, z):
        row, col = indices(x, z, "std")
        return (round((col + .5) * 8), round((row + .5) * 8))

    mask = raster((b["p"] for b in buildings), (depth * 8, width * 8), project)
    built = mask.reshape(depth, 8, width, 8).mean(axis=(1, 3))
    confidence = (1 - .86 * built) / (1 + (std / 2.7)**2)

    def average(weight, metres):
        scale = (metres * 3600 / SOUTH, metres * 3600 / EAST)
        return nd.gaussian_filter(weight * ground, scale) / nd.gaussian_filter(weight, scale)

    # Robust local fit. Downweight isolated high cells, especially where the
    # footprint mask or ensemble spread suggests a roof or vegetation.
    residual = ground - average(confidence, 38)
    weight = confidence / (1 + (residual / np.where(residual > 0, 3, 5))**2)
    trend = average(weight, 27)
    near = nd.map_coordinates(trend, indices(X, Z, "std"), order=3) - DATUM
    return near, far


class Sites:
    """Hard surfaces and road sections, blended into the surrounding slopes."""

    def __init__(self):
        self.level = np.full(X.shape, np.nan)

    def flat(self, left, top, right, bottom, y):
        self.level[(X >= left) & (X <= right) & (Z >= top) & (Z <= bottom)] = y

    def rotated(self, x, z, w, d, angle, y):
        u, v = X - x, Z - z
        c, s = cos(angle), sin(angle)
        self.level[(abs(u*c - v*s) <= w/2) & (abs(u*s + v*c) <= d/2)] = y

    def profile(self, left, top, right, bottom, keys, axis="x"):
        use = (X >= left) & (X <= right) & (Z >= top) & (Z <= bottom)
        self.level[use] = np.interp((X if axis == "x" else Z)[use], *zip(*keys))

    def lane(self, points, radius):
        """Grade a curved strip between control stations (x, z, elevation)."""
        x, z, _ = np.array(points).T
        i = slice(max(0, int((x.min()-radius-X0)/STEP)), int((x.max()+radius-X0)/STEP)+1)
        j = slice(max(0, int((z.min()-radius-Z0)/STEP)), int((z.max()+radius-Z0)/STEP)+1)
        x, z, dst = X[j, i], Z[j, i], self.level[j, i]
        best = np.full(x.shape, radius**2, dtype=float)
        for (a, b, h), (u, v, end) in zip(points, points[1:]):
            dx, dz = u - a, v - b
            t = np.clip(((x-a)*dx + (z-b)*dz) / (dx*dx + dz*dz), 0, 1)
            d = (x-a-t*dx)**2 + (z-b-t*dz)**2
            use = d < best
            best[use] = d[use]
            dst[use] = h + t[use] * (end-h)

    def blend(self, base, pull=.009):
        # Diffuse the mismatch between a paved area and its surroundings.
        # A weak pull to the local trend keeps ungraded ridges and valleys.
        hard = np.isfinite(self.level)
        result = np.where(hard, self.level, base)
        for _ in range(85):
            result = nd.gaussian_filter(result, 1, mode="nearest") * (1-pull) + base * pull
            result[hard] = self.level[hard]
        return result


def academic(s):
    # The central oval and the South Gate are below the main square.
    s.flat(-143, -32, 92, 173, 0)
    s.profile(-48, -54, 93, -34, [(-54, 1.33), (-40, .34), (-34, 0)], "z")
    s.flat(90, 10, 141, 173, 0)
    s.lane([(82, -33, 0), (110, -34, .85), (156, -35, 2.97)], 8)
    s.flat(-114, 118, 110, 248, 0)
    s.flat(-49, 180, 57, 288, 0)
    s.flat(80, 173, 115, 254, 0)
    s.flat(131, 172, 377, 380, -2.3)
    s.flat(260, 164, 380, 194, -2.3)
    s.flat(386, 192, 451, 411, -3.1)
    s.flat(422, 400, 456, 460, -3.1)
    s.flat(288, 492, 394, 596, -5.6)
    s.lane([(508, 161, 4.4), (510, 217, 10.6), (511, 249, 11.55)], 7)
    s.lane([(552, 164, 9.5), (553, 214, 15.98), (553, 222, 16.43)], 6)
    s.lane([(591, 162, 14.25), (591, 212, 20.36), (591, 220, 20.85)], 6)
    s.lane([(553, 222, 16.43), (591, 220, 20.85), (671, 221, 23.82)], 6)
    s.lane([(-117, 165, 0), (-71, 154, 0), (52, 152, 0), (135, 151, 0),
            (245, 150, -1.45), (294, 150, -1.98), (356, 150, -2),
            (453, 148, -1.25), (508, 148, 4.4), (552, 150, 9.5),
            (591, 149, 14.25), (670, 149, 22.3)], 14)
    s.lane([(455, 356, -3.05), (453, 300, -2.95), (452, 180, -2.51), (452, 148, -1.25),
            (455, 132, .03), (472, 104, 2.34), (494, 75, 4.42)], 7)
    s.lane([(52, 152, 0), (54, 260, 0), (55, 325, -1.45),
            (154, 394, -2.45), (256, 435, -3.38), (290, 484, -5),
            (327, 541, -5.6), (333, 550, -5.6)], 7)
    s.lane([(-117, 165, 0), (-128, 170, .09), (-164, 196, 4.66),
            (-206, 238, 9.02), (-225, 258, 10.32)], 10)
    s.profile(-125, 155, -90, 184, [(155, 0), (175, 0), (184, -.15)], "z")

    # Teaching terraces up Ligong Rd, the auditorium ridge, Haihui court
    # and the two sports areas on the way to Haishan.
    s.flat(-111, -108, 13, -54, 2.05)
    s.flat(-191, -195, -68, -141, 3.65)
    # Haiyu's two low entry flights meet the west pavement and the south lot.
    s.flat(-51, -172, -33, -151, 4.25)
    s.flat(-31, -195, 39, -161, 5.25)
    s.flat(-13, -156, 27, -142, 4.7)
    s.flat(160, -379, 191, -344, 11.34)
    s.flat(-192, -253, -154, -220, 4.6)
    s.flat(-131, -287, -68, -221, 5.1)
    s.flat(-192, -444, -74, -340, 8.65)
    s.profile(-192, -378, -62, -316, [(-378, 8.65), (-340, 7.55), (-316, 6.7)], "z")
    s.flat(44, -384, 86, -330, 15.5)
    s.flat(-15, -605, 48, -530, 20.25)
    s.flat(-27, -706, 39, -641, 22.25)
    s.flat(83, -630, 193, -545, 17.35)
    # The lane east of the first teaching building descends along its
    # length. Do not extend the building's flat foundation into the lane.
    s.lane([(16, -124, 4.25), (17, -108, 3.3), (18, -75, 2.56),
            (19, -55, 1.58), (20, -33, 0)], 7)
    s.lane([(-58, -122, 2.62), (-60, -213, 4.76), (-62, -296, 5.92),
            (-64, -375, 8.65), (-67, -462, 10.47), (-67, -506, 15.54),
            (-67, -537, 17.72), (-66, -551, 17.85), (-64, -604, 17.85),
            (-63, -622, 19.6), (-60, -668, 21.12), (-47, -690, 22.02),
            (-28, -715, 23.38), (0, -722, 24.31), (46, -743, 25.6),
            (49, -757, 25.9)], 8)
    s.lane([(-64, -375, 8.65), (-12, -377, 11.94), (22, -383, 14.5),
            (44, -403, 15.78), (71, -434, 16.38), (63, -534, 18.91),
            (52, -575, 19.88), (48, -628, 20.46), (46, -743, 25.6)], 6)
    s.lane([(85, -400, 15.14), (85, -341, 15.5), (89, -309, 13.54),
            (104, -286, 12.3)], 7)
    s.lane([(156, -35, 2.97), (155, -129, 5.55), (157, -204, 7.15),
            (153, -315, 9.74), (149, -479, 11.98), (149, -488, 12.41),
            (149, -545, 17.35),
            (148, -628, 17.35), (84, -628, 17.35), (48, -628, 20.46),
            (-63, -621, 19.6)], 7)
    # Keep the rounded end of the transverse profile off the south arm.
    s.profile(-72, -620, -56, -604, [(-620, 19.6), (-604, 17.85)], "z")

    # The east hillside tapers off towards Shuyang Road. The university
    # records separate upper and lower entrances at Haiyan and Houyi.
    s.profile(196, -214, 248, -192,
              [(196, 9), (212, 9.65), (222, 10.1), (241, 12.72), (248, 13.1)])
    s.flat(241, -201, 252, -184, 13.1)
    s.profile(258, 2, 292, 71, [(2, 10.12), (24, 9.52), (55, 7.32), (71, 6.26)], "z")
    s.lane([(259, -13, 10.68), (255, -130, 12.57), (251, -204, 13.1),
            (251, -252, 13.74), (251, -318, 15.64), (247, -362, 16.69)], 11)
    s.lane([(242, -556, 19.05), (241, -596, 20.75), (241, -686, 22.85),
            (243, -751, 26.18),
            (243, -812, 31.96), (241, -844, 32.35)], 11)
    # The courts have level surfaces, even where roads climb along the fence.
    s.flat(-60, -604, -28, -504, 17.85)
    s.flat(184, -745, 232, -686, 22.85)
    s.lane([(46, -743, 25.60), (117, -743, 24.32), (162, -743, 23.72),
            (189, -743.5, 22.85), (228, -743.5, 22.85)], 7.5)
    s.flat(73, -624, 144, -551, 17.35)
    s.profile(48, -636, 84, -624, [(48, 20.46), (76, 17.35)])
    s.flat(416, 192, 452, 405, -3.1)
    # North Gate, Haishan, graduate teaching building and the old footbridge.
    dongshan(s)
    s.flat(210, -851, 275, -814, 32.35)
    s.flat(83, -688, 176, -660, 19.32)
    s.flat(88, -793, 152, -770, 27.45)
    s.flat(285, -706, 344, -689, 22.95)
    s.flat(282, -799, 349, -782, 27.27)
    # The west stair apron is level across the full width of the flight.
    s.flat(252, -795, 265, -779, 29.35)
    s.lane([(49, -757, 25.90), (54, -779, 26.46), (62, -796, 27.90),
            (71, -813, 29.25), (70, -840, 31.35), (57, -892, 33.7),
            (47, -929, 36.85), (38, -962, 39.75)], 10)
    s.lane([(244, -862, 32.47), (251, -913, 34.75), (247, -948, 36.85),
            (248, -1005, 41.55), (248, -1044, 45.30)], 8)


def main_court(s):
    # Spot heights on DL-GX-121 (Dalian High-Tech Zone, 2026, sheet 12).
    # Register the north end to the in-game stair toe and the south end
    # to the monument. 11.80 is on the path *south* of its stone plinth.
    # The plinth is level, with the walkways falling away on both sides.
    offset = X + 5.38
    stations = [28, 38, 64, 79, 92, 112, 120, 140]
    axis = np.interp(Z, stations, [12.8, 12.76, 12.50, 12.29, 12, 12, 11.80, 11.80])
    west_walk = np.interp(Z, stations, [12.8, 12.82, 12.47, 12.30, 12.1, 11.79, 11.67, 11.80])
    east_walk = np.interp(Z, stations, [12.8, 12.69, 12.54, 12.27, 12.02, 11.63, 11.47, 11.80])
    # The two pairs closest to the front door straddle the axis at 11 m.
    # Further south the paths skirt the 23 m wide steps at about 22 m.
    side = smooth(Z, 64, 80)
    left = smooth(-offset, 15*side, 11+11*side)
    right = smooth(offset, 15*side, 11+11*side)
    centre = axis + (west_walk-axis)*left + (east_walk-axis)*right
    # Hold the two side-wing stair toes at their thresholds. Their aprons
    # drain south too, slightly later on the west and sooner on the east.
    west = np.interp(Z, [54, 72, 88], [12.80, 12.48, 11.80])
    east = np.interp(Z, [40, 69, 88], [12.80, 12.02, 11.80])
    grade = (centre + (west-centre) * smooth(-offset, 22, 44)
             + (east-centre) * smooth(offset, 22, 53)) - DATUM
    # Carry the lower level across Shuyang Rd to the Bochuan forecourt.
    # Feather out before the SW gate and to the east of the music fountain.
    margin = -85 + 35 * smooth(Z, 108, 139)
    influence = (smooth(X, margin-28, margin) * smooth(-X, -131, -118)
                 * smooth(-Z, -331, -288))
    apron = (Z >= 28) & (Z <= 332) & (X < 131)
    s.level[apron] += (grade * influence)[apron]


def dongshan(s):
    # Public topographic underlays, DL-GX-122, sheets 14, 16, 18, 20 and 22.
    # Local registration to the intersection and dormitory fronts is more
    # precise than applying a single offset to all the generalised footprints.
    def ground(points, radius):
        s.lane([(x, z, h-DATUM) for x, z, h in points], radius)

    # The tiled yard of East Grey and the alley to its east are lower
    # than the upper walk behind No. 5 (sheet 14). The simplified building
    # outline spans the yard, so keep the slope under its foundations too.
    ground([(162, -498, 26.42), (170, -498, 27.32), (188, -498, 27.58)], 4)
    ground([(180, -516, 27.37), (199, -528, 28.57)], 4.4)
    # Dongshan 5 has a shelf below Beichen Road. The higher path along the
    # north boundary uses two short flights down to the building.
    ground([(205, -516, 28.97), (215, -516, 28.91), (226, -516, 28.99),
            (235, -516, 29.32)], 5)
    ground([(205, -500, 28.72), (218, -500, 28.73), (231, -500, 29.14)], 6)
    ground([(205, -524, 30.44), (216, -524, 30.64), (233, -524, 30.63)], 3)
    ground([(254, -517, 31.11), (282, -518, 31.34), (316, -519, 31.45)], 6)
    ground([(254, -500, 31.12), (279, -501, 32.14), (308, -502, 31.97)], 6)
    # The green courts between Nos. 11, 10 and 9 rise above the accesses.
    ground([(254, -469, 31.04), (280, -470, 31.36), (313, -471, 32.27)], 6)
    ground([(264, -452, 32.28), (287, -452, 32.26), (301, -452, 32.34)], 6)
    ground([(255, -439, 30.71), (268, -439, 30.85), (293, -440, 30.98)], 5)
    ground([(263, -424, 31.14), (284, -424, 31.69), (298, -424, 31.92)], 5)
    ground([(270, -413, 32.12), (290, -413, 32.18)], 4)
    ground([(256, -401, 30.74), (278, -401, 30.99), (300, -401, 31.05)], 5)
    ground([(261, -387, 31.15), (282, -387, 31.70), (296, -387, 31.37)], 5)
    # The north-south street here is above the lower paths along Nos. 15
    # and 11. Restrict their height change to the bank behind the kerb.
    ground([(321, -561, 34.70), (323, -519, 33.04), (324, -482, 33.73),
            (316, -452, 32.60), (306, -414, 31.86)], 7.6)
    # Sheet 22 also shows the lower stone forecourt west of Beichen.
    # The change in level falls in the planting strip, outside the road.
    s.profile(216, -464, 220, -380, [(-464, 28.22-DATUM), (-428, 28.43-DATUM),
                                    (-398, 28.50-DATUM)], "z")
    s.profile(224, -464, 236, -380,
              [(-464, 29.02-DATUM), (-460, 28.86-DATUM),
               (-444, 28.69-DATUM), (-428, 28.66-DATUM),
               (-416, 28.49-DATUM), (-404, 28.54-DATUM), (-392, 28.58-DATUM),
               (-380, 28.55-DATUM)], "z")
    # The south row of bays merges back into street level beyond the sheet.
    s.profile(224, -380, 236, -332,
              [(-380, 15.75), (-364, 15.81), (-340, 16.03), (-332, 15.94)], "z")
    s.flat(236, -464, 236, -464, 16.42)  # north driveway
    # There is a shallow low point on Beichen at the Xiuyuan crossing.
    ground([(247, -362, 29.49), (248, -381, 30.32), (247, -393, 30.27), (245, -432, 30.65),
            (245, -435, 30.60), (245, -444, 30.38), (244, -458, 29.94),
            (244, -464, 29.63), (243, -477, 28.79),
            (243, -481, 28.86), (243, -484, 29.09), (243, -524, 30.96),
            (242, -556, 31.85)], 6)
    s.profile(240, -416, 240, -364, [(-416, 30.50-DATUM), (-400, 30.29-DATUM),
                                    (-392, 30.27-DATUM), (-381, 30.32-DATUM),
                                    (-364, 29.49-DATUM)], "z")
    # The narrow red footway and the road share a cross-section. Leave
    # the drop to No. 5 behind its railing, not in the middle of the bricks.
    # On sheet 14 the 30.85 and 30.14 m spots are 35.2 and 21.5 m
    # north of the road intersection, independent of the dormitory footprint.
    s.profile(235, -524, 249, -492,
              [(-524, 30.96-DATUM), (-516.3, 30.85-DATUM),
               (-502.6, 30.14-DATUM), (-496, 29.75-DATUM), (-492, 29.50-DATUM)], "z")
    ground([(71, -435, 29.18), (103, -457, 27.50), (131, -475, 25.46),
            (149, -479, 24.78), (167, -480, 25.09), (204, -480, 26.47),
            (228, -481, 28.42), (235, -481, 28.78), (243, -481, 28.86), (250, -481, 29.59),
            (262, -481, 30.38), (270, -481, 30.56), (276, -481, 31.19),
            (287, -481, 31.22), (296, -482, 32.28), (319, -482, 33.70),
            (324, -482, 33.73), (328, -482, 34.06), (337, -482, 34.19)], 7.5)
    # The five spots south of Xiuyuan are on the stone apron. Snap them to
    # the first grid row beyond the kerb, keeping the carriageway separate.
    ground([(157, -472, 24.82), (173, -472, 25.56), (187, -472, 26.82),
            (203, -472, 27.05), (229, -472, 28.34)], 3)
    # Ease the kerb towards the high section of the apron. The 26.82 m
    # landing continues to the building rather than forming a narrow ridge.
    s.profile(172, -476, 216, -476,
              [(172, 25.28-DATUM), (188, 26.17-DATUM),
               (204, 26.63-DATUM), (216, 27.43-DATUM)])
    ground([(180, -468, 26.20), (187, -468, 26.82), (203, -468, 27.21)], 3)
    # Preserve the small north-to-south fall within the intersection.
    # The lane's nearest-segment projection would otherwise erase it.
    # The brick walk turns west *outside* the carriageway. Grade the
    # two rows after the road strip so it cannot overwrite the corner.
    s.profile(204, -492, 236, -492,
              [(204, 14.51), (214, 15.11), (224, 15.79), (228, 16.08),
               (232, 16.35), (236, 16.58)])
    s.profile(204, -488, 248, -488,
              [(204, 14.16), (214, 14.79), (220, 15.23), (224, 15.52),
               (228, 15.80), (232, 16.04), (236, 16.23), (240, 16.40),
               (244, 16.56), (248, 16.74)])
    s.profile(237, -484, 247, -472,
              [(-484, 29.09-DATUM), (-480, 28.86-DATUM), (-476, 28.79-DATUM),
               (-472, 29.31-DATUM)], "z")


def western_campus(s):
    # A common bench for the Lingxi forecourt and the west sports ground.
    # The 2nd teaching building and Chemistry sit below it on the east.
    s.rotated(-929, -470, 151, 133, 1.345, 29.55)
    s.rotated(-1110, -389, 110, 47, -.208, 30.15)
    # Minxue Road shares the short southern apron of the tennis courts.
    s.lane([(-1165, -373, 30.15), (-1062, -353.4, 30.15),
            (-1021, -345, 31.42)], 8)
    s.rotated(-830, -364, 100, 86, 1.345, 26.5)
    s.rotated(-788, -527, 66, 62, 1.345, 27.85)
    s.rotated(-1102, -167, 123, 118, -.2, 27.48)
    s.rotated(-887, -225, 65, 110, 1.345, 27.35)
    s.rotated(-809, -652, 71, 69, 1.345, 35.05)
    s.rotated(-1034, -768, 66, 78, 1.345, 44.92)
    # The bend in Bowen Road skirts the north-east corner of the track.
    # Project to the nearer arm at the fork so neither profile cuts across
    # the other. The western arm is level with the field.
    s.lane([(-1012, -621, 34.62), (-1014, -610, 33.65), (-1008, -574, 30.15),
            (-979.8, -584.4, 32.45), (-947.2, -593.6, 33.6)], 9)
    s.lane([(-848.6, -579.3, 32.63), (-826.2, -575.6, 31.48),
            (-803.9, -574.2, 30.02), (-781, -575.6, 29.55), (-760.6, -578.3, 28.81)], 8)
    s.rotated(-1088, -496, 118, 196, -.226, 30.15)
    new_residences(s)
    # The roundabout is above the 310 m cut-and-cover road. Grade the lid,
    # not the six lanes underground. Keep the full ring and its footways level.
    s.flat(-699, -448, -630, -376, 19.35)
    s.lane([(-860, -458, 29.55), (-819, -448, 26.5),
            (-742, -436, 22.35), (-687, -425, 19.35)], 10)
    s.lane([(-660, -411, 19.35), (-631, -410, 19.35), (-602, -405, 16.86),
            (-552, -402, 11.18), (-515, -407, 7.29), (-503, -410, 6.68)], 8)
    s.lane([(-635, -425, 19.35), (-635, -438, 19.35), (-630, -458, 19.2),
            (-612, -546, 18.4), (-596, -621, 18.0), (-590, -653, 17.6),
            (-588, -695, 16.71), (-591, -716, 16.3)], 8)
    # Run the side street onto the same bench as the north approach.
    # Maintain the cross section across all six lanes and the shoulder.
    s.lane([(-578, -789, 14.7), (-597, -710, 16.45), (-609, -654, 17.65),
            (-620, -605, 18.2)], 17)
    s.lane([(-661, -462, 19.92), (-630, -458, 19.2)], 7)
    s.lane([(-743, -168, 22.84), (-761, -110, 20.7), (-785, -36, 16.8),
            (-805, 55, 13.55), (-827, 145, 10.35), (-843, 205, 7.35),
            (-857, 252, 4.2), (-871, 302, 1.55), (-884, 379, -.25)], 19)


def new_residences(s):
    # The residence blocks post-date the DEM. Work in the rotated frame of
    # west.js, keeping the high ridge west of the site. These are finished
    # grade estimates, constrained by the streets and the cuts in site photos.
    c, a = cos(1.345), sin(1.345)

    def centre(n, e):
        return -925 + c*n + a*e, -470 + c*e - a*n

    def lane(*stations, radius=6):
        s.lane([(*centre(n, e), h) for n, e, h in stations], radius)

    def bench(n, e, width, depth, y):
        s.rotated(*centre(n, e), width, depth, 1.345, y)

    # The loop and its cross streets share heights at every junction.
    lane((345, -231, 47.6), (405, -231, 48.6), (512, -231, 46),
         (579, -231, 43.5), (620, -220, 41.3), (640, -199, 40.3),
         (647, -158, 39.1), (647, -81, 37.5), (640, -17, 38.3),
         (619, 16, 37.1), (600, 57, 35.3), (592, 83, 34.9),
         (540, 83, 31.9), (512, 83, 31.4), (454, 83, 30.55), (416, 83, 30.4))
    # The footways in residenceStreets extend 5.85 m beyond the centre.
    # Allow another grid spacing for the diagonal triangles at the kerbs.
    lower = [(405, -231, 48.6), (405, -169, 46.2), (405, -112, 43.8),
             (402, -5, 36.9), (405, 48, 32.6), (416, 83, 30.4)]
    upper = [(512, -231, 46), (512, -169, 41.75), (512, -112, 35.5),
             (512, -5, 35.5), (512, 22, 32.96), (513, 83, 31.4)]
    west = [(337, -112, 50.3), (405, -112, 43.8), (445, -112, 39.5),
            (512, -112, 35.5), (598, -112, 36.1)]
    east = [(343, -5, 41.9), (402, -5, 36.9), (439, -5, 35.5),
            (512, -5, 35.5), (555, -5, 35.5), (588, -5, 35.1), (635, -9, 38.12)]
    for road in (lower, upper, west, east):
        lane(*road, radius=10)

    # Carry the grade of each arm into the crossing. Where two profiles
    # overlap, summing their changes gives a continuous sloping junction.
    n = (X+925)*c - (Z+470)*a
    e = (X+925)*a + (Z+470)*c
    for cross in (lower, upper):
        for street in (west, east):
            n0, e0, y0 = next(pt for pt in cross if pt in street)
            dn, de = abs(n-n0), abs(e-e0)
            region = (np.minimum(dn, de) < 10.4) & (np.maximum(dn, de) < 23)
            height = np.interp(n[region], *np.array(street).T[[0, 2]]) - y0
            across = np.interp(e[region], *np.array(cross).T[[1, 2]]) - y0
            s.level[region] = (y0 + height*(1-smooth(de[region], 3, 23))
                               + across*(1-smooth(dn[region], 3, 23)))
    lane((597, -144, 38.35), (647, -144, 38.81))
    lane((597, -231, 42.5), (597, -174, 39.7), (597, -144, 38.35),
         (598, -112, 36.1), radius=7)
    # Phase III: carry the entrance levels along the two sides of the loop.
    lane((540, 83, 31.9), (540, 175, 27.6), (531, 189, 26.8),
         (471, 189, 22.6), (454, 181, 22.45), (448, 167, 22.8),
         (454, 110, 28.52), (454, 83, 30.55))
    bench(461, -169.25, 72, 78, 44.15)      # A
    bench(555, -169.59, 65, 76, 40.20)      # B
    bench(462, 38.15, 75, 67, 33.15)        # C
    bench(555.413, 36.612, 62, 63, 32.85)   # tenth canteen
    # There is no room for banks between the sports centre, the badminton
    # and volleyball courts, the football pitch and block F. Cut a single pad.
    bench(464, -56, 69, 79.5, 35.5)       # western face of sports centre
    bench(523, -57.5, 57, 91, 35.5)
    bench(437, -88, 11, 19, 35.5)           # bike stand on its south side
    bench(581.5, -55.61, 71, 74, 35.5)
    bench(623.5, -111.364, 38, 50, 36.1)    # ninth canteen


def smooth(x, low, high):
    t = np.clip((x-low) / (high-low), 0, 1)
    return t*t*(3-2*t)


def xishan(s):
    # The entrance courts, lake walks, stairs and retaining walls were
    # modelled against these local sections. Keep the original section
    # through each landing, then lift the terraces together in fit_xishan.
    s.flat(-566, -635, -514, -545, 10)
    s.flat(-553, -15, -459, 65, 12.75)
    s.flat(-517, -381, -462, -284, 6)
    s.flat(-209, -457, -67, -336, 4.3)
    s.flat(-191, -195, -68, -141, 1.95)
    s.flat(-143, -37, 167, 173, 0)
    s.flat(-709, -463, -632, -379, 14.6)
    hill = [(-604, 16), (-570, 15.6), (-552, 14.4), (-524, 13.05), (-508, 12.8), (-458, 12.65), (-426, 12.45), (-403, 12.0), (-373, 11.65), (-351, 11.0), (-332, 9.52), (-312, 7.0), (-288, 4.61), (-267, 2.9), (-245, 1.41), (-229, .87), (-218, .72), (-204, .72), (-184, .54), (-142, 0)]
    s.profile(-617, -33, -126, -22, hill)
    s.profile(-596, -26, -371, -17, hill)
    s.flat(-556, -164, -527, -132, 14.2)
    s.flat(-625, -163, -568, -123, 17.45)
    s.flat(-559, -151, -552, -144, 14.2)
    s.flat(-546, -240, -511, -164, 14.1)
    s.flat(-621, -251, -568, -161, 17.1)
    s.flat(-610, -277, -579, -258, 16.6)
    s.flat(-569, -277, -563, -259, 15.0)
    s.flat(-552, -275, -522, -258, 12.95)
    s.flat(-421, -179, -365, -156, 11.9)
    s.flat(-356, -184, -336, -166, 7.25)
    s.flat(-486, -178, -424, -132, 13.55)
    s.flat(-413, -143, -365, -71, 12.22)
    s.flat(-442, -142, -416, -61, 12.48)
    s.flat(-460, -7, -450, 53, 12.73)
    s.rotated(-396, 24, 87, 87, .04, 11.82)
    s.flat(-315, -3, -286, 84, 7.73)
    s.profile(-584, 71, -233, 76, [(-584, 14.2), (-553, 12.92), (-450, 12.74), (-357, 11.61), (-331, 9.4), (-305, 7.77), (-246, 4.15), (-233, 3.5)])
    s.flat(-635, 127, -492, 148, 12.0)
    s.flat(-500, 70, -445, 142, 12.24)
    s.flat(-274, -63, -236, -38, 1.55)
    s.flat(-233, -39, -183, -21, .72)
    s.flat(-329, -471, -294, -422, 4.65)
    s.profile(-630, -405, -504, -398, [(-630, 14.3), (-602, 13.69), (-551, 9.71), (-523, 7.45), (-504, 6.0)])


def fit_xishan(terrain, shore):
    from relief import tx
    # Mapzen supplies the local interpolation between the long-established
    # profiles around the lake, where some walks are barely a pixel apart.
    raw = np.vstack([np.asarray(Image.open(f"campus/dem-3430-{k}.png"), dtype=float)
                     for k in (1566, 1567)])
    raw = raw[:, :, 0]*256 + raw[:, :, 1] + raw[:, :, 2]/256 - 32768
    u, v = tx(LON, LAT, 12)
    # Margin around the affected paths for the Gaussian fit, in local metres.
    window = np.s_[(-840-Z0)//STEP:(392-Z0)//STEP, (-840-X0)//STEP:(40-X0)//STEP]
    x, z = X[window], Z[window]
    reference = nd.map_coordinates(raw, [(v-1566)*256-.5+z*.03362,
                                         (u-3430)*256-.5+x*.03356], order=1)
    s = Sites()
    xishan(s)
    water = np.isfinite(shore.level)
    s.level[water] = shore.level[water]
    s.level = s.level[window]
    # Reconstruct just the former micro-relief at the scale used by these
    # structures. Keep this calibration out of the rest of the campus.
    local = s.blend((nd.gaussian_filter(reference, 7)-15)*.69, pull=.003)
    # Estimate the higher street from the open ground around the canteen.
    # The lower lane stays level at the lake.
    south = smooth(z, -276, -164)
    upper = 6.9 * smooth(-x, 390, 502)
    garden = 6.9 * smooth(-x, 417, 482)
    courtyard = smooth(z, -18, 6) * smooth(-z, -89, -57)
    upper += courtyard * (garden - upper)
    lower = 5.7 * smooth(-x, 516, 638)
    rise = lower + (upper - lower) * south
    # The ramp and five steps of No. 2 share a level at the street.
    landing = smooth(36-abs(x+510), 0, 20) * smooth(36-abs(z+200), 0, 19)
    rise += landing * (5.1 - rise)
    walk = smooth(z, 93, 139) * smooth(-z, -182, -152)
    rise += walk * (4.7 * smooth(-x, 342, 425) - rise) * smooth(x, -546, -472)
    local += rise
    east = 145 + 72 * smooth(-z, 89, 214)
    weight = (smooth(x, -715, -599) * smooth(-x, east, east+56)
              * smooth(z, -526, -462) * smooth(-z, -260, -167))
    # Return to the native fall south of the residence street. The old
    # residential terrace had an 8 m drop across a 20 m strip here.
    weight *= 1 - smooth(-x, 454, 508) * smooth(z, 149, 211)
    # The eastern lake paths and the bridge landing share the original sill.
    weight = np.maximum(weight, smooth(x, -564, -507) * smooth(-x, 209, 283)
                        * smooth(z, -727, -647) * smooth(-z, 249, 366))
    # Keep the Xiuyuan Road profile from the roundabout to the west
    # bridgehead. The old lakeside cross section ends at its pavement.
    road_z = np.interp(x, [-632, -579, -516, -503], [-410, -401, -408, -411])
    weight *= 1 - smooth(-x, 502, 525) * smooth(33-abs(z-road_z), 0, 26)
    weight *= 1 - smooth(-x, 593, 620) * smooth(-z, 403, 442)
    terrain[window] += weight * (local - terrain[window])
    # Observation deck and the paths to the two short side steps.
    deck = smooth(17-abs(x+662), 0, 8) * smooth(16-abs(z+190), 0, 10)
    terrain[window] += deck * (26.4 - terrain[window])
    # The loop past the lookout shares the landing but descends on either
    # side. Avoid pulling the far half of the road down the bank.
    field = Sites()
    field.lane([(-567, -121, 23.28), (-605, -119, 23.9), (-644, -115, 24.81),
                (-650, -182, 26.4), (-651, -197, 26.4), (-656, -252, 23.68),
                (-651, -262, 22.86), (-614, -264, 20.91)], 7)
    field.lane([(-606, -138, 23.94), (-605.5, -119, 23.9), (-600, -83, 22.34)], 6)
    field.lane([(-597, 1.4, 20.71), (-586.8, 74.3, 20.51), (-580, 137, 18.9)], 7)
    field.lane([(-586.8, 74.3, 20.51), (-550, 72.7, 19.81)], 7)
    # The brick ramp at No. 13 meets the path below the raised street.
    field.profile(-608, 56, -596, 64, [(-608, 19.35), (-600, 19.45), (-596, 19.52)])
    # Keep the playing surface level. Carry the cross street around the
    # southern boundary of the pitch, and start climbing west of its fence.
    # The lane past the canteen joins this street at the south-west corner.
    field.lane([(-486.6, -279, 8.8), (-484.8, -264, 8.92), (-479.2, -219, 14.65),
                (-474, -179, 19.06), (-471.4, -156.6, 19.05), (-469, -135, 19),
                (-465, -99, 17.54), (-461, -62, 16.98), (-456.4, -21.9, 17.04),
                (-454.8, 23, 17.04), (-452.5, 72.8, 14.56)], 6)
    field.lane([(-351, -20, 11.65), (-350.6, -16, 12), (-350, -6, 12.08), (-349, 32, 12.18),
                (-348, 55, 12.08), (-347.5, 71.2, 11.55), (-346, 97, 8.98)], 7)
    field.lane([(-492, 73, 19.06), (-452.5, 72.8, 14.56), (-435, 72.6, 12.45),
                (-365, 71.5, 12.45), (-347.5, 71.2, 11.55), (-319, 71, 8.61)], 7.8)
    # Merge the two slopes at the south-east corner.
    use = (abs(X+348) <= 12) & (abs(Z-72) <= 8)
    field.level[use] = (np.interp(X[use], [-365, -347.5, -319], [12.45, 11.55, 8.61])
                        - np.interp(Z[use], [64, 71.2, 80], [-.22, 0, .84]))
    field.rotated(-396.18, 23.54, 85, 89, .04, 12.45)
    # The north-east corner stops one triangle short of the junction.
    field.flat(-356, -20, -356, -20, 11.74)
    field.flat(*RIVER_COURTS)
    mask = np.isfinite(field.level)
    terrain[mask] = field.level[mask]


def cycle_aprons(terrain):
    # Small cuts and fills in the verges, outside the traffic lanes. Retain
    # drainage across each pad. A whole row of cycles needs a shallow slope,
    # even where the road climbs or a field sits below the dining hall.
    pads = Sites()
    pads.profile(52, -948, 60, -940, [(-948, 38.55), (-940, 38.23)], "z")  # Beishan
    pads.profile(708, -280, 712, -276, [(708, 10.55), (712, 10.70)])  # Boliu
    pads.profile(-484, -276, -476, -268, [(-276, 8.75), (-268, 8.84)], "z")  # Wushitang
    pads.profile(-648, -224, -640, -212, [(-224, 25.24), (-212, 25.61)], "z")  # reading room
    # Tie the return ramp into the upper lane, leaving the bank behind it
    # to descend to the football pitch. Ease both ends of the short strip.
    pads.profile(-448, 12, -440, 20, [(-448, 16.02), (-444, 15.81), (-440, 14.52)])
    for z in (8, 24):
        pads.profile(-448, z, -440, z, [(-448, 15.80), (-444, 15.43), (-440, 14.21)])
    pads.profile(248, -732, 256, -724, [(-732, 25.08), (-724, 24.92)], "z")  # graduate building
    pads.profile(308, 132, 320, 136, [(132, -1.22), (136, -1.41)], "z")  # gym
    use = np.isfinite(pads.level)
    terrain[use] = pads.level[use]


def generate(buildings, water):
    base, far = terrain_source(buildings)
    sites = Sites()
    sites.lane([(-342, -455, 4.65), (-296, -455, 4.65), (-230, -456, 7.21),
                (-197, -460, 8.58), (-177, -460, 8.92), (-67, -462, 10.47)], 7)
    academic(sites)
    main_court(sites)
    western_campus(sites)
    sites.flat(*RIVER_COURTS)
    shore = Sites()
    # One continuous water plane, with space for the separate towpaths,
    # bridge abutments and the lower flight beside the old dining hall.
    mask = raster(water, X.shape, lambda x, z: ((x-X0)/STEP, (z-Z0)/STEP))
    shore.level[nd.distance_transform_edt(~mask) <= 2.8] = 4.65
    shore.flat(-483, -447, -436, -396, 4.65)
    shore.flat(-452, -364, -411, -338, 4.65)
    shore.flat(-374, -236, -335, -199, 4.65)
    shore.flat(-333, -396, -310, -254, 4.65)
    shore.flat(-329, -471, -294, -422, 4.65)
    wet = np.isfinite(shore.level)
    sites.level[wet] = shore.level[wet]
    terrain = sites.blend(base)
    fit_xishan(terrain, shore)
    cycle_aprons(terrain)
    return terrain, far
