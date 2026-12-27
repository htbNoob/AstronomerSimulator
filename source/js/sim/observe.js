// Turns observing blocks into data. A visit is a run of exposures; its frames follow from seed, time and rig.
import { RNG, hash, mix, clamp, noise1, smooth, ncdf, PI, TAU, mod, D2R } from '../core/util.js';
import { airmass, altaz, lst, sun, sep } from '../core/astro.js';
import { weather, cloudExt, skyV, spaceWeather } from './weather.js';
import { BAND, magIn, psf, phot, skyIn, specSNR, rvErr } from './optics.js';
import { transit, pulse, eclipse, spin, snMag, agn, agnLine } from './lightcurves.js';
import { where, seed } from './catalog.js';
import { clusterStars } from './isochrone.js';

export function conditions(env, jd, ra, dec) {
  const sd = seed(), sw = spaceWeather(sd, jd); if (env.space) return { w: { cover: 0, hi: 0, rain: 0, see: 0, wind: 0, gust: 0, temp: 0, dew: -50, haze: 0, dust: 0, kind: 'space' }, sw, cl: 0, X: 0, alt: 90, az: 0, sky: 22.6, sunAlt: -90, moonAlt: -90, moonSep: 90 };
  const w = weather(env.site, sd, jd), s = skyV(env.site, sd, jd, ra, dec, w, sw); return { w, sw, cl: cloudExt(env.site, sd, jd, w, s.az * D2R), X: s.X, alt: s.alt, az: s.az, sky: s.mag, sunAlt: s.sunAlt, moonAlt: s.moonAlt, moonSep: s.moonSep };
}
/* is a space telescope allowed to point there: Sun avoidance and, in low orbit, the Earth in the way */
export const spaceOK = (rig, jd, ra, dec) => { const s = sun(jd), a = sep(ra, dec, s.ra, s.dec), [lo, hi] = rig.sunz || [50, 180]; return a >= lo && a <= hi; };

/* true brightness change of the target in magnitudes, positive = fainter */
export function signal(t, b, jd) {
  switch (t.kind) {
    case 'exo': return -2.5 * Math.log10(transit(jd - t.tr.T0, t.tr));
    case 'toi': { if (t.cls === 'planet') return -2.5 * Math.log10(transit(jd - t.tr.T0, t.tr)); if (t.cls === 'eb') { const n = Math.round((jd - t.tr.T0) / t.tr.P), col = BAND[b].l < 550 ? 0.72 : BAND[b].l > 640 ? 1.18 : 1; const f = transit(jd - t.tr.T0, t.tr); return -2.5 * Math.log10(1 - (1 - f) / (t.tr.k ** 2) * t.depth * (n % 2 ? 0.55 : 1) * col); } return 0; }
    case 'var': case 'vc': { const ph = (jd - t.T0) / t.P, c = b === 'L' ? 1 : BAND[b].l < 460 ? 1.3 : BAND[b].l > 750 ? 0.62 : BAND[b].l > 600 ? 0.82 : 1; if (t.type[0] === 'E') return -2.5 * Math.log10(eclipse(ph, t.d1, t.d2, t.w, t.ell, t.type === 'EA' ? 0.15 : 0.05)); return pulse(ph, t.A * c, t.rise, t.type === 'DCEP' && t.P > 6 && t.P < 16 ? 1 : 0); }
    case 'ast': case 'mb': case 'mp': return spin((jd - t.T0) / t.P, t.A, t.pa, t.pb);
    case 'sn': { const d = (jd - t.peak) / (1 + t.z), B = BAND[b].l; const k = B < 480 ? 'B' : B < 600 ? 'V' : 'R', E = { B: 4.1, V: 3.1, R: 2.4 }[k] * t.Eh - 3.1 * t.Eh; return snMag(t.type, k, d, t.s) + E; }
    case 'agn': { const c = agn(t.sd, jd, t.tau, t.amp); if (b === 'Ha' || b === 'S2' || b === 'R' || b === 'Rc' || b === 'r') { const fl = b === 'Ha' || b === 'S2' ? 0.62 : 0.28; return -2.5 * Math.log10((1 - fl) * c + fl * agnLine(t.sd, jd, t.tau, t.amp * 0.85, t.lag * (1 + t.z))); } return -2.5 * Math.log10(c); }
  } return 0;
}
/* comparison stars in the same field */
export function comps(t) { const r = RNG(mix(seed(), hash(t.id + 'c'))), bad = r.u() < 0.3 ? r.int(4) : -1; return Array.from({ length: 4 }, (_, i) => ({ dm: r.range(-0.7, 1.3), bv: clamp(0.65 + 0.35 * r.n(), 0, 1.7), v: i === bad ? { A: r.range(0.02, 0.05), P: r.range(0.06, 0.22), f: r.u() } : null })); }
const dt = v => (v.c || v.x + 2) / 86400;
export const visitEnd = v => v.t + v.n * dt(v);
export const nFrames = ds => ds.v.reduce((s, v) => s + v.n, 0);
/* differential photometry inputs. ap: aperture radius in units of the seeing disc; step thins long series */
export function photometry(ds, tg, rig, env, ap = 1.4, step = 1, only = null) {
  const C = comps(tg), sd = hash(ds.id), b = ds.b, N = Math.ceil(ds.v.reduce((a, v, i) => a + (!only || only.has(i) ? v.n : 0), 0) / step) + 1, o = { t: new Float64Array(N), f: new Float64Array(N), c: C.map(() => new Float64Array(N)), e: new Float32Array(N), X: new Float32Array(N), fw: new Float32Array(N), sky: new Float32Array(N), cl: new Float32Array(N), full: new Float32Array(N), vi: new Uint16Array(N), ha: new Float32Array(N), n: 0, comps: C }; let j = 0, gi = 0;
  const sys = rig.space ? 5e-5 : rig.big ? 4e-4 : (rig.cam.osc ? 1.8e-3 : 9e-4) * (rig.guide ? 1 : 2.2), k2 = b === 'L' ? 0.022 : BAND[b].l < 460 ? 0.032 : 0.004;
  ds.v.forEach((v, vi) => {
    if (only && !only.has(vi)) return; const flip = rig.flip ? RNG(mix(sd, vi + 991)).n() * 0.0028 : 0;
    for (let i = 0; i < v.n; i += 1, gi++) { if (gi % step) continue; if (j >= N) break; const jd = v.t + i * dt(v) + v.x / 172800, p = where(tg, jd), r = RNG(mix(sd ^ mix(vi, 31), i)), q = conditions(env, jd, p.ra, p.dec); const X = q.X || 1, defo = v.d || 0, drift = rig.focus || rig.space || rig.big ? 0 : 0.35 * Math.min(5, (i * dt(v)) * 24), fw = psf(rig, q.w, X, b, v.x, Math.hypot(defo, drift)), sky = skyIn(b, q.sky, rig), m0 = magIn(p.V, tg.bv ?? 0.6, b), h = env.site?.elev || 0;
      const P = phot(rig, { b, mag: m0 + signal(tg, b, jd), t: v.x, X, sky, cl: q.cl, fwhm: fw, ap, h, w: q.w }); const slow = sys * noise1(sd ^ 3, jd * 11) + sys * 0.5 * noise1(sd ^ 4, jd * 47), ha = env.site ? altaz(p.ra, p.dec, env.site.lat, lst(jd, env.site.lon)).ha : 0, side = ha > 0 ? flip : 0; o.ha[j] = ha; let S = P.S;
      if (tg.kind === 'toi' || tg.kind === 'exo') { const bl = tg.blend, fr = tg.cls === 'neb' ? tg.depth / 0.42 : 0.03; if (bl) { const enc = ncdf((ap * fw - bl) / (fw / 2.355)); let g = fr; if (tg.cls === 'neb') g *= 1 - (1 - transit(jd - tg.tr.T0, tg.tr)) / tg.tr.k ** 2 * 0.42; S += P.S * enc * g; } }
      const cap = x => x > 1 ? 1 / x : 1; const sat = cap(P.full); S *= sat; const bg = Math.sqrt(P.n * (P.B + P.D + rig.cam.rn ** 2 * P.bin * P.bin * (rig.cam.tech === 'CCD' ? 1 / P.bin / P.bin : 1)) * (1 + 1 / 12)); const cr = r.u() < (rig.space ? 0.004 * (1 + q.sw.protons * 0.05) * v.x / 60 : 2e-4 * v.x / 60) ? P.S * r.log(0.003, 0.05) : 0, tr = !rig.space && r.u() < 0.0011 * (rig.fov?.[0] || 0.3) ? P.S * r.log(0.004, 0.08) : 0;
      const at = P.S / P.enc / Math.pow(10, -0.4 * (m0 + signal(tg, b, jd))); // total counts for magnitude 0 under these conditions
      o.t[j] = jd; o.f[j] = S * (1 + slow + side) * Math.pow(10, -0.4 * k2 * ((tg.bv ?? 0.6)) * (X - 1)) + Math.sqrt(Math.max(1, S)) * r.n() + bg * r.n() + S * P.scint * r.n() + cr + tr;
      C.forEach((c, ci) => { const m = m0 + c.dm + (c.v ? c.v.A / 2 * Math.sin(TAU * (jd / c.v.P + c.v.f)) : 0); let Fc = at * Math.pow(10, -0.4 * m) * P.enc; const full = P.full * Math.pow(10, -0.4 * (c.dm - signal(tg, b, jd))); Fc *= cap(full); o.c[ci][j] = Fc * (1 + sys * 0.7 * noise1(sd ^ (50 + ci), jd * 13)) * Math.pow(10, -0.4 * k2 * c.bv * (X - 1)) + Math.sqrt(Math.max(1, Fc)) * r.n() + bg * r.n() + Fc * P.scint * 0.8 * r.n(); });
      o.e[j] = Math.sqrt(P.relPhot ** 2 + P.scint ** 2); o.X[j] = X; o.fw[j] = fw; o.sky[j] = sky; o.cl[j] = q.cl; o.full[j] = P.full; o.vi[j] = vi; j++; }
  }); o.n = j; for (const k of ['t', 'f', 'e', 'X', 'fw', 'sky', 'cl', 'full', 'vi', 'ha']) o[k] = o[k].subarray(0, j); o.c = o.c.map(a => a.subarray(0, j)); return o;
}
export const kAmp = t => { const h = t.host; return t.Mp ? 28.4329 * t.Mp * Math.pow(h.Ms, -2 / 3) * Math.pow(t.P / 365.25, -1 / 3) : 0; };
/* one radial velocity per visit */
export function velocities(ds, tg, rig, env) { const sd = hash(ds.id), out = []; const act = tg.act ?? (RNG(hash(tg.id)).range(2, 7)), rot = tg.rot ?? 18; ds.v.forEach((v, i) => { const r = RNG(mix(sd, i)), jd = v.t + v.n * dt(v) / 2, p = where(tg, jd), q = conditions(env, jd, p.ra, p.dec), fw = psf(rig, q.w, q.X || 1, 'V'), snr = specSNR(rig, { mag: tg.V, t: v.n * v.x, X: q.X, cl: q.cl, sky: skyIn('V', q.sky, rig), fwhm: fw }), e = rvErr(rig.spec, snr); let K = kAmp(tg); if (tg.cls === 'eb') K = 28000; if (tg.cls === 'neb' || tg.cls === 'none') K = 0; const T0 = tg.tr.T0, P = tg.tr.P; const jit = act * (0.75 * Math.sin(TAU * jd / rot) + 0.35 * Math.sin(2 * TAU * jd / rot + 1)) * smooth(-1, 1, noise1(sd ^ 8, jd / 60) + 0.6) * 1.3; const val = -K * Math.sin(TAU * (jd - T0) / P) + jit + e * r.n(); out.push({ t: jd, v: val, e: Math.max(e, 0.05), snr, i }); }); return out; }
/* spectrum of a transient: wavelength [nm], flux, error */
const G = (l, c, s) => Math.exp(-((l - c) ** 2) / 2 / s / s);
export function snShape(type, l, d = 0) { const T = Math.max(5200, 11000 - 120 * Math.max(0, d)), x = 14387.7 / (l / 1000) / T; let f = 9.8 / (Math.pow(l / 550, 5) * (Math.exp(x) - 1)); f *= l < 400 ? 0.55 + 0.45 * smooth(350, 400, l) : 1; const A = { Ia: [[612, 9, 0.5], [377, 10, 0.55], [533, 7, 0.24], [549, 7, 0.26], [429, 12, 0.3], [485, 14, 0.32], [577, 8, 0.12], [815, 16, 0.4]], II: [[637, 10, 0.32], [472, 9, 0.26], [422, 8, 0.2], [575, 8, 0.1]], Ibc: [[569, 11, 0.34], [645, 10, 0.12], [430, 13, 0.3], [490, 12, 0.3], [752, 14, 0.25], [380, 9, 0.4]] }[type], E = { Ia: [], II: [[657, 13, 0.75], [486, 10, 0.3], [434, 9, 0.15]], Ibc: [[590, 14, 0.12]] }[type]; for (const [c, s, a] of A) f *= 1 - a * G(l, c, s); for (const [c, s, a] of E) f *= 1 + a * G(l, c, s); return f; }
export function snSpectrum(ds, tg, rig, env) { const v = ds.v[ds.v.length - 1], jd = v.t, q = conditions(env, jd, tg.ra, tg.dec), V = tg.V + signal(tg, 'V', jd), fw = psf(rig, q.w, q.X || 1, 'V'), snr = specSNR(rig, { mag: V, t: v.n * v.x, X: q.X, cl: q.cl, sky: skyIn('V', q.sky, rig), fwhm: fw }), r = RNG(hash(ds.id) ^ ds.v.length), N = 340, L = [], F = [], E = []; const nb = Math.sqrt(Math.max(1, rig.spec.R / 340)), s0 = snr * nb; for (let i = 0; i < N; i++) { const l = 380 + (900 - 380) * i / (N - 1); if (l < rig.spec.l0 || l > rig.spec.l1) continue; const f = snShape(tg.type, l / (1 + tg.z), (jd - tg.peak) / (1 + tg.z)), e = Math.sqrt(Math.max(f, 0.05)) / Math.max(0.05, s0); L.push(l); F.push(f + e * r.n()); E.push(e); } return { l: L, f: F, e: E, snr: s0, phase: jd - tg.peak }; }
/* long-slit rotation curve: radius [arcsec], velocity [km/s] */
export function rotation(ds, tg, rig, env) { const sd = hash(ds.id), v0 = tg.z * 299792.458, R = tg.size * 30, h = R / 3.2, N = 26, acc = Array.from({ length: N }, () => [0, 0]); ds.v.forEach((v, vi) => { const jd = v.t + v.n * dt(v) / 2, q = conditions(env, jd, tg.ra, tg.dec), fw = psf(rig, q.w, q.X || 1, 'V'); for (let i = 0; i < N; i++) { const x = (i - (N - 1) / 2) / ((N - 1) / 2) * R * 1.05, mu = tg.sb - 1.1 + 1.086 * Math.abs(x) / h * 0.75, mag = mu - 2.5 * Math.log10(3 * 2.5), snr = specSNR(rig, { mag, t: v.n * v.x, X: q.X, cl: q.cl, sky: skyIn('V', q.sky, rig) , fwhm: fw }) * 0.8; const e = Math.hypot(2, 299792 / rig.spec.R / 2.35 / Math.max(0.4, snr * 0.7)), r = RNG(mix(sd ^ vi, i)), u = Math.sign(x) * vtot(tg, Math.abs(x)) * Math.sin(tg.inc * D2R) + v0; const w = 1 / e / e; acc[i][0] += w * (u + e * r.n()); acc[i][1] += w; } }); return acc.map(([a, w], i) => ({ x: (i - (N - 1) / 2) / ((N - 1) / 2) * R * 1.05, v: a / w, e: 1 / Math.sqrt(w) })); }
export const vdisc = (tg, r) => { const h = tg.size * 30 / 3.2, y = r / h; return tg.vmax * (1.24 * Math.sqrt(y) * Math.exp(-0.22 * y) / 1.12) * 0.82 / Math.sqrt(0.6 + 0.4); };
export const vtot = (tg, r) => tg.vmax * (1 - Math.exp(-r / (tg.size * 30 / 9)));
/* star list for a colour-magnitude diagram from images in two bands */
export function cmd(dB, dV, tg, rigs, envs, lim) {
  const r = RNG(mix(seed(), hash(tg.id + 'cmd'))), c = tg.c, all = clusterStars(c, r, 26), out = []; const S = [dB, dV].map((ds, k) => { const rig = rigs[k], q = conditions(envs[k], ds.v[0].t, tg.ra, tg.dec), fw = psf(rig, q.w, q.X || 1, ds.b), T = ds.v.reduce((s, v) => s + v.n * v.x, 0), x = ds.v[0].x, sky = skyIn(ds.b, q.sky, rig); return m => { const p = phot(rig, { b: ds.b, mag: m, t: x, X: q.X || 1, sky, cl: q.cl, fwhm: fw, ap: 0.8, h: envs[k].site?.elev, w: q.w }); return Math.hypot(1.086 * p.rel / Math.sqrt(T / x), 0.012 * (1 + (tg.gc ? fw * 0.6 : 0)), p.full > 1 ? 1 : 0); }; });
  const nf = Math.round((tg.gc ? 60 : 260) * clamp(c.d / 1500, 0.3, 3)); for (let i = 0; i < nf; i++) all.push([clamp(0.85 + 0.35 * r.n(), 0.1, 2) + c.E * 0.5, 11 + 9 * Math.pow(r.u(), 0.6), 1]); for (const s of all) { const V = s[1], B = V + s[0], eV = S[1](V), eB = S[0](B), e = Math.hypot(eV, eB); if (eV > 0.25 || e > 0.32) continue; out.push({ c: s[0] + e * r.n(), v: V + eV * r.n(), e, f: s[2] ? 1 : 0, p: s[2] ? 0.68 * Math.pow(r.u(), 1.5) : r.range(0.42, 1) }); } void lim; return out;
}
/* transmission spectrum: ppm against wavelength in micron, stacked over n transits */
export const MOLS = { H2O: { n: 'H₂O', b: [[0.94, 0.05, 0.35], [1.14, 0.06, 0.5], [1.4, 0.09, 0.85], [1.87, 0.12, 0.95], [2.7, 0.25, 1.15]] }, CO2: { n: 'CO₂', b: [[2.02, 0.05, 0.35], [2.72, 0.09, 0.8], [4.3, 0.16, 1.7]] }, CH4: { n: 'CH₄', b: [[1.16, 0.04, 0.25], [1.7, 0.08, 0.5], [2.32, 0.12, 0.75], [3.35, 0.22, 1.4]] }, O3: { n: 'O₃', b: [[0.6, 0.07, 0.4], [3.27, 0.04, 0.35], [4.74, 0.08, 0.7]] }, Na: { n: 'Na', b: [[0.589, 0.012, 1.2]] } };
export const molShape = (m, l) => MOLS[m].b.reduce((s, [c, w, a]) => s + a * G(l, c, w), 0);
export const scaleH = t => { if (!t.host) return 0; const g = t.Rp ? 24.8 * (t.Mp || 0.5) / t.Rp ** 2 : 10, T = t.Teq || t.host.T * Math.sqrt(1 / t.tr.aR / 2), mu = t.rocky ? 29 : 2.3; return 8314 * T / mu / g / 1000; }; // km
export function transmission(ds, tg, rig, env) {
  const [l0, l1] = rig.trans.range, N = rig.trans.bins, n = ds.v.length, sd = hash(ds.id), Rs = tg.host.Rs * 696340, Rp = tg.Rp * 71492, sig = 2 * Rp * scaleH(tg) / Rs / Rs * 1e6 * 4.2, mol = tg.kind === 'exo' ? (tg.host.T > 7000 ? { H2O: 0.2 } : { H2O: 0.9, Na: 0.8, CO2: 0.35 }) : tg.atm ? tg.atm.mol : { H2O: 0.7, CH4: 0.3 }, H = tg.atm ? tg.atm.H : 0.7, K = magIn(tg.V, tg.bv, 'J') - 0.7, T = 0.08; void T; void env;
  const spot = (tg.host.T < 3800 ? 26 : 6) * RNG(hash(tg.id + 's')).range(0.4, 1.4), out = []; for (let i = 0; i < N; i++) { const l = l0 * Math.pow(l1 / l0, (i + 0.5) / N), dl = l * Math.log(l1 / l0) / N; const ph = 3e2 * Math.pow(10, -0.4 * K) * Math.pow(l / 1.6, -2.6) * dl * 1e4 * rig.area * 0.35, e1 = 1e6 / Math.sqrt(ph * 3600 * 1.6) * 1.41, e = Math.hypot(e1 / Math.sqrt(n), rig.trans.floor, 0.05 * sig * H); let d = tg.tr.k ** 2 * 1e6; for (const m in mol) if (mol[m]) d += sig * H * mol[m] * molShape(m, l); d += spot * Math.pow(l / 0.8, -1.7) * (1 + 0.25 * molShape('H2O', l)); const r = RNG(mix(sd ^ n, i)); out.push({ l, d: d + e * r.n(), e }); } return out;
}
void PI; void mod; void airmass;
