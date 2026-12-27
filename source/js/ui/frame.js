// Simulated detector frames: what the camera shows while it is working.
import { RNG, hash, clamp, mix } from '../core/util.js';
import { splat, grey, zscale, starRGB } from '../sim/images.js';
import { fieldStars, sources, frameLimit } from '../sim/wild.js';
import { where } from '../sim/catalog.js';
import { BAND, zeroRate, magIn } from '../sim/optics.js';
import { signal } from '../sim/observe.js';
const cache = new Map();
/* noiseless count rates per display pixel; W x H covers the field of view (or a crop of it) */
export function scene(t, rig, b, fw, W = 360, H = 240, jd = 0, zoom = 1) {
  const k = [t.id, rig.name, b, W, zoom, Math.round(fw * 5), t.orb ? Math.floor(jd * 24) : t.kind === 'gal' || t.free ? Math.floor(jd / 2) : 0].join('|'); let s = cache.get(k); if (s) return s; const wd = clamp((rig.fov?.[0] || 0.1) / zoom, 0.004, 6), as = wd * 3600 / W, hd = wd * H / W, p = where(t, jd), z = zeroRate(rig, b), A = new Float32Array(W * H), B = BAND[b], ext = ['gal', 'cl', 'nc', 'dso', 'fld'].includes(t.kind);
  const st = fieldStars(t, p.ra, p.dec, wd, hd, frameLimit(wd), jd); if (ext && (t.kind !== 'fld' || t.free)) { const q = sources(t, W, H, as), L = q.L, ch = B.l < 480 ? 'B' : B.l < 600 ? 'G' : 'R'; for (let i = 0; i < A.length; i++) { const line = (b === 'Ha' ? L.Ha[i] : b === 'O3' ? L.O3[i] : b === 'S2' ? L.S2[i] : b === 'HO' ? L.Ha[i] + L.O3[i] : 0) * 11, c = L[ch][i] + (B.line ? 0 : (ch === 'R' ? L.Ha[i] + L.S2[i] : L.O3[i]) * 0.55); A[i] = (c + line) * z; } st.push(...q.stars); }
  splat(A, W, H, st, as, Math.max(1.5, fw / as), (m, bv) => z * Math.pow(10, -0.4 * magIn(m, bv, b)), { cut: z * 1e-9, spikes: rig.obs > 0 && rig.kind !== 'sct' && rig.kind !== 'rasa' ? z * 2e-5 : 0 }); s = { A, W, H, as, z, wd, hd, st, tgt: ext ? null : p.V, fw, jd }; cache.set(k, s); if (cache.size > 24) cache.delete(cache.keys().next().value); return s;
}
/* draw one exposure (or a stack of n) with sky, detector and photon noise */
export function expose(cv, S, rig, o) { const { W, H } = S, g = cv.getContext('2d'); if (cv.width !== W) { cv.width = W; cv.height = H; } const r = RNG(mix(o.seed || 1, o.k || 0)), n = o.n || 1, T = o.x * n, tr = Math.pow(10, -0.4 * (o.cl || 0)), px = (S.as / rig.scale) ** 2, sky = S.z * Math.pow(10, -0.4 * o.sky) * S.as * S.as * T, D = rig.dc * px * T, rn2 = rig.cam.rn ** 2 * Math.max(1, px) * n, A = new Float32Array(S.A.length), sg = Math.sqrt(sky + D + rn2); for (let i = 0; i < A.length; i++) { const s = S.A[i] * T * tr; A[i] = s + (s > sg * sg * 0.02 ? Math.sqrt(sky + D + rn2 + s) : sg) * r.n(); }
  if (S.tgt !== null && o.t) { const t = o.t, f = S.z * Math.pow(10, -0.4 * (magIn(S.tgt, t.bv ?? 0.6, o.b) + signal(t, o.b, o.jd))) * T * tr, s = Math.max(1.5, S.fw / S.as) / 2.355; for (let y = -7; y <= 7; y++) for (let x = -7; x <= 7; x++) A[(H / 2 + y) * W + W / 2 + x] += f / (6.283 * s * s) * Math.exp(-(x * x + y * y) / 2 / s / s); }
  if (n === 1 && !rig.space && r.u() < 0.02 * Math.min(4, S.wd * 3)) { let x = 0, y = r.u() * H; const a = (r.u() - 0.5) * 1.2, v = sg * r.range(4, 18); for (; x < W; x++) { const q = Math.round(y + a * x); if (q > 0 && q < H - 1) { A[q * W + x] += v; A[(q + 1) * W + x] += v * 0.5; } } } const cr = rig.space ? 10 : 1; for (let i = 0; i < cr * Math.min(3, T / 100); i++) { const x = r.int(W - 6), y = r.int(H - 4), l = 1 + r.int(5); for (let k = 0; k < l; k++) A[(y + (k >> 1)) * W + x + k] += sg * r.range(8, 40); }
  const [a, b] = zscale(A, 0.2, o.hi || 0.995); grey(g, A, W, H, a, Math.max(b, a + sg * 5), o.inv, o.tint); if (S.tgt !== null && o.mark) { g.strokeStyle = o.mark; g.lineWidth = 1.2; const c = [W / 2 + 0.5, H / 2 + 0.5]; g.beginPath(); g.moveTo(c[0] - 26, c[1]); g.lineTo(c[0] - 12, c[1]); g.moveTo(c[0], c[1] - 26); g.lineTo(c[0], c[1] - 12); g.stroke(); } return A; }
void starRGB;
