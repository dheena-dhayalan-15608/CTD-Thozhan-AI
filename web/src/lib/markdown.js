/* Turns Amen's reply (Markdown) into safe HTML. Whatever the model writes is treated as untrusted: raw HTML is
   shown as text, pictures are not loaded, only web links work, and DOMPurify checks the result at the end. */
import { ref } from "vue";
import { Marked } from "marked";
import DOMPurify from "dompurify";
import hljs from "highlight.js/lib/core";
import python from "highlight.js/lib/languages/python";
import javascript from "highlight.js/lib/languages/javascript";
import typescript from "highlight.js/lib/languages/typescript";
import java from "highlight.js/lib/languages/java";
import kotlin from "highlight.js/lib/languages/kotlin";
import swift from "highlight.js/lib/languages/swift";
import sql from "highlight.js/lib/languages/sql";
import xml from "highlight.js/lib/languages/xml";
import css from "highlight.js/lib/languages/css";
import bash from "highlight.js/lib/languages/bash";
import json from "highlight.js/lib/languages/json";
import c from "highlight.js/lib/languages/c";
import cpp from "highlight.js/lib/languages/cpp";
import { language } from "./kalam.js";
import { t } from "../i18n.js";

for (const [name, def] of Object.entries({ python, javascript, typescript, java, kotlin, swift, sql, html: xml, css, bash, json, c, cpp })) hljs.registerLanguage(name, def);

const esc = s => String(s).replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
export const paint = (code, id) => (id && hljs.getLanguage(id) ? hljs.highlight(code, { language: id, ignoreIllegals: true }).value : esc(code));

/* Longer code opens in the side panel; anything shorter stays in the answer. */
export const PANEL_LINES = 8;
const countLines = code => code.replace(/\n+$/, "").split("\n").length;

/* Maths (KaTeX) is loaded only when an answer has some. Reading mathReady while rendering makes the answer
   draw again once it has arrived. */
const mathReady = ref(false);
let katex = null, loading = null;
function math(tex, displayMode) {
  if (mathReady.value && katex) { try { return katex.renderToString(tex, { displayMode, throwOnError: false, trust: false, maxSize: 20, maxExpand: 200 }); } catch { /* shown as text */ } }
  loading ||= Promise.all([import("katex"), import("katex/dist/katex.min.css")]).then(([k]) => { katex = k.default; mathReady.value = true; }).catch(() => { loading = null; });
  return `<code>${esc(tex)}</code>`;
}
const blockMath = {
  name: "blockMath", level: "block",
  start: s => { const i = s.search(/\$\$|\\\[/); return i < 0 ? undefined : i; },
  tokenizer(s) { const m = /^(?:\$\$([\s\S]+?)\$\$|\\\[([\s\S]+?)\\\])(?:\n|$)/.exec(s); if (m) return { type: "blockMath", raw: m[0], tex: (m[1] ?? m[2]).trim() }; },
  renderer: k => `<div class="math">${math(k.tex, true)}</div>`
};
const inlineMath = {
  name: "inlineMath", level: "inline",
  start: s => { const i = s.search(/\$|\\\(|\\\[/); return i < 0 ? undefined : i; },
  tokenizer(s) {
    /* "$5 and $10" is money: maths has no space just inside the signs and no digit right after them */
    const m = /^(?:\$\$([^$]+?)\$\$|\$(?!\s)((?:\\.|[^$\\\n])*?(?:\\\S|[^$\\\s]))\$(?!\d)|\\\(([\s\S]+?)\\\)|\\\[([\s\S]+?)\\\])/.exec(s);
    if (m) return { type: "inlineMath", raw: m[0], tex: (m[1] ?? m[2] ?? m[3] ?? m[4]).trim(), wide: m[1] !== undefined || m[4] !== undefined };
  },
  renderer: k => math(k.tex, k.wide)
};

/* [1] or [1, 2] after a fact points at a web page Amen was given. Numbers with no page stay plain text. */
let pages = [];
const cite = {
  name: "cite", level: "inline",
  start: s => { const i = s.search(/\[\d/); return i < 0 ? undefined : i; },
  tokenizer(s) {
    const m = pages.length && /^\[(\d(?:\s*,\s*\d)*)\](?!\()/.exec(s);
    if (!m) return;
    const found = m[1].split(",").map(n => pages.find(p => p.n === Number(n))).filter(Boolean);
    if (found.length) return { type: "cite", raw: m[0], found };
  },
  renderer: k => k.found.map(p => `<a class="cite" href="${esc(p.url)}" title="${esc(p.title)}" target="_blank" rel="noopener noreferrer nofollow">${p.n}</a>`).join("")
};

let codes = [], whole = false;
const WHY = /^(?:<(?:strong|em)>)?\s*(How I answered|எப்படி பதிலளித்தேன்)\s*:/i;
const marked = new Marked({ gfm: true, breaks: true, extensions: [] });
marked.use({
  extensions: [blockMath, inlineMath, cite],
  renderer: {
    code({ text, lang }) {
      const l = language(lang), i = codes.push({ code: text, lang: l }) - 1, n = countLines(text);
      if (n >= PANEL_LINES && !whole) return `<button type="button" class="codecard" data-act="open" data-i="${i}"><span class="cc-name">${esc(l.file)}</span><span class="cc-meta">${esc([l.name, t("lines", { n })].filter(Boolean).join(" · "))}</span></button>`;
      return `<div class="codebox"><div class="cb-head"><span>${esc(l.name || t("code"))}</span><button type="button" data-act="copy" data-i="${i}">${esc(t("copy"))}</button></div><pre tabindex="0"><code>${paint(text, l.id)}</code></pre></div>`;
    },
    html({ text }) { return esc(text); },
    image({ href, text }) { return this.link({ href, tokens: [{ type: "text", raw: text || href, text: esc(text || href) }] }); },
    link({ href, tokens }) {
      const inner = this.parser.parseInline(tokens);
      return /^https?:\/\//i.test(href) ? `<a href="${esc(href)}" target="_blank" rel="noopener noreferrer nofollow">${inner}</a>` : inner;
    },
    paragraph({ tokens }) {
      const inner = this.parser.parseInline(tokens);
      return WHY.test(inner) ? `<p class="why">${inner}</p>\n` : `<p>${inner}</p>\n`;
    },
    table(token) {
      const cell = (x, tag) => `<${tag}>${this.parser.parseInline(x.tokens)}</${tag}>`;
      return `<div class="tablewrap" tabindex="0"><table><thead><tr>${token.header.map(h => cell(h, "th")).join("")}</tr></thead><tbody>${token.rows.map(r => `<tr>${r.map(x => cell(x, "td")).join("")}</tr>`).join("")}</tbody></table></div>`;
    }
  }
});

/** Returns { html, codes }: codes holds each code block's text and language, by the number in data-i. `web` lists
    the pages an answer may cite. With `whole`, long code is shown in place too. */
export function render(text, web, o = {}) {
  codes = []; whole = !!o.whole;
  pages = web || [];
  const html = DOMPurify.sanitize(marked.parse(text || ""), { ADD_ATTR: ["target"], FORBID_TAGS: ["style", "form", "input", "img", "video", "audio", "iframe"] });
  return { html, codes };
}
