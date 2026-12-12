// Répétition espacée : modèle FSRS 4.5 (paramètres par défaut), une mémoire par élément à retenir.
// Élément = { s: stabilité en jours, d: difficulté 1-10, m: dernière réponse (ms), u: jour d'échéance,
//             l: 0 reconnaître / 1 retrouver seul, r: réponses, x: oublis }
const W = [0.4872, 1.4003, 3.7145, 13.8206, 5.1618, 1.2298, 0.8975, 0.031, 1.6474,
  0.1367, 1.0461, 2.1072, 0.0793, 0.3246, 1.587, 0.2272, 2.8755];
const FACTOR = 19 / 81;
const MAX_INTERVAL = 60;

// La journée change à 4 h du matin : réviser à minuit compte pour la veille.
export function dayOf(ms = Date.now()) {
  const d = new Date(ms);
  return Math.floor((ms - d.getTimezoneOffset() * 60000 - 4 * 3600000) / 86400000);
}
export const dateOfDay = (day) => new Date(day * 86400000 + 12 * 3600000);

export const recall = (elapsed, s) => Math.pow(1 + (FACTOR * elapsed) / s, -0.5);

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const firstDifficulty = (g) => clamp(W[4] - (g - 3) * W[5], 1, 10);

function interval(s) {
  const base = Math.round(s);
  const fuzz = base > 4 ? Math.round((Math.random() - 0.5) * 0.2 * base) : 0;
  return clamp(base + fuzz, 1, MAX_INTERVAL);
}

export const newItem = (now = Date.now()) => ({ s: 0, d: 0, m: now, u: dayOf(now), l: 0, r: 0, x: 0 });

// g : 1 raté, 2 difficile, 3 su
export function review(item, g, now = Date.now()) {
  const today = dayOf(now);
  const it = { ...item, m: now, r: item.r + 1 };
  if (!item.s) {
    // Juste après la découverte, une bonne réponse prouve peu : on revient dès demain.
    const g0 = Math.min(g, 2);
    it.s = W[g0 - 1];
    it.d = firstDifficulty(g0);
    if (g === 1) it.x = item.x + 1;
    it.u = today + 1;
    return it;
  }
  const elapsed = Math.max(0, today - dayOf(item.m));
  const r = recall(elapsed, item.s);
  it.d = clamp(W[7] * firstDifficulty(3) + (1 - W[7]) * (item.d - W[6] * (g - 3)), 1, 10);
  if (g === 1) {
    const s = W[11] * Math.pow(item.d, -W[12]) * (Math.pow(item.s + 1, W[13]) - 1) * Math.exp(W[14] * (1 - r));
    it.s = clamp(s, 0.4, item.s);
    it.x = item.x + 1;
    it.l = 0;
    it.u = today + 1;
    return it;
  }
  if (elapsed === 0) return it; // déjà vu aujourd'hui : l'échéance ne bouge pas
  const gain = Math.exp(W[8]) * (11 - item.d) * Math.pow(item.s, -W[9]) *
    (Math.exp(W[10] * (1 - r)) - 1) * (g === 2 ? W[15] : 1);
  it.s = item.s * (1 + gain);
  it.l = 1;
  it.u = today + interval(it.s);
  return it;
}

// 0 à découvrir, 1 fragile, 2 en bonne voie, 3 solide
export const stateOf = (it) => (!it ? 0 : it.s >= 21 ? 3 : it.s >= 3.5 ? 2 : 1);
export const STATES = ["À découvrir", "Fragile", "En bonne voie", "Solide"];
