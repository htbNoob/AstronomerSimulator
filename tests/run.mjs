// Checks of the simulation without a browser: npm test
import { build } from 'esbuild';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const src = join(dirname(fileURLToPath(import.meta.url)), '..', 'source', 'js');
const code = `
globalThis.localStorage = { m: null, setItem(k, v) { this.m = v; }, getItem() { return this.m; } };
import * as As from './core/astro.js'; import * as Cat from './sim/catalog.js'; import { PRESETS, makeSite } from './sim/site.js'; import { FAC, facBy } from './sim/facilities.js';
import { G, start, save, load, saveText, loadText } from './game/state.js'; import * as O from './game/observing.js'; import * as K from './game/clock.js'; import * as R from './game/reduce.js'; import * as M from './game/measure.js'; import * as C from './game/career.js'; import * as V from './game/survey.js'; import * as P from './game/science.js';
let bad = 0; const ok = (n, c, x = '') => { if (!c) bad++; console.log((c ? 'ok    ' : 'FAIL  ') + n + (x !== '' ? '  (' + x + ')' : '')); };
const D = Math.PI / 180, ang = (a, b) => Math.acos(Math.sin(a.dec * D) * Math.sin(b.dec * D) + Math.cos(a.dec * D) * Math.cos(b.dec * D) * Math.cos((a.ra - b.ra) * D)) / D;
{ const t = As.jdOf(2027, 8, 2) + 10.11 / 24, s = ang(As.sun(t), As.moon(t)); ok('Sun and Moon meet at the eclipse of 2 August 2027', s < 0.6, s.toFixed(2) + '°'); }
{ const F = makeSite(PRESETS[0]), T = makeSite(PRESETS[3]); ok('Tenerife is darker and clearer than Frankfurt', T.sqm > F.sqm + 2 && T.see < F.see); }
start({ site: PRESETS[3], seed: 11, name: 'Test' }); const S = G.s;
ok('no planet of the catalogue is broken', Cat.listing('exo', S.jd).every(t => t.tr.k > 0 && t.tr.aR > 1 && isFinite(t.V)), Cat.listing('exo', S.jd).length);
Object.assign(S.sites[0].slots[0], { encl: 'shed', ota: 'cdk320', mount: 'gem45', cam: 'mono571', filt: 'bvri', acc: ['guide', 'focus', 'dewh'] }); S.sites[0].obs = S.people[1].id;
const key = '0:A', rig = O.rigAt(key), site = S.sites[0].site;
for (const e of FAC) for (const i of e.inst) { const L = C.facProgs(e, i.id); if (!L.length) ok('programmes for ' + e.name, false); }
{ const L = Cat.listing('exo', S.jd).filter(t => t.V < 11.5 && t.tr.k > 0.11 && O.nextTransits(t, site, S.jd, 40, 3).filter(x => x.full).length > 1).slice(0, 5); for (const t of L) O.addProg({ tgt: t.id, prog: 'transit', slot: key, bands: ['Rc'], x: O.suggest(rig, { site }, t, 'transit', 'Rc'), n: 1, cad: 'event', every: 1 }); for (let d = 0; d < 45; d++) K.day();
  let n = 0, g = 0; for (const t of L) for (const ev of R.events(t.id)) { const p = R.phot(ev.d, 1.4, ev.vi), f = R.fitEvent(ev, { ap: 1.4, use: M.goodComps ? M.goodComps(p) : [1, 1, 1, 1], cloud: 0.6, clip: 4, T: { X: 1 } }).f; if (f.err || f.cov.in < 8 || f.cov.out < 5) continue; n++; if (Math.abs(f.k - t.tr.k) < Math.max(0.012, 4 * f.ek)) g++; } ok('transit fits recover the known radius', n > 2 && g >= n * 0.75, g + ' of ' + n); }
{ const f = Cat.listing('fld', S.jd).filter(t => C.visMax(t, facBy.svy84.site) > 34)[0]; C.award({ fac: 'svy84', inst: 'cam', prog: 'movers', tgt: f.id, h: 8, by: 1 }, 8); for (let d = 0; d < 25 && !S.data.some(d => d.prog === 'movers'); d++) K.day(); const ds = S.data.find(d => d.prog === 'movers'), sn = V.surveyNights(ds)[0], c = V.candidates(sn), o = c.L.filter(x => x.cls === 'MBA' || x.cls === 'TNO')[0]; const m = V.register(o, ds.v[sn.I[0]].t); C.award({ fac: 'svy84', inst: 'cam', prog: 'astrom', tgt: m.t.id, h: 12, by: 1 }, 12); for (let d = 0; d < 30; d++) K.day(); ok('a new minor planet can be followed', m.nights.length >= 3 && m.state !== 'lost', m.cls + ', ' + m.nights.length + ' nights'); }
{ const norm = L => JSON.stringify(L, (k, v) => v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort()) : v), before = norm(S.data); save(); load(); ok('the saved campaign is identical', norm(G.s.data) === before, Math.round(localStorage.m.length / 1024) + ' kB'); const t = saveText(); loadText(t); ok('the saved file is identical', norm(G.s.data) === before); let e = false; try { loadText('{"a":1}'); } catch { e = true; } ok('a foreign file is refused', e); }
{ const Q = G.s; for (const k in Q.fame) Q.fame[k] = 60; const r = Q.results.length; for (const e of new Set(Q.data.filter(d => d.prog === 'transit').map(d => d.tgt))) M.auto(e, 'transit', 0.9); ok('staff turn data into results', Q.results.length > r); const L = Q.results.slice(0, 2).map(x => x.id), q = P.draft(L, 'joa', 1); C.assign(Q.people[0], { k: 'paper', id: q.id, need: q.need }); for (let d = 0; d < 40 && q.stage === 'draft'; d++) K.day(); P.submit(q); for (let d = 0; d < 120 && q.stage === 'review'; d++) K.day(); ok('a paper gets a decision', ['revision', 'accepted', 'published', 'rejected'].includes(q.stage), q.stage); }
globalThis.failed = bad;`;
const r = await build({ stdin: { contents: code, resolveDir: src, loader: 'js' }, bundle: true, write: false, format: 'esm', platform: 'node', target: 'es2022', loader: { '.bin': 'binary', '.webp': 'dataurl' }, logLevel: 'error' });
const dir = mkdtempSync(join(tmpdir(), 'darktime-')), f = join(dir, 't.mjs');
try { writeFileSync(f, r.outputFiles[0].text); await import(pathToFileURL(f)); } finally { rmSync(dir, { recursive: true, force: true }); }
if (globalThis.failed) { console.log(globalThis.failed + ' failed'); process.exit(1); }
