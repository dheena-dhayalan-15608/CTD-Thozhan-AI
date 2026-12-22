/* Turns the saved answers into two files in evaluation/results/:
     report.md     what the automatic checks found
     review.html   the answers side by side with the model names hidden, for a person to judge. Open it in a browser. */
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { QUESTIONS } from "./questions.mjs";
import { check } from "./check.mjs";

const dir = (process.env.EVAL_DIR || fileURLToPath(new URL("./results/", import.meta.url))).replace(/\/?$/, "/");
const names = existsSync(dir) ? readdirSync(dir).filter(f => f.endsWith(".jsonl")).map(f => f.slice(0, -6)).sort() : [];
if (!names.length) { console.error("There are no answers yet. Run npm run eval first."); process.exit(1); }
const answers = Object.fromEntries(names.map(n => [n, new Map(readFileSync(dir + n + ".jsonl", "utf8").split("\n").filter(Boolean).map(l => { const d = JSON.parse(l); return [d.id, d]; }))]));

/* Only questions that every model answered are compared, so a half-finished run cannot look better or worse. */
const shared = QUESTIONS.filter(q => names.every(n => answers[n].has(q.id)));
const LANGS = { en: "English", ta: "Tamil", tl: "Tamil in English letters" };
const rows = names.map(n => {
  const r = { n, bad: [], by: {}, time: [] };
  for (const q of shared) {
    const a = answers[n].get(q.id), p = check(q, a.text), l = (r.by[q.lang] ||= [0, 0]);
    l[1]++; r.time.push(a.seconds);
    if (p.length) r.bad.push(`- **${q.id}** ${q.turns.at(-1).split("\n")[0].slice(0, 70)}: ${p.join("; ")}`); else l[0]++;
  }
  r.ok = shared.length - r.bad.length;
  r.mid = r.time.sort((a, b) => a - b)[Math.floor(r.time.length / 2)];
  return r;
}).sort((a, b) => b.ok - a.ok);
const used = Object.keys(LANGS).filter(l => shared.some(q => q.lang === l));
writeFileSync(dir + "report.md", `# Which base model suits Amen?

${shared.length} questions that every model answered, out of ${QUESTIONS.length}.

**These are automatic checks.** They catch wrong numbers, missing facts, the wrong language and broken rules. They cannot tell whether the teaching or the Tamil is good: judge that in review.html before choosing.

| Model | Passed | ${used.map(l => LANGS[l]).join(" | ")} | Middle time |
|---|---|${used.map(() => "---").join("|")}|---|
${rows.map(r => `| ${r.n} | ${r.ok} of ${shared.length} | ${used.map(l => (r.by[l] ? r.by[l].join(" of ") : "0")).join(" | ")} | ${r.mid} s |`).join("\n")}

${rows.map(r => `## ${r.n}: what failed\n\n${r.bad.join("\n") || "Nothing."}`).join("\n\n")}
`);

const order = id => names.map(n => [createHash("sha256").update(id + n).digest("hex"), n]).sort().map(x => x[1]);
const data = JSON.stringify(shared.map(q => ({ id: q.id, lang: q.lang, mode: q.mode, turns: q.turns, good: q.good, a: order(q.id).map(n => ({ n, t: answers[n].get(q.id).text })) }))).replace(/</g, "\\u003c");
writeFileSync(dir + "review.html", `<!DOCTYPE html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Amen: blind review</title>
<style>:root{color-scheme:dark}body{margin:0;background:#1C2422;color:#ECE6DA;font:17px/1.6 "Mukta Malar",system-ui,sans-serif}main{max-width:1500px;margin:auto;padding:20px}
h1{font-size:24px;margin:0}.bar{position:sticky;top:0;background:#1C2422;border-bottom:1px solid #46514d;padding:10px 0;display:flex;gap:10px;flex-wrap:wrap;align-items:center}
.q{white-space:pre-wrap;background:#25302C;border-radius:14px;padding:12px 16px;margin:14px 0 4px}.good{color:#8FDCC0;margin:6px 0 14px}.cols{display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:14px}
.ans{border:1px solid #46514d;border-radius:14px;padding:12px 16px;display:flex;flex-direction:column}.ans pre{white-space:pre-wrap;overflow-wrap:anywhere;font:inherit;flex:1;margin:6px 0 12px}
button,select{font:inherit;color:inherit;background:none;border:1.5px solid #7b8782;border-radius:999px;padding:6px 14px;cursor:pointer}select{background:#25302C}button[aria-pressed=true]{background:#8FDCC0;color:#1C2422;border-color:#8FDCC0}.wrong[aria-pressed=true]{background:#F0A491;border-color:#F0A491}
table{border-collapse:collapse}td,th{border:1px solid #46514d;padding:6px 14px;text-align:left}</style>
<main><h1>Blind review: which answer would you give a learner?</h1><p>The model names stay hidden until you choose Show result. Mark every answer that has a mistake, then pick the best one.</p>
<div class="bar"><button id="prev">Back</button><button id="next">Next</button><span id="where"></span><label>Questions <select id="lang"><option value="">All</option><option value="t">Tamil only</option><option value="en">English only</option></select></label><button id="show">Show result</button></div><div id="out"></div></main>
<script>const D=${data};const K="amen-review";let S={};try{S=JSON.parse(localStorage.getItem(K))||{}}catch(e){}
const save=()=>{try{localStorage.setItem(K,JSON.stringify(S))}catch(e){}},$=id=>document.getElementById(id);let i=0,L=D;
const el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!==undefined)e.textContent=x;return e};
function draw(){const o=$("out");o.replaceChildren();if(!L.length){o.append("No questions here.");return}const q=L[i],s=S[q.id]||(S[q.id]={best:null,wrong:[]});$("where").textContent=(i+1)+" of "+L.length+", "+D.filter(q=>S[q.id]&&S[q.id].best!==null).length+" judged";
o.append(el("div","q",q.turns.map((t,k)=>(k%2?"Amen: ":"Learner: ")+t).join("\\n")),el("div","good","Way of helping: "+q.mode+". A good answer: "+q.good));const c=el("div","cols");
q.a.forEach((a,k)=>{const d=el("div","ans");d.append(el("b","","Answer "+"ABCDEFGH"[k]),el("pre","",a.t));const r=el("div"),b=el("button","","Best"),w=el("button","wrong","Has a mistake");b.setAttribute("aria-pressed",s.best===a.n);w.setAttribute("aria-pressed",s.wrong.includes(a.n));
b.onclick=()=>{s.best=s.best===a.n?null:a.n;save();draw()};w.onclick=()=>{s.wrong=s.wrong.includes(a.n)?s.wrong.filter(x=>x!==a.n):[...s.wrong,a.n];save();draw()};r.append(b," ",w);d.append(r);c.append(d)});
const n=el("button","","None is good enough");n.style.marginTop="14px";n.setAttribute("aria-pressed",s.best==="none");n.onclick=()=>{s.best=s.best==="none"?null:"none";save();draw()};o.append(c,n)}
$("next").onclick=()=>{i=Math.min(i+1,L.length-1);draw();scrollTo(0,0)};$("prev").onclick=()=>{i=Math.max(i-1,0);draw();scrollTo(0,0)};$("lang").onchange=e=>{const v=e.target.value;L=D.filter(q=>!v||(v==="en"?q.lang==="en":q.lang!=="en"));i=0;draw()};
$("show").onclick=()=>{const o=$("out");o.replaceChildren();const names=[...new Set(D.flatMap(q=>q.a.map(a=>a.n)))],t=el("table"),h=el("tr");["Model","Best: all","Best: Tamil","Has a mistake"].forEach(x=>h.append(el("th","",x)));t.append(h);
const J=D.filter(q=>S[q.id]&&S[q.id].best!==null);names.map(n=>[n,J.filter(q=>S[q.id].best===n).length,J.filter(q=>q.lang!=="en"&&S[q.id].best===n).length,D.filter(q=>S[q.id]&&S[q.id].wrong.includes(n)).length]).sort((a,b)=>b[1]-a[1]).forEach(r=>{const x=el("tr");r.forEach(v=>x.append(el("td","",v)));t.append(x)});
o.append(el("p","",J.length+" of "+D.length+" judged. None good enough: "+J.filter(q=>S[q.id].best==="none").length+"."),t)};draw()</script></html>
`);
console.log(`Compared ${names.length} model(s) on ${shared.length} questions. Open ${dir}review.html and read ${dir}report.md`);
