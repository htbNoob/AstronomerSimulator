// Numbers: random generators, smooth noise, statistics, small linear algebra.
export const PI = Math.PI, TAU = 2 * PI, D2R = PI / 180, R2D = 180 / PI;
export const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const mod = (a, n) => ((a % n) + n) % n;
export const sum = a => { let s = 0; for (const x of a) s += x; return s; };
export const mean = a => a.length ? sum(a) / a.length : NaN;
export const std = a => { const m = mean(a); let s = 0; for (const x of a) s += (x - m) ** 2; return Math.sqrt(s / Math.max(1, a.length - 1)); };
export const quantile = (a, q) => { const b = Float64Array.from(a).sort(), i = q * (b.length - 1), k = Math.floor(i); return b.length ? b[k] + (b[Math.min(k + 1, b.length - 1)] - b[k]) * (i - k) : NaN; };
export const median = a => quantile(a, 0.5);
// robust scatter from the median absolute deviation
export const mad = a => { const m = median(a); return 1.4826 * median(Array.from(a, x => Math.abs(x - m))); };

export function hash(s) { s = String(s); let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13; h = Math.imul(h, 3266489909); return (h ^ (h >>> 16)) >>> 0; }
export const mix = (a, b) => { let h = (a ^ Math.imul(b | 0, 2654435761)) >>> 0; h ^= h >>> 16; h = Math.imul(h, 2246822507); h ^= h >>> 13; h = Math.imul(h, 3266489909); return (h ^ (h >>> 16)) >>> 0; };
export function RNG(seed) {
  let a = seed >>> 0, sp = null;
  const u = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const n = () => { if (sp !== null) { const v = sp; sp = null; return v; } let x, y, r; do { x = 2 * u() - 1; y = 2 * u() - 1; r = x * x + y * y; } while (r >= 1 || r === 0); const f = Math.sqrt(-2 * Math.log(r) / r); sp = y * f; return x * f; };
  const pois = l => { if (l <= 0) return 0; if (l > 40) return Math.max(0, Math.round(l + Math.sqrt(l) * n())); const L = Math.exp(-l); let k = 0, p = 1; do { k++; p *= u(); } while (p > L); return k - 1; };
  return { u, n, pois, int: k => Math.floor(u() * k), pick: L => L[Math.floor(u() * L.length)], range: (x, y) => x + (y - x) * u(), log: (x, y) => x * Math.pow(y / x, u()), chance: p => u() < p, get state() { return a; } };
}
const g1 = (seed, i) => { // one Gaussian deviate per lattice point
  const h = mix(seed, i), k = mix(h, 77); const a = (h + 0.5) / 4294967296, b = (k + 0.5) / 4294967296; return Math.sqrt(-2 * Math.log(a)) * Math.cos(TAU * b);
};
// smooth stationary Gaussian noise with unit variance and correlation length 1
export function noise1(seed, x) { const i = Math.floor(x), f = x - i; let s = 0, w = 0; for (let k = -1; k <= 2; k++) { const d = f - k, c = Math.exp(-d * d * 1.6); s += c * g1(seed, i + k); w += c * c; } return s / Math.sqrt(w); }
// standard normal distribution: cumulative and quantile
export const ncdf = x => { const t = 1 / (1 + 0.2316419 * Math.abs(x)), d = 0.3989423 * Math.exp(-x * x / 2), p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return x > 0 ? 1 - p : p; };
export function nquant(p) { p = clamp(p, 1e-6, 1 - 1e-6); const a = [-39.6968302866538, 220.946098424521, -275.928510446969, 138.357751867269, -30.6647980661472, 2.50662827745924], b = [-54.4760987982241, 161.585836858041, -155.698979859887, 66.8013118877197, -13.2806815528857], c = [-0.00778489400243029, -0.322396458041136, -2.40075827716184, -2.54973253934373, 4.37466414146497, 2.93816398269878], d = [0.00778469570904146, 0.32246712907004, 2.445134137143, 3.75440866190742]; if (p < 0.02425) { const q = Math.sqrt(-2 * Math.log(p)); return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); } if (p > 0.97575) return -nquant(1 - p); const q = p - 0.5, r = q * q; return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1); }

/* weighted linear least squares: rows = basis values, returns coefficients, covariance and chi2 */
export function lsq(X, y, w) {
  const m = X.length, n = y.length, A = Array.from({ length: m }, () => new Float64Array(m + m)), b = new Float64Array(m);
  for (let i = 0; i < m; i++) { for (let j = i; j < m; j++) { let s = 0; for (let k = 0; k < n; k++) s += X[i][k] * X[j][k] * (w ? w[k] : 1); A[i][j] = A[j][i] = s; } let s = 0; for (let k = 0; k < n; k++) s += X[i][k] * y[k] * (w ? w[k] : 1); b[i] = s; A[i][m + i] = 1; }
  for (let i = 0; i < m; i++) { let p = i; for (let r = i + 1; r < m; r++) if (Math.abs(A[r][i]) > Math.abs(A[p][i])) p = r; if (Math.abs(A[p][i]) < 1e-300) return null; if (p !== i) { [A[p], A[i]] = [A[i], A[p]]; const t = b[p]; b[p] = b[i]; b[i] = t; } const d = A[i][i]; for (let c = 0; c < 2 * m; c++) A[i][c] /= d; b[i] /= d; for (let r = 0; r < m; r++) if (r !== i) { const f = A[r][i]; if (f) { for (let c = 0; c < 2 * m; c++) A[r][c] -= f * A[i][c]; b[r] -= f * b[i]; } } }
  let chi2 = 0; for (let k = 0; k < n; k++) { let f = 0; for (let i = 0; i < m; i++) f += b[i] * X[i][k]; chi2 += (w ? w[k] : 1) * (y[k] - f) ** 2; }
  return { c: Array.from(b), cov: A.map(r => Array.from(r.slice(m))), chi2, dof: n - m };
}
/* Nelder-Mead simplex */
export function simplex(f, x0, step, o = {}) {
  const n = x0.length, S = [[...x0]]; for (let i = 0; i < n; i++) { const p = [...x0]; p[i] += step[i]; S.push(p); } const F = S.map(f); const N = o.iter || 220 * n;
  for (let it = 0; it < N; it++) { const I = F.map((_, i) => i).sort((a, b) => F[a] - F[b]), lo = I[0], hi = I[n], nh = I[n - 1]; if (Math.abs(F[hi] - F[lo]) < (o.tol || 1e-7) * (Math.abs(F[hi]) + Math.abs(F[lo]) + 1e-12)) break; const c = new Array(n).fill(0); for (let i = 0; i <= n; i++) if (i !== hi) for (let j = 0; j < n; j++) c[j] += S[i][j] / n; const at = t => c.map((v, j) => v + t * (S[hi][j] - v)); let p = at(-1), fp = f(p); if (fp < F[lo]) { const q = at(-2), fq = f(q); if (fq < fp) { p = q; fp = fq; } S[hi] = p; F[hi] = fp; } else if (fp < F[nh]) { S[hi] = p; F[hi] = fp; } else { p = at(fp < F[hi] ? -0.5 : 0.5); fp = f(p); if (fp < Math.min(F[hi], Infinity)) { S[hi] = p; F[hi] = fp; } else for (let i = 0; i <= n; i++) if (i !== lo) { S[i] = S[i].map((v, j) => (v + S[lo][j]) / 2); F[i] = f(S[i]); } } }
  let b = 0; for (let i = 1; i <= n; i++) if (F[i] < F[b]) b = i; return { x: S[b], f: F[b] };
}
/* 1-sigma errors from the curvature of chi2 at the minimum */
export function curveErr(chi, x, h) { const n = x.length, H = Array.from({ length: n }, () => new Float64Array(n)), f0 = chi(x); const at = (i, a, j, b) => { const p = [...x]; p[i] += a; if (j >= 0) p[j] += b; return chi(p); }; for (let i = 0; i < n; i++) { H[i][i] = (at(i, h[i], -1) + at(i, -h[i], -1) - 2 * f0) / (h[i] * h[i]) / 2; for (let j = 0; j < i; j++) H[i][j] = H[j][i] = (at(i, h[i], j, h[j]) - at(i, h[i], j, -h[j]) - at(i, -h[i], j, h[j]) + at(i, -h[i], j, -h[j])) / (4 * h[i] * h[j]) / 2; } const e = Array.from({ length: n }, (_, i) => { const u = new Array(n).fill(0); u[i] = 1; const r = lsq(H.map(r => Array.from(r)), u); return r ? Math.sqrt(Math.abs(r.c[i])) : NaN; }); return e; }
