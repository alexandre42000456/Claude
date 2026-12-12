import { h, icon, initTips } from "./ui.js";
import { home, training, thread, library, detail, progress, settings, method } from "./views.js";
import { daily, weak, one, theme } from "./session.js";
import { timeline, cases, examDay, rebuild, FILS } from "./games.js";
import { BY_ID } from "../data/index.js";

const app = document.getElementById("app");
const TABS = [["", "Aujourd'hui", "jour"], ["entrainement", "S'entraîner", "jeu"], ["arrets", "Arrêts", "livre"], ["progres", "Progrès", "progres"], ["reglages", "Réglages", "reglages"]];
const PARENT = { "": "", entrainement: "entrainement", fil: "entrainement", arrets: "arrets", arret: "arrets", progres: "progres", reglages: "reglages", methode: "reglages" };

const nav = h("nav", { class: "tabs", "aria-label": "Navigation" }, h("p", { class: "brand" }, "Cent arrêts"),
  TABS.map(([path, label, ic]) => h("a", { href: `#/${path}`, "data-tab": path, class: path === "reglages" ? "only-desktop" : "" }, icon(ic), h("span", {}, label))));

function route() {
  const [page = "", arg, arg2] = location.hash.replace(/^#\/?/, "").split("/").map(decodeURIComponent);
  const focus = page === "seance" || page === "jeu" || page === "theme";
  document.body.classList.toggle("focus", focus);
  nav.hidden = focus;
  nav.querySelectorAll("[data-tab]").forEach((a) => {
    if (a.dataset.tab === PARENT[page]) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
  });
  scrollTo(0, 0);
  const view = h("div", { class: focus ? "" : "page" });
  app.replaceChildren(view);
  if (page === "seance") return arg && BY_ID[arg] ? one(view, arg) : daily(view);
  if (page === "theme") return theme(view, +arg);
  if (page === "jeu") {
    if (arg === "frise") return timeline(view);
    if (arg === "cas") return cases(view);
    if (arg === "jour-j") return examDay(view);
    if (arg === "fragiles") return weak(view);
    const f = arg === "fil" && FILS.find((x) => x.id === arg2);
    if (f) return rebuild(view, f);
  }
  if (page === "entrainement") return training(view);
  if (page === "fil") return thread(view, arg);
  if (page === "arrets") return library(view, arg);
  if (page === "arret") return detail(view, arg);
  if (page === "progres") return progress(view);
  if (page === "reglages") return settings(view);
  if (page === "methode") return method(view);
  return home(view);
}

document.body.append(nav);
initTips();
addEventListener("hashchange", route);
route();

// Au retour sur l'application un autre jour, l'accueil se met à jour.
document.addEventListener("visibilitychange", () => { if (!document.hidden && !document.body.classList.contains("focus") && /^(#\/?)?$/.test(location.hash)) route(); });

navigator.storage?.persist?.().catch(() => {});
// En local, pas de copie hors connexion : les modifications se voient tout de suite.
if ("serviceWorker" in navigator && location.hostname !== "localhost") navigator.serviceWorker.register("sw.js").catch(() => {});
