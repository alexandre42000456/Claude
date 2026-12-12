import { BY_ID, JURIDICTIONS, shortRef } from "../data/index.js";
import { CAS } from "../data/cas.js";
import { FILS } from "../data/fils.js";
import { h, plural, yearInput } from "./ui.js";
import { runner, choices, verdict, reveal } from "./runner.js";
import { S, eligible, logAnswer, record } from "./store.js";
import { shuffle, matchName } from "./quiz.js";
import { hook, refBlock } from "./session.js";

const MENU = "#/entrainement";

// Les jeux piochent dans les décisions déjà découvertes dès qu'il y en a assez.
function pool(min) {
  const seen = eligible().filter((d) => S.f[d.id]);
  return seen.length >= min ? seen : eligible();
}

function score(ctx, game, pts, max, again, text) {
  const old = S.games[game]?.[0];
  record(game, pts);
  ctx.stage.append(h("div", { class: "finale" },
    h("h1", {}, `${pts} sur ${max}`),
    h("p", { class: "lead" }, text),
    old != null && h("p", {}, pts > old ? `Ton ancien record était de ${old}.` : `Ton record : ${old}.`)));
  ctx.dock("Rejouer", again, h("a", { class: "btn quiet", href: MENU }, "Terminer"));
}

// ---- La frise : placer chaque décision entre deux autres ----
export function timeline(root) {
  const HAND = 8;
  const used = new Set();
  const cards = [];
  for (const d of shuffle(pool(12))) if (!used.has(d.y) && cards.length < HAND + 1) { used.add(d.y); cards.push(d); }
  const placed = [cards.shift()];
  const good = new Set();
  let pts = 0;

  const line = (d, isNew) => h("li", { class: `placed${isNew ? " new" : ""}` }, h("b", { class: "yr" }, String(d.y)), h("span", {}, h("strong", {}, d.n), h("small", {}, d.j)));

  const step = (d) => (ctx) => {
    const list = h("ol", { class: "timeline" });
    const draw = (active) => {
      list.replaceChildren();
      for (let i = 0; i <= placed.length; i++) {
        if (active) list.append(h("li", {}, h("button", { class: "slot", onclick: () => put(i) },
          i === 0 ? "Avant" : i === placed.length ? "Après" : "Ici")));
        if (placed[i]) list.append(line(placed[i], !active && placed[i] === d));
      }
    };
    const put = (i) => {
      const ok = (i === 0 || placed[i - 1].y < d.y) && (i === placed.length || d.y < placed[i].y);
      placed.push(d);
      placed.sort((a, b) => a.y - b.y);
      if (ok) { pts += 1; good.add(d.id); }
      logAnswer(ok, ctx.ms());
      draw(false);
      card.replaceChildren(verdict(ok, ok ? `Bien placé : ${d.y}.` : `Non : c'est ${d.y}.`), h("p", { class: "name" }, d.n), hook("L'année", d.a));
      ctx.dock("Continuer", ctx.next);
      scrollTo({ top: 0, behavior: "auto" });
    };
    const card = h("div", { class: "card hand" }, h("p", { class: "ref-top" }, h("span", { class: "jur" }, d.j)), h("p", { class: "name" }, d.n), h("p", { class: "mini" }, d.s));
    draw(true);
    ctx.stage.append(h("p", { class: "eyebrow" }, "Où la placer ?", h("span", {}, plural(placed.length, "repère posé", "repères posés"))), card, list);
  };
  runner(root, { steps: cards.map(step), exit: MENU,
    onEnd: (ctx) => {
      ctx.stage.append(h("ol", { class: "timeline end" }, placed.map((d) => line(d, good.has(d.id)))));
      const list = ctx.stage.firstChild;
      score(ctx, "frise", pts, HAND, () => timeline(root), "Les décisions en bleu sont celles que tu as bien placées.");
      ctx.stage.append(list);
    } });
}

// ---- Mises en situation : quelle décision citer ? ----
export function cases(root) {
  const ok = new Set(eligible().map((d) => d.id));
  const list = shuffle(CAS.filter((c) => ok.has(c.r))).slice(0, 10);
  let pts = 0;
  const step = (c) => (ctx) => {
    const opts = shuffle([c.r, ...c.o]).map((id) => ({ label: shortRef(BY_ID[id]), ok: id === c.r, id }));
    ctx.stage.append(h("p", { class: "eyebrow" }, "Quelle décision citer ?", h("span", {}, "Cas inventé")), h("p", { class: "story" }, c.s),
      choices(ctx, opts, (good) => {
        if (good) pts += 1;
        logAnswer(good, ctx.ms());
        reveal(ctx, verdict(good, good ? "Exact." : "Pas celle-là."), h("div", { class: "card slim" }, refBlock(BY_ID[c.r], "p"), h("p", {}, c.e)));
        ctx.dock("Continuer", ctx.next);
      }));
  };
  runner(root, { steps: list.map(step), exit: MENU, onEnd: (ctx) => score(ctx, "cas", pts, list.length, () => cases(root), "Reconnaître la bonne décision dans une situation nouvelle, c'est exactement ce qu'on te demandera.") });
}

// ---- Jour J : la référence complète à partir de la portée ----
export function examDay(root) {
  const list = shuffle(pool(8)).slice(0, 8);
  let pts = 0;
  const step = (d) => (ctx) => {
    let jur = "";
    const chips = Object.keys(JURIDICTIONS).map((j) => h("button", { type: "button", class: "chip", "aria-pressed": "false", onclick: (e) => {
      if (sent) return;
      jur = j;
      chips.forEach((c) => c.setAttribute("aria-pressed", String(c === e.currentTarget)));
    } }, j));
    let sent = false;
    const year = yearInput();
    const name = h("input", { type: "text", "aria-label": "Nom", placeholder: "Nom", autocomplete: "off", autocorrect: "off", autocapitalize: "off", spellcheck: "false", enterkeyhint: "done" });
    const submit = h("button", { type: "submit", class: "btn primary" }, "Vérifier");
    const check = () => {
      if (sent) return;
      sent = true;
      submit.remove();
      document.activeElement?.blur();
      year.readOnly = name.readOnly = true;
      const r = [jur === d.j, parseInt(year.value, 10) === d.y, !!matchName(name.value, d)];
      const n = r.filter(Boolean).length;
      pts += n;
      logAnswer(n === 3, ctx.ms());
      reveal(ctx, h("ul", { class: "marks" }, ["Juridiction", "Année", "Nom"].map((l, i) => h("li", {}, verdict(r[i], l)))),
        h("div", { class: "card slim" }, refBlock(d, "p"), hook("Le nom", d.h), hook("L'année", d.a)));
      ctx.dock("Continuer", ctx.next);
    };
    ctx.stage.append(h("p", { class: "eyebrow" }, "Cite la décision", h("span", {}, "Comme dans la copie")), h("p", { class: "scope big" }, d.np ? d.s : d.p),
      h("form", { class: "typed cite", onsubmit: (e) => { e.preventDefault(); check(); } }, h("div", { class: "chips", role: "group", "aria-label": "Juridiction" }, chips), year, name, submit));
  };
  runner(root, { steps: list.map(step), exit: MENU, onEnd: (ctx) => score(ctx, "jourj", pts, list.length * 3, () => examDay(root), "Trois points par décision : juridiction, année, nom. C'est le format attendu : « CE, 1933, Benjamin ».") });
}

// ---- Fil rouge : remettre une évolution dans l'ordre ----
export function rebuild(root, f) {
  const ok = new Set(eligible().map((d) => d.id));
  const order = f.e.filter(([id]) => ok.has(id));
  const back = `#/fil/${f.id}`;
  let errors = 0;
  runner(root, { exit: back, steps: [(ctx) => {
    const done = [];
    const list = h("ol", { class: "timeline" });
    const msg = h("div", { "aria-live": "polite" });
    const cards = shuffle(order).map(([id, why]) => h("button", { class: "choice", onclick: (e) => {
      const good = id === order[done.length][0];
      logAnswer(good, 5000);
      if (!good) {
        errors += 1;
        const want = BY_ID[order[done.length][0]];
        msg.replaceChildren(verdict(false, `Pas encore. Indice : ${want.q}`));
        return;
      }
      done.push(id);
      e.currentTarget.remove();
      msg.replaceChildren();
      list.append(h("li", { class: "placed new" }, h("b", { class: "yr" }, String(BY_ID[id].y)), h("span", {}, h("strong", {}, BY_ID[id].n), h("small", {}, why))));
      if (done.length === order.length) {
        msg.replaceChildren(verdict(true, errors ? `Histoire reconstituée avec ${plural(errors, "erreur", "erreurs")}.` : "Histoire reconstituée sans erreur."));
        record(`fil-${f.id}`, order.length - Math.min(errors, order.length));
        ctx.dock("Terminer", () => { location.hash = back; });
      }
    } }, h("span", {}, BY_ID[id].n)));
    ctx.stage.append(h("p", { class: "eyebrow" }, "Remets l'histoire dans l'ordre"), h("h1", {}, f.n), h("p", { class: "lead" }, f.r), list, msg, h("div", { class: "choices" }, cards));
  }], onEnd: () => { location.hash = back; } });
}

export { FILS };
