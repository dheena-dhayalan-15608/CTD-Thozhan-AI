"use strict";
/* Runs Amen on Claude, through Anthropic's own Messages API. The key belongs to whoever runs the site and stays
   in the function's settings: learners never need one. Claude is paid for from the first question, so app.js
   also sets a site-wide daily limit when none is given. */
const { ModelError, sseData, streamWithFallback } = require("./provider");

const MODEL = "claude-sonnet-5-6", FALLBACK = "claude-haiku-5-5", CHECKER = "claude-haiku-5-5";
/* claude-sonnet-5-6 -> Claude Sonnet 5.6 */
const nice = id => id.replace(/^claude-([a-z]+)-(\d+)(?:-(\d{1,2}))?(?:-\d{8})?$/, (_, name, a, b) => `Claude ${name[0].toUpperCase()}${name.slice(1)} ${a}${b ? "." + b : ""}`);

function createClaude(env, { fetchImpl = fetch, log = console } = {}) {
  const url = (env.AMEN_CLAUDE_URL || "https://api.anthropic.com/v1").replace(/\/+$/, "") + "/messages";
  const main = env.AMEN_CLAUDE_MODEL || MODEL, spare = env.AMEN_CLAUDE_FALLBACK || FALLBACK;
  const models = [...new Set([main, spare === "none" ? "" : spare].filter(Boolean))];

  async function open(model, messages, signal, quick) {
    const res = await fetchImpl(url, {
      method: "POST", signal,
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + env.AMEN_CLAUDE_API_KEY, "anthropic-version": "2026-10-21" },
      /* No temperature: current models refuse it. Low effort keeps answers inside Catalyst's 30 seconds. Thinking
         counts towards max_tokens, so there is more room here than an answer needs. */
      body: JSON.stringify({
        model, stream: true,
        ...(quick ? { max_tokens: 20, thinking: { type: "disabled" }, output_config: { effort: "low" } } : { max_tokens: Number(env.AMEN_CLAUDE_MAX_TOKENS) || 3000, output_config: { effort: env.AMEN_CLAUDE_EFFORT || "low" } }),
        system: messages.filter(m => m.role === "system").map(m => m.content).join("\n\n"), messages: messages.filter(m => m.role !== "system")
      })
    });
    if (res.ok) return res;
    const detail = (await res.text().catch(() => "")).slice(0, 500);
    log.error(`Claude answered ${res.status} for ${model}: ${detail}`);
    if (res.status === 401 || res.status === 403) throw new ModelError("not_ready", "Claude refused the key.");
    /* a spend limit or an empty balance can arrive as 400, 402 or 429 */
    if ([402, 429, 529].includes(res.status) || (res.status === 400 && /credit balance|spend|usage limit|billing/i.test(detail))) throw new ModelError("busy", "Claude's allowance is used up, or it is overloaded.");
    throw new ModelError("model_down", "Claude could not answer.");
  }

  const reader = quick => async function* (model, messages, signal) {
    const res = await open(model, messages, signal, quick);
    let finish = "";
    for await (const d of sseData(res.body)) {
      if (d.type === "error") throw new ModelError(/overloaded|rate_limit/.test(d.error && d.error.type) ? "busy" : "model_down", "Claude stopped.");
      /* thinking arrives as thinking_delta and is not passed on */
      if (d.type === "content_block_delta" && d.delta.type === "text_delta" && d.delta.text) yield { text: d.delta.text };
      if (d.type === "message_delta" && d.delta && d.delta.stop_reason) finish = d.delta.stop_reason;
    }
    if (finish === "refusal") throw new ModelError("declined", "Claude declined this question.");
    if (!finish) throw new ModelError("model_down", "The connection to Claude broke.");
    yield { finish: finish === "max_tokens" || finish === "model_context_window_exceeded" ? "length" : "stop" };
  };

  return { ready: !!env.AMEN_CLAUDE_API_KEY, base: nice(main), host: "Anthropic", maker: "Anthropic", stream: streamWithFallback({ models, read: reader(false), log }),
    /* one-word checks (guard.js). Haiku can answer without thinking first; Sonnet cannot, so the model is fixed. */
    quick: streamWithFallback({ models: [CHECKER], read: reader(true), log }) };
}

module.exports = { createClaude, nice };
