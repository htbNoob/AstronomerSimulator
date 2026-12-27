// Discoveries that no list contains: reports, the archive of a new object, and what staff find by themselves.
import { RNG, hash } from '../core/util.js';
import { get, novaIn } from '../sim/catalog.js';
import { survey, dipsSeen, hostsOf } from '../sim/wild.js';
import { signal } from '../sim/observe.js';
import { magIn } from '../sim/optics.js';
import { rigOf, envOf } from '../sim/facilities.js';
import { t14 } from '../sim/lightcurves.js';
import { epochDepth } from './survey.js';
import { G, mail } from './state.js';
const cache = new Map();
export function fieldSurvey(d) { const k = G.s.seed + d.id + d.v.length + '|' + d.v.reduce((s, v) => s + v.n, 0); let r = cache.get(k); if (!r) { r = survey(d, rigOf(d.rig), envOf(d.rig, G.s.sites)); cache.set(k, r); if (cache.size > 5) cache.delete(cache.keys().next().value); } return r; }
export const known = id => G.s.found.some(f => f.id === id);
export const foundOf = k => G.s.found.filter(f => f.k === k).map(f => get(f.id)).filter(Boolean);
const KIND = { vc: 'var', toi: 'tr', sn: 'sn' };
/* a new object keeps the exposures in which it was found */
function register(o, S, prog, keep) { const s = G.s; s.found.unshift({ id: o.id, jd: s.jd, k: KIND[o.kind], at: S ? S.t.id : o.host }); if (S && prog) { const v = keep ? S.d.v.filter(keep) : S.d.v; if (v.length) s.data.push({ id: 'd' + s.nid++, pr: null, tgt: o.id, prog, b: S.d.b, rig: S.d.rig, v: v.map(x => ({ ...x })), new: true }); } const f = o.kind === 'toi' ? 'exo' : o.kind === 'sn' ? 'gal' : 'star'; s.fame[f] = +(s.fame[f] + (o.kind === 'sn' ? 0.5 : 0.15)).toFixed(2); return o; }
/* the player claims that a star of the field varies */
export function reportStar(S, q) {
  const s = G.s, o = q.o, key = S.t.id + '#' + q.id; if (o && known(o.id)) return { known: true, t: o }; if (o && q.score < 1.35) return { weak: true };
  if (!o) { s.judged[key] = q.art || 'ok'; s.fame.star = Math.max(0, +(s.fame.star - 0.05).toFixed(2)); return { wrong: q.art || 'ok' }; }
  if (o.kind === 'toi') { const K = dipsSeen(o, S.B); if (K.length < 2) { s.judged[key] = 'dip'; return { single: K.length, t: o }; } const D = t14(o.tr); register(o, S, 'transit', v => { const m = v.t + v.n * v.c / 172800, tc = o.T0 + Math.round((m - o.T0) / o.P) * o.P; return v.t < tc + D * 0.4 && v.t + v.n * v.c / 86400 > tc - D * 0.4; }); return { ok: true, t: o }; }
  register(o, S, 'variable'); return { ok: true, t: o };
}
/* galaxies of a data set that can be compared with the old survey plates; sn = new star in the last image, if bright enough */
export function plates(d) { const t = get(d.tgt), rig = rigOf(d.rig), v = d.v[d.v.length - 1]; return hostsOf(t, rig).map(g => { const sn = novaIn(g, v.t), lim = epochDepth(d, v).lim, m = sn ? magIn(sn.V + signal(sn, d.b, v.t), sn.bv, d.b) : 99; return { g, v, lim, sn: sn && m < lim ? sn : null, m, key: 'pl:' + g.id + '|' + Math.floor(v.t) }; }); }
export function reportNova(sn) { if (known(sn.id)) return { known: true, t: sn }; register(sn, null); return { ok: true, t: sn }; }
/* the group looks through a field: skilled people miss less and claim less nonsense */
export function autoField(d, sk = 0.7) { const S = fieldSurvey(d), r = RNG(hash(d.id + d.v.length + G.s.jd)); if (S.stars.length < 5) return { msg: 'Too few clear hours to compare the stars' }; const N = []; let half = 0; for (const q of S.stars) { if (!q.o || known(q.o.id) || q.score < 1.9 - 0.4 * sk) continue; if (r.u() > 0.35 + 0.65 * sk) continue; const a = reportStar(S, q); if (a.ok) N.push(a.t); else if (a.single) half++; } for (const x of G.s.data) if (x.id === d.id) x.new = false; if (!N.length) return { msg: half ? 'One star dimmed once. I would need to see it again to know the period' : 'Nothing unusual in this field so far' }; return { title: `Found ${N.map(t => t.name).join(', ')}`, found: N.length }; }
export function announce() { const s = G.s; if (s.flags.blind || s.stats.frames < 1) return; s.flags.blind = 1; mail('club', 'What is between your targets?', 'Dear colleague,\n\nyour camera records hundreds of stars in every frame, and you look at one of them. Most of the others have never been checked by anybody.\n\nPick any place on the sky map, or choose “Field monitoring”, and compare all stars in the frame. Some of them vary, a few are dimmed by a planet, and now and then a galaxy has one star too many. What you find that way is on no list, and nobody can publish it before you.\n\nThe astronomy club', { tab: 'plan' }); }
