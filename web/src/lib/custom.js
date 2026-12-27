/* What a learner can add under Customize, and its form as a file. The same limits as in functions/amen/lib/custom.js,
   which checks everything again. */
import { size } from "./files.js";
import { MODES } from "../config.js";

export const KINDS = ["skill", "hook", "plugin", "server"], MAX_GUIDE = 2000, MAX_OWN = 20, MAX_PART = 5, MAX_PROMPTS = 6, MAX_PROMPT = 300;
/* what each moment can set off. "ask" only writes in the box */
export const HOOKS = { chat: ["mode", "skill", "ask"], answer: ["note", "ask"], done: ["ask"] };
export const newId = () => "my-" + [...crypto.getRandomValues(new Uint8Array(8))].map(n => "abcdefghijklmnopqrstuvwxyz0123456789"[n % 36]).join("");
export const blank = kind => ({ id: "", kind, name: "", about: "", ...{ skill: { guide: "" }, hook: { when: "chat", then: "mode", value: "guide" }, plugin: { skills: [], hooks: [], prompts: [] }, server: { url: "" } }[kind] });

const line = (v, max) => String(v ?? "").replace(/[\s<>]+/g, " ").trim().slice(0, max), list = v => (Array.isArray(v) ? v : []);
const guide = v => String(v ?? "").replace(/\r\n?/g, "\n").trim();
const hook = h => (HOOKS[h?.when]?.includes(h.then) && (h.then !== "mode" || MODES.includes(h.value)) ? { when: h.when, then: h.then, value: h.then === "note" ? "" : line(h.value, MAX_PROMPT) } : null);

/** Only the parts that a kind has: for a file, and before sending. */
export function pure(x) {
  const base = { kind: x.kind, name: line(x.name, 40), about: line(x.about, 120) };
  if (x.kind === "skill") return { ...base, guide: guide(x.guide) };
  if (x.kind === "hook") return { ...base, ...hook(x) };
  if (x.kind === "server") return { ...base, url: String(x.url).trim() };
  return { ...base, skills: list(x.skills).slice(0, MAX_PART).map(s => ({ name: line(s?.name, 40), about: line(s?.about, 120), guide: guide(s?.guide) })), hooks: list(x.hooks).slice(0, MAX_PART).map(hook).filter(Boolean), prompts: list(x.prompts).slice(0, MAX_PROMPTS).map(p => line(p, MAX_PROMPT)).filter(Boolean) };
}
/** "" when it can be saved, or the name of what is wrong in i18n.js. */
export function wrong(x) {
  const p = pure(x);
  if (!p.name) return "cuNoName";
  if ([p, ...list(p.skills)].some(s => s.guide && size(s.guide) > MAX_GUIDE)) return "skillLong";
  if (p.kind === "skill" && !p.guide) return "cuNoGuide";
  if (p.kind === "hook" && (!p.when || (p.then !== "note" && !p.value))) return "cuNoHook";
  if (p.kind === "plugin" && (p.skills.some(s => !s.name || !s.guide) || !(p.skills.length + p.hooks.length + p.prompts.length))) return "cuNoPlugin";
  if (p.kind === "server" && !/^https:\/\/[^\s/]+\.[^\s/]+/.test(p.url)) return "cuNoServer";
  return "";
}

/** A file somebody made: JSON of any kind here, or Markdown or plain text as a skill. Returns a draft, or null. */
export function fromFile(name, text) {
  text = String(text).replace(/^\ufeff/, "");
  if (/\.json$/i.test(name)) {
    let d; try { d = JSON.parse(text); } catch { return null; }
    if (!d || !KINDS.includes(d.kind) || d.kind === "server") return null;
    return { ...blank(d.kind), ...pure(d) };
  }
  const m = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(text.replace(/\r\n?/g, "\n"));
  /* a value may go on over the next lines, which start with a space */
  const head = m ? Object.fromEntries(m[1].replace(/^([\w-]+:)[ \t]*[>|][+-]?[ \t]*$/gm, "$1").replace(/\n[ \t]+/g, " ").split("\n").map(l => [l.slice(0, l.indexOf(":")).trim().toLowerCase(), l.slice(l.indexOf(":") + 1).trim().replace(/^(["'])(.*)\1$/, "$2")])) : {};
  if (!(m ? m[2] : text).trim()) return null;
  return { ...blank("skill"), name: line(head.name || name.replace(/\.\w+$/, "").replace(/[-_]+/g, " "), 40), about: line(head.about || head.description, 120), guide: guide(m ? m[2] : text) };
}
export const plainName = (name, other) => name.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, "-").replace(/^-|-$/g, "") || other;
export function saveAs(name, content, type) {
  const url = URL.createObjectURL(new Blob([content], { type })), a = document.createElement("a");
  a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
export const toFile = x => saveAs(plainName(x.name, x.kind) + ".json", JSON.stringify({ madeWith: "CTD Thozhan AI", ...pure(x) }, null, 2), "application/json");
