import { PART1 } from "./decisions-1.js";
import { PART2 } from "./decisions-2.js";

export const DECISIONS = [...PART1, ...PART2];
export const BY_ID = Object.fromEntries(DECISIONS.map((d) => [d.id, d]));

export const THEMES = {
  1: "Le juge administratif",
  2: "Les sources",
  3: "L'acte administratif",
  4: "Service public et contrat",
  5: "La police administrative",
  6: "La responsabilité",
  7: "Le contrôle du juge",
  8: "La fonction publique",
  9: "Hors GAJA",
  10: "Les grands principes",
  11: "Contrôles, garde à vue, force",
  12: "Surveillance et vie privée",
  13: "L'état d'urgence",
  14: "Expression et manifestation",
  15: "Religion et laïcité",
  16: "Dignité et détention",
};

export const JURIDICTIONS = {
  TC: "Tribunal des conflits",
  CE: "Conseil d'État",
  CC: "Conseil constitutionnel",
  CEDH: "Cour européenne des droits de l'homme",
  CJUE: "Cour de justice de l'Union européenne",
  "Cass.": "Cour de cassation",
};

// « CE, Ass., 20 octobre 1989, Nicolo »
export function fullRef(d) {
  const main = [d.j, d.f, d.d, d.full || d.n].filter(Boolean).join(", ");
  return main + (d.num ? ` (${d.num})` : "") + (d.bis ? ` ; ${d.bis}` : "");
}

// Le format attendu dans la copie : « CE, 1933, Benjamin »
export const shortRef = (d) => `${d.j}, ${d.y}, ${d.n}`;
