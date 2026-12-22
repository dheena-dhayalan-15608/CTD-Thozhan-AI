/* Asks every question to every model that has a key in .env, and saves the answers in evaluation/results/.
     npm run eval                                 all models with a key
     npm run eval -- --models sarvam-105b --only ta,tl --limit 10
   Answers already saved are skipped, so a run stopped by a daily limit carries on where it was. Delete a
   model's file to start it again (do that after changing persona.js or the lessons). */
import { createRequire } from "node:module";
import { appendFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { QUESTIONS } from "./questions.mjs";
import { MODELS } from "./models.mjs";
import { check } from "./check.mjs";

const require = createRequire(import.meta.url);
const { createProvider } = require("../functions/amen/lib/provider.js");
const { systemPrompt } = require("../functions/amen/lib/persona.js");
const { createSearch } = require("../functions/amen/lib/lessons.js");
const search = createSearch(require("../functions/amen/data/lessons.json"));

const env = new URL("../.env", import.meta.url);
if (existsSync(env)) process.loadEnvFile(env);
const arg = name => { const i = process.argv.indexOf("--" + name); return i < 0 ? "" : process.argv[i + 1] || ""; };
const wanted = arg("models").split(",").filter(Boolean), langs = arg("only").split(",").filter(Boolean), limit = Number(arg("limit")) || Infinity;
for (const m of wanted) if (!MODELS[m]) { console.error(`There is no model called ${m}. Choose from: ${Object.keys(MODELS).join(", ")}`); process.exit(1); }

const dir = process.env.EVAL_DIR || fileURLToPath(new URL("./results/", import.meta.url));
mkdirSync(dir, { recursive: true });
const wait = s => new Promise(r => setTimeout(r, s * 1000));
const questions = QUESTIONS.filter(q => !langs.length || langs.includes(q.lang)).slice(0, limit);

async function ask(provider, q) {
  const messages = q.turns.map((content, i) => ({ role: i % 2 ? "assistant" : "user", content }));
  const last = q.turns.at(-1), hits = search(last.length < 40 && q.turns.length > 2 ? q.turns.at(-3) + " " + last : last);
  const system = systemPrompt({ mode: q.mode, lang: q.lang === "en" ? "en" : "ta", hits, base: provider.base });
  const started = Date.now();
  let text = "", finish = "";
  for await (const p of provider.stream({ messages: [{ role: "system", content: system }, ...messages], deadline: started + 90000 })) { text += p.text || ""; finish = p.finish || finish; }
  return { text, finish, seconds: Math.round((Date.now() - started) / 100) / 10 };
}

async function run(name) {
  const m = MODELS[name], key = process.env[m.key];
  if (!key) { console.log(`${name}: skipped, there is no ${m.key} in .env`); return; }
  const file = dir + (dir.endsWith("/") ? "" : "/") + name + ".jsonl";
  const done = new Set(existsSync(file) ? readFileSync(file, "utf8").split("\n").filter(Boolean).map(l => JSON.parse(l).id) : []);
  const provider = createProvider({ AMEN_BASE_URL: process.env.EVAL_URL || m.url, AMEN_API_KEY: key, AMEN_MODEL: m.model, AMEN_FALLBACK_MODEL: "none", AMEN_MAX_TOKENS: String(m.maxTokens || 1600), ...(m.extra ? { AMEN_EXTRA: JSON.stringify(m.extra) } : {}) }, { log: { error() {} } });
  const todo = questions.filter(q => !done.has(q.id)), gap = process.env.EVAL_GAP ? Number(process.env.EVAL_GAP) : m.gap;
  console.log(`${name}: ${todo.length} to ask, ${questions.length - todo.length} already saved`);
  for (const [i, q] of todo.entries()) {
    let got = null;
    for (let attempt = 1; !got; attempt++) {
      try { got = await ask(provider, q); }
      catch (e) {
        if (e.code === "not_ready") { console.log(`${name}: the host refused the key in ${m.key}.`); return; }
        if (attempt === 4) { console.log(`${name}: stopped at ${q.id} (${e.code || e.message}). If the day's allowance is used up, run this again tomorrow; it carries on from here.`); return; }
        await wait((process.env.EVAL_GAP ? 0.01 : 30) * attempt);
      }
    }
    const problems = check(q, got.text);
    appendFileSync(file, JSON.stringify({ id: q.id, ...got }) + "\n");
    console.log(`  ${q.id} ${got.seconds}s ${problems.length ? "✗ " + problems.join("; ") : "✓"}`);
    if (i < todo.length - 1) await wait(gap);
  }
}
for (const name of wanted.length ? wanted : Object.keys(MODELS)) await run(name);
console.log("Next: npm run eval:report");
