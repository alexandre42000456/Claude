import { DECISIONS, BY_ID } from "../data/index.js";
import { FILS_OF } from "../data/fils.js";

export const shuffle = (a) => {
  const r = [...a];
  for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; }
  return r;
};

// Les décisions les plus faciles à confondre : même fil rouge, puis même thème.
function neighbours(d) {
  const score = new Map();
  for (const o of DECISIONS) {
    if (o.id === d.id || o.n === d.n) continue;
    let s = Math.random();
    if (o.t === d.t) s += 1.5;
    for (const f of FILS_OF[d.id] || []) if (f.e.some(([id]) => id === o.id)) s += 1;
    score.set(o, s);
  }
  return [...score.entries()].sort((a, b) => b[1] - a[1]).map(([o]) => o);
}

export function nameOptions(d) {
  return shuffle([d, ...neighbours(d).slice(0, 3)]).map((o) => ({ label: `${o.j}, ${o.n}`, ok: o.id === d.id, d: o }));
}
export function scopeOptions(d) {
  return shuffle([d, ...neighbours(d).slice(0, 2)]).map((o) => ({ label: o.p, ok: o.id === d.id, d: o }));
}
export function yearOptions(d) {
  const years = [...new Set(DECISIONS.map((o) => o.y))].filter((y) => Math.abs(y - d.y) >= 2);
  const near = years.sort((a, b) => Math.abs(a - d.y) - Math.abs(b - d.y)).slice(0, 8);
  const picked = [];
  for (const y of shuffle(near)) if (picked.length < 3 && picked.every((p) => Math.abs(p - y) >= 2)) picked.push(y);
  for (const y of near) if (picked.length < 3 && !picked.includes(y)) picked.push(y);
  return [d.y, ...picked].sort((a, b) => a - b).map((y) => ({ label: String(y), ok: y === d.y }));
}

// ---- Réponses tapées ----
export const norm = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
  .replace(/œ/g, "oe").replace(/[^a-z0-9]+/g, " ").trim();

const EMPTY_WORDS = new Set(("le la les l d de du des et c contre a au aux un une arret decision avis loi ministre ce cc tc cedh cjue cass " +
  "commune societe compagnie dame dames veuve mme mlle epoux consorts autres france royaume uni departement").split(" "));
const core = (s) => norm(s).split(" ").filter((w) => w && !EMPTY_WORDS.has(w) && !/^(1[89]|20)\d\d$/.test(w));

function distance(a, b) {
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = row;
  }
  return prev[b.length];
}
const slack = (n) => (n >= 12 ? 3 : n >= 8 ? 2 : n >= 5 ? 1 : 0);
const close = (a, b) => distance(a, b) <= slack(b.length);

const namesOf = (d) => [d.n, d.full, ...(d.alt || [])].filter(Boolean);
const compact = (words) => words.join("");
const glued = (s) => norm(s).replace(/ /g, "");
const same = (input, cand) => glued(input) === glued(cand) || (core(cand).length > 0 && compact(core(input)) === compact(core(cand)));

// "exact", "proche" (faute d'orthographe) ou null
export function matchName(input, d) {
  if (!norm(input)) return null;
  const mine = namesOf(d);
  if (mine.some((c) => same(input, c))) return "exact";
  // Le nom exact d'une autre décision n'est jamais une faute de frappe.
  if (DECISIONS.some((o) => o !== d && namesOf(o).some((c) => same(input, c)))) return null;
  const typed = core(input);
  if (!typed.length) return null;
  let best = null;
  for (const cand of mine) {
    const c = core(cand);
    const want = compact(c);
    if (want.length < 4) continue;
    if (c.every((w) => typed.includes(w))) return "exact";
    if (close(compact(typed), want) || c.every((w) => typed.some((t) => close(t, w)))) best = "proche";
  }
  return best;
}
