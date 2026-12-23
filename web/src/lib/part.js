/* The part of a file is written in English for the model ("pages 1-3 of 12"); this says it in the learner's language. */
import { t } from "../i18n.js";
export function partName(part) {
  const m = /^(pages?|part) (\d+)(?:-(\d+))? of (\d+)(?:, piece (\d+))?$/.exec(part || "");
  if (!m) return part || "";
  const [, kind, from, to, of, piece] = m;
  return t(kind === "part" ? "partOf" : to ? "pagesOf" : "pageOf", { a: from, b: to, of }) + (piece ? ` (${piece})` : "");
}
