#!/usr/bin/env python3
"""Builds the static data in source/data from public catalogues.

Usage: python3 tools/build-data.py RAW_DIR
RAW_DIR must hold: hyg.csv (HYG 4.1), ngc.csv and ngcadd.csv (OpenNGC), oec.xml (Open Exoplanet
Catalogue, systems.xml), conlines.json (d3-celestial), ssm.ini (Stellarium ssystem_minor.ini,
orbital elements of the Minor Planet Center), and earthimg/ with earth-night.jpg,
earth-topology.png, earth-blue-marble.jpg (NASA imagery as shipped with three-globe).
"""
import sys, csv, json, math, os, re
import xml.etree.ElementTree as ET
import numpy as np, cv2
RAW = sys.argv[1]; OUT = os.path.join(os.path.dirname(__file__), '..', 'source', 'data')
rd = lambda f: os.path.join(RAW, f); wr = lambda f: os.path.join(OUT, f)
num = lambda s, d=None: float(s) if s not in ('', None) else d
def dump(name, o):
    with open(wr(name), 'w') as f: json.dump(o, f, separators=(',', ':'), ensure_ascii=False)

# ---------- stars: ra(u16) dec(i16) mag(u8, (m+2)*25) ci(i8, *50) ----------
rows = [r for r in csv.DictReader(open(rd('hyg.csv'))) if r['proper'] != 'Sol' and num(r['mag'], 99) <= 7.4]
rows.sort(key=lambda r: float(r['mag']))
buf = np.zeros(len(rows), dtype=[('ra', '<u2'), ('dec', '<i2'), ('m', 'u1'), ('c', 'i1')])
for i, r in enumerate(rows):
    buf[i] = (int(float(r['ra']) / 24 * 65535.99), int(round(float(r['dec']) / 90 * 32767)), int(round(min(255, max(0, (float(r['mag']) + 2) * 25)))), int(max(-20, min(120, round(num(r['ci'], .6) * 50)))))
buf.tofile(wr('stars.bin'))
# constellation figures as lists of [ra, dec, ra, dec, ...] in tenths of a degree
con = json.load(open(rd('conlines.json')))
dump('constellations.json', [[f['id'], [[round(v * 10) for a, b in seg for v in (a % 360, b)] for seg in f['geometry']['coordinates']]] for f in con['features']])

# bright comparison star pool with spectral types: 7 < V < 11.5, for the deep fields the game makes its own stars

# ---------- deep-sky objects ----------
def sex(s, k):
    sg = -1 if s.strip().startswith('-') else 1; a, b, c = s.strip().lstrip('+-').split(':'); return sg * (float(a) + float(b) / 60 + float(c) / 3600) * k
T = {'G': 'G', 'GPair': 'G', 'GTrpl': 'G', 'OCl': 'OC', 'GCl': 'GC', 'PN': 'PN', 'HII': 'N', 'EmN': 'N', 'Neb': 'N', 'RfN': 'R', 'Cl+N': 'N', 'SNR': 'SNR'}
dso = []
for f in ('ngc.csv', 'ngcadd.csv'):
    for r in csv.DictReader(open(rd(f)), delimiter=';'):
        t = T.get(r['Type'])
        if not t or not r['RA']: continue
        b, v, a = num(r['B-Mag']), num(r['V-Mag']), num(r['MajAx'], 0)
        m = v if v is not None else (b - .7 if b is not None else None)
        mess = r['M'].lstrip('0'); common = r['Common names'].split(',')[0]
        keep = mess or common or (t == 'G' and m is not None and m < 12.3 and a > 1.2) or (t in ('OC',) and m is not None and m < 9) or t == 'GC' and m is not None and m < 10.5 or (t in ('PN', 'SNR') and a > 0) or (t in ('N', 'R') and a >= 8)
        if not keep: continue
        nm = r['Name']; nm = (nm[:3] + ' ' + nm[3:].lstrip('0')) if nm[:3] == 'NGC' else (nm[:2] + ' ' + nm[2:].lstrip('0')) if nm[:2] == 'IC' else nm
        dso.append([nm, ('M ' + mess) if mess else '', common, t, round(sex(r['RA'], 15), 4), round(sex(r['Dec'], 1), 4), round(m, 2) if m is not None else None, round(a, 2), round(num(r['MinAx'], a) or a, 2), round(num(r['PosAng'], 0)), r['Hubble'], round(num(r['Redshift'], 0) or 0, 6)])
dso.sort(key=lambda d: (d[1] == '', d[6] if d[6] is not None else 99))
print('dso', len(dso)); dump('dso.json', dso)

# ---------- transiting planets: real hosts, real periods ----------
ex = []; seen = set()
for s in ET.parse(rd('oec.xml')).getroot().iter('system'):
    ra, dec = s.findtext('rightascension'), s.findtext('declination')
    if not ra: continue
    rad = sex(ra.replace(' ', ':'), 15); ded = sex(dec.replace(' ', ':'), 1); dist = num(s.findtext('distance'), 0)
    for st in s.iter('star'):
        V = num(st.findtext('magV')); Rs = num(st.findtext('radius')); Ms = num(st.findtext('mass')); Te = num(st.findtext('temperature'))
        for p in st.findall('planet'):
            tr = p.findtext('istransiting') == '1'; R = num(p.findtext('radius')); P = num(p.findtext('period')); t0 = num(p.findtext('transittime'))
            if not (tr and V and Rs and Te and R and P) or V > 13.2 or P > 40: continue
            dep = (R * 0.10045 / Rs) ** 2
            if dep < 0.0012 or dep > 0.042: continue
            nm = p.findtext('name')
            if nm in seen: continue
            seen.add(nm)
            ex.append([nm, round(rad, 4), round(ded, 4), round(V, 2), round(Rs, 3), round(Ms or 1, 3), round(Te), round(R, 3), round(num(p.findtext('mass'), 0) or 0, 3), round(P, 6), round(t0, 4) if t0 and t0 > 2.4e6 else 0, round(num(p.findtext('inclination'), 0) or 0, 2), round(dist)])
ex.sort(key=lambda e: e[3]); print('transiting', len(ex)); dump('exo.json', ex)

# ---------- minor planets: osculating elements, with rotation period (h) and amplitude (mag) from the lightcurve literature ----------
ROT = {'Ceres': (9.074, .04), 'Pallas': (7.813, .12), 'Juno': (7.21, .18), 'Vesta': (5.342, .12), 'Astraea': (16.806, .25), 'Hebe': (7.274, .15), 'Iris': (7.139, .25), 'Flora': (12.865, .08), 'Metis': (5.079, .25), 'Hygiea': (13.83, .15), 'Parthenope': (13.72, .1), 'Victoria': (8.66, .25), 'Egeria': (7.045, .2), 'Irene': (15.03, .1), 'Eunomia': (6.083, .45), 'Psyche': (4.196, .3), 'Thetis': (12.27, .12), 'Melpomene': (11.57, .2), 'Fortuna': (7.443, .25), 'Massalia': (8.098, .2), 'Lutetia': (8.168, .2), 'Kalliope': (4.148, .3), 'Thalia': (12.312, .15), 'Eros': (5.270, .9), 'Kleopatra': (5.385, .9), 'Icarus': (2.273, .2), 'Itokawa': (12.132, .8), 'Bennu': (4.297, .15), 'Ryugu': (7.63, .1), 'Apophis': (30.6, .9), 'Phaethon': (3.604, .2), 'Ida': (4.634, .7), 'Gaspra': (7.042, .6), 'Eugenia': (5.699, .3), 'Daphne': (5.988, .3), 'Sylvia': (5.184, .4), 'Camilla': (4.844, .45), 'Davida': (5.129, .2), 'Interamnia': (8.727, .1), 'Europa': (5.63, .1), 'Dione': (10.44, .15), 'Hermione': (5.55, .4), 'Amphitrite': (5.390, .12), 'Bamberga': (29.43, .07), 'Nysa': (6.422, .45), 'Steins': (6.05, .25)}
ast = []
for sec in re.split(r'\n(?=\[)', open(rd('ssm.ini')).read()):
    d = {a.strip(): b.strip() for a, b in re.findall(r'^(\w+)\s*=\s*(.*)$', sec, re.M)}
    if d.get('name') in ROT and 'orbit_MeanMotion' in d:
        f = lambda k: float(d['orbit_' + k]); r = ROT[d['name']]
        ast.append([int(d['minor_planet_number']), d['name'], float(d['absolute_magnitude']), f('SemiMajorAxis'), f('Eccentricity'), f('Inclination'), f('AscendingNode'), f('ArgOfPericenter'), f('MeanAnomaly'), f('Epoch'), r[0], r[1]])
ast.sort(); print('asteroids', len(ast)); dump('asteroids.json', ast)

# ---------- Earth: textures, elevation, light pollution ----------
im = cv2.imread(rd('earthimg/earth-night.jpg')).astype(np.float32); H, W = im.shape[:2]
# City lights are warm; moonlit ground and sea are blue. The red excess isolates artificial light.
rad = np.clip(np.clip(im[..., 2] - .2 * im[..., 0] - 3, 0, None) / 90, 0, 1.1) ** 2.2
km = 180 / H * 111.2; conv = np.zeros_like(rad); bands = 64
for b in range(bands):  # Walker-like propagation law, r^-2.4 with extinction, out to 200 km
    y0, y1 = b * H // bands, (b + 1) * H // bands; c = max(.12, math.cos(math.radians(90 - (y0 + y1) / 2 / H * 180)))
    ry, rx = int(200 / km), int(min(W // 4, 200 / km / c)); yy, xx = np.mgrid[-ry:ry + 1, -rx:rx + 1]; d = np.hypot(yy * km, xx * km * c)
    k = 1 / (d ** 2 + 4.5 ** 2) ** 1.2 * np.exp(-d / 90); k[d > 200] = 0
    a0, a1 = max(0, y0 - ry), min(H, y1 + ry); src = np.concatenate([rad[a0:a1, -rx:], rad[a0:a1], rad[a0:a1, :rx]], 1)
    conv[y0:y1] = cv2.filter2D(src, cv2.CV_32F, k.astype(np.float32), borderType=cv2.BORDER_CONSTANT)[y0 - a0:y1 - a0, rx:rx + W]
# Calibrated against 22 sites with published zenith brightness between Frankfurt (18.0) and Paranal (21.9)
sqm = 21.98 - 2.5 * np.log10(1 + 800 * np.clip(conv, 0, None) ** .95)
lp = np.clip((22 - sqm) / 5 * 255, 0, 255)
half = lambda a: cv2.resize(a, (2048, 1024), interpolation=cv2.INTER_AREA)
Q = cv2.IMWRITE_WEBP_QUALITY
cv2.imwrite(wr('lightpollution.webp'), half(lp).round().astype(np.uint8), [Q, 82])
cv2.imwrite(wr('lights.webp'), half(np.clip(rad ** .6 * 255, 0, 255)).astype(np.uint8), [Q, 70])
cv2.imwrite(wr('elevation.webp'), cv2.imread(rd('earthimg/earth-topology.png'), 0), [Q, 82])
cv2.imwrite(wr('earth.webp'), half(cv2.imread(rd('earthimg/earth-blue-marble.jpg'))), [Q, 74])
for f in sorted(os.listdir(OUT)): print(f, os.path.getsize(wr(f)) // 1024, 'kB')
