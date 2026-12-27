// The whole field of view, not only the target: every star in the frame, and what varies among them.
import { RNG, hash, mix, clamp, mean, median, noise1 } from '../core/util.js';
import { field, paint, project } from './images.js';
import { get, where, wildIn, novaIn, galaxiesIn, dsoIn } from './catalog.js';
import { conditions, signal } from './observe.js';
import { magIn, psf, phot, skyIn } from './optics.js';
import { transit, t14 } from './lightcurves.js';
/* galaxies in the frame of a target */
export const hostsOf = (t, rig) => t.kind === 'gal' ? [t] : t.free ? galaxiesIn(t.ra, t.dec, rig.fov[0] * 0.92, rig.fov[1] * 0.92).slice(0, 6) : [];
const at = (o, ra, dec) => project(o.ra, o.dec, ra, dec);
/* stars of a frame as [x", y", mag, B-V, hidden object]; the order is fixed, so an index names a star */
export function fieldStars(t, ra, dec, wd, hd, lim, jd) {
  const L = field(ra, dec, wd, hd, lim, hash(t.id + 'f')); for (const o of wildIn(ra, dec, wd, hd)) { if (o.id === t.id) continue; const p = at(o, ra, dec); if (p) L.push([p[0], p[1], o.V, o.bv, o]); }
  if (jd) for (const g of t.kind === 'gal' ? [t] : t.free ? galaxiesIn(ra, dec, wd, hd).slice(0, 6) : []) { const s = novaIn(g, jd), p = s && at(s, ra, dec); if (p) L.push([p[0], p[1], s.V + signal(s, 'V', jd), s.bv, s]); } return L;
}
/* extended objects of a frame; free fields may contain several */
export function sources(t, W, H, as) {
  if (!t.free) return paint(t, W, H, as); let R = null; for (const o of dsoIn(t.ra, t.dec, W * as / 3600, H * as / 3600).slice(0, 5)) { const p = at(o, t.ra, t.dec); if (!p) continue; const q = paint(o, W, H, as, { dx: p[0] / as, dy: p[1] / as }); if (!R) R = q; else { for (const c in R.L) for (let i = 0; i < W * H; i++) R.L[c][i] += q.L[c][i]; R.stars.push(...q.stars); } }
  if (!R) { const z = () => new Float32Array(W * H); R = { L: { R: z(), G: z(), B: z(), Ha: z(), O3: z(), S2: z() }, stars: [] }; } return R;
}
export const frameLimit = wd => wd > 1.2 ? 15.5 : wd > 0.4 ? 17.5 : 20;
const GRID = [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19], NMAX = 900;
/* brightness of every star in the field through one data set, in bins of a few minutes */
export function survey(d, rig, env) {
  const t = get(d.tgt), p = where(t, d.v[0].t), wd = rig.fov[0], hd = wd * 2 / 3, tot = d.v.reduce((s, v) => s + v.n * v.c, 0), bl = Math.max(300, tot / 900), B = [], sd = hash(d.id), sys = rig.big || rig.space ? 6e-4 : (rig.guide ? 1.3e-3 : 2.8e-3) + (rig.cam.osc ? 1e-3 : 0);
  d.v.forEach((v, vi) => { const m = Math.max(1, Math.round(bl / v.c)); for (let i = 0; i < v.n; i += m) { const n = Math.min(m, v.n - i), jd = v.t + (i + n / 2) * v.c / 86400, q = conditions(env, jd, p.ra, p.dec), X = q.X || 1, fw = psf(rig, q.w, X, d.b, v.x), sky = skyIn(d.b, q.sky, rig); const e = GRID.map(V => { const z = phot(rig, { b: d.b, mag: magIn(V, 0.65, d.b), t: v.x, X, sky, cl: q.cl, fwhm: fw, ap: 1.4, h: env.site?.elev || 0, w: q.w }); return Math.min(3, Math.hypot(z.relPhot, z.scint) * (z.full > 1 ? 4 * z.full : 1) * 1.0857 / Math.sqrt(n)); }); B.push({ t: jd, vi, n, X, fw, cl: q.cl, ok: q.cl < 0.9 && X < 4, e }); } });
  B.sort((a, b) => a.t - b.t); let night = -1, last = -1; for (const b of B) { if (b.t - last > 0.3) night++; b.k = night; last = b.t; } const good = B.filter(b => b.ok), N = good.length, res = { d, t, rig, wd, hd, p, B: good, all: B.length, nights: night + 1, stars: [], sys, lim: 0 }; if (N < 6) return res;
  const er = (V, b) => { const x = clamp(V - GRID[0], 0, GRID.length - 1.001), i = Math.floor(x); return b.e[i] * Math.pow(b.e[i + 1] / b.e[i], x - i); }, me = GRID.map((V, i) => median(good.map(b => b.e[i]))); let lim = GRID[0]; for (let V = 9; V < 18.9; V += 0.1) { const i = Math.floor(V - 8); if (me[i] * Math.pow(me[i + 1] / me[i], V - 8 - i) < 0.09) lim = V; } res.lim = lim;
  const S = fieldStars(t, p.ra, p.dec, wd, hd, frameLimit(wd), null), I = S.map((s, i) => i).filter(i => S[i][2] < lim + (S[i][4] ? 0.4 : 0) && S[i][2] > 7.5 && Math.abs(S[i][0]) < wd * 1750 && Math.abs(S[i][1]) < hd * 1750); I.sort((a, b) => S[a][2] - S[b][2]); const cut = I.length > NMAX ? S[I[NMAX - 1]][2] : 99, keep = I.filter(i => S[i][2] <= cut), fm = median(good.map(b => b.fw));
  res.lim = Math.min(lim, cut); for (const i of keep) { const [x, y, V, bv, o] = S[i], id = o ? o.id : String(i), r = RNG(mix(sd, hash(id))), h = RNG(mix(hash(t.id + 'a'), i)), u = o ? 1 : h.u(), art = u < 0.003 ? 'air' : u < 0.0055 ? 'blend' : u < 0.007 ? 'jump' : null, amp = art ? h.range(0.012, 0.045) : 0, jk = h.int(res.nights), ns = mix(sd, hash(id)), Y = new Float32Array(N), E = new Float32Array(N); let s2 = 0;
    for (let k = 0; k < N; k++) { const b = good[k], e = er(V, b); let m = 0; if (o) m = o.cls === 'neb' ? -2.5 * Math.log10(1 - (1 - transit(b.t - o.tr.T0, o.tr)) / o.tr.k ** 2 * o.depth) : signal(o, d.b, b.t); else if (art === 'air') m = amp * 2 * (b.X - 1.2); else if (art === 'blend') m = amp * (b.fw / fm - 1) * 4; else if (art === 'jump') m = b.k === jk && b.t > good.find(q => q.k === jk).t + 0.06 ? amp * 2 : 0; Y[k] = m + e * r.n() + sys * noise1(ns, b.t * 11); E[k] = Math.hypot(e, sys); s2 += E[k] ** 2; }
    const md = median(Y); let q = 0; for (let k = 0; k < N; k++) { Y[k] -= md; q += Y[k] ** 2; } const rms = Math.sqrt(q / N), exp = Math.sqrt(s2 / N); let dip = 0; for (let a = 0; a < N; a++) { let s = 0, w = 0, n = 0; for (let k = a; k < N && good[k].k === good[a].k && good[k].t - good[a].t < 0.055; k++) { s += Y[k] / E[k] ** 2; w += 1 / E[k] ** 2; n++; } if (n >= 3) dip = Math.max(dip, s / w / Math.hypot(1 / Math.sqrt(w), sys * 0.9)); }
    res.stars.push({ i, id, x, y, V, bv, o, art, Y, E, rms, exp, ratio: rms / exp, dip, score: Math.max(rms / exp, dip / 4.2) }); }
  return res;
}
/* transits of a hidden system that the data really cover: list of epoch numbers */
export function dipsSeen(o, B) { const D = t14(o.tr), K = {}; for (const b of B) { const k = Math.round((b.t - o.T0) / o.P); if (Math.abs(b.t - o.T0 - k * o.P) < D * 0.42) K[k] = (K[k] || 0) + 1; } return Object.keys(K).filter(k => K[k] >= 2).map(Number); }
void mean;
