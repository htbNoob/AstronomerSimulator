// Shared 3D building blocks: materials, procedural textures, primitive shapes that merge into few draw calls.
import * as THREE from '../../vendor/three.module.min.js';
import { mergeGeometries } from '../../vendor/a/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from '../../vendor/a/geometries/RoundedBoxGeometry.js';
import { RNG } from '../core/util.js';
import { perlin, fbm } from '../sim/images.js';
export { THREE, mergeGeometries };
export const V3 = THREE.Vector3;
const cv = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); return c; };
const tex = (c, rep, srgb = true) => { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; if (rep) t.repeat.set(rep, rep); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const noiseTex = (n, f, k, base, amp) => cv(n, n, g => { const im = g.createImageData(n, n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = x / n, v = y / n; // tileable by blending
  const w = (a, b) => fbm(a * f + 7, b * f + 3, 5), t = (1 - u) * (1 - v) * w(u, v) + u * (1 - v) * w(u - 1, v) + (1 - u) * v * w(u, v - 1) + u * v * w(u - 1, v - 1); const q = t * amp * 1.5, i = (y * n + x) * 4; for (let c = 0; c < 3; c++) im.data[i + c] = Math.max(0, Math.min(255, base[c] * (1 + q))); im.data[i + 3] = 255; } g.putImageData(im, 0, 0); void k; });
let M = null;
/* material library; every material is shared, so tinting always goes through clones */
export function mats() {
  if (M) return M; const S = (color, rough, metal, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...o });
  const conc = tex(noiseTex(256, 7, 0, [200, 198, 192], 0.35)), grass = tex(noiseTex(256, 26, 0, [205, 210, 200], 0.9)), rock = tex(noiseTex(256, 12, 0, [205, 200, 195], 0.75)); const brush = tex(cv(256, 256, (g, w, h) => { g.fillStyle = '#c9c9c9'; g.fillRect(0, 0, w, h); const r = RNG(3); for (let i = 0; i < 1500; i++) { g.fillStyle = `rgba(${r.u() < 0.5 ? '255,255,255' : '90,90,90'},${r.u() * 0.12})`; g.fillRect(0, r.u() * h, w, 1); } })), wood = tex(cv(256, 256, (g, w, h) => { const r = RNG(9); for (let i = 0; i < 8; i++) { const l = 118 + r.u() * 30; g.fillStyle = `rgb(${l},${l * 0.78},${l * 0.58})`; g.fillRect(0, i * 32, w, 31); for (let k = 0; k < 26; k++) { g.fillStyle = `rgba(50,30,18,${r.u() * 0.16})`; g.fillRect(r.u() * w, i * 32 + r.u() * 30, 30 + r.u() * 120, 1); } g.fillStyle = 'rgba(20,12,8,.7)'; g.fillRect(0, i * 32 + 31, w, 1); } }));
  M = { tex: { conc, grass, rock, brush, wood }, white: S(0xf1f0ec, 0.42, 0.05), dome: S(0xe9eaea, 0.35, 0.12), wall: S(0xe4e1d9, 0.85, 0, { bumpMap: conc, bumpScale: 0.6 }), conc: S(0xb7b4ad, 0.95, 0, { map: conc }), dark: S(0x24262b, 0.5, 0.35), black: S(0x101114, 0.62, 0.15), steel: S(0xaeb3b8, 0.32, 0.9, { map: brush }), alu: S(0xd4d7da, 0.3, 0.85), carbon: S(0x1b1d20, 0.38, 0.45), blue: S(0x2f4a78, 0.4, 0.3), teal: S(0x2c6e73, 0.42, 0.3), red: S(0xb3352b, 0.4, 0.25), rust: S(0x9c5a35, 0.7, 0.3), wood: S(0xb99a78, 0.8, 0, { map: wood }), rubber: S(0x17181a, 0.9, 0), glass: new THREE.MeshPhysicalMaterial({ color: 0x9fb8c8, roughness: 0.05, metalness: 0, transparent: true, opacity: 0.28, clearcoat: 1 }), mirror: S(0xf4f7fa, 0.04, 1), gold: S(0xf2c14a, 0.12, 1), lens: S(0x1b2e4a, 0.05, 0.7), brass: S(0xb98f45, 0.3, 0.85), foil: S(0xb9bcc4, 0.22, 0.95), orange: S(0xd8772b, 0.5, 0.2), roof: S(0x565b62, 0.7, 0.25), panel: S(0x15233f, 0.25, 0.4) };
  const E = (c, k = 1) => { const m = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: c, emissiveIntensity: k, roughness: 1 }); return m; }; M.win = E(0xffc987, 1.2); M.winR = E(0xff3a20, 0.9); M.led = E(0x36ff7c, 2); M.ledR = E(0xff2b1c, 2.4); M.ledB = E(0x5aa0ff, 2); M.lamp = E(0xff4a2c, 1.5); for (const k in M) if (M[k].isMaterial) M[k].userData.n = k; return M;
}
/* collects primitives per material and merges them at the end */
export class Kit {
  constructor() { this.p = new Map(); this.m = new THREE.Matrix4(); this.st = []; }
  push(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) { this.st.push(this.m.clone()); this.m.multiply(new THREE.Matrix4().compose(new V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new V3(s, s, s))); return this; }
  pop() { this.m = this.st.pop(); return this; }
  geo(mat, g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) { g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); const q = new THREE.Matrix4().compose(new V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new V3(1, 1, 1)); g.applyMatrix4(q); g.applyMatrix4(this.m); (this.p.get(mat) || this.p.set(mat, []).get(mat)).push(g); return this; }
  box(mat, w, h, d, x, y, z, rx, ry, rz) { return this.geo(mat, new THREE.BoxGeometry(w, h, d), x, y, z, rx, ry, rz); }
  rbox(mat, w, h, d, r, x, y, z, rx, ry, rz) { return this.geo(mat, new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01)), x, y, z, rx, ry, rz); }
  /* cylinder along y; use rx = PI/2 for z */
  cyl(mat, r0, r1, h, x, y, z, rx, ry, rz, n = 28, open = false) { return this.geo(mat, new THREE.CylinderGeometry(r0, r1, h, n, 1, open), x, y, z, rx, ry, rz); }
  ring(mat, R, r, x, y, z, rx, ry, rz, n = 40) { return this.geo(mat, new THREE.TorusGeometry(R, r, 10, n), x, y, z, rx, ry, rz); }
  sph(mat, r, x, y, z, n = 24) { return this.geo(mat, new THREE.SphereGeometry(r, n, n * 0.6 | 0), x, y, z); }
  tube(mat, r0, r1, len, x, y, z, th = 0.006, n = 40) { const P = [[r0 - th, 0], [r0, 0], [r1, len], [r1 - th, len], [r0 - th, 0]].map(p => new THREE.Vector2(...p)); return this.geo(mat, new THREE.LatheGeometry(P, n), x, y, z, Math.PI / 2); } // open tube along +z
  bar(mat, a, b, r = 0.01, n = 10) { const A = new V3(...a), B = new V3(...b), d = B.clone().sub(A), L = d.length(), g = new THREE.CylinderGeometry(r, r, L, n); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), d.normalize())); g.translate(...A.add(B).multiplyScalar(0.5).toArray()); return this.geo(mat, g); }
  wire(mat, pts, r = 0.006) { return this.geo(mat, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new V3(...p))), pts.length * 8, r, 6)); }
  build(o = {}) { const G = new THREE.Group(); for (const [m, L] of this.p) { const g = mergeGeometries(L, false), q = new THREE.Mesh(g, typeof m === 'string' ? mats()[m] : m); q.castShadow = o.cast !== false; q.receiveShadow = true; G.add(q); L.forEach(x => x.dispose()); } return G; }
}
export const dispose = o => o.traverse(x => { if (x.geometry) x.geometry.dispose(); });
export const pn = perlin;
