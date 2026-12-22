/* Writes functions/amen/data/lessons.json from CTD's Niral Stack, so Amen can answer from the lessons.
   Run it again whenever the lessons change:
     node scripts/build-lessons.mjs ../CTD-Niral-Stack
   Quiz questions, tasks and their answers are left out on purpose, so Amen cannot give them away. */
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const repo = process.argv[2];
if (!repo) { console.error("Give the path of the CTD-Niral-Stack folder."); process.exit(1); }
const load = p => import(pathToFileURL(resolve(repo, "web/src", p)).href);
const { COURSES, NODES, NODES1, NODESC, DEEP, ERRORS } = await load("data/content.js");
const { TA } = await load("i18n/ta.js");

const text = h => String(h)
  .replace(/<\/?code>/g, "`").replace(/<[^>]+>/g, "")
  .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").trim();

const NODE = Object.fromEntries([...NODESC, ...NODES, ...NODES1].map(n => [n.id, n]));
const lessons = [];
for (const course of COURSES) for (const section of course.sections) for (const id of section.ids) {
  const n = NODE[id];
  if (!n) continue;                       // checkpoints and projects
  const ta = TA.lessons[id] || {};
  const words = (n.G || []).map(g => text(g[0])).join(", ");
  const chunks = [{ kind: "ideas", words, text: [n.why, ...n.L, ...(DEEP[id] || [])].map(text).join("\n") }];
  if (n.an) chunks[0].text += "\nAn everyday comparison: " + text(n.an);
  if (n.ex) {
    const ex = [text(n.ex.t), n.ex.code ? "```\n" + n.ex.code + "\n```" : "", ...(n.ex.walk || []).map(text)].filter(Boolean).join("\n");
    chunks.push({ kind: "example", text: ex });
  }
  const rest = [...(n.M || []).map(m => "Common mistake: " + m.map(text).join(" ")), ...(n.G || []).map(g => text(g[0]) + ": " + text(g[1]))];
  if (rest.length) chunks.push({ kind: "words", words, text: rest.join("\n") });
  lessons.push({ id, title: text(n.t), titleTa: ta.t || "", courseName: course.name, href: "lesson-" + id, chunks });
}
lessons.push({
  id: "errors", title: "Python error help", titleTa: "", courseName: "Python", href: "errors",
  chunks: ERRORS.map(e => ({ kind: "error", words: text(e[0]), text: `${text(e[0])}\nWhat it means: ${text(e[1])}\nAsk yourself: ${text(e[2])}` }))
});

const out = resolve(dirname(fileURLToPath(import.meta.url)), "../functions/amen/data/lessons.json");
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify({ lessons }, null, 1) + "\n");
console.log(`Wrote ${lessons.length} lessons, ${lessons.reduce((a, l) => a + l.chunks.length, 0)} notes.`);
