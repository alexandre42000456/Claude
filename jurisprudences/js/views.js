import { BY_ID, THEMES, JURIDICTIONS, fullRef } from "../data/index.js";
import { FILS, FILS_OF } from "../data/fils.js";
import { h, mount, icon, plural, wall, legend, stateBar, facetDots, pageHead } from "./ui.js";
import { S, FACETS, PACES, eligible, setting, todayPlan, dayTotals, streak, decisionState, itemState, weakItems, exportText, parseExport, mergeIn, resetAll, storageOk } from "./store.js";
import { dayOf, dateOfDay, STATES } from "./srs.js";
import { hook, refBlock, noteField } from "./session.js";
import { norm } from "./quiz.js";

const standalone = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const dateFr = (day, opts) => dateOfDay(day).toLocaleDateString("fr-FR", { timeZone: "UTC", ...opts });

const segmented = (label, options, current, onpick) => {
  const buttons = options.map(([value, text, sub]) => h("button", { type: "button", "aria-pressed": String(value === current), onclick: (e) => {
    buttons.forEach((b) => b.setAttribute("aria-pressed", String(b === e.currentTarget)));
    onpick(value);
  } }, text, sub && h("small", {}, sub)));
  return h("div", { class: "seg", role: "group", "aria-label": label }, buttons);
};

const trackPicker = (after) => segmented("Concours", [["com", "Commissaire", "100 décisions"], ["off", "Officier", "89 décisions"]], S.set.track, (v) => { setting("track", v); after?.(); });
const pacePicker = (after) => segmented("Rythme", Object.entries(PACES).map(([n, p]) => [+n, p.label, `environ ${p.min} min par jour`]), S.set.pace, (v) => { setting("pace", v); after?.(); });

// ---- Aujourd'hui ----
export function home(root) {
  if (!S.set.ready) { welcome(root); return; }
  const plan = todayPlan();
  const pool = eligible();
  const today = dayOf();
  const done = dayTotals(today)[0];
  const nothing = !plan.fresh.length && !plan.reviews.length;
  const seen = pool.filter((d) => S.f[d.id]).length;

  const parts = [plan.fresh.length && plural(plan.fresh.length, "nouvelle décision", "nouvelles décisions"),
    plan.reviews.length && plural(plan.reviews.length, "question de révision", "questions de révision")].filter(Boolean);
  const weekday = (dateOfDay(today).getUTCDay() + 6) % 7;
  const week = [0, 1, 2, 3, 4, 5, 6].map((i) => {
    const day = today - weekday + i;
    const active = dayTotals(day)[0] > 0;
    const name = dateFr(day, { weekday: "long" });
    return h("li", { class: `${active ? "on" : ""}${day === today ? " now" : ""}`, "aria-label": `${name} : ${active ? "séance faite" : day > today ? "à venir" : "pas de séance"}` },
      h("span", {}, name[0].toUpperCase()), h("i", {}, active && icon("oui", 14)));
  });
  const run = streak();
  const left = Math.ceil((plan.unseen / S.set.pace) * 1.2); // marge pour les jours de consolidation

  mount(root, 
    h("header", { class: "head home" }, h("h1", { class: "brand" }, "Cent arrêts"),
      h("a", { class: "icon-btn only-phone", href: "#/reglages", "aria-label": "Réglages" }, icon("reglages"))),
    !storageOk && h("p", { class: "notice" }, "Ta progression ne peut pas être enregistrée sur ce navigateur. Quitte la navigation privée pour la conserver."),
    h("section", { class: "today" },
      h("h2", {}, nothing ? "Tout est à jour" : done ? "La suite du jour" : "La séance du jour"),
      h("p", { class: "lead" }, nothing ? "Aucune révision en attente. Reviens demain, ou joue un peu dès maintenant." : `${parts.join(" et ")}, environ ${plan.minutes} min.`),
      plan.overload && h("p", {}, "Beaucoup de révisions attendent : pas de nouvelle décision aujourd'hui, on consolide."),
      h("a", { class: "btn primary wide", href: nothing ? "#/entrainement" : "#/seance" }, nothing ? "S'entraîner" : "Commencer"),
      h("div", { class: "week" }, h("ol", {}, week), h("p", {}, run > 1 ? `${run} jours d'affilée` : done ? "Séance faite aujourd'hui" : "Cette semaine"))),
    h("section", {},
      h("h2", {}, `${seen} ${seen > 1 ? "décisions découvertes" : "décision découverte"} sur ${pool.length}`),
      h("p", { class: "sub" }, plan.unseen ? `À ce rythme, tu auras tout découvert ${left <= 1 ? "demain" : `vers le ${dateFr(today + left, { day: "numeric", month: "long" })}`}.` : "Tu as tout découvert. Il reste à rendre chaque décision solide."),
      wall(pool), legend()),
    isIOS && !standalone() && S.set.hint && h("section", { class: "notice" },
      h("p", {}, h("strong", {}, "Installe l'application sur ton iPhone. "), "Dans Safari, touche Partager puis « Sur l'écran d'accueil ». Sinon, Safari peut effacer ta progression après sept jours sans visite."),
      h("button", { class: "btn quiet", onclick: (e) => { setting("hint", false); e.currentTarget.parentNode.remove(); } }, "J'ai compris")));
}

function welcome(root) {
  mount(root, h("div", { class: "welcome" },
    h("h1", { class: "brand" }, "Cent arrêts"),
    h("p", { class: "lead" }, "Retenir le nom, l'année et la portée de 100 décisions, sans les réciter par cœur."),
    wall(eligible()),
    h("ol", { class: "how" },
      h("li", {}, h("b", {}, "Devine."), " Une histoire, une question : qu'aurais-tu décidé ?"),
      h("li", {}, h("b", {}, "Accroche."), " Une image pour le nom, un événement connu pour l'année."),
      h("li", {}, h("b", {}, "Retrouve."), " Des questions courtes, juste avant d'oublier.")),
    h("h2", {}, "Tu prépares le concours de"), trackPicker(),
    h("h2", {}, "Ton rythme"), pacePicker(),
    h("a", { class: "btn primary wide", href: "#/seance", onclick: () => setting("ready", true) }, "Commencer"),
    h("p", { class: "sub" }, "Tu utilises déjà l'application sur un autre appareil ? ", h("a", { href: "#/reglages", onclick: () => setting("ready", true) }, "Récupère ta progression"), ".")));
}

// ---- S'entraîner ----
export function training(root) {
  const best = (g, max) => (S.games[g] ? `Record : ${S.games[g][0]} sur ${max}` : "Pas encore joué");
  const seen = eligible().some((d) => S.f[d.id]);
  const row = (href, name, text, right) => h("li", {}, h("a", { class: "row", href }, h("span", { class: "grow" }, h("strong", {}, name), h("small", {}, text)), right && h("small", { class: "right" }, right), icon("suite", 18)));
  mount(root, pageHead("S'entraîner", "Sans limite, quand tu veux. Les jeux ne changent pas le calendrier de tes révisions."),
    h("ul", { class: "rows big" },
      row("#/jeu/frise", "La frise", "Place huit décisions dans le temps. Pour les années.", best("frise", 8)),
      row("#/jeu/cas", "Quelle décision citer ?", "Dix situations inventées. Pour la portée.", best("cas", 10)),
      row("#/jeu/jour-j", "Jour J", "Écris la référence complète, comme dans la copie.", best("jourj", 24)),
      seen && row("#/jeu/fragiles", "Points fragiles", "Douze questions sur ce que tu oublies le plus. Celles-ci comptent dans tes révisions.")),
    h("h2", {}, "Fils rouges"),
    h("p", { class: "sub" }, "Une suite d'arrêts se retient mieux quand elle raconte une évolution."),
    h("ul", { class: "rows" }, FILS.map((f) => {
      const r = S.games[`fil-${f.id}`];
      return row(`#/fil/${f.id}`, f.n, f.r, r ? "Reconstitué" : plural(f.e.length, "étape", "étapes"));
    })));
}

export function thread(root, id) {
  const f = FILS.find((x) => x.id === id);
  if (!f) { location.hash = "#/entrainement"; return; }
  const ok = new Set(eligible().map((d) => d.id));
  mount(root, pageHead(f.n, f.r, "#/entrainement"),
    h("ol", { class: "timeline read" }, f.e.filter(([x]) => ok.has(x)).map(([x, why]) => h("li", { class: "placed" },
      h("b", { class: "yr" }, String(BY_ID[x].y)),
      h("a", { href: `#/arret/${x}` }, h("strong", {}, BY_ID[x].n), h("small", {}, why))))),
    h("a", { class: "btn primary", href: `#/jeu/fil/${f.id}` }, "Reconstituer l'histoire"));
}

// ---- Les arrêts ----
const filter = { q: "", j: "", st: "", dec: "" };
export function library(root, dec) {
  filter.dec = dec || "";
  const list = h("div", {});
  const count = h("p", { class: "sub", role: "status" });
  const draw = () => {
    const q = norm(filter.q);
    const hits = eligible().filter((d) => (!filter.j || d.j === filter.j) && (filter.st === "" || decisionState(d.id) === +filter.st) &&
      (!filter.dec || (d.y >= +filter.dec && d.y < +filter.dec + 10)) &&
      (!q || norm([d.n, d.full, d.y, d.p, d.s, d.num, d.bis, ...(d.alt || [])].join(" ")).includes(q)));
    count.textContent = hits.length ? plural(hits.length, "décision", "décisions") : "Aucune décision ne correspond. Essaie un autre mot ou retire un filtre.";
    const groups = Object.entries(THEMES).map(([t, name]) => [t, name, hits.filter((d) => d.t === +t)]).filter(([, , l]) => l.length);
    list.replaceChildren(...groups.map(([t, name, l]) => h("section", { class: "group" },
      h("div", { class: "group-head" }, h("h2", {}, name), l.some((d) => S.f[d.id]) && h("a", { class: "link", href: `#/theme/${t}`, "aria-label": `Réviser le thème ${name}` }, "Réviser")),
      h("ul", { class: "rows" }, l.map((d) => h("li", {}, h("a", { class: "row", href: `#/arret/${d.id}` },
        h("b", { class: "yr" }, String(d.y)), h("span", { class: "grow" }, h("strong", {}, d.n), h("small", {}, `${JURIDICTIONS[d.j]}${d.c ? ", commissaire" : ""}`)), facetDots(d.id))))))));
  };
  const select = (label, key, options) => h("select", { "aria-label": label, onchange: (e) => { filter[key] = e.target.value; draw(); } },
    [["", label], ...options].map(([v, t]) => h("option", { value: v, selected: String(filter[key]) === String(v) }, t)));
  mount(root, pageHead("Les arrêts"),
    h("div", { class: "filters" },
      h("input", { type: "search", placeholder: "Nom, année, mot de la portée…", "aria-label": "Rechercher une décision", value: filter.q, oninput: (e) => { filter.q = e.target.value; draw(); } }),
      select("Juridiction", "j", Object.entries(JURIDICTIONS)),
      select("Niveau", "st", STATES.map((s, i) => [i, s])),
      select("Décennie", "dec", Array.from({ length: 16 }, (_, i) => 1870 + i * 10).filter((y) => eligible().some((d) => d.y >= y && d.y < y + 10)).map((y) => [y, `Années ${y}`]))),
    count, h("p", { class: "key" }, "Les trois carrés : nom, année, portée."), legend(), list);
  draw();
}

export function detail(root, id) {
  const d = BY_ID[id];
  if (!d) { location.hash = "#/arrets"; return; }
  const f = S.f[id];
  const today = dayOf();
  const next = (u) => (u <= today ? "à revoir aujourd'hui" : u === today + 1 ? "à revoir demain" : `à revoir le ${dateFr(u, { day: "numeric", month: "long" })}`);
  mount(root, 
    h("header", { class: "head" }, h("a", { class: "back", href: "#/arrets", "aria-label": "Retour à la liste" }, icon("retour", 22)), refBlock(d, "h1")),
    h("p", { class: "sub" }, fullRef(d), d.g ? `. GAJA n° ${d.g}.` : "."),
    h("a", { class: "btn primary", href: `#/seance/${id}` }, f ? "Me tester dessus" : "La découvrir en devinant"),
    h("section", {}, h("h2", {}, "L'histoire"), h("p", { class: "story small" }, d.s)),
    h("section", {}, h("h2", {}, "La portée"), h("p", { class: "ask-inline" }, d.q), h("p", { class: "scope" }, d.p), h("ul", { class: "keys" }, d.k.map((k) => h("li", {}, k)))),
    h("section", {}, h("h2", {}, "Pour t'en souvenir"), hook("Le nom", d.h), hook("L'année", d.a), noteField(d)),
    f && h("section", {}, h("h2", {}, "Où tu en es"), h("ul", { class: "levels" }, Object.entries(FACETS).map(([k, l]) => h("li", {}, h("i", { class: `sw st${itemState(id, k)}` }), h("b", {}, l), h("span", {}, `${STATES[itemState(id, k)].toLowerCase()}, ${next(f[k].u)}`))))),
    (FILS_OF[id] || []).map((fil) => {
      const i = fil.e.findIndex(([x]) => x === id);
      return h("section", {}, h("h2", {}, h("a", { href: `#/fil/${fil.id}` }, fil.n)),
        h("ol", { class: "timeline read" }, fil.e.slice(Math.max(0, i - 1), i + 2).map(([x, why]) => h("li", { class: `placed${x === id ? " new" : ""}` },
          h("b", { class: "yr" }, String(BY_ID[x].y)), h("a", { href: `#/arret/${x}` }, h("strong", {}, BY_ID[x].n), h("small", {}, why))))));
    }));
}

// ---- Progrès ----
export function progress(root) {
  const pool = eligible();
  const today = dayOf();
  const seen = pool.filter((d) => S.f[d.id]);
  if (!seen.length) {
    mount(root, pageHead("Progrès"), h("p", { class: "lead" }, "Ta progression s'affichera ici après ta première séance."), h("a", { class: "btn primary", href: "#/seance" }, "Commencer la première séance"));
    return;
  }
  let n = 0; let ok = 0; let ms = 0;
  for (let i = 0; i < 7; i++) { const t = dayTotals(today - i); n += t[0]; ok += t[1]; ms += t[2]; }
  const solid = pool.filter((d) => decisionState(d.id) === 3).length;
  const stat = (v, l) => h("div", { class: "stat" }, h("b", {}, v), h("span", {}, l));

  // Calendrier : 12 semaines
  const monday = today - ((dateOfDay(today).getUTCDay() + 6) % 7);
  const weeks = Array.from({ length: 12 }, (_, w) => monday - (11 - w) * 7);
  const heat = h("div", { class: "heat" }, weeks.map((m) => h("div", {}, [0, 1, 2, 3, 4, 5, 6].map((i) => {
    const day = m + i;
    if (day > today) return h("i", { class: "none" });
    const c = dayTotals(day)[0];
    const label = `${dateFr(day, { weekday: "long", day: "numeric", month: "long" })} : ${plural(c, "réponse", "réponses")}`;
    return h("i", { class: `st${c === 0 ? 0 : c < 15 ? 1 : c < 35 ? 2 : 3}`, "data-tip": label });
  }))));

  // Révisions des 14 prochains jours
  const load = Array.from({ length: 14 }, () => 0);
  for (const d of seen) for (const k of ["n", "y", "p"]) { const i = Math.max(0, S.f[d.id][k].u - today); if (i < 14) load[i] += 1; }
  const max = Math.max(...load, 1);
  const peak = load.indexOf(max);
  const bars = h("div", { class: "bars" }, load.map((v, i) => h("div", { class: "bar", "data-tip": `${i === 0 ? "Aujourd'hui" : dateFr(today + i, { weekday: "long", day: "numeric", month: "long" })} : ${plural(v, "question", "questions")}`, tabindex: "0" },
    h("span", { class: "val" }, v && (i === 0 || i === peak) ? String(v) : ""), h("i", { style: `height:${Math.round((v / max) * 88)}px` }), h("span", { class: "ax" }, i === 0 ? "Auj." : i % 3 === 0 ? dateFr(today + i, { day: "numeric", month: "numeric" }) : ""))));

  const weakest = weakItems(40, seen).filter((w) => S.f[w.id][w.facet].x > 0).sort((a, b) => S.f[b.id][b.facet].x - S.f[a.id][a.facet].x).slice(0, 6);
  const themes = Object.entries(THEMES).map(([t, name]) => [name, pool.filter((d) => d.t === +t).map((d) => decisionState(d.id))]).filter(([, l]) => l.length);

  mount(root, pageHead("Progrès"),
    h("div", { class: "stats" }, stat(`${seen.length}/${pool.length}`, "découvertes"), stat(String(solid), solid > 1 ? "solides" : "solide"),
      stat(n ? `${Math.round((ok / n) * 100)} %` : "0 %", "de réussite sur 7 jours"), stat(`${Math.round(ms / 60000)} min`, "de travail sur 7 jours")),
    h("section", {}, h("h2", {}, "150 ans de décisions"), h("p", { class: "sub" }, "Un carré par décision. Touche une décennie pour l'ouvrir."), wall(pool), legend()),
    h("section", {}, h("h2", {}, "Nom, année, portée"), h("ul", { class: "tracks" }, Object.entries(FACETS).map(([k, l]) => {
      const st = pool.map((d) => itemState(d.id, k));
      return h("li", {}, h("span", {}, l), stateBar(st), h("small", {}, `${st.filter((s) => s === 3).length} solides`));
    }))),
    h("section", {}, h("h2", {}, "Par thème"), h("ul", { class: "tracks" }, themes.map(([name, st]) => h("li", {}, h("span", {}, name), stateBar(st), h("small", {}, `${st.filter((s) => s > 0).length}/${st.length} vues`))))),
    h("section", {}, h("h2", {}, "Révisions à venir"), h("p", { class: "sub" }, "Questions prévues sur les 14 prochains jours."), bars),
    h("section", {}, h("h2", {}, "Régularité"), h("p", { class: "sub" }, `Les 12 dernières semaines, du lundi au dimanche. ${streak() > 1 ? `${streak()} jours d'affilée en ce moment.` : ""}`), heat,
      h("ul", { class: "legend" }, [["0", "Aucune réponse"], ["1", "Moins de 15"], ["2", "15 à 34"], ["3", "35 et plus"]].map(([s, l]) => h("li", {}, h("i", { class: `sw st${s}` }), l)))),
    weakest.length > 0 && h("section", {}, h("h2", {}, "Ce que tu oublies le plus"), h("ul", { class: "rows" }, weakest.map((w) => h("li", {}, h("a", { class: "row", href: `#/arret/${w.id}` },
      h("b", { class: "yr" }, String(BY_ID[w.id].y)), h("span", { class: "grow" }, h("strong", {}, BY_ID[w.id].n), h("small", {}, `${FACETS[w.facet]}, ${plural(S.f[w.id][w.facet].x, "oubli", "oublis")}`)), icon("suite", 18))))),
      h("a", { class: "btn quiet", href: "#/jeu/fragiles" }, "Travailler ces points")));
}

// ---- Réglages ----
export function settings(root) {
  const status = h("p", { class: "status", role: "status" });
  const say = (t) => { status.textContent = t; };
  const box = h("textarea", { rows: "3", "aria-label": "Code de progression", placeholder: "Colle ici le code copié sur l'autre appareil" });
  const take = (text) => {
    try {
      mergeIn(parseExport(text));
      setting("ready", true);
      box.value = "";
      say(`C'est fait : ${plural(eligible().filter((d) => S.f[d.id]).length, "décision découverte", "décisions découvertes")} sur cet appareil.`);
    } catch { say("Ce code n'est pas valide. Copie-le en entier depuis l'autre appareil, puis recommence."); }
  };
  const hour = h("select", { "aria-label": "Heure du rappel" }, [7, 8, 12, 13, 17, 18, 19, 20, 21, 22].map((x) => h("option", { value: x, selected: x === 19 }, `${x} h`)));
  // Sur iPhone, l'app installée n'ouvre pas un .ics (page blanche) : webcal:// passe directement la main à Calendrier.
  const onPhone = /iPhone|iPad/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  const reminderUrl = () => { const u = new URL(`rappels/${hour.value}h.ics`, location.href).href; return onPhone ? u.replace(/^https?:/, "webcal:") : u; };
  const reminder = h("a", { class: "btn", download: onPhone ? null : "cent-arrets.ics" }, "Ajouter au calendrier");
  const aim = () => reminder.setAttribute("href", reminderUrl());
  hour.addEventListener("change", aim);
  aim();
  let armed = false;

  mount(root, pageHead("Réglages"),
    h("section", {}, h("h2", {}, "Concours"), h("p", { class: "sub" }, "« Officier » retire les 11 décisions utiles surtout en dissertation de commissaire."), trackPicker()),
    h("section", {}, h("h2", {}, "Rythme"), h("p", { class: "sub" }, "Léger : 2 nouvelles décisions par jour. Régulier : 3. Soutenu : 5."), pacePicker()),
    h("section", {}, h("h2", {}, "Rappel quotidien"), h("p", { class: "sub" }, "Dix minutes par jour, à l'heure de ton choix, dans ton app Calendrier. ", onPhone ? "Touche « S'abonner » puis « Ajouter »." : "Ouvre le fichier téléchargé pour créer l'événement."),
      h("div", { class: "inline" }, hour, reminder)),
    h("section", {}, h("h2", {}, "Passer du Mac à l'iPhone"),
      h("p", { class: "sub" }, "Ta progression reste sur chaque appareil. Copie le code ici, colle-le là-bas : avec le presse-papiers universel d'Apple, il suit tout seul. Les deux progressions fusionnent, rien n'est écrasé."),
      h("div", { class: "inline" },
        h("button", { class: "btn", onclick: async () => {
          const text = exportText();
          try { await navigator.clipboard.writeText(text); say("Code copié. Ouvre l'application sur l'autre appareil et colle-le dans les réglages."); }
          catch { box.value = text; box.select(); say("Copie le code affiché ci-dessous."); }
        } }, "Copier ma progression")),
      box,
      h("div", { class: "inline" }, h("button", { class: "btn", onclick: async () => {
        if (box.value.trim()) { take(box.value); return; }
        try { take(await navigator.clipboard.readText()); } catch { box.focus(); say("Colle le code dans le champ, puis appuie de nouveau."); }
      } }, "Coller et fusionner")), status),
    h("section", {}, h("h2", {}, "Installer l'application"),
      h("p", {}, h("b", {}, "iPhone : "), "dans Safari, Partager, puis « Sur l'écran d'accueil »."),
      h("p", {}, h("b", {}, "Mac : "), "dans Safari, Fichier, puis « Ajouter au Dock »."),
      h("p", { class: "sub" }, "Installée, elle s'ouvre sans connexion et garde mieux ta progression. Elle a sa propre mémoire : si tu as commencé dans Safari, copie ta progression avant.")),
    h("section", {}, h("h2", {}, "La méthode"), h("p", {}, h("a", { href: "#/methode" }, "Pourquoi l'application fonctionne ainsi"))),
    h("section", {}, h("h2", {}, "Tout effacer"), h("p", { class: "sub" }, "Supprime la progression de cet appareil, sans retour possible."),
      h("button", { class: "btn danger", onclick: (e) => {
        if (!armed) { armed = true; e.currentTarget.textContent = "Confirmer l'effacement"; return; }
        resetAll();
        location.hash = "#/";
      } }, "Effacer ma progression")));
}

// ---- Méthode ----
export function method(root) {
  const a = (href, text) => h("a", { href, target: "_blank", rel: "noopener" }, text);
  const point = (title, text, src) => h("section", {}, h("h2", {}, title), h("p", {}, text), src && h("p", { class: "sub" }, src));
  mount(root, pageHead("Retenir sans par cœur", "Relire et réciter donnent l'impression de savoir. Ce qui fait durer un souvenir, c'est de lui donner du sens, puis d'aller le rechercher.", "#/reglages"),
    point("Deviner avant de lire", "Chaque décision commence par son histoire et une question. Même fausse, ta réponse prépare la mémoire à recevoir la bonne.", [a("https://doi.org/10.3758/s13423-023-02353-8", "St. Hilaire, Chan et Ahn, 2023"), " : effet moyen sur les informations devinées d'abord."]),
    point("Se tester au lieu de relire", "Tu ne relis jamais une liste : tu réponds. D'abord en reconnaissant la bonne réponse, puis en la retrouvant seul.", [a("https://doi.org/10.1177/1529100612453266", "Dunlosky et al., 2013"), " : se tester et espacer sont les deux techniques les mieux notées, la relecture est parmi les moins utiles. Voir aussi ", a("https://pubmed.ncbi.nlm.nih.gov/25150680/", "Rowland, 2014"), "."]),
    point("Revoir juste avant d'oublier", "Le nom, l'année et la portée ont chacun leur calendrier. Ce que tu sais revient de plus en plus tard, ce que tu oublies revient dès le lendemain.", "Algorithme : FSRS, réglé pour environ 90 % de souvenirs au moment de la révision."),
    point("Mélanger ce qui se ressemble", "Les mauvaises réponses proposées sont des décisions voisines. C'est plus difficile, et c'est voulu : tu apprends ce qui les distingue.", [a("https://pubmed.ncbi.nlm.nih.gov/31556629/", "Brunmair et Richter, 2019"), " : l'effet est plus net quand les catégories se ressemblent."]),
    point("Accrocher l'année à un événement connu", "Un nombre seul ne tient à rien. « Neuf jours après les autodafés de Berlin », si. La frise ajoute un ordre : avant, après.", "Ici la recherche directe est mince. Les jeux de mots ne suffisent pas seuls : ils servent d'appui aux questions."),
    point("Raconter une évolution", "Les fils rouges relient les décisions entre elles. Dans une dissertation, c'est cette histoire qui fait le plan."),
    h("section", {}, h("h2", {}, "Le contenu"), h("p", {}, "Les 100 décisions suivent une liste de référence pour les concours d'officier et de commissaire de police. Les textes ont été reformulés pour cette application. En cas de doute, ton cours et la décision elle-même font foi.")));
}
