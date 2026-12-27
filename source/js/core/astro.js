// Positional astronomy: time, Sun, Moon, planets, minor bodies, horizon coordinates.
// Low-precision theories (Schlyter, Meeus): better than 0.2 degrees over the length of a career.
import { D2R, R2D, TAU, mod, clamp } from './util.js';
const S = x => Math.sin(x * D2R), C = x => Math.cos(x * D2R);
export const J2000 = 2451545;
export const toJD = d => d.getTime() / 86400000 + 2440587.5, toDate = jd => new Date((jd - 2440587.5) * 86400000);
export const jdOf = (y, m, d, h = 0) => Date.UTC(y, m - 1, d, h) / 86400000 + 2440587.5;
export const lst = (jd, lon) => mod(280.46061837 + 360.98564736629 * (jd - J2000) + lon, 360);
export function altaz(ra, dec, lat, L) { const H = L - ra, a = Math.asin(clamp(S(dec) * S(lat) + C(dec) * C(lat) * C(H), -1, 1)); const az = Math.atan2(-C(dec) * S(H), S(dec) * C(lat) - C(dec) * S(lat) * C(H)); return { alt: a * R2D, az: mod(az * R2D, 360), ha: mod(H + 180, 360) - 180 }; }
export function fromAltaz(alt, az, lat, L) { const d = Math.asin(clamp(S(alt) * S(lat) + C(alt) * C(lat) * C(az), -1, 1)), H = Math.atan2(-C(alt) * S(az), S(alt) * C(lat) - C(alt) * S(lat) * C(az)); return { ra: mod(L - H * R2D, 360), dec: d * R2D }; }
export const airmass = alt => alt <= 0 ? 40 : 1 / S(alt + 244 / (165 + 47 * Math.pow(alt, 1.1)));
export const sep = (r1, d1, r2, d2) => { const a = S((d2 - d1) / 2) ** 2 + C(d1) * C(d2) * S((r2 - r1) / 2) ** 2; return 2 * Math.asin(Math.min(1, Math.sqrt(a))) * R2D; };
export const ECL = 23.4393;
export const eclToEq = (l, b) => { const x = C(l) * C(b), y = S(l) * C(b), z = S(b); const Y = y * C(ECL) - z * S(ECL), Z = y * S(ECL) + z * C(ECL); return { ra: mod(Math.atan2(Y, x) * R2D, 360), dec: Math.asin(Z) * R2D }; };
export const eqToEcl = (ra, dec) => { const x = C(ra) * C(dec), y = S(ra) * C(dec), z = S(dec); const Y = y * C(ECL) + z * S(ECL), Z = -y * S(ECL) + z * C(ECL); return { l: mod(Math.atan2(Y, x) * R2D, 360), b: Math.asin(Z) * R2D }; };
export const galactic = (ra, dec) => { const b = Math.asin(S(27.1284) * S(dec) + C(27.1284) * C(dec) * C(ra - 192.8595)); const l = 122.932 - Math.atan2(C(dec) * S(ra - 192.8595), C(27.1284) * S(dec) - S(27.1284) * C(dec) * C(ra - 192.8595)) * R2D; return { l: mod(l, 360), b: b * R2D }; };
export function sun(jd) { const n = jd - J2000, g = mod(357.529 + 0.98560028 * n, 360), q = mod(280.459 + 0.98564736 * n, 360), l = q + 1.915 * S(g) + 0.02 * S(2 * g); const e = eclToEq(l, 0); return { ...e, l: mod(l, 360), r: 1.00014 - 0.01671 * C(g) - 0.00014 * C(2 * g) }; }
export const kepler = (M, e) => { M = mod(M, 360) * D2R; let E = M + e * Math.sin(M) * (1 + e * Math.cos(M)); if (e > 0.7) E = Math.PI; for (let i = 0; i < 12; i++) { const d = (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E)); E -= d; if (Math.abs(d) < 1e-9) break; } return E; };
export function moon(jd) {
  const d = jd - 2451543.5, N = 125.1228 - 0.0529538083 * d, i = 5.1454, w = 318.0634 + 0.1643573223 * d, a = 60.2666, e = 0.0549, M = mod(115.3654 + 13.0649929509 * d, 360);
  const E = kepler(M, e), x = a * (Math.cos(E) - e), y = a * Math.sqrt(1 - e * e) * Math.sin(E), v = Math.atan2(y, x) * R2D, r = Math.hypot(x, y); const X = r * (C(N) * C(v + w) - S(N) * S(v + w) * C(i)), Y = r * (S(N) * C(v + w) + C(N) * S(v + w) * C(i)), Z = r * S(v + w) * S(i);
  let l = Math.atan2(Y, X) * R2D, b = Math.asin(Z / r) * R2D; const Ms = mod(356.047 + 0.9856002585 * d, 360), ws = 282.9404 + 4.70935e-5 * d, Ls = Ms + ws, Lm = M + w + N, D = Lm - Ls, F = Lm - N;
  l += -1.274 * S(M - 2 * D) + 0.658 * S(2 * D) - 0.186 * S(Ms) - 0.059 * S(2 * M - 2 * D) - 0.057 * S(M - 2 * D + Ms) + 0.053 * S(M + 2 * D) + 0.046 * S(2 * D - Ms) + 0.041 * S(M - Ms) - 0.035 * S(D) - 0.031 * S(M + Ms); b += -0.173 * S(F - 2 * D) - 0.055 * S(M - F - 2 * D) - 0.046 * S(M + F - 2 * D) + 0.033 * S(F + 2 * D);
  const q = eclToEq(l, b), s = sun(jd), el = sep(q.ra, q.dec, s.ra, s.dec); return { ...q, r, phase: 180 - el, illum: (1 - C(el)) / 2, waxing: mod(l - s.l, 360) < 180 };
}
/* orbital elements: a [AU], e, i, node, argument of perihelion, mean anomaly at epoch */
export function helio(o, jd) { const n = 0.9856076686 / Math.pow(o.a, 1.5), M = o.M + n * (jd - o.ep), E = kepler(M, o.e), x = o.a * (Math.cos(E) - o.e), y = o.a * Math.sqrt(1 - o.e * o.e) * Math.sin(E), v = Math.atan2(y, x) * R2D, r = Math.hypot(x, y), u = v + o.w; return { x: r * (C(o.N) * C(u) - S(o.N) * S(u) * C(o.i)), y: r * (S(o.N) * C(u) + C(o.N) * S(u) * C(o.i)), z: r * S(u) * S(o.i), r }; }
export function earth(jd) { const s = sun(jd); return { x: -s.r * C(s.l), y: -s.r * S(s.l), z: 0, r: s.r }; }
export function ephem(o, jd) { const e = earth(jd); let p = helio(o, jd), dx = p.x - e.x, dy = p.y - e.y, dz = p.z - e.z, D = Math.hypot(dx, dy, dz); p = helio(o, jd - D * 0.0057755); dx = p.x - e.x; dy = p.y - e.y; dz = p.z - e.z; D = Math.hypot(dx, dy, dz); const l = Math.atan2(dy, dx) * R2D, b = Math.asin(dz / D) * R2D, q = eclToEq(l, b); const ph = Math.acos(clamp((p.r * p.r + D * D - e.r * e.r) / (2 * p.r * D), -1, 1)) * R2D; return { ...q, r: p.r, d: D, phase: ph, l: mod(l, 360), b }; }
// H,G magnitude law with G = 0.15
export const magHG = (H, r, d, ph) => { const t = Math.tan(ph / 2 * D2R); return H + 5 * Math.log10(r * d) - 2.5 * Math.log10(0.85 * Math.exp(-3.33 * Math.pow(t, 0.63)) + 0.15 * Math.exp(-1.87 * Math.pow(t, 1.22))); };
const EL = { Mercury: [48.3313, 3.24587e-5, 7.0047, 29.1241, 1.01444e-5, 0.387098, 0.205635, 168.6562, 4.0923344368, -0.36], Venus: [76.6799, 2.4659e-5, 3.3946, 54.891, 1.38374e-5, 0.72333, 0.006773, 48.0052, 1.6021302244, -4.34], Mars: [49.5574, 2.11081e-5, 1.8497, 286.5016, 2.92961e-5, 1.523688, 0.093405, 18.6021, 0.5240207766, -1.51], Jupiter: [100.4542, 2.76854e-5, 1.303, 273.8777, 1.64505e-5, 5.20256, 0.048498, 19.895, 0.0830853001, -9.25], Saturn: [113.6634, 2.3898e-5, 2.4886, 339.3939, 2.97661e-5, 9.55475, 0.055546, 316.967, 0.0334442282, -8.95], Uranus: [74.0005, 1.3978e-5, 0.7733, 96.6612, 3.0565e-5, 19.18171, 0.047318, 142.5905, 0.011725806, -7.15], Neptune: [131.7806, 3.0173e-5, 1.77, 272.8461, -6.027e-6, 30.05826, 0.008606, 260.2471, 0.005995147, -6.9] };
export const PLANETS = Object.keys(EL);
export function planet(name, jd) { const q = EL[name], d = jd - 2451543.5, o = { N: q[0] + q[1] * d, i: q[2], w: q[3] + q[4] * d, a: q[5], e: q[6], M: q[7] + q[8] * d, ep: jd }; const p = ephem(o, jd); return { ...p, name, mag: q[9] + 5 * Math.log10(p.r * p.d) + (name === 'Venus' ? 0.013 * p.phase : 0.016 * p.phase) }; }
/* nights are numbered by the Julian day of local mean noon before them */
export const nightOf = (jd, lon) => Math.floor(jd + lon / 360);
export const noonOf = (n, lon) => n - lon / 360;
export const sunAlt = (jd, lat, lon) => { const s = sun(jd); return altaz(s.ra, s.dec, lat, lst(jd, lon)).alt; };
const nightCache = new Map();
export function nightInfo(n, lat, lon) {
  const key = n + '|' + lat.toFixed(2) + '|' + lon.toFixed(2); let r = nightCache.get(key); if (r) return r;
  const t0 = noonOf(n, lon), cross = alt => { let a = null, b = null, p = sunAlt(t0, lat, lon) - alt; for (let k = 1; k <= 144; k++) { const t = t0 + k / 144, q = sunAlt(t, lat, lon) - alt; if (p > 0 && q <= 0) a = t - (0 - q) / (p - q) / 144; if (p <= 0 && q > 0) b = t - q / (q - p) / 144; p = q; } if (a === null && b === null && sunAlt(t0 + 0.5, lat, lon) < alt) return [t0 + 0.02, t0 + 0.98]; return a !== null || b !== null ? [a ?? t0 + 0.02, b ?? t0 + 0.98] : null; };
  const m = moon(t0 + 0.5); r = { n, t0, sun: cross(-0.83), civ: cross(-6), naut: cross(-12), astro: cross(-18), mid: t0 + 0.5, illum: m.illum, moon: m }; if (nightCache.size > 900) nightCache.clear(); nightCache.set(key, r); return r;
}
// time zone from longitude, so clocks at the site read sensibly
export const tz = lon => Math.round(lon / 15);
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], DAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const fmtDate = (jd, long) => { const d = toDate(jd); return (long ? DAY[d.getUTCDay()] + ' ' : '') + d.getUTCDate() + ' ' + MON[d.getUTCMonth()] + ' ' + d.getUTCFullYear(); };
export const fmtTime = (jd, lon = 0, sec) => { const d = toDate(jd + tz(lon) / 24 + (sec ? 0 : 1 / 2880)); return String(d.getUTCHours()).padStart(2, '0') + ':' + String(d.getUTCMinutes()).padStart(2, '0') + (sec ? ':' + String(d.getUTCSeconds()).padStart(2, '0') : ''); };
export const fmtRA = ra => { const h = mod(ra, 360) / 15, H = Math.floor(h), m = Math.floor((h - H) * 60), s = ((h - H) * 60 - m) * 60; return `${String(H).padStart(2, '0')}h ${String(m).padStart(2, '0')}m ${String(Math.floor(s)).padStart(2, '0')}s`; };
export const fmtDec = d => { const a = Math.abs(d), D = Math.floor(a), m = Math.floor((a - D) * 60); return `${d < 0 ? '−' : '+'}${String(D).padStart(2, '0')}° ${String(m).padStart(2, '0')}′`; };
export const year = jd => toDate(jd).getUTCFullYear(), monthOf = jd => toDate(jd).getUTCMonth();
