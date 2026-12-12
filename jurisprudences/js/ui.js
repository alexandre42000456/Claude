import { decisionState, itemState, FACETS } from "./store.js";
import { STATES } from "./srs.js";
import { DECISIONS } from "../data/index.js";

// Typographie française : espaces insécables et apostrophes courbes.
export const fr = (s) => s
  .replace(/'/g, "’")
  .replace(/ ([:;?!»%])/g, " $1")
  .replace(/« /g, "« ")
  .replace(/\b(n°|art\.|L\.) (?=[\dL])/g, "$1 ");

export function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (k === "class") el.className = v;
    else if (k === "value") el.value = v;
    else el.setAttribute(k, v === true ? "" : k === "aria-label" || k === "data-tip" ? fr(String(v)) : v);
  }
  add(el, kids);
  return el;
}
function add(el, kids) {
  for (const kid of kids.flat(Infinity)) {
    if (kid == null || kid === false) continue;
    el.append(kid instanceof Node ? kid : fr(String(kid)));
  }
}

// Champ « année » : sur un clavier AZERTY, la rangée du haut donne des chiffres sans la touche Majuscule.
const AZERTY = { "&": 1, "é": 2, '"': 3, "“": 3, "”": 3, "'": 4, "’": 4, "‘": 4, "(": 5, "§": 6, "-": 6, "è": 7, "!": 8, "_": 8, "ç": 9, "à": 0 };
export const yearInput = () => h("input", { type: "text", inputmode: "numeric", maxlength: "4", class: "digits", "aria-label": "Année", placeholder: "Année",
  autocomplete: "off", autocorrect: "off", spellcheck: "false",
  oninput: (e) => { e.target.value = [...e.target.value].map((c) => AZERTY[c] ?? c).join("").replace(/\D/g, ""); } });

// Remplace le contenu d'un élément, en ignorant les blocs absents.
export function mount(root, ...kids) {
  root.replaceChildren();
  add(root, kids);
}

const PATHS = {
  jour: '<path d="M4 6.5h16v13H4z"/><path d="M4 10.5h16M8.5 4v4M15.5 4v4"/><path d="m9 15 2.2 2.2L15.5 13"/>',
  jeu: '<path d="M4 18h16M6 18V9M12 18V5M18 18v-6"/><circle cx="6" cy="7" r="1.6"/><circle cx="12" cy="4" r="1.6" /><circle cx="18" cy="10" r="1.6"/>',
  livre: '<path d="M5 4.5h11a3 3 0 0 1 3 3v12H8a3 3 0 0 1-3-3z"/><path d="M5 16.5a3 3 0 0 1 3-3h11M9 8.5h6"/>',
  progres: '<path d="M4 19.5h16"/><path d="m5 15 4.5-4.5 3.5 3L19 7"/><path d="M15 7h4v4"/>',
  reglages: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2.2"/><circle cx="9" cy="17" r="2.2"/>',
  fermer: '<path d="m6 6 12 12M18 6 6 18"/>',
  oui: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  retour: '<path d="m14.5 5-7 7 7 7"/>',
  suite: '<path d="m9.5 5 7 7-7 7"/>',
};
export function icon(name, size = 24) {
  const t = document.createElement("template");
  t.innerHTML = `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PATHS[name]}</svg>`;
  return t.content.firstChild;
}

// ---- Infobulle unique, au survol, au clavier et au toucher ----
let tip;
export function initTips() {
  tip = h("div", { class: "tip", role: "tooltip", hidden: true });
  document.body.append(tip);
  const show = (e) => {
    const t = e.target.closest?.("[data-tip]");
    if (!t) { tip.hidden = true; return; }
    tip.textContent = t.dataset.tip;
    tip.hidden = false;
    const r = t.getBoundingClientRect();
    const w = tip.offsetWidth;
    tip.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)) + "px";
    const top = r.top - tip.offsetHeight - 6;
    tip.style.top = (top < 8 ? r.bottom + 6 : top) + "px";
  };
  document.addEventListener("pointerover", show);
  document.addEventListener("focusin", show);
  document.addEventListener("click", show);
  addEventListener("scroll", () => { tip.hidden = true; }, { passive: true, capture: true });
  addEventListener("hashchange", () => { tip.hidden = true; });
}

// ---- Éléments communs ----
export const plural = (n, one, many) => `${n} ${n > 1 ? many : one}`;

export const legend = () => h("ul", { class: "legend" },
  STATES.map((s, i) => h("li", {}, h("i", { class: `sw st${i}` }), s)));

// Les trois mémoires d'une décision : nom, année, portée
export const facetDots = (id) => h("span", { class: "fdots", role: "img",
  "aria-label": Object.entries(FACETS).map(([k, l]) => `${l} : ${STATES[itemState(id, k)]}`).join(", ") },
Object.keys(FACETS).map((k) => h("i", { class: `sw st${itemState(id, k)}` })));

// La frise : une colonne par décennie, un point par décision
export function wall(pool, { fresh = [] } = {}) {
  const cols = [];
  for (let dec = 1870; dec <= 2020; dec += 10) {
    const list = pool.filter((d) => d.y >= dec && d.y < dec + 10).sort((a, b) => a.y - b.y);
    const solid = list.filter((d) => decisionState(d.id) === 3).length;
    const seen = list.filter((d) => decisionState(d.id) > 0).length;
    const label = `Années ${dec} : ${plural(list.length, "décision", "décisions")}, ${plural(seen, "découverte", "découvertes")}, ${plural(solid, "solide", "solides")}`;
    cols.push(h("a", { class: "dec", href: `#/arrets/${dec}`, "aria-label": label, "data-tip": label },
      h("span", { class: "dots" }, list.map((d) => h("i", { class: `sw st${decisionState(d.id)}${fresh.includes(d.id) ? " fresh" : ""}` }))),
      h("span", { class: "yr" }, [1870, 1900, 1930, 1960, 1990, 2020].includes(dec) ? String(dec) : "")));
  }
  return h("div", { class: "wall" }, h("div", { class: "cols" }, cols),
    h("div", { class: "eras", "aria-hidden": "true" },
      h("span", { style: "grid-column:1/8" }, "IIIe République"),
      h("span", { style: "grid-column:8/10" }, "IVe"),
      h("span", { style: "grid-column:10/17" }, "Ve République")));
}

// Barre de répartition entre les quatre états
export function stateBar(states) {
  const n = [0, 1, 2, 3].map((s) => states.filter((x) => x === s).length);
  const label = [3, 2, 1, 0].map((s) => `${STATES[s]} : ${n[s]}`).join(" · ");
  return h("div", { class: "sbar", role: "img", "aria-label": label, "data-tip": label, tabindex: "0" },
    [3, 2, 1, 0].filter((s) => n[s]).map((s) => h("i", { class: `st${s}`, style: `flex:${n[s]}` })));
}

export const pageHead = (title, sub, back) => h("header", { class: "head" },
  back && h("a", { class: "back", href: back, "aria-label": "Retour" }, icon("retour", 22)),
  h("div", {}, h("h1", {}, title), sub && h("p", { class: "sub" }, sub)));

export const total = DECISIONS.length;
