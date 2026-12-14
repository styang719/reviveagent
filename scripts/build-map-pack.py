"""Bakes the Map & photos section's map into a few local files, for previews that can't reach map servers.

For each zoom level it stitches the Esri street and satellite tiles around the home into one image
(satellite with its road labels drawn on), and saves the county's lot lines for the area as GeoJSON.
The map reads them with VITE_MAP_PACK set (see MapPhotos.tsx). Output: preview/map-pack/.

    python3 scripts/build-map-pack.py
"""

import io
import json
import math
import os
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor

from PIL import Image, ImageEnhance, ImageOps

HOME = (37.4896355, -122.2889433)  # 743 Crestview Drive, the centre of its county parcel
# zoom level -> miles each side of the home it covers (the comps sit within a mile)
LEVELS = {13: 4, 14: 1.6, 15: 1.3, 16: 1.15, 17: 0.55, 18: 0.3}
OUT = 'preview/map-pack'
ESRI = 'https://server.arcgisonline.com/ArcGIS/rest/services/{}/MapServer/tile/{}/{}/{}'
PARCELS = 'https://gis.smcgov.org/maps/rest/services/Common/ACTIVE_PARCELS_APN/FeatureServer/0/query'


def tile_xy(lat, lng, z):
    n = 2**z
    x = (lng + 180) / 360 * n
    y = (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n
    return x, y


def tile_ll(x, y, z):
    n = 2**z
    return math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * y / n)))), x / n * 360 - 180


def get(url):
    req = urllib.request.Request(url, headers={'User-Agent': 'map-pack-builder'})
    with urllib.request.urlopen(req, timeout=60) as r:
        return r.read()


def box(mi):
    dlat = mi / 69
    dlng = mi / (69 * math.cos(math.radians(HOME[0])))
    return HOME[0] - dlat, HOME[1] - dlng, HOME[0] + dlat, HOME[1] + dlng


def stitch(service, z, xs, ys):
    img = Image.new('RGBA', (256 * len(xs), 256 * len(ys)))
    jobs = [(i, j, x, y) for i, x in enumerate(xs) for j, y in enumerate(ys)]

    def one(job):
        i, j, x, y = job
        return i, j, Image.open(io.BytesIO(get(ESRI.format(service, z, y, x)))).convert('RGBA')

    with ThreadPoolExecutor(8) as pool:
        for i, j, t in pool.map(one, jobs):
            img.paste(t, (256 * i, 256 * j))
    return img


def main():
    os.makedirs(OUT, exist_ok=True)
    levels = []
    for z, mi in LEVELS.items():
        s, w, n, e = box(mi)
        x0, y0 = tile_xy(n, w, z)
        x1, y1 = tile_xy(s, e, z)
        xs, ys = range(int(x0), int(x1) + 1), range(int(y0), int(y1) + 1)
        north, west = tile_ll(xs.start, ys.start, z)
        south, east = tile_ll(xs.stop, ys.stop, z)
        # the map view matches MapPhotos: the light grey canvas to zoom 16, the street map greyed out closer in
        if z <= 16:
            streets = stitch('Canvas/World_Light_Gray_Base', z, xs, ys)
            streets.alpha_composite(stitch('Canvas/World_Light_Gray_Reference', z, xs, ys))
        else:
            grey = ImageOps.grayscale(stitch('World_Street_Map', z, xs, ys).convert('RGB'))
            streets = ImageEnhance.Brightness(ImageEnhance.Contrast(grey).enhance(0.72)).enhance(1.1).convert('RGBA')
        sat = stitch('World_Imagery', z, xs, ys)
        sat.alpha_composite(stitch('Reference/World_Transportation', z, xs, ys))
        streets.convert('RGB').save(f'{OUT}/streets-{z}.jpg', quality=82, optimize=True)
        sat.convert('RGB').save(f'{OUT}/satellite-{z}.jpg', quality=78, optimize=True)
        levels.append({'z': z, 'bounds': [[south, west], [north, east]]})
        print(z, f'{len(xs)}x{len(ys)} tiles')

    # lot lines for the area the lot-line zooms cover
    s, w, n, e = box(LEVELS[16])
    feats, offset = [], 0
    while True:
        q = urllib.parse.urlencode({
            'geometry': f'{w},{s},{e},{n}', 'geometryType': 'esriGeometryEnvelope', 'inSR': 4326,
            'spatialRel': 'esriSpatialRelIntersects', 'outFields': 'APN', 'outSR': 4326,
            'geometryPrecision': 6, 'resultOffset': offset, 'resultRecordCount': 2000, 'f': 'geojson',
        })
        page = json.loads(get(f'{PARCELS}?{q}'))
        feats += page['features']
        if len(page['features']) < 2000:
            break
        offset += 2000
    with open(f'{OUT}/parcels.json', 'w') as f:
        json.dump({'type': 'FeatureCollection', 'features': feats}, f, separators=(',', ':'))
    with open(f'{OUT}/map-pack.json', 'w') as f:
        json.dump({'levels': levels}, f)
    print(len(feats), 'parcels')


main()
