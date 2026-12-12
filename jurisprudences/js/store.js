import { DECISIONS } from "../data/index.js";
import { dayOf, newItem, review, stateOf, recall } from "./srs.js";

const KEY = "cent-arrets.v1";
export const FACETS = { n: "Nom", y: "Année", p: "Portée" };
export const PACES = {
  2: { label: "Léger", min: 6 },
  3: { label: "Régulier", min: 10 },
  5: { label: "Soutenu", min: 15 },
};

const blank = () => ({
  v: 1,
  dev: Math.random().toString(36).slice(2, 8),
  set: { track: "com", pace: 3, ready: false, hint: true, m: 0 },
  f: {},      // décision -> { i: jour de découverte, n, y, p }
  log: {},    // jour -> appareil -> [réponses, justes, ms]
  notes: {},  // décision -> [texte, ms]
  games: {},  // jeu -> [meilleur score, ms]
});

const isObj = (o) => o && typeof o === "object" && !Array.isArray(o);

function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (isObj(s) && s.v === 1) { const b = blank(); return { ...b, ...s, set: { ...b.set, ...s.set } }; }
  } catch { /* stockage illisible : on repart de zéro */ }
  return blank();
}

export const S = load();
export let storageOk = true;

export function save() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); storageOk = true; } catch { storageOk = false; }
}

// Un autre onglet a pu écrire entre-temps : on fusionne au lieu d'écraser.
window.addEventListener("storage", (e) => {
  if (e.key !== KEY || !e.newValue) return;
  try { mergeIn(JSON.parse(e.newValue)); } catch { /* ignoré */ }
});

export const eligible = () => (S.set.track === "off" ? DECISIONS.filter((d) => !d.c) : DECISIONS);

export function setting(key, value) {
  S.set[key] = value;
  S.set.m = Date.now();
  save();
}

export function introduce(id) {
  if (S.f[id]) return;
  const now = Date.now();
  S.f[id] = { i: dayOf(now), n: newItem(now), y: newItem(now), p: newItem(now) };
  save();
}

export function grade(id, facet, g) {
  if (!S.f[id]) introduce(id);
  S.f[id][facet] = review(S.f[id][facet], g);
  save();
}

export function logAnswer(ok, ms) {
  const day = (S.log[dayOf()] ||= {});
  const row = (day[S.dev] ||= [0, 0, 0]);
  row[0] += 1;
  row[1] += ok ? 1 : 0;
  row[2] += Math.min(ms, 90000);
  save();
}

export function dayTotals(day) {
  const t = [0, 0, 0];
  for (const row of Object.values(S.log[day] || {})) row.forEach((v, i) => { t[i] += v; });
  return t;
}

export function streak() {
  let day = dayOf();
  if (!dayTotals(day)[0]) day -= 1; // la journée n'est pas finie
  let n = 0;
  while (dayTotals(day)[0]) { n += 1; day -= 1; }
  return n;
}

// Éléments à revoir, du plus près de l'oubli au plus sûr
export function dueItems(today = dayOf(), pool = eligible()) {
  const out = [];
  for (const d of pool) {
    const f = S.f[d.id];
    if (!f) continue;
    for (const k of ["n", "y", "p"]) {
      if (f[k].u <= today) out.push({ id: d.id, facet: k, r: f[k].s ? recall(today - dayOf(f[k].m), f[k].s) : 0 });
    }
  }
  return out.sort((a, b) => a.r - b.r);
}

// Éléments les plus fragiles, échus ou non
export function weakItems(count, pool = eligible()) {
  const today = dayOf();
  const out = [];
  for (const d of pool) {
    const f = S.f[d.id];
    if (!f) continue;
    for (const k of ["n", "y", "p"]) {
      const r = f[k].s ? recall(today - dayOf(f[k].m) + 1, f[k].s) : 0;
      out.push({ id: d.id, facet: k, r: r - f[k].x * 0.05 });
    }
  }
  return out.sort((a, b) => a.r - b.r).slice(0, count);
}

export const itemState = (id, facet) => stateOf(S.f[id]?.[facet]);
// Une décision vaut son élément le plus faible.
export const decisionState = (id) => (S.f[id] ? Math.min(...["n", "y", "p"].map((k) => itemState(id, k))) : 0);

export function todayPlan() {
  const today = dayOf();
  const cap = S.set.pace * 10;
  const due = dueItems(today);
  const pool = eligible();
  const doneToday = pool.filter((d) => S.f[d.id]?.i === today).length;
  const overload = due.length > cap * 1.5;
  const unseen = pool.filter((d) => !S.f[d.id]);
  const fresh = overload ? [] : unseen.slice(0, Math.max(0, S.set.pace - doneToday));
  const reviews = due.slice(0, cap);
  const seconds = reviews.reduce((t, x) => t + (S.f[x.id][x.facet].l ? (x.facet === "p" ? 25 : 12) : 9), 0) + fresh.length * 65;
  return { fresh: fresh.map((d) => d.id), reviews, due: due.length, overload, unseen: unseen.length, doneToday,
    minutes: Math.max(1, Math.round(seconds / 60)) };
}

export function record(game, score) {
  const best = S.games[game]?.[0] ?? -1;
  if (score > best) { S.games[game] = [score, Date.now()]; save(); }
}

export function setNote(id, text) {
  S.notes[id] = [text.slice(0, 500), Date.now()];
  save();
}
export const noteOf = (id) => S.notes[id]?.[0] || "";

// ---- Transfert entre appareils ----
export function exportText() {
  let bin = "";
  for (const byte of new TextEncoder().encode(JSON.stringify(S))) bin += String.fromCharCode(byte);
  return "CENT-ARRETS:" + btoa(bin);
}

export function parseExport(text) {
  const t = text.trim();
  let json = t;
  if (t.startsWith("CENT-ARRETS:")) {
    const bin = atob(t.slice(12).replace(/\s+/g, ""));
    json = new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
  }
  const o = JSON.parse(json);
  if (!isObj(o) || o.v !== 1 || !isObj(o.f) || !isObj(o.log)) throw new Error("format");
  return o;
}

const num = (v) => typeof v === "number" && Number.isFinite(v);
const validItem = (it) => isObj(it) && ["s", "d", "m", "u", "l", "r", "x"].every((k) => num(it[k]));

// Fusion sans perte : pour chaque élément, la réponse la plus récente gagne ; les journées s'additionnent par appareil.
export function mergeIn(o) {
  const ids = new Set(DECISIONS.map((d) => d.id));
  for (const [id, f] of Object.entries(o.f || {})) {
    if (!ids.has(id) || !isObj(f) || !["n", "y", "p"].every((k) => validItem(f[k]))) continue;
    const mine = S.f[id];
    if (!mine) { S.f[id] = { i: num(f.i) ? f.i : dayOf(f.n.m), n: f.n, y: f.y, p: f.p }; continue; }
    if (num(f.i)) mine.i = Math.min(mine.i, f.i);
    for (const k of ["n", "y", "p"]) if (f[k].m > mine[k].m) mine[k] = f[k];
  }
  for (const [day, devs] of Object.entries(o.log || {})) {
    if (!/^\d+$/.test(day) || !isObj(devs)) continue;
    const d = (S.log[day] ||= {});
    for (const [dev, row] of Object.entries(devs)) {
      if (!Array.isArray(row) || row.length !== 3 || !row.every(num)) continue;
      d[dev] = d[dev] ? d[dev].map((v, i) => Math.max(v, row[i])) : row;
    }
  }
  for (const [id, n] of Object.entries(o.notes || {})) {
    if (ids.has(id) && Array.isArray(n) && typeof n[0] === "string" && num(n[1]) && n[1] > (S.notes[id]?.[1] || 0)) S.notes[id] = [n[0].slice(0, 500), n[1]];
  }
  for (const [g, v] of Object.entries(o.games || {})) {
    if (Array.isArray(v) && v.every(num) && v[0] > (S.games[g]?.[0] ?? -1)) S.games[g] = v;
  }
  if (isObj(o.set) && num(o.set.m) && o.set.m > S.set.m) {
    const { track, pace, m } = o.set;
    if (["com", "off"].includes(track) && PACES[pace]) Object.assign(S.set, { track, pace, m, ready: true });
  }
  save();
}

export function resetAll() {
  const dev = S.dev;
  Object.assign(S, blank(), { dev });
  save();
}
