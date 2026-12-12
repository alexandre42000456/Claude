import { BY_ID, THEMES, JURIDICTIONS, fullRef, shortRef } from "../data/index.js";
import { h, plural, wall, legend, yearInput } from "./ui.js";
import { runner, choices, verdict, reveal } from "./runner.js";
import { S, introduce, grade, logAnswer, todayPlan, weakItems, eligible, setNote, noteOf, decisionState, dayTotals, streak } from "./store.js";
import { dayOf } from "./srs.js";
import { shuffle, nameOptions, scopeOptions, yearOptions, matchName } from "./quiz.js";

export const hook = (label, text) => h("p", { class: "hook" }, h("mark", {}, label), " ", text);

export const refBlock = (d, level = "h2") => h("div", { class: "ref" },
  h("p", { class: "ref-top" }, h("span", { class: "jur", "data-tip": JURIDICTIONS[d.j] }, d.j), h("b", { class: "year" }, String(d.y)), d.c && h("span", { class: "tag" }, "Commissaire")),
  h(level, { class: "name" }, d.n));

export function noteField(d) {
  const ta = h("textarea", { rows: "2", maxlength: "500", placeholder: "Une personne, un lieu, un jeu de mots…", value: noteOf(d.id),
    onchange: (e) => setNote(d.id, e.target.value) });
  return h("label", { class: "note" }, h("span", {}, "Mon image à moi"), ta);
}

// ---- Découverte : deviner d'abord, lire ensuite ----
function discover(d, rank, count) {
  return (ctx) => {
    const opts = shuffle([{ label: d.b, ok: true }, { label: d.x, ok: false }]);
    ctx.stage.append(
      h("p", { class: "eyebrow" }, count > 1 ? `Nouvelle décision ${rank}/${count}` : "Nouvelle décision", h("span", {}, THEMES[d.t])),
      h("p", { class: "story" }, d.s),
      h("h2", { class: "ask" }, d.q),
      h("p", { class: "hint" }, "Réponds à l'instinct : se tromper ici aide à retenir."),
      choices(ctx, opts, (ok) => {
        introduce(d.id);
        reveal(ctx,
          verdict(ok, ok ? "C'est ce que le juge a décidé." : "Le juge a choisi l'autre réponse."),
          h("article", { class: "card" }, refBlock(d),
            h("p", { class: "scope" }, d.p), hook("Le nom", d.h), hook("L'année", d.a), noteField(d)));
        ctx.dock("Continuer", ctx.next);
      }));
  };
}

// ---- Une question sur un élément : nom, année ou portée ----
const ASK = { n: "Quel est le nom ?", y: "Quelle année ?", p: "Quelle est sa portée ?" };

function quiz({ id, facet, retry = 0 }, stats) {
  const d = BY_ID[id];
  return (ctx) => {
    const item = S.f[id][facet];
    const alone = item.l === 1 && !retry;

    const finish = (g, nodes, dockLabel = "Continuer") => {
      const ok = g > 1;
      let settled = false;
      const settle = (final) => {
        if (settled) return;
        settled = true;
        logAnswer(final > 1, ctx.ms());
        if (!retry) {
          grade(id, facet, final);
          stats.n += 1;
          if (final > 1) stats.ok += 1; else stats.missed.add(id);
        }
        if (final === 1 && retry < 2) ctx.insert(quiz({ id, facet, retry: retry + 1 }, stats), 4);
        ctx.next();
      };
      if (!nodes) { settle(g); return; }
      reveal(ctx, ...nodes);
      const extra = ok && g === 3 && !retry && h("button", { class: "btn quiet", onclick: () => settle(2) }, "J'ai hésité");
      ctx.dock(dockLabel, () => settle(g), extra || undefined);
    };

    ctx.stage.append(h("p", { class: "eyebrow" }, ASK[facet], h("span", {}, retry ? "Deuxième essai" : alone ? "Sans aide" : THEMES[d.t])));

    if (facet === "n") {
      const byScope = alone && !d.np && Math.random() < 0.5;
      ctx.stage.append(h("p", { class: byScope ? "scope big" : "story" }, byScope ? d.p : d.s));
      const correction = () => [h("div", { class: "card slim" }, refBlock(d, "p"), hook("Le nom", d.h))];
      if (!alone) {
        const opts = nameOptions(d);
        ctx.stage.append(choices(ctx, opts, (ok, i) => finish(ok ? 3 : 1, [
          verdict(ok, ok ? "Exact." : `Non. ${opts[i].d.n} (${opts[i].d.y}), c'est autre chose : ${opts[i].d.q} ${opts[i].d.b}`), ...correction()])));
      } else {
        typed(ctx, { label: "Nom de la décision", mode: "text", hint: "L'orthographe approximative est acceptée." }, (value) => {
          const m = value && matchName(value, d);
          finish(m ? (m === "exact" ? 3 : 2) : 1, [
            verdict(m === "proche" ? "near" : !!m, m === "exact" ? "Exact." : m ? "Oui, à l'orthographe près." : value ? "Non, ce n'est pas celle-là." : "La voici."), ...correction()]);
        });
      }
    }

    if (facet === "y") {
      ctx.stage.append(h("h2", { class: "name big" }, `${d.j}, ${d.n}`), h("p", { class: "story small" }, d.s));
      const correction = () => [h("div", { class: "card slim" }, h("p", { class: "ref-top" }, h("b", { class: "year" }, String(d.y)), h("span", {}, d.d)), hook("L'année", d.a))];
      if (!alone) {
        ctx.stage.append(choices(ctx, yearOptions(d), (ok) => finish(ok ? 3 : 1, [verdict(ok, ok ? "Exact." : `Non, c'est ${d.y}.`), ...correction()]), "years"));
      } else {
        typed(ctx, { label: "Année", mode: "numeric" }, (value) => {
          const gap = value ? Math.abs(parseInt(value, 10) - d.y) : NaN;
          const g = gap === 0 ? 3 : gap <= 2 ? 2 : 1;
          finish(g, [verdict(g === 3 ? true : g === 2 ? "near" : false, g === 3 ? "Exact." : g === 2 ? `Presque : ${plural(gap, "an", "ans")} d'écart.` : `C'est ${d.y}.`), ...correction()]);
        });
      }
    }

    if (facet === "p") {
      ctx.stage.append(h("h2", { class: "name big" }, shortRef(d)));
      if (!alone) {
        const opts = scopeOptions(d);
        ctx.stage.append(choices(ctx, opts, (ok, i) => finish(ok ? 3 : 1, [
          verdict(ok, ok ? "Exact." : `Non, cette portée est celle de ${opts[i].d.n} (${opts[i].d.y}).`),
          h("div", { class: "card slim" }, h("p", {}, d.q, " ", h("b", {}, d.b)), hook("Le nom", d.h))]), "long"));
      } else {
        const ta = h("textarea", { rows: "3", "aria-label": "Ta réponse (facultatif)", placeholder: "Dis-la à voix haute, ou note quelques mots ici." });
        ctx.stage.append(ta);
        ctx.dock("Comparer", () => {
          ta.readOnly = true;
          const boxes = d.k.map((k) => h("label", { class: "check" }, h("input", { type: "checkbox" }), h("span", {}, k)));
          reveal(ctx, h("div", { class: "card slim" }, h("p", { class: "scope" }, d.p)),
            h("fieldset", { class: "checks" }, h("legend", {}, "Coche ce que tu avais retrouvé"), boxes));
          ctx.keys = (i) => boxes[i]?.querySelector("input").click();
          ctx.dock("Valider", () => {
            const share = boxes.filter((b) => b.querySelector("input").checked).length / boxes.length;
            finish(share >= 0.75 ? 3 : share >= 0.5 ? 2 : 1, null);
          });
        });
        if (matchMedia("(hover: hover)").matches) ta.focus();
      }
    }
  };
}

function typed(ctx, { label, mode, hint }, done) {
  let sent = false;
  const input = mode === "numeric" ? yearInput() : h("input", { type: "text", "aria-label": label, placeholder: label, autocomplete: "off", autocorrect: "off",
    autocapitalize: "off", spellcheck: "false", enterkeyhint: "done", maxlength: "90" });
  const submit = (value) => {
    if (sent) return;
    sent = true;
    input.blur();
    input.readOnly = true;
    input.form.querySelectorAll("button, .hint").forEach((b) => b.remove());
    done(value);
  };
  const give = h("button", { type: "button", class: "btn quiet", onclick: () => submit("") }, "Je ne sais plus");
  // Le bouton reste à côté du champ : sur iPhone, le clavier recouvre le bas de l'écran.
  ctx.stage.append(h("form", { class: "typed", onsubmit: (e) => { e.preventDefault(); if (input.value.trim()) submit(input.value.trim()); } },
    h("div", { class: "field" }, input, h("button", { type: "submit", class: "btn primary" }, "Vérifier")), hint && h("p", { class: "hint" }, hint), give));
  if (matchMedia("(hover: hover)").matches) input.focus();
}

// Deux questions sur la même décision ne se suivent pas si on peut l'éviter.
function spread(items) {
  const left = shuffle(items);
  const out = [];
  while (left.length) {
    const recent = out.slice(-3).map((x) => x.id);
    const i = left.findIndex((x) => !recent.includes(x.id));
    out.push(left.splice(Math.max(0, i), 1)[0]);
  }
  return out;
}

function weave(a, b) {
  const out = [];
  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    if (j >= b.length || (i < a.length && i * b.length <= j * a.length)) out.push(a[i++]);
    else out.push(b[j++]);
  }
  return out;
}

function start(root, freshIds, reviews, exit) {
  const stats = { n: 0, ok: 0, missed: new Set(), began: Date.now() };
  const before = Object.fromEntries(eligible().map((d) => [d.id, decisionState(d.id)]));
  const news = [
    ...freshIds.map((id, i) => discover(BY_ID[id], i + 1, freshIds.length)),
    ...["n", "p", "y"].flatMap((facet) => shuffle(freshIds).map((id) => quiz({ id, facet }, stats))),
  ];
  const steps = weave(news, spread(reviews).map((r) => quiz(r, stats)));
  runner(root, { steps, exit, onEnd: (ctx) => finale(ctx, stats, freshIds, before, exit) });
}

function finale(ctx, stats, freshIds, before, exit) {
  const up = eligible().filter((d) => before[d.id] < 3 && decisionState(d.id) === 3);
  const plan = todayPlan();
  const days = streak();
  ctx.stage.append(h("div", { class: "finale" },
    h("h1", {}, "Séance terminée"),
    h("p", { class: "lead" }, stats.n
      ? `${stats.ok} bonnes réponses sur ${stats.n}${freshIds.length ? `, ${plural(freshIds.length, "nouvelle décision", "nouvelles décisions")}` : ""}. ${days > 1 ? `${days} jours d'affilée.` : ""}`
      : "Rien à réviser pour l'instant."),
    up.length > 0 && h("p", {}, `Devenues solides : ${up.map((d) => d.n).join(", ")}.`),
    wall(eligible(), { fresh: [...freshIds, ...up.map((d) => d.id)] }), legend(),
    stats.missed.size > 0 && h("section", {}, h("h2", {}, "À revoir demain"),
      h("ul", { class: "rows" }, [...stats.missed].map((id) => h("li", {}, h("a", { class: "row", href: `#/arret/${id}` },
        h("b", { class: "yr" }, String(BY_ID[id].y)), h("span", { class: "grow" }, h("strong", {}, BY_ID[id].n), h("small", {}, BY_ID[id].b)))))))));
  const more = plan.reviews.length > 0 && h("button", { class: "btn quiet", onclick: () => window.dispatchEvent(new HashChangeEvent("hashchange")) }, "Continuer à réviser");
  ctx.dock("Terminer", () => { location.hash = exit; }, more || undefined);
}

export function daily(root) {
  const plan = todayPlan();
  start(root, plan.fresh, plan.reviews, "#/");
}
export function weak(root) { start(root, [], weakItems(12), "#/entrainement"); }
export function one(root, id) {
  const back = `#/arret/${id}`;
  if (!S.f[id]) start(root, [id], [], back);
  else start(root, [], ["n", "y", "p"].map((facet) => ({ id, facet })), back);
}
export function theme(root, t) {
  const pool = eligible().filter((d) => d.t === t);
  start(root, [], weakItems(15, pool), "#/arrets");
}
export const todayCount = () => dayTotals(dayOf())[0];
export { fullRef };
