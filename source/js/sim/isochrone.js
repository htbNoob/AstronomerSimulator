// Schematic isochrones: empirical main sequence, turn-off from stellar lifetimes, giant branch and clump.
import { clamp, lerp } from '../core/util.js';
const M = [0.2, 0.35, 0.5, 0.65, 0.8, 0.9, 1, 1.15, 1.3, 1.5, 1.8, 2.1, 2.6, 3.3, 4.5, 6, 9, 14, 20], V = [14.5, 11.3, 9.1, 7.4, 6.05, 5.4, 4.78, 4.05, 3.45, 2.85, 2.1, 1.5, 0.85, 0.1, -0.7, -1.35, -2.3, -3.4, -4.3], C = [1.75, 1.5, 1.42, 1.2, 0.9, 0.76, 0.65, 0.55, 0.45, 0.34, 0.2, 0.09, 0, -0.08, -0.14, -0.17, -0.21, -0.25, -0.28];
const ip = (X, Y, x) => { if (x <= X[0]) return Y[0]; for (let i = 1; i < X.length; i++) if (x <= X[i]) return lerp(Y[i - 1], Y[i], (x - X[i - 1]) / (X[i] - X[i - 1])); return Y[Y.length - 1]; };
const life = m => 10.2 * Math.pow(m, m < 1.2 ? -3.1 : m < 5 ? -2.75 : -2.35) * (m >= 5 ? Math.pow(5, -0.4) : 1) * (m >= 1.2 ? Math.pow(1.2, -0.35) : 1); // Gyr
export function isochrone(la, fe = 0) {
  const t = Math.pow(10, la - 9) * (1 + 0.12 * Math.min(0, fe) * -1), P = []; let lo = 0.2, hi = 20; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (life(m) > t) lo = m; else hi = m; } const mt = lo;
  for (let i = 0; i <= 70; i++) { const m = 0.22 * Math.pow(mt / 0.22, i / 70), x = Math.pow(t / life(m), 1); P.push([ip(M, C, m) + 0.1 * fe + 0.07 * Math.pow(x, 4) * (mt < 1.4 ? 0.6 : 1), ip(M, V, m) - 0.95 * x * x - 0.25 * fe * (fe < 0 ? 0.6 : 1) * 1, 0, m]); }
  const T = P[P.length - 1], old = clamp((la - 8.7) / 0.6), rb = 0.97 + 0.17 * fe * (fe < 0 ? 0.6 : 1), gb = Math.min(T[1] + lerp(-0.7, 0.45, old), 3.6); // subgiant branch, then red giants
  if (la > 8.75) { for (let i = 1; i <= 14; i++) { const f = i / 14; P.push([lerp(T[0], rb - 0.12, f), T[1] + (gb - T[1]) * Math.pow(f, 1.6) - 0.35 * Math.sin(f * Math.PI) * old, 1, mt]); } for (let i = 1; i <= 26; i++) { const f = i / 26; P.push([rb - 0.12 + 0.12 * f + (0.62 + 0.16 * fe * (fe < -0.5 ? 0.55 : 1)) * Math.pow(f, 2.1), lerp(gb, -2.1 - 0.35 * Math.min(0, fe), f), 2, mt]); } }
  else for (let i = 1; i <= 6; i++) P.push([lerp(T[0], 1.05 + (8.7 - la) * 0.25, i / 6) , T[1] - 0.5 * i / 6, 1, mt]);
  return { pts: P, mt, to: T, clump: la > 8.6 && la < 9.95 ? [1.03 + 0.18 * fe, 0.8 - 0.25 * fe] : null, hb: la >= 9.95 ? { v: 0.6 + 0.2 * (fe + 1.5), b0: fe > -1 ? 0.7 : -0.05, b1: fe > -1 ? 0.85 : 0.65 } : null };
}
/* draw stars from the cluster: list of [B-V, V] without noise */
export function clusterStars(c, r, lim) {
  const I = isochrone(c.age, c.fe), dm = 5 * Math.log10(c.d) - 5 + 3.1 * c.E, L = [], n = c.n; const ms = I.pts.filter(p => p[2] === 0), gi = I.pts.filter(p => p[2] > 0);
  for (let i = 0; i < n; i++) { const u = r.u(), m = 0.3 * Math.pow(1 - u * (1 - Math.pow(I.mt / 0.3, -1.1)), -1 / 1.1); let k = 1; while (k < ms.length - 1 && ms[k][3] < m) k++; const a = ms[k - 1], b = ms[k], f = clamp((m - a[3]) / (b[3] - a[3])); let c1 = lerp(a[0], b[0], f), v = lerp(a[1], b[1], f); if (r.u() < 0.3) v -= 0.75 * r.u(); L.push([c1, v]); }
  const ng = Math.round(n * (c.age > 9.95 ? 0.14 : c.age > 8.75 ? 0.055 : 0.006)); for (let i = 0; i < ng && gi.length; i++) { const x = Math.pow(r.u(), 1.35), p = gi[Math.min(gi.length - 1, Math.floor(x * gi.length))]; L.push([p[0] + r.n() * 0.012, p[1] + r.n() * 0.04]); }
  if (I.clump) for (let i = 0; i < n * 0.03; i++) L.push([I.clump[0] + r.n() * 0.02, I.clump[1] + r.n() * 0.1]); if (I.hb) for (let i = 0; i < n * 0.05; i++) { const b = r.range(I.hb.b0, I.hb.b1); L.push([b, I.hb.v + (b < 0.15 ? (0.15 - b) * 5 : 0) + r.n() * 0.05]); }
  return L.map(p => [p[0] + c.E, p[1] + dm]).filter(p => p[1] < lim);
}
