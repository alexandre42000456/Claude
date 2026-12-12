import { h, icon } from "./ui.js";

// Enchaîne des étapes plein écran : séance, jeux. Chaque étape est une fonction (ctx) => void.
// ctx : stage (zone de contenu), dock(libellé, action), next(), insert(étape, décalage), keys (raccourcis 1-4), ms()
export function runner(root, { steps, onEnd, exit }) {
  let i = -1;
  let ctx;
  const bar = h("i", {});
  const meter = h("div", { class: "meter", role: "progressbar", "aria-label": "Avancement", "aria-valuemin": "0", "aria-valuemax": "100" }, bar);
  const stage = h("main", { class: "stage", tabindex: "-1" });
  const dock = h("footer", { class: "dock" });
  const quit = h("a", { class: "icon-btn", href: exit, "aria-label": "Quitter" }, icon("fermer"));
  root.replaceChildren(h("div", { class: "run" }, h("header", { class: "run-head" }, quit, meter), stage, dock));

  function next() {
    i += 1;
    const pct = Math.round((i / steps.length) * 100);
    bar.style.width = pct + "%";
    meter.setAttribute("aria-valuenow", pct);
    stage.replaceChildren();
    dock.replaceChildren();
    scrollTo(0, 0);
    const start = Date.now();
    ctx = {
      stage,
      next,
      insert: (step, offset) => steps.splice(Math.min(steps.length, i + offset), 0, step),
      ms: () => Date.now() - start,
      keys: null,
      dock(label, action, extra) {
        const b = h("button", { class: "btn primary", onclick: action }, label);
        dock.replaceChildren(...[extra, b].filter(Boolean));
        if (matchMedia("(hover: hover)").matches) b.focus({ preventScroll: true });
        return b;
      },
    };
    if (i >= steps.length) { document.removeEventListener("keydown", onKey); onEnd(ctx); return; }
    stage.focus({ preventScroll: true });
    steps[i](ctx);
  }

  function onKey(e) {
    if (!root.contains(stage)) { document.removeEventListener("keydown", onKey); return; }
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName);
    if (e.key === "Escape") { location.hash = exit; return; }
    if (typing) return;
    const digit = /^(?:Digit|Numpad)([1-9])$/.exec(e.code); // la touche, pas le caractère : marche aussi en AZERTY
    if (digit) ctx.keys?.(digit[1] - 1);
    if (e.key === "Enter" && !/^(BUTTON|A|SUMMARY)$/.test(document.activeElement?.tagName)) {
      e.preventDefault();
      dock.querySelector(".primary")?.click();
    }
  }
  document.addEventListener("keydown", onKey);
  next();
}

// Question à choix : marque la bonne réponse, puis appelle after(juste, indice)
export function choices(ctx, options, after, cls = "") {
  let done = false;
  const buttons = options.map((o, i) => h("button", { class: "choice", onclick: () => pick(i) },
    h("kbd", { "aria-hidden": "true" }, String(i + 1)), h("span", {}, o.label)));
  function pick(i) {
    if (done || !options[i]) return;
    done = true;
    buttons.forEach((b, j) => {
      b.disabled = true;
      if (options[j].ok) { b.classList.add("ok"); b.append(icon("oui", 20)); }
      else if (j === i) { b.classList.add("ko"); b.append(icon("fermer", 20)); }
      else b.classList.add("off");
    });
    after(options[i].ok, i);
  }
  ctx.keys = pick;
  return h("div", { class: `choices ${cls}` }, buttons);
}

export function verdict(ok, text) {
  return h("p", { class: `verdict ${ok === true ? "good" : ok === "near" ? "near" : "bad"}` }, icon(ok ? "oui" : "fermer", 20), h("span", {}, text));
}

export function reveal(ctx, ...nodes) {
  const box = h("section", { class: "after", "aria-live": "polite" }, nodes);
  ctx.stage.append(box);
  requestAnimationFrame(() => {
    const r = box.getBoundingClientRect();
    const limit = innerHeight - 96; // place du bouton « Continuer »
    if (r.bottom > limit) scrollBy({ top: Math.min(r.bottom - limit, r.top - 72), behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  });
  return box;
}
