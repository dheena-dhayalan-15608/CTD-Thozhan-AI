/* A plugin as a zip file: plugin.json (its name, one line about it, hooks and questions) and skills/<name>/SKILL.md. The
   zips of other AI tools have the same places for the name and the skills, so those are found too. It is read in this
   browser. Only plugin.json and the guides are taken out of it: nothing in a zip is ever run, and hooks are only the few
   fixed ones in custom.js. */
import { size } from "./files.js";
import { blank, fromFile, plainName, pure, saveAs, wrong, HOOKS, MAX_GUIDE, MAX_PART, MAX_PROMPTS } from "./custom.js";
import { MODES } from "../config.js";

const MAX_ZIP = 2 * 1024 * 1024, MAX_ENTRY = 200000, MAX_GUIDES = 40, MAX_ALL = 5 * 1024 * 1024;
const HEAD = /(?:^|\/)plugin\.json$/i, GUIDE = /(?:^|\/)skills\/(?:.*\/)?([^/]+)\/skill\.md$|(?:^|\/)skills\/([^/]+)\.md$/i, JUNK = /(?:^|\/)(?:__MACOSX\/|\.DS_Store$|Thumbs\.db$)|\/$/;
export class ZipError extends Error { constructor(code, words = {}) { super(code); this.code = code; this.words = words; } }
export const isZip = file => /\.zip$/i.test(file.name) || /zip/.test(file.type);
const list = v => (Array.isArray(v) ? v : []);

/** site: the ids of CTD's skills, which a hook may use too. Gives { plugin, left }: the draft, and how many files were not used. */
export async function fromZip(file, site = []) {
  if (file.size > MAX_ZIP) throw new ZipError("cuZipBig");
  const { unzipSync, strFromU8 } = await import("fflate"), names = [];
  let files, guides = 0, room = MAX_ALL;
  try {
    /* the size a zip gives for a file is also all the room it gets, and there is a limit for all of them together, so a small zip cannot fill the memory */
    files = unzipSync(new Uint8Array(await file.arrayBuffer()), { filter: f => { if (JUNK.test(f.name)) return false; names.push(f.name); return f.originalSize <= MAX_ENTRY && (HEAD.test(f.name) || (GUIDE.test(f.name) && ++guides <= MAX_GUIDES)) && (room -= f.originalSize) >= 0; } });
  } catch { throw new ZipError("cuZipBad"); }
  /* the plugin.json nearest to the top says where the plugin starts: often in a folder of its own */
  const depth = n => n.split("/").length, head = Object.keys(files).filter(n => HEAD.test(n)).sort((a, b) => depth(a) - depth(b))[0];
  const top = head ? head.replace(/(?:\.claude-plugin\/)?plugin\.json$/i, "") : "";
  let about = {};
  if (head) { try { about = JSON.parse(strFromU8(files[head]).replace(/^\ufeff/, "")); } catch { throw new ZipError("cuZipJson"); } if (!about || typeof about !== "object" || Array.isArray(about)) throw new ZipError("cuZipJson"); }
  const skills = Object.keys(files).filter(n => n.startsWith(top) && GUIDE.test(n)).sort().map(n => {
    const m = GUIDE.exec(n), folder = m[1] || m[2], s = fromFile(folder + ".md", strFromU8(files[n]));
    if (!s) throw new ZipError("cuZipEmpty", { x: folder });
    if (size(s.guide) > MAX_GUIDE) throw new ZipError("cuZipLong", { x: s.name });
    return { ...s, folder };
  });
  const asks = list(about.questions || about.prompts), rules = list(about.hooks);
  if (skills.length > MAX_PART || rules.length > MAX_PART || asks.length > MAX_PROMPTS) throw new ZipError("cuTooMany");
  const hooks = rules.map((h, i) => {
    let value = String(h?.value ?? "").trim();
    if (h?.then === "skill") { /* the folder first: two names can differ only in capitals, but no two folders are the same */
      const find = is => skills.findIndex(is), at = [find(s => s.folder === value), find(s => s.name === value), find((s, k) => "#" + k === value)].find(k => k >= 0) ?? -1;
      value = at >= 0 ? "#" + at : site.includes(value) ? value : ""; }
    if (!HOOKS[h?.when]?.includes(h.then) || (h.then === "mode" && !MODES.includes(value)) || (h.then !== "note" && !value)) throw new ZipError("cuZipHook", { n: i + 1 });
    return { when: h.when, then: h.then, value };
  });
  const own = String(about.name || top.split("/").slice(-2)[0] || file.name.replace(/\.zip$/i, "")), plugin = { ...blank("plugin"), ...pure({ kind: "plugin", name: /\s/.test(own) ? own : own.replace(/[-_]+/g, " "), about: about.about || about.description, skills, hooks, prompts: asks }) };
  const bad = wrong(plugin);
  if (bad) throw new ZipError(bad);
  return { plugin, left: names.length - skills.length - (head ? 1 : 0) };
}

export async function toZip(x) {
  const { zipSync, strToU8 } = await import("fflate"), p = pure(x), folders = [];
  for (const s of p.skills) { const n = plainName(s.name, "skill"); let free = n; for (let k = 2; folders.includes(free); k++) free = n + "-" + k; folders.push(free); }
  const hooks = p.hooks.map(h => (h.then === "skill" && h.value[0] === "#" ? { ...h, value: folders[h.value[1]] } : h));
  const files = { "plugin.json": strToU8(JSON.stringify({ name: p.name, about: p.about, hooks, questions: p.prompts }, null, 2)) };
  /* quotes around the whole of it are taken off when it is read, so a text with quotes of its own there gets others outside */
  const line = v => (/^(["']).*\1$/.test(v) ? (v[0] === '"' ? `'${v}'` : `"${v}"`) : v);
  p.skills.forEach((s, i) => { files[`skills/${folders[i]}/SKILL.md`] = strToU8(`---\nname: ${line(s.name)}\ndescription: ${line(s.about)}\n---\n\n${s.guide}\n`); });
  saveAs(plainName(p.name, "plugin") + ".zip", zipSync(files), "application/zip");
}

/* a small plugin to start from, in the language of the page */
const SAMPLE = {
  en: { name: "Fractions pack", about: "One small sum at a time", skills: [{ name: "Fraction coach", about: "Teaches fractions with a picture", guide: "Ask which class the learner is in.\nExplain one idea with a small picture made of letters.\nGive one sum and wait for the answer.\nIf it is wrong, show the step that went wrong, not the answer." }], hooks: [{ when: "chat", then: "skill", value: "#0" }], prompts: ["Teach me to add fractions", "Give me five sums on fractions"] },
  ta: { name: "பின்னத் தொகுப்பு", about: "ஒரு நேரத்தில் ஒரு சிறிய கணக்கு", skills: [{ name: "பின்ன ஆசிரியர்", about: "படத்துடன் பின்னங்களைக் கற்பிக்கும்", guide: "மாணவர் எந்த வகுப்பு என்று கேளுங்கள்.\nஒரு கருத்தை மட்டும் சிறிய படத்துடன் விளக்குங்கள்.\nஒரு கணக்கு கொடுத்து, பதிலுக்குக் காத்திருங்கள்.\nதவறானால், எந்தப் படியில் தவறு என்று காட்டுங்கள்." }], hooks: [{ when: "chat", then: "skill", value: "#0" }], prompts: ["பின்னங்களைக் கூட்டக் கற்றுக்கொடு", "பின்னங்களில் ஐந்து கணக்குகள் கொடு"] }
};
export const sample = lang => toZip({ kind: "plugin", ...(SAMPLE[lang] || SAMPLE.en) });
