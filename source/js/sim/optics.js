// From hardware to photons: plate scale, point spread, count rates and noise.
import { clamp, PI } from '../core/util.js';
import { byId } from './equipment.js';
/* l: wavelength nm, w: width nm, f0: photons/s/cm2/A for magnitude 0, k: sea-level Rayleigh + ozone extinction, sky: moonless sky mag/arcsec2, c: colour term, mag = V + c (B-V), q: QE index */
export const BAND = {
  L: { n: 'Luminance', l: 550, w: 290, f0: 1000, k: 0.17, sky: 21.8, c: -0.1, q: 2, col: '#5b6472' }, B: { n: 'Blue', l: 450, w: 100, f0: 1400, k: 0.27, sky: 22.6, c: 0.9, q: 1, col: '#3b6fd6' }, G: { n: 'Green', l: 530, w: 80, f0: 1050, k: 0.16, sky: 22.0, c: 0.1, q: 2, col: '#2c9a57' }, R: { n: 'Red', l: 640, w: 100, f0: 720, k: 0.1, sky: 21.1, c: -0.5, q: 3, col: '#cf3a2c' },
  U: { n: 'U', l: 365, w: 60, f0: 760, k: 0.52, sky: 22.0, c: 1.6, q: 0, col: '#7a4fd0' }, Bj: { n: 'B', l: 440, w: 89, f0: 1440, k: 0.27, sky: 22.7, c: 1, q: 1, col: '#3b6fd6' }, V: { n: 'V', l: 550, w: 84, f0: 1000, k: 0.15, sky: 21.9, c: 0, q: 2, col: '#2c9a57' }, Rc: { n: 'R', l: 658, w: 138, f0: 717, k: 0.09, sky: 21.0, c: -0.56, q: 3, col: '#cf3a2c' }, Ic: { n: 'I', l: 806, w: 149, f0: 487, k: 0.05, sky: 19.9, c: -1.05, q: 4, col: '#8c2436' },
  g: { n: 'g', l: 477, w: 138, f0: 1250, k: 0.2, sky: 22.3, c: 0.5, q: 1, col: '#2f86b8' }, r: { n: 'r', l: 623, w: 137, f0: 830, k: 0.1, sky: 21.2, c: -0.4, q: 3, col: '#cf3a2c' }, i: { n: 'i', l: 762, w: 152, f0: 560, k: 0.05, sky: 20.3, c: -0.85, q: 4, col: '#a5302f' }, z: { n: 'z', l: 900, w: 95, f0: 420, k: 0.04, sky: 19.2, c: -1.1, q: 5, col: '#6d2440' },
  Ha: { n: 'Hα', l: 656, w: 6, f0: 700, k: 0.09, sky: 21.0, c: -0.5, q: 3, line: true, col: '#d02c4a' }, O3: { n: '[O III]', l: 501, w: 6, f0: 1150, k: 0.17, sky: 22.2, c: 0.3, q: 2, line: true, col: '#1f9e96' }, S2: { n: '[S II]', l: 672, w: 6, f0: 690, k: 0.09, sky: 21.0, c: -0.55, q: 3, line: true, col: '#9c2a24' }, HO: { n: 'Duoband', l: 580, w: 45, f0: 900, k: 0.13, sky: 21.6, c: -0.1, q: 3, line: true, col: '#a7435c' },
  J: { n: 'J', l: 1235, w: 160, f0: 194, k: 0.03, sky: 16.0, c: -1.6, q: 6, nir: true, col: '#7d2b52' }, H: { n: 'H', l: 1650, w: 290, f0: 94, k: 0.03, sky: 14.0, c: -2.1, q: 7, nir: true, col: '#5d2350' },
};
export const magIn = (V, bv, b) => V + BAND[b].c * bv;
const AS = 206264.806;
/* A rig is any telescope with a detector: campus set-ups and big facilities share this shape */
export function makeRig(o) {
  const c = o.cam, r = { ...o }; r.area = PI / 4 * (o.D / 10) ** 2 * (1 - o.obs ** 2); // cm2
  r.thr = o.thr ?? (o.kind === 'refractor' ? 0.92 : o.kind === 'cdk' || o.kind === 'altaz' ? 0.74 : 0.78);
  if (c) { r.scale = c.scale ?? c.px / o.f / 1000 * AS * 1; r.nx = c.nx; r.ny = c.ny; const diag = Math.hypot(c.nx, c.ny) * c.px / 1000, crop = o.circle ? Math.min(1, o.circle / diag) : 1; r.crop = crop; r.fw_ = c.nx * r.scale / 3600 * crop; r.fh = c.ny * r.scale / 3600 * crop; r.fov = [r.fw_, r.fh]; const T = c.T ?? 18; r.dc = c.dcs ?? c.dc20 * Math.pow(2, (T - 20) / 6.3); r.bin = 1; }
  return r;
}
export function buildRig(slot) {
  if (!slot) return null; if (slot.smart) { const s = byId[slot.smart]; return makeRig({ id: slot.id, name: s.name, smart: true, kind: s.obs ? 'newton' : 'refractor', D: s.D, f: s.f, obs: s.obs, opt: s.opt, cam: s.cam, bands: s.bands, guide: true, focus: true, dewh: true, rms: s.rms, pe: 0, wind: 0.8, cap: 9, load: 1, circle: 99, encl: 'smart', ok: true, flip: false }); }
  const t = byId[slot.ota], m = t?.integrated ? { rms: t.track, pe: 0.1, cap: 1e9, enc: true, name: 'integrated', kind: 'altaz' } : byId[slot.mount], c = byId[slot.cam], sp = byId[slot.spec], e = byId[slot.encl], miss = [];
  if (!e) miss.push('enclosure'); if (!t) miss.push('telescope'); if (!m) miss.push('mount'); if (!c) miss.push('camera'); if (!t || !m || !c || !e) return { ok: false, miss, id: slot.id, name: t?.name };
  const load = t.integrated ? 0 : t.mass + (c.mass || 0) + (sp?.mass || 0) + 1.5, over = t.integrated ? 0 : load / m.cap, g = slot.acc?.includes('guide'); const x = Math.max(0, over - 0.75);
  return makeRig({ id: slot.id, name: `${t.D >= 1000 ? (t.D / 1000).toFixed(1) + ' m' : t.D + ' mm'} ${({ refractor: 'refractor', newton: 'Newtonian', sct: 'SCT', rasa: 'astrograph', cdk: 'CDK', altaz: 'telescope' })[t.kind]}`, kind: t.kind, D: t.D, f: t.f, obs: t.obs, opt: t.opt, circle: t.circle, cam: c, spec: sp ? { ...sp } : null, bands: (byId[slot.filt] || byId.none).bands, guide: g || !!m.enc, focus: !!slot.acc?.includes('focus') || t.integrated, dewh: !!slot.acc?.includes('dewh') || t.integrated, rms: m.rms * (1 + 3 * x), pe: m.pe, enc: !!m.enc, wind: e.wind * (t.wind || 1), load, over, cap: m.cap, encl: e.id, flip: m.kind === 'gem', ok: over <= 1.25 && (t.D <= e.maxD), miss: over > 1.25 ? ['a stronger mount'] : t.D > e.maxD ? ['a larger enclosure'] : [] });
}
export const qeOf = (rig, b) => { const q = rig.cam?.qe; return q ? (q[BAND[b].q] || 0) * (rig.cam.osc && !BAND[b].line ? (b === 'L' ? 0.31 : 0.2) : rig.cam.osc ? 0.3 : 1) : 0; };
/* point spread FWHM [arcsec] */
export function psf(rig, w, X, b, t = 60, defocus = 0) {
  const l = BAND[b].l, dif = 0.21 * l / rig.D * 1.02; if (rig.space) return Math.hypot(dif, rig.opt || 0, rig.scale * 0.6);
  if (rig.ao && l > 900) return Math.hypot(dif, 0.03, rig.scale * 0.6); const see = w.see * Math.pow(X, 0.6) * Math.pow(l / 500, -0.2) * (rig.D > 3000 ? 0.86 : 1);
  const gust = Math.max(0, w.gust - 4) * (rig.wind ?? 0.15) * 0.16, g = rig.guide || rig.big ? (rig.rms || 0.1) : Math.min(8, (rig.rms || 0.5) + rig.pe * Math.min(1, t / 240)); const dew = !rig.dewh && w.temp - w.dew < 1.5 ? 1.5 : 0;
  return Math.sqrt(see * see + dif * dif + (2.1 * Math.hypot(g, gust)) ** 2 + (rig.opt || 0.3) ** 2 + defocus * defocus + dew * dew + (0.75 * rig.scale) ** 2);
}
export const extin = (b, h, w) => { const B = BAND[b]; return B.k * Math.exp(-h / 8000) + ((w?.haze || 0.05) * Math.exp(-h / 2500) + (w?.dust || 0)) * Math.pow(B.l / 550, -0.9); };
/* sky in this band: natural glow keeps its red colour, moon and city light are nearly white */
export function skyIn(b, skyV, rig) { const B = BAND[b]; if (rig?.space) return rig.sky ?? 22.6 + (B.nir ? -0.4 : 0); if (B.nir) return B.sky; const d = Math.pow(10, -0.4 * B.sky), x = Math.max(0, Math.pow(10, -0.4 * skyV) - Math.pow(10, -0.4 * 21.9)) * Math.pow(10, -0.4 * (B.l < 500 ? 0.25 : B.l > 700 ? 0.1 : B.l > 600 ? -0.1 : 0)); return -2.5 * Math.log10(d + x); }
export const zeroRate = (rig, b) => BAND[b].f0 * BAND[b].w * 10 * rig.area * rig.thr * qeOf(rig, b);
/* aperture photometry of a point source. o: {b, mag, t, X, sky, cl, fwhm, ap (radius in FWHM), h (elevation), w} */
export function phot(rig, o) {
  const z = zeroRate(rig, o.b), ext = rig.space ? 0 : extin(o.b, o.h || 0, o.w) * o.X + (o.cl || 0), S = z * Math.pow(10, -0.4 * (o.mag + ext)) * o.t, r = (o.ap ?? 1.4) * o.fwhm, enc = 1 - Math.pow(0.5, 4 * (r / o.fwhm) ** 2), bin = Math.max(1, Math.round(o.fwhm / 2.6 / rig.scale)), sc = rig.scale * bin, n = Math.max(4, PI * r * r / sc / sc), B = z * Math.pow(10, -0.4 * o.sky) * sc * sc * o.t, D = rig.dc * bin * bin * o.t, rn2 = rig.cam.rn ** 2 * (rig.cam.tech === 'CCD' ? 1 : bin * bin);
  const peak = S * 0.88 * rig.scale * rig.scale / (o.fwhm * o.fwhm) * (1) + B / bin / bin + D / bin / bin, s = S * enc, Dm = rig.D / 1000; const sc2 = rig.space ? 0 : 10e-6 * 2.25 * Math.pow(Dm, -4 / 3) / o.t * o.X ** 3 * Math.exp(-2 * (o.h || 0) / 8000);
  const var_ = s + n * (B + D + rn2) * (1 + 1 / 12); return { S: s, B, D, n, bin, peak, full: peak / rig.cam.fw, sat: peak > rig.cam.fw, scint: Math.sqrt(sc2), snr: s / Math.sqrt(var_ + (Math.sqrt(sc2) * s) ** 2), rel: Math.sqrt(var_ / (s * s) + sc2), relPhot: Math.sqrt(var_) / s, enc };
}
/* faintest point source at S/N 5 in n exposures of t seconds */
export function limMag(rig, b, t, n, sky, X, fwhm, h) { let a = 4, c = 34; for (let i = 0; i < 40; i++) { const m = (a + c) / 2, q = phot(rig, { b, mag: m, t, X, sky, fwhm, ap: 0.7, h }); const s = q.S / Math.sqrt(q.S + q.n * (q.B + q.D + rig.cam.rn ** 2)) * Math.sqrt(n); if (s > 7) a = m; else c = m; } return a; }
/* spectroscopy: S/N per resolution element at the band centre */
export function specSNR(rig, o) { const sp = rig.spec, dl = o.lam ? o.lam / sp.R : 550 / sp.R, slit = clamp(1 - Math.pow(0.5, 4 * ((sp.slit || Math.max(1.2, 2.0)) / 2 / o.fwhm) ** 2), 0.05, 1), rate = 1000 * dl * 10 * rig.area * rig.thr * sp.thr * slit * 0.9; const S = rate * Math.pow(10, -0.4 * (o.mag + (rig.space ? 0 : 0.15 * o.X + (o.cl || 0)))) * o.t, B = rate / slit * Math.pow(10, -0.4 * o.sky) * 2.5 * o.fwhm * o.t, n = 12; return S / Math.sqrt(S + B + n * (sp.rn ** 2 * Math.ceil(o.t / 1800) + (sp.dark ?? 0.002) * o.t) + (S * (sp.floor || 0.003)) ** 2); }
/* photon-limited radial velocity error [m/s], scaled from a 3.6 m, R 115 000 spectrograph: 1 m/s at S/N 110 on a quiet K star */
export const rvErr = (sp, snr, vsini = 2) => Math.hypot(1.0 * (110 / Math.max(1, snr)) * Math.pow(115000 / sp.R, 1.35) * Math.hypot(1, vsini * sp.R / 115000 / 4), sp.rvf);
