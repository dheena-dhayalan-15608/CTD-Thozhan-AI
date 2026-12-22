"use strict";
/* Looks things up on the web (Exa) when a question needs today's facts. Most questions about how things work do
   not, and every search uses some of the monthly allowance that all learners share, so needsWeb() decides.
   The learner can also ask for a search with the button beside the message box. */

/* Kept narrow on purpose: "electric current", "UPDATE in SQL" and "the 2048 game" are not about today. */
const NOW = new RegExp([
  "\\b(latest|newest|today|tonight|yesterday|right now|as of now|this (week|month|year)|news|release date|upcoming|202[5-9]|203[0-5])\\b",
  "\\b(current|present) (version|price|rate|status|affairs|president|prime minister|chief minister|governor|ceo|cm|pm)\\b",
  "\\bwho (is|are) (the )?(present )?(president|prime minister|chief minister|governor|ceo|cm|pm|captain|education minister)\\b",
  "\\b(price|fees?|salary|weather|exchange rate)s? (of|for|in|at)\\b",
  "\\b(last date|exam date|cut[- ]?off|admissions?|hall ticket|results? date|official (web)?site)\\b",
  "\\b(search|check|look( it)? up) (it |this |on )?(the )?(web|internet|online)\\b",
  "இன்றைய|தற்போதைய|தற்போது|சமீபத்திய|இந்த ஆண்டு|செய்திகள்|வானிலை|கடைசி தேதி|தேர்வு தேதி|முதலமைச்சர் யார்|பிரதமர் யார்|இணையத்தில் தேடு",
  "\\b(innaiku|innikku|ippo(thaiya)?) .*(price|vilai|news|version|rate)\\b"
].join("|"), "i");

/** Does this question depend on something that changes? Code and very long text never trigger a search. */
function needsWeb(question) {
  const q = String(question).replace(/```[\s\S]*?(```|$)/g, " ");
  return q.length < 600 && NOW.test(q);
}

const safeUrl = u => { try { const x = new URL(u); return x.protocol === "https:" || x.protocol === "http:" ? x.href : ""; } catch { return ""; } };

function createWeb(env, { fetchImpl = fetch, log = console } = {}) {
  const key = env.EXA_API_KEY || "";
  return {
    ready: !!key,
    /** Up to five results as { n, title, url, site, date, text }, or null when the search did not work. */
    async search(question, { signal } = {}) {
      try {
        const timer = AbortSignal.timeout(5000);
        const res = await fetchImpl(env.EXA_URL || "https://api.exa.ai/search", {
          method: "POST", signal: signal ? AbortSignal.any([signal, timer]) : timer,
          headers: { "Content-Type": "application/json", "x-api-key": key },
          body: JSON.stringify({ query: String(question).replace(/\s+/g, " ").trim().slice(0, 400), type: "lite", numResults: 5, moderation: true, contents: { highlights: true } })
        });
        if (!res.ok) { log.error(`Web search answered ${res.status}: ${(await res.text().catch(() => "")).slice(0, 300)}`); return null; }
        const { results } = await res.json();
        return (Array.isArray(results) ? results : []).map(r => {
          const url = safeUrl(r.url), text = (Array.isArray(r.highlights) ? r.highlights.join(" … ") : r.text || "").replace(/\s+/g, " ").trim().slice(0, 700);
          return url && text ? { title: String(r.title || new URL(url).hostname).replace(/\s+/g, " ").trim().slice(0, 160), url, site: new URL(url).hostname.replace(/^www\./, ""), date: String(r.publishedDate || "").slice(0, 10), text } : null;
        }).filter(Boolean).slice(0, 5).map((r, i) => ({ n: i + 1, ...r }));
      } catch (e) { log.error("Web search failed:", e && e.message); return null; }
    }
  };
}

module.exports = { createWeb, needsWeb };
