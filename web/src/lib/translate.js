/* What learners and Amen wrote in English, put into Tamil by the translator that newer browsers have in them. It works on
   the device, and nothing is sent anywhere. This file decides what is translated and what must stay as it is; the store
   (stores/translate.js) has the translator. */

/* Tamil in English letters is Tamil already, and the translator makes nonsense of it. The same words as in functions/amen/lib/persona.js. */
const TANGLISH = /^(enna|yenna|ennanga|epdi|eppadi|epadi|yepdi|yen|yaen|ethuku|edhuku|ethukku|edhukku|eppo|yeppo|enga|yaaru|evlo|evalo|evlavu|intha|indha|antha|andha|ithu|idhu|athu|adhu|ithula|idhula|athula|adhula|iruku|irukku|iruka|irukka|irukum|irukkum|illa|illai|ille|venum|vendum|venam|vendam|pannu|pannunga|panna|pannanum|pannalam|panren|panrathu|panradhu|pannina|sollu|sollunga|solli|soldra|solluga|puriyala|puriyuthu|puriyudhu|purila|theriyala|theriyuthu|theriyum|theriyuma|theriyathu|thappu|sari|seri|pathi|patthi|enaku|enakku|unaku|unakku|naan|nee|neenga|namma|ungal|unga|epdinu|kudu|kudunga|kodu|vena|aagala|aagum|varala|varuthu|varum|mudiyala|mudiyum|mudiyuma|padikanum|padikka|padika|romba|konjam|konjom|nalla|mattum|apuram|appuram|aprom|thaan|dhaan|oru|rendu|moonu|kelvi|badhil|bathil|udhavi|uthavi)$/;
function tanglish(text) {
  const words = text.toLowerCase().match(/[a-z]+/g) || [], hits = new Set(words.filter(w => TANGLISH.test(w))).size;
  return hits > 1 || (hits === 1 && words.length > 1 && words.length <= 4);
}
const count = (text, re) => (text.match(re) || []).length;
/** English, and not Tamil with some English words in it. */
export const english = text => count(text, /[A-Za-z]/g) > 1 && count(text, /[\u0b80-\u0bff]/g) * 4 < count(text, /[A-Za-z]/g) && !tanglish(text);

/* What the translator would spoil: it writes SalesIQ as Salesiq and 5 N as 5 n, and puts the words of code into Tamil. */
const KEEP = new RegExp([
  "^\\s*\\(?[A-Za-z0-9]{1,2}[).:](?=\\s|$)",                                                                        // A) and 1. in front
  "\\{[^}]*\\}|<[^>\\s][^>]*>", "https?://\\S+|[\\w.+-]+@[\\w-]+\\.[\\w.]+", "\\b[\\w-]+\\.(?:py|js|ts|java|html|css|txt|pdf|json|md|csv|zip|vue|c|cpp)\\b",
  "\\b[\\w.]+\\([^()\\n]*\\)",                                                                                      // print(x)
  "\\b[A-Za-z]\\w{0,2}\\s?=\\s?(?:\\d[\\d.]*|[A-Za-z][\\w²³]{0,2})(?:\\s?[×*/+^−-]\\s?(?:\\d[\\d.]*|[A-Za-z][\\w²³]{0,2}\\b))*",      // F = ma
  "\\b\\d[\\d.,]*\\s?(?:km/h|m/s[²2]?|kg/m[³3]|[NJWAVKCFLT]|k?[gm]|[cmk]m|m?s|m?L|k?Pa|k?Hz|mol|°[CF])(?![\\w'])",
  "\\b(?:[A-Z][a-z]+\\s)?[A-Za-z]*[a-z][A-Z]\\w*|\\b[A-Z]{2,}[a-z]?[A-Z0-9]*\\b"                                                       // SalesIQ, HTML
].join("|"), "g");
/* a line of a program that somebody pasted */
const CODE = /[;{}]\s*$|^\s*(?:def|class|for|while|if|elif|else|try|except|with)\b.*:\s*$|^\s*(?:import|from|#include|return|const|let|var|public|private|static|print|console|System)\b.*[(;=.<]|^\s*import \w+\s*$|^\s*[\w.[\]]+\s*[-+*/]?=\s*\S|^\s{4,}\S|^\s*(?:\$|>>>)\s/;

/* A run is a line of text with what stands in it: { text }, { stay } for something shown as it is, { open } and { close }
   around bold words and links. {1} and <b1> stand for them on the way, and come back where the Tamil sentence has them. */
function pack(run) {
  const kept = [], pairs = [];
  let line = "";
  for (const p of run) {
    if (p.text !== undefined) line += p.text.replace(KEEP, (x, i) => {
      /* "Zoho SalesIQ" is one name, but in front the first word can be any: "Use SalesIQ" */
      const first = /^[A-Z][a-z]+\s(?=\S+$)/.exec(x), loose = first && (!i || /[.!?:]\s*$/.test(p.text.slice(0, i))) ? first[0] : "";
      kept.push({ text: x.slice(loose.length) });
      return `${loose}{${kept.length}}`;
    });
    else if (p.stay) { kept.push(p); line += `{${kept.length}}`; }
    else if (p.open) { pairs.push(p.open); line += `<b${pairs.length}>`; }
    else line += `</b${pairs.indexOf(p.close) + 1}>`;
  }
  return { line, kept, pairs };
}
/** The run again, from the translated line; null when something in it was lost, doubled or crossed. */
function unpack(line, { kept, pairs }) {
  const out = [], seen = new Set(), inside = [];
  for (const x of line.split(/(\{\d+\}|<\/?b\d+>)/i)) {
    const k = /^\{(\d+)\}$/.exec(x), b = /^<(\/?)b(\d+)>$/i.exec(x);
    if (k) { if (!kept[k[1] - 1] || seen.has(x)) return null; seen.add(x); out.push(kept[k[1] - 1]); }
    else if (b && !b[1]) { if (!pairs[b[2] - 1] || seen.has("b" + b[2])) return null; seen.add("b" + b[2]); inside.push(b[2]); out.push({ open: pairs[b[2] - 1] }); }
    else if (b) { if (inside.pop() !== b[2]) return null; out.push({ close: pairs[b[2] - 1] }); }
    else if (x) out.push({ text: x });
  }
  return seen.size === kept.length + pairs.length && !inside.length && !/[{}]|<\/?b\d/.test(out.map(p => (p.text && !kept.includes(p) ? p.text : "")).join("")) ? out : null;
}
const words = run => run.map(p => p.text || "").join(" ");
/* The translator loses a "not" in bold: "You must not" became "You must". So a few words with one in them are not kept bold,
   and a line whose "not" cannot be found in the Tamil stays in English: no translation is better than the opposite. */
const NOT = /\b(?:not|never|no|nor|none|cannot|without|only)\b|n['’]t\b/i, TAMIL_NOT = /இல்லை|இல்லா|அல்ல|அன்றி|ாத|ாது|ாமல்|ாமை|வேண்டாம்|மாட்ட|மட்டும/;
function unbold(run, all) {
  const off = new Set();
  run.forEach((p, i) => { if (p.open && p.open.tagName !== "A") { const inner = words(run.slice(i + 1, run.findIndex(x => x.close === p.open))); if (all || (NOT.test(inner) && inner.trim().split(/\s+/).length < 5)) off.add(p.open); } });
  return run.filter(p => !off.has(p.open || p.close));
}
/* an English word that stays English is often sent back in small letters */
function asWritten(said, line) {
  const own = new Map((line.match(/[A-Za-z]{2,}/g) || []).map(w => [w.toLowerCase(), w]));
  return said.replace(/[A-Za-z]{2,}/g, w => own.get(w.toLowerCase()) || w);
}
async function turn(run, translate) {
  const all = words(run);
  if (!/[A-Za-z]{2}/.test(all.replace(KEEP, " ")) || /[\u0b80-\u0bff]/.test(all)) return run;
  /* as it is, then without the bold words, when they did not come through */
  for (const some of [unbold(run), unbold(run, true)]) {
    const packed = pack(some), said = asWritten(await translate(packed.line.trim()), packed.line);
    if (!/[\u0b80-\u0bff]/.test(said) || (NOT.test(all) && !TAMIL_NOT.test(said))) continue;
    const back = unpack(said, packed);
    if (back) return [{ text: /^\s*/.exec(packed.line)[0] }, ...back, { text: /\s*$/.exec(packed.line)[0] }];
    if (!some.some(p => p.open)) break;
  }
  return run;
}

/** Plain text, line by line, as in a comment or a question. */
export async function plain(text, translate) {
  const out = [];
  let fence = false;
  for (const line of text.split("\n")) {
    if (/^\s*```/.test(line)) { fence = !fence; out.push(line); continue; }
    out.push(fence || CODE.test(line) ? line : (await turn([{ text: line }], translate)).map(p => p.text).join(""));
  }
  return out.join("\n");
}

const PAIR = /^(?:STRONG|EM|DEL|A)$/, INLINE = /^(?:STRONG|EM|DEL|A|CODE|SPAN|SUB|SUP|BR|B|I)$/, SKIP = "pre,button,.codebox,.math,.katex";
const WHY = /^\s*How I answered\s*:\s*/i;
/** HTML that markdown.js has made safe. Only its text changes: the elements are the same ones, and the translator's words go in as text. */
export async function html(source, translate) {
  const box = document.createElement("template");
  box.innerHTML = source;
  let changed = false;
  const flat = nodes => nodes.flatMap(n => (n.nodeType === 3 ? [{ text: n.data }] : n.nodeType !== 1 ? [] : PAIR.test(n.tagName) && !n.classList.contains("cite") ? [{ open: n }, ...flat([...n.childNodes]), { close: n }] : [{ stay: n }]));
  async function put(nodes, after, parent) {
    let run = flat(nodes);
    if (!run.length) return;
    const why = parent.classList?.contains("why") && run[0].text && WHY.test(run[0].text);
    if (why) run[0].text = run[0].text.replace(WHY, "");
    const was = run;
    run = await turn(run, translate);
    if (run === was && !why) return;
    changed = true;
    if (why) run.unshift({ text: "எப்படி பதிலளித்தேன்: " });
    nodes.forEach(n => n.remove());
    const at = [parent];
    for (const p of run) {
      const into = at[at.length - 1], add = n => (into === parent ? parent.insertBefore(n, after) : into.append(n));
      if (p.text !== undefined) add(document.createTextNode(p.text)); else if (p.stay) add(p.stay); else if (p.open) { p.open.textContent = ""; add(p.open); at.push(p.open); } else at.pop();
    }
  }
  async function walk(parent) {
    let run = [];
    for (const n of [...parent.childNodes, null]) {
      if (n && (n.nodeType === 3 || (INLINE.test(n.tagName) && n.tagName !== "BR"))) { run.push(n); continue; }
      if (run.length) await put(run, n, parent);
      run = [];
      if (n?.nodeType === 1 && n.tagName !== "BR" && !n.matches(SKIP)) await walk(n);
    }
  }
  await walk(box.content);
  return changed ? box.innerHTML : source;
}
