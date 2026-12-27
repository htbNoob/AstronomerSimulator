// Observing sites: light pollution, elevation, climate and median seeing for any point on Earth.
import { clamp, lerp, smooth, PI, D2R } from '../core/util.js';
// decoded maps, 2048 x 1024, equirectangular; filled by the page (or by a test)
export const MAPS = { lp: null, el: null, w: 2048, h: 1024 };
const at = (m, lat, lon) => { if (!m) return 0; const W = MAPS.w, H = MAPS.h, x = ((lon + 180) / 360 * W - 0.5 + W) % W, y = clamp((90 - lat) / 180 * H - 0.5, 0, H - 1.001), i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, k = (i + 1) % W; return (m[j * W + i] * (1 - u) + m[j * W + k] * u) * (1 - v) + (m[(j + 1) * W + i] * (1 - u) + m[(j + 1) * W + k] * u) * v; };
export const sqmAt = (lat, lon, elev = 0) => { const s = 22 - at(MAPS.lp, lat, lon) / 255 * 5; return +clamp(s + (22 - s) * 0.45 * smooth(300, 3000, elev), 16.8, 21.98).toFixed(2); };
export const elevAt = (lat, lon) => Math.round(at(MAPS.el, lat, lon) / 255 * 8800);
export const isSea = (lat, lon) => MAPS.el ? at(MAPS.el, lat, lon) < 0.6 && at(MAPS.lp, lat, lon) < 40 : false;
/* Mean cloud fraction: latitude belts plus the well-known dry and wet regions (after satellite climatologies). [lat, lon, half-width lat, half-width lon, change, seasonal swing (positive: cloudier in local winter)] */
const DRY = [[24, 8, 9, 26, -0.42, 0.05], [22, 45, 9, 14, -0.42, 0.08], [30, 62, 7, 14, -0.28, 0.2], [-24.5, -69.2, 7, 2.6, -0.42, 0.04], [-23, 17, 8, 5, -0.36, -0.06], [-31, 21.5, 4, 5, -0.24, 0.05], [33.5, -112, 6, 9, -0.3, 0.12], [28, -106, 5, 6, -0.2, -0.05], [-25, 129, 9, 15, -0.26, 0.02], [-31, 147, 5, 6, -0.14, 0.05], [28.4, -16.5, 0.7, 1.2, -0.2, 0.1], [19.9, -155.5, 0.6, 0.8, -0.28, 0.05], [37.5, -4, 4, 6, -0.16, 0.26], [43.5, 5.8, 1.6, 2.5, -0.18, 0.1], [38, 23, 4, 8, -0.16, 0.28], [35, 36, 5, 8, -0.22, 0.3], [33.5, 79, 4, 7, -0.3, 0.05], [40, 92, 7, 14, -0.18, 0.02], [36, -119, 5, 4, -0.18, 0.3], [-33, -69, 5, 3, -0.2, 0.1], [-75, 100, 12, 90, -0.3, 0]];
const WET = [[0, 112, 11, 24, 0.14, 0.02], [-3, -64, 9, 11, 0.12, 0], [1, 18, 7, 10, 0.12, 0], [60, 4, 9, 18, 0.1, 0.06], [55, -165, 8, 25, 0.12, 0], [-52, -74, 8, 5, 0.18, 0], [-58, 0, 7, 200, 0.14, 0], [30, 107, 4, 6, 0.16, 0.05], [22, 78, 8, 10, 0.02, -0.35]];
export function cloudiness(lat, lon, elev, month) {
  const a = Math.abs(lat); let c = 0.6 - 0.14 * Math.exp(-(((a - 24) / 10) ** 2)) + 0.12 * smooth(38, 58, a) - 0.08 * smooth(72, 88, a), sw = 0.1 * smooth(35, 50, a);
  for (const L of [DRY, WET]) for (const [y, x, h, w, d, s] of L) { let dx = Math.abs(lon - x); if (dx > 180) dx = 360 - dx; const g = Math.exp(-(((lat - y) / h) ** 2) - (dx / w) ** 2); c += d * g; sw = lerp(sw, s, g); }
  const winter = Math.cos((month - (lat >= 0 ? 0.3 : 6.3)) / 12 * 2 * PI); // +1 in local mid-winter
  return clamp(c + sw * winter - 0.12 * smooth(1500, 3000, elev) * smooth(0.25, 0.6, c), 0.06, 0.92);
}
export function climate(lat, lon, elev) { const c = Array.from({ length: 12 }, (_, m) => cloudiness(lat, lon, elev, m)); return { cloud: c, mean: c.reduce((s, x) => s + x, 0) / 12 }; }
export function biome(lat, lon, elev) { const c = climate(lat, lon, elev).mean, a = Math.abs(lat); if (a > 66) return 'polar'; if (elev > 1900 && c < 0.42) return 'summit'; if (c < 0.36) return 'desert'; if (elev > 1500) return 'alpine'; if (a > 52) return 'boreal'; return 'temperate'; }
/* median zenith seeing at 500 nm [arcsec] */
export function seeingAt(lat, lon, elev) { const c = climate(lat, lon, elev).mean; return +clamp(2.5 - 1.05 * smooth(200, 2500, elev) - 0.5 * smooth(0.55, 0.2, c) - 0.15 * smooth(2000, 4000, elev), 0.75, 3).toFixed(2); }
export function makeSite(o) { const elev = o.elev ?? elevAt(o.lat, o.lon); const s = { name: o.name, lat: o.lat, lon: o.lon, elev, sqm: o.sqm ?? sqmAt(o.lat, o.lon, elev), see: o.see ?? seeingAt(o.lat, o.lon, elev), biome: o.biome || biome(o.lat, o.lon, elev), cloud: o.cloud || climate(o.lat, o.lon, elev).cloud.map(x => +x.toFixed(3)) }; return s; }
export const bortle = q => q >= 21.92 ? 1 : q >= 21.75 ? 2 : q >= 21.5 ? 3 : q >= 20.8 ? 4 : q >= 20 ? 5 : q >= 19.2 ? 6 : q >= 18.6 ? 7 : q >= 18 ? 8 : 9;
export const bortleName = b => ['', 'pristine sky', 'truly dark', 'rural', 'rural to suburban', 'suburban', 'bright suburban', 'suburban to urban', 'city', 'inner city'][b];
export const PRESETS = [
  { name: 'Frankfurt am Main', lat: 50.17, lon: 8.63, elev: 125, sqm: 18.0, see: 2.6, note: 'A big university under a bright sky. Students are plentiful, stars are not.' },
  { name: 'Kleiner Feldberg, Taunus', lat: 50.22, lon: 8.45, elev: 826, sqm: 20.6, see: 2.1, note: 'A wooded summit half an hour from the city.' },
  { name: 'Haute-Provence', lat: 43.93, lon: 5.71, elev: 650, sqm: 21.3, see: 1.9, note: 'Limestone plateau, mistral wind, the place where the first planet around a Sun-like star was found.' },
  { name: 'Tenerife, Izaña ridge', lat: 28.3, lon: -16.51, elev: 2390, sqm: 21.6, see: 0.95, note: 'Above the inversion layer. Saharan dust visits in summer.' },
  { name: 'Mount Lemmon, Arizona', lat: 32.44, lon: -110.79, elev: 2790, sqm: 21.3, see: 1.2, note: 'Dry mountain air, a summer monsoon and a city on the horizon.' },
  { name: 'Hill Country, Texas', lat: 29.84, lon: -99.36, elev: 379, sqm: 21.85, see: 1.9, note: 'Low, dark and warm, with humid nights in spring.' },
  { name: 'Sutherland, Karoo', lat: -32.38, lon: 20.81, elev: 1760, sqm: 21.92, see: 1.35, note: 'Semi-desert plateau with the southern sky overhead.' },
  { name: 'San Pedro de Atacama', lat: -22.95, lon: -68.18, elev: 2400, sqm: 21.95, see: 1.05, note: 'Around 300 clear nights a year. The nearest hardware shop is far away.' },
  { name: 'Lake Tekapo', lat: -43.99, lon: 170.46, elev: 1029, sqm: 21.7, see: 1.6, note: 'Dark sky reserve below the Southern Alps, with fast-changing weather.' },
  { name: 'Hanle, Ladakh', lat: 32.78, lon: 78.96, elev: 4500, sqm: 21.95, see: 1.0, note: 'High, cold and thin air. Winter storms and power cuts included.' },
  { name: 'Kiruna, Lapland', lat: 67.85, lon: 20.41, elev: 420, sqm: 21.4, see: 2.0, note: 'Long polar nights, no darkness at all in summer, and aurora.' },
  { name: 'Kiso valley, Japan', lat: 35.79, lon: 137.63, elev: 1130, sqm: 20.9, see: 1.8, note: 'Forested mountains with a rainy June and clear winters.' },
];
void D2R;
