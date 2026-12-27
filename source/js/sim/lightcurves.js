// Physical light-curve shapes. All return relative flux or magnitudes as noted.
import { clamp, PI, TAU, mod, noise1, smooth, lerp } from '../core/util.js';
/* Transit of a dark disc across a quadratically limb-darkened star (small-planet form of Mandel & Agol 2002). z in stellar radii */
export function occult(k, z, u1 = 0.4, u2 = 0.2) {
  if (z >= 1 + k) return 1; let l; if (z <= 1 - k) l = k * k; else if (z <= k - 1) return 0; else { const k0 = Math.acos(clamp((k * k + z * z - 1) / (2 * k * z), -1, 1)), k1 = Math.acos(clamp((1 - k * k + z * z) / (2 * z), -1, 1)); l = (k0 * k * k + k1 - Math.sqrt(Math.max(0, (4 * z * z - (1 + z * z - k * k) ** 2) / 4))) / PI; }
  const zz = z <= 1 - k ? z : clamp((z - k + 1) / 2, 0, 0.995), mu = Math.sqrt(Math.max(0, 1 - zz * zz)), I = 1 - u1 * (1 - mu) - u2 * (1 - mu) ** 2, I0 = 1 - u1 / 3 - u2 / 6; return 1 - l * I / I0;
}
export const limb = T => T > 7000 ? [0.25, 0.3] : T > 5500 ? [0.38, 0.27] : T > 4300 ? [0.52, 0.18] : [0.35, 0.3];
/* orbital separation in stellar radii at time t from mid-transit [d] */
export const sepZ = (dt, P, aR, b) => { const ph = TAU * dt / P; if (Math.cos(ph) < 0) return 99; return Math.hypot(aR * Math.sin(ph), b * Math.cos(ph)); };
export const transit = (dt, p) => { dt = mod(dt + p.P / 2, p.P) - p.P / 2; return occult(p.k, sepZ(dt, p.P, p.aR, p.b), p.u1, p.u2); };
export const t14 = p => p.P / PI * Math.asin(clamp(Math.sqrt(Math.max(0, (1 + p.k) ** 2 - p.b ** 2)) / p.aR, 0, 1));
/* pulsators: magnitudes relative to mean, amplitude A, rise fraction r */
export function pulse(ph, A, r, bump = 0) { ph = mod(ph, 1); const s = 1 - r; let f; if (ph < r) { const x = ph / r; f = x * x * (3 - 2 * x); } else { const x = (ph - r) / s; f = Math.pow(1 - x, 1.35) * (1 - 0.25 * Math.sin(PI * x)) + bump * Math.exp(-(((x - 0.35) / 0.12) ** 2)) * 0.12; } return A * (0.45 - f); }
/* eclipsing binaries: flux. d1, d2 depths, w eclipse half width in phase, e ellipsoidal amplitude, flat total fraction */
export function eclipse(ph, d1, d2, w, e = 0, flat = 0.2) { ph = mod(ph + 0.5, 1) - 0.5; const one = (x, d) => { x = Math.abs(x) / w; if (x >= 1) return 0; return d * (1 - smooth(flat, 1, x)); }; return 1 - one(ph, d1) - one(Math.abs(ph) - 0.5, d2) - e * (0.5 + 0.5 * Math.cos(2 * TAU * ph)); }
export const spin = (ph, A, a = 0, b = 0) => A / 2 * (-Math.cos(2 * TAU * ph) + 0.22 * Math.cos(TAU * ph + a) + 0.16 * Math.cos(3 * TAU * ph + b)) / 1.05;
const tab = (X, Y, x) => { if (x <= X[0]) return Y[0] + (X[0] - x) * 1.2; for (let i = 1; i < X.length; i++) if (x <= X[i]) return lerp(Y[i - 1], Y[i], (x - X[i - 1]) / (X[i] - X[i - 1])); const n = X.length - 1; return Y[n] + (x - X[n]) * 0.014; };
const PH = [-17, -14, -10, -5, 0, 5, 10, 15, 20, 25, 30, 40, 60, 90];
const SNT = { Ia: { B: [5, 2.8, 1.1, 0.25, 0, 0.17, 0.58, 1.1, 1.72, 2.3, 2.65, 2.98, 3.32, 3.8], V: [5, 2.7, 1.1, 0.27, 0.03, 0.04, 0.24, 0.6, 0.95, 1.28, 1.62, 2.15, 2.75, 3.5], R: [5, 2.6, 1.05, 0.25, 0.04, 0.1, 0.36, 0.62, 0.72, 0.86, 1.12, 1.75, 2.45, 3.4] }, II: { B: [6, 5, 1.2, 0.2, 0, 0.2, 0.5, 0.8, 1.1, 1.4, 1.6, 1.9, 2.4, 3.6], V: [6, 5, 1.2, 0.2, 0, 0.03, 0.08, 0.12, 0.15, 0.18, 0.2, 0.25, 0.4, 2.1], R: [6, 5, 1.2, 0.2, 0, -0.02, -0.05, -0.05, -0.05, -0.04, -0.03, 0, 0.15, 1.7] }, Ibc: { B: [5, 3.2, 1.6, 0.4, 0, 0.35, 1.05, 1.75, 2.2, 2.45, 2.6, 2.8, 3.1, 3.6], V: [5, 3.1, 1.5, 0.35, 0, 0.18, 0.6, 1.1, 1.5, 1.8, 2, 2.3, 2.7, 3.3], R: [5, 3, 1.4, 0.35, 0, 0.1, 0.4, 0.8, 1.15, 1.45, 1.7, 2, 2.5, 3.1] } };
/* supernova magnitude above peak at rest-frame phase d after maximum; s = stretch */
export const snMag = (type, band, d, s = 1) => tab(PH, SNT[type][band] || SNT[type].V, d / s);
/* damped-random-walk-like continuum of an active nucleus, relative flux; lag in days delays and smooths the line response */
export function agn(seed, t, tau, amp) { return Math.exp(amp * (0.75 * noise1(seed, t / tau) + 0.5 * noise1(seed ^ 5, t / tau * 3.1) + 0.28 * noise1(seed ^ 9, t / tau * 9))); }
export function agnLine(seed, t, tau, amp, lag) { let s = 0, w = 0; for (let k = -3; k <= 3; k++) { const g = Math.exp(-k * k / 4); s += g * agn(seed, t - lag * (1 + k * 0.13), tau, amp); w += g; } return s / w; }
