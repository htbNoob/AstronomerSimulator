// Weather and sky conditions as a deterministic function of campaign seed, site and time.
// Every data set can therefore be regenerated exactly from a few numbers in the save file.
import { clamp, lerp, smooth, hash, mix, noise1, nquant, RNG, TAU, PI } from '../core/util.js';
import { monthOf, sun, moon, altaz, lst, airmass, sep, J2000, year } from '../core/astro.js';
const sd = (site, seed) => site._sd ?? (Object.defineProperty(site, '_sd', { value: hash(seed + '|' + site.lat.toFixed(3) + '|' + site.lon.toFixed(3)), configurable: true }), site._sd);
const cloudClim = (site, jd) => { const d = jd - J2000, m = ((d / 30.4369) % 12 + 12) % 12 - 0.5, i = Math.floor(m), f = m - i, c = site.cloud; return lerp(c[(i + 12) % 12], c[(i + 1) % 12], f); };
/* Solar cycle: 25 peaked around 2024.8, 26 is taken to peak around 2035.9 */
export const activity = jd => { const y = 2000 + (jd - J2000) / 365.25, p = ((y - 2024.8) / 11.1 % 1 + 1) % 1; return 0.06 + 0.94 * Math.exp(-((p < 0.5 ? p / 0.24 : (1 - p) / 0.2) ** 2)); };
/* Flares and coronal mass ejections: one draw per day, storm reaches Earth two days later and decays */
export function solarEvent(seed, day) { const r = RNG(mix(hash(seed + 'sun'), day)), A = activity(day); if (r.u() > 0.02 + 0.16 * A) return null; const x = Math.pow(r.u(), -0.9) * (0.4 + A); if (x < 1) return null; return { cls: x < 10 ? 'M' + x.toFixed(1) : 'X' + (x / 10).toFixed(1), x: Math.min(x, 200), kp: clamp(3 + 2.1 * Math.log10(x) * (r.chance(0.45) ? 1.9 : 0.5) + r.n() * 0.7, 2, 9) }; }
export function spaceWeather(seed, jd) { let kp = 1.6 + 1.1 * activity(jd) + 0.8 * noise1(hash(seed + 'kp'), jd * 2.5), p = 0; const d0 = Math.floor(jd); for (let k = 0; k < 6; k++) { const e = solarEvent(seed, d0 - k); if (!e) continue; const age = jd - (d0 - k); if (e.x > 8) p += e.x * Math.exp(-age / 0.9); if (age > 1.7) kp = Math.max(kp, e.kp * Math.exp(-(age - 1.7) / 1.3)); } return { kp: clamp(kp, 0, 9), protons: p, act: activity(jd) }; }

export function weather(site, seed, jd) {
  const s = sd(site, seed), cl = cloudClim(site, jd), el = site.elev, lat = site.lat;
  const zs = noise1(s ^ 11, jd / 1.6), zm = noise1(s ^ 12, jd * 2.2), zf = noise1(s ^ 13, jd * 24 / 1.5), zq = noise1(s ^ 14, jd * 24 / 0.28), z = 0.78 * zs + 0.5 * zm + 0.32 * zf + 0.18 * zq, zc = nquant(1 - cl);
  const cover = smooth(-0.32, 0.42, z - zc), hi = smooth(0.55, 1.9, noise1(s ^ 15, jd * 1.3) - 0.9 + cl) * 0.8; // thin cirrus, invisible at night but not to a photometer
  const syn = smooth(1.45, 2.5, z - zc) * smooth(0.12, 0.45, cl), rain = syn > 0.03 && cover > 0.8 ? Math.pow(syn, 1.6) * 7 * (0.4 + smooth(-0.4, 1.2, zf)) : 0;
  const doy = (jd - J2000) % 365.25, north = lat >= 0 ? 1 : -1, season = -Math.cos((doy - 18) / 365.25 * TAU) * north, a = Math.abs(lat); const hour = ((jd + 0.5 + site.lon / 360) % 1 + 1) % 1;
  const T0 = 27.5 - 0.0062 * a * a - 0.006 * el, amp = 2 + 0.165 * a, diu = (cl < 0.4 ? 8 : 4.5) * (1 - 0.6 * cover) * (el > 2000 ? 0.65 : 1);
  const temp = T0 + amp * season + 3 * noise1(s ^ 21, jd / 3) + diu * Math.cos((hour - 0.62) * TAU);
  const rh = clamp(0.34 + 0.62 * cl + 0.26 * cover + 0.12 * noise1(s ^ 22, jd * 1.6) - 0.014 * diu * Math.cos((hour - 0.62) * TAU) * 2.2 - (el > 2000 ? 0.2 : 0) + (rain ? 0.2 : 0) - 0.12, 0.05, 1), g = Math.log(rh) + 17.62 * temp / (243.12 + temp), dew = 243.12 * g / (17.62 - g);
  const wb = (el > 1500 ? 7 : 3.6) * Math.exp(0.42 * noise1(s ^ 31, jd * 1.1) + 0.2 * noise1(s ^ 32, jd * 9)) * (1 + 0.8 * syn), gust = wb * (1.25 + 0.35 * Math.abs(noise1(s ^ 33, jd * 24 * 6)) + 0.5 * syn);
  // seeing: slow and fast log-normal parts, worse in strong wind and when the jet stream sits overhead (winter, mid latitudes)
  const jet = 0.16 * smooth(25, 45, a) * smooth(75, 60, a) * (0.5 - 0.5 * season); const see = site.see * Math.exp(0.2 * noise1(s ^ 41, jd * 0.9) + 0.14 * noise1(s ^ 42, jd * 24 / 0.9) + jet * 0.6) * (1 + 0.035 * Math.max(0, wb - 8)) * (1 + 0.08 * cover);
  // aerosols: Saharan dust, wildfire smoke, haze
  const sah = Math.exp(-(((lat - 27) / 13) ** 2) - ((site.lon + 5) / 24) ** 2) * (0.6 + 0.4 * season), fire = (cl < 0.5 && a > 25 ? 0.5 : 0.18) * smooth(0.1, 1, season), dz = noise1(s ^ 51, jd / 3.2);
  const dust = Math.max(0, dz - 1.5 + 0.9 * sah + 0.45 * fire) * (0.25 + 0.6 * sah + 0.3 * fire), haze = 0.05 + 0.1 * smooth(1200, 0, el) * (0.7 + rh);
  const kind = rain > 0.05 ? (temp < 0.5 ? 'snow' : 'rain') : dust > 0.12 ? (sah > fire ? 'dust' : 'smoke') : cover > 0.85 ? 'overcast' : cover > 0.3 ? 'partly' : hi > 0.18 ? 'cirrus' : rh > 0.97 && wb < 3 ? 'fog' : 'clear';
  return { cover, hi, rain: kind === 'fog' ? 0 : rain, snow: rain > 0.05 && temp < 0.5, temp, rh, dew, wind: wb, gust, see: clamp(see, 0.4, 7), dust, haze, kind };
}
/* Transmission loss by clouds in magnitudes along one line of sight; patches drift through the beam */
export function cloudExt(site, seed, jd, w, az = 0) { const s = sd(site, seed), p = noise1(s ^ 61, jd * 24 * 5 + az * 0.7), q = noise1(s ^ 62, jd * 24 * 17 + az); const patch = smooth(0.1, 0.9, w.cover * 1.25 + 0.3 * p - 0.1) * w.cover; return Math.max(0, patch * (2.2 + 1.6 * p) + (w.cover > 0.85 ? 3.5 : 0)) + Math.max(0, w.hi * (0.16 + 0.12 * p + 0.07 * q)); }
/* Forecast: truth blended into climatology with an error growing with lead time */
export function forecast(site, seed, jd, lead) { const s = sd(site, seed), w = weather(site, seed, jd), k = Math.exp(-lead / 4.5), cl = cloudClim(site, jd), e = noise1(s ^ 71 ^ Math.floor(lead + 1), jd * 3); return { cover: clamp(lerp(cl, w.cover, k) + 0.34 * (1 - k * 0.85) * e, 0, 1), rainp: clamp(lerp(cl * 0.25, w.rain > 0.05 ? 0.95 : w.cover * 0.15, k) + 0.12 * e * (1 - k), 0, 1), wind: lerp(4, w.wind, k), see: lerp(site.see, w.see, k), temp: w.temp + (1 - k) * 3 * e, rh: w.rh, conf: k }; }

/* natural and artificial sky brightness toward a direction, V mag/arcsec2; Krisciunas & Schaefer (1991) for the Moon */
const nl = m => 34.08 * Math.exp(20.7233 - 0.92104 * m), un = b => (20.7233 - Math.log(b / 34.08)) / 0.92104;
export function skyV(site, seed, jd, ra, dec, w, sw) {
  const L = lst(jd, site.lon), t = altaz(ra, dec, site.lat, L), s = sun(jd), sa = altaz(s.ra, s.dec, site.lat, L).alt, m = moon(jd), ma = altaz(m.ra, m.dec, site.lat, L).alt, X = airmass(Math.max(4, t.alt)), z = (90 - Math.max(3, t.alt));
  const act = (sw?.act ?? 0.4), dark = 22.05 - 0.45 * act; let B = nl(dark) * (0.6 + 0.4 * X) * Math.pow(10, -0.4 * 0.17 * (X - 1));
  B += (nl(site.sqm) - nl(21.98)) * (1 + 1.6 * Math.pow(z / 90, 3.2)) * (1 + 1.8 * (w?.cover || 0)) * (1 + 2 * (w?.haze || 0));
  const kp = sw?.kp ?? 2, mlat = Math.abs(site.lat) + 4 * Math.cos((site.lon + 70) / 57.3); if (mlat + 6.5 * (kp - 3) > 63) B += nl(21.5) * Math.pow(2, clamp((mlat + 6.5 * (kp - 3) - 63) / 5, 0, 4)) * (0.6 + 0.8 * Math.abs(Math.sin(jd * 190)));
  if (ma > 0) { const rho = sep(ra, dec, m.ra, m.dec), al = Math.abs(m.phase), I = Math.pow(10, -0.4 * (3.84 + 0.026 * al + 4e-9 * al ** 4)), f = Math.pow(10, 5.36) * (1.06 + Math.cos(rho / 57.2958) ** 2) + Math.pow(10, 6.15 - rho / 40) + (rho < 10 ? 6.2e7 / (rho * rho + 0.1) : 0); const k = 0.172 + (w?.haze || 0) + (w?.dust || 0), Xm = 1 / Math.sqrt(1 - 0.96 * Math.sin((90 - ma) / 57.2958) ** 2), Xo = 1 / Math.sqrt(1 - 0.96 * Math.sin(z / 57.2958) ** 2); B += f * I * Math.pow(10, -0.4 * k * Xm) * (1 - Math.pow(10, -0.4 * k * Xo)) * (1 + 2 * (w?.hi || 0)); }
  if (sa > -18) B += nl(22) * Math.pow(10, 0.4 * 1.28 * Math.min(18 + sa, 16)) * 0.35;
  return { mag: un(B), alt: t.alt, az: t.az, X, sunAlt: sa, moonAlt: ma, moonSep: sep(ra, dec, m.ra, m.dec) };
}
void PI; void year; void monthOf;
