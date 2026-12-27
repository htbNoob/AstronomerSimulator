// Campaign state, saving, money, people and mail.
import { RNG, hash, mix, clamp } from '../core/util.js';
import { START, setSeed, SURVEY, DROPS } from '../sim/catalog.js';
import { makeSite, climate } from '../sim/site.js';
import { fmtDate, noonOf } from '../core/astro.js';
const KEY = 'darktime.save.v1';
export const G = { s: null };
const subs = new Set(); export const watch = f => (subs.add(f), () => subs.delete(f)); export const emit = why => { save(); for (const f of subs) f(why); };
export const FIELDS = { exo: 'Exoplanets', star: 'Stars and clusters', sol: 'Solar System', gal: 'Galaxies', cos: 'Cosmology', out: 'Outreach' };
export const PACKS = [{ id: 'modest', n: 'Modest', k: 28, d: 'A small institute. Every euro counts.' }, { id: 'standard', n: 'Standard', k: 60, d: 'A regular start-up package for a junior group.' }, { id: 'generous', n: 'Generous', k: 160, d: 'They really wanted you. Room for a dome and a serious camera.' }];
export const newSlot = (id, k) => ({ id, k, encl: null, ota: null, mount: null, cam: null, spec: null, filt: 'none', acc: [], ready: 0, wear: 0 });
export function newStation(site, home) { return { site, home, infra: [], obs: null, slots: [newSlot('A', 'main'), newSlot('B', 'main'), newSlot('P1', 'pad'), newSlot('P2', 'pad'), newSlot('P3', 'pad'), newSlot('P4', 'pad')], built: START }; }
const FIRST = ['Amara', 'Jonas', 'Mei', 'Lucía', 'Tariq', 'Freya', 'Ravi', 'Noemi', 'Kofi', 'Ingrid', 'Mateo', 'Aylin', 'Pavel', 'Sofia', 'Hiro', 'Zanele', 'Elias', 'Priya', 'Nils', 'Chiara', 'Omar', 'Hanna', 'Diego', 'Yuki', 'Leila', 'Bram', 'Anouk', 'Tomasz', 'Ifeoma', 'Lars'], LAST = ['Okafor', 'Lindqvist', 'Tanaka', 'Moreau', 'Rahman', 'Keller', 'Navarro', 'Petrova', 'Osei', 'Brandt', 'Rossi', 'Demir', 'Novák', 'Silva', 'Mori', 'Dlamini', 'Weiss', 'Iyer', 'Holm', 'Conti', 'Haddad', 'Vogel', 'Castro', 'Sato', 'Farahani', 'de Vries', 'Laurent', 'Zielinski', 'Eze', 'Berg'];
export const ROLES = { phd: { n: 'Doctoral student', pay: 54, yrs: 3.5, sk: [0.25, 0.6] }, postdoc: { n: 'Postdoc', pay: 81, yrs: 2.5, sk: [0.55, 0.92] }, eng: { n: 'Instrument engineer', pay: 76, yrs: 6, sk: [0.3, 0.6] }, assist: { n: 'Student assistant', pay: 9, yrs: 1.5, sk: [0.12, 0.35] } };
export function person(r, role, jd) { const R = ROLES[role], q = () => +r.range(...R.sk).toFixed(2); const p = { id: r.int(1e9), name: r.pick(FIRST) + ' ' + r.pick(LAST), role, obs: q(), ana: q(), wri: q(), eng: role === 'eng' ? +r.range(0.7, 0.98).toFixed(2) : +(q() * 0.7).toFixed(2), mor: 0.75, from: jd, until: jd + R.yrs * 365.25, pay: R.pay, task: null, look: r.int(1e6) }; const t = r.pick(['obs', 'ana', 'wri']); p[t] = +clamp(p[t] + 0.15).toFixed(2); return p; }
export function fresh(o) {
  const seed = o.seed ?? (Math.random() * 1e9) | 0, r = RNG(mix(seed, 5)), pk = PACKS.find(p => p.id === (o.pack || 'standard')); setSeed(seed); const site = makeSite(o.site), big = clamp((21.9 - site.sqm) / 3.8);
  const s = { v: 1, seed, name: o.name || 'Lead scientist', group: o.group || 'Dark Time Group', jd: noonOf(Math.ceil(START + site.lon / 360), site.lon) , funds: pk.k, pack: pk.id, base: +(16 + 16 * big).toFixed(0), sandbox: !!o.sandbox, ledger: [], sites: [newStation(site, true)], people: [], cand: [], data: [], progs: [], manual: {}, meas: {}, results: [], papers: [], props: [], allocs: [], grants: [], apps: [], mail: [], book: [], claimed: {}, minor: [], drops: [], found: [], judged: {}, fld: {}, fame: { exo: 0, star: 0, sol: 0, gal: 0, cos: 0, out: 0 }, stage: 0, stageAt: START, won: {}, quest: null, stats: { nights: 0, clear: 0, frames: 0, hours: 0, lost: 0 }, pics: [], teach: 0, wt: {}, tut: 0, nid: 1, energy: 0.9, flags: {}, over: null };
  s.people.push({ id: 1, name: s.name, role: 'pi', obs: 0.75, ana: 0.8, wri: 0.75, eng: 0.5, mor: 0.8, from: START, until: START + 6 * 365.25, pay: 0, task: null, look: 0 }); const ph = person(r, 'phd', START); ph.paid = 'uni'; ph.pay = 0; s.people.push(ph);
  if (o.sandbox) { s.funds = 12000; s.fame = { exo: 60, star: 60, sol: 60, gal: 60, cos: 60, out: 20 }; s.stage = 2; }
  s.ledger.push({ jd: START, t: 'Start-up package', a: s.funds }); return s;
}
export function restore(s) { G.s = s; setSeed(s.seed); SURVEY.clear(); DROPS.clear(); for (const m of s.minor) SURVEY.set(m.k, m.t); for (const d of s.drops) DROPS.set(String(d.k), d.t); }
export function start(o) { restore(fresh(o)); mail('dean', 'Welcome', `Dear ${G.s.name},\n\nwelcome to the faculty. Your contract as junior group leader runs for six years. After three years a committee will look at your progress, and after six it decides on tenure. It counts papers, citations, grants and teaching, in about that order.\n\nYour start-up money is in the account and ${G.s.people[1].name} is joining as your first doctoral student. The old observing terrace is yours: buy a telescope, a mount and a camera, and get some data.\n\nClear skies,\nthe Dean`); emit('load'); }
/* a visit is a handful of numbers; written as compact text, thirty years of nights fit into the browser's storage */
const packV = v => { let t = 0; return v.map(q => { const k = Math.round(q.t * 1e6), a = [(k - t).toString(36), q.n, q.x, q.c, ...(q.d ? [q.d] : [])].join(); t = k; return a; }).join(';'); };
const openV = w => { let t = 0; return w ? w.split(';').map(q => { const [a, n, x, c, d] = q.split(','); t += parseInt(a, 36); return { t: t / 1e6, n: +n, x: +x, c: +c, ...(d ? { d: +d } : {}) }; }) : []; };
const packed = s => { const R = [], K = new Map(), ref = r => { const k = JSON.stringify(r); if (!K.has(k)) { K.set(k, R.length); R.push(r); } return K.get(k); }; return JSON.stringify({ ...s, data: s.data.map(({ v, rig, ...d }) => ({ ...d, r: ref(rig), w: packV(v) })), rigs: R }); };
const opened = s => { if (s.rigs) { s.data = s.data.map(({ w, r, ...d }) => ({ ...d, rig: structuredClone(s.rigs[r]), v: openV(w) })); delete s.rigs; } return s; };
export function save() { try { localStorage.setItem(KEY, packed(G.s)); G.full = false; return true; } catch { G.full = true; return false; } }
const upgrade = s => { const d = fresh({ site: s.sites[0].site, seed: s.seed }); for (const k in d) if (s[k] === undefined) s[k] = d[k]; return s; };
export const peek = () => { try { const s = JSON.parse(localStorage.getItem(KEY)); return s && s.v === 1 ? s : null; } catch { return null; } };
export function load() { const s = peek(); if (!s) return false; restore(upgrade(opened(s))); emit('load'); return true; }
export const saveText = () => JSON.stringify({ game: 'Dark Time', saved: fmtDate(G.s.jd), state: JSON.parse(packed(G.s)) });
export function loadText(t) { const o = JSON.parse(String(t).replace(/[<>]/g, '')), s = o.state || o; if (!s || s.v !== 1 || !Array.isArray(s.sites) || !Array.isArray(s.people) || typeof s.funds !== 'number') throw new Error('bad file'); restore(upgrade(opened(s))); emit('load'); }
export const fileName = () => `dark time ${G.s.group.replace(/[^\p{L}\p{N} _-]/gu, '').trim() || 'campaign'} ${fmtDate(G.s.jd)}.json`;
/* ---------- money, in thousand euro ---------- */
export const money = k => { const a = Math.abs(k), s = k < 0 ? '−' : ''; return a >= 1000 ? `${s}${(a / 1000).toFixed(2)} M€` : a >= 100 ? `${s}${Math.round(a)} k€` : a >= 10 ? `${s}${a.toFixed(1)} k€` : `${s}${Math.round(a * 1000).toLocaleString('en-US')} €`; };
export function pay(a, t) { const s = G.s; s.funds = Math.round((s.funds + a) * 1000) / 1000; s.ledger.unshift({ jd: s.jd, t, a: Math.round(a * 1000) / 1000 }); if (s.ledger.length > 200) s.ledger.length = 200; }
/* ---------- mail ---------- */
export const SENDERS = { dean: 'Dean’s office', survey: 'Planet survey alert', ztf: 'Transient register', mpc: 'Minor body centre', journal: 'Editorial office', tac: 'Time allocation committee', grant: 'Funding agency', group: 'Your group', site: 'Observatory', press: 'Press office', coll: 'Colleague', conf: 'Conference office', sun: 'Space weather service', club: 'Astronomy club' };
export function mail(from, subj, body, o = {}) { const s = G.s, m = { id: s.nid++, jd: s.jd, from, subj, body, read: false, ...o }; s.mail.unshift(m); if (s.mail.length > 90) s.mail = s.mail.filter((x, i) => i < 70 || x.act && !x.done); return m; }
export const unread = () => G.s.mail.filter(m => !m.read).length;
/* ---------- reputation ---------- */
export const fame = () => Object.values(G.s.fame).reduce((a, b) => a + b, 0);
export const hIndex = () => { const c = G.s.papers.filter(p => p.stage === 'published').map(p => p.cites).sort((a, b) => b - a); let h = 0; while (h < c.length && c[h] >= h + 1) h++; return h; };
export const cites = () => Math.round(G.s.papers.reduce((a, p) => a + (p.cites || 0), 0));
export const STAGES = ['Junior group leader', 'Professor', 'Institute director'];
export const staff = role => G.s.people.filter(p => p.role === role);
export const who = id => G.s.people.find(p => p.id === id);
export const rngOf = tag => RNG(mix(mix(G.s.seed, hash(tag)), Math.floor(G.s.jd * 4)));
void climate;
