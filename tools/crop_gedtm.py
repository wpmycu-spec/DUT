"""Optional refresh of the CC BY 4.0 GEDTM30 v1.2 window. Not needed for builds.

Run at the repository root with numpy and rasterio (HTTP range support).
Pixel centres are one arc second apart, measured east/south of 121 E, 39 N.
See campus/地形.md and THIRD_PARTY_NOTICES.md for provenance and attribution.
"""
from pathlib import Path

import numpy as np

# Pixel-centre offsets in arc seconds, then width, height and units per metre.
# Include a small spline/filter margin beyond both terrain meshes.
WINDOWS = {
    "m": (1680, 276, 407, 321, 10),
    "std": (1814, 384, 121, 87, 100),
}
MISSING = -32768
URL = ("https://s3.opengeohub.org/global/dtm/v1.2/"
       "gedtm_rf_{}_30m_s_20060101_20151231_go_epsg.4326.3855_v1.2.tif")
CROP = Path("campus/gedtm30.npz")


def encode(kind, data):
    _, _, width, height, units = WINDOWS[kind]
    if data.shape != (height, width):
        raise ValueError("Unexpected GEDTM30 window")
    # Read raw Float32 values. The v1.2 COG catalogue specifies metres (scale 1).
    # The legacy 0.1 GDAL band scale would convert these samples a second time.
    valid = np.isfinite(data) & (data < 1e30)
    scaled = data[valid].astype(float) * units
    if (np.max(abs(scaled - np.rint(scaled))) > .001 or
            np.any(abs(scaled) > 32767)):
        raise ValueError("Check GEDTM30 units and nodata encoding")
    result = np.full(data.shape, MISSING, dtype="<i2")
    result[valid] = np.rint(scaled).astype("<i2")
    return result


def refresh():
    import rasterio
    from rasterio.windows import Window

    layers = {}
    for kind, (east, south, width, height, _) in WINDOWS.items():
        with rasterio.open(URL.format(kind)) as src:
            lon, lat = 121 + east / 3600, 39 - south / 3600
            row, col = src.index(lon, lat)
            if (not np.allclose(src.xy(row, col), (lon, lat), rtol=0, atol=1e-7)
                    or not np.allclose(src.res, 1/3600, rtol=0, atol=1e-12)):
                raise ValueError("Source pixel registration changed")
            layers[kind] = encode(kind, src.read(1, window=Window(col, row, width, height)))
    np.savez_compressed(CROP, **layers)


if __name__ == "__main__":
    refresh()
