"use strict";
/* Talks to the open model Amen is built on, through any host with an OpenAI-style /chat/completions
   endpoint. Changing the host or the model is a settings change, not a code change. */

const DEFAULTS = {
  AMEN_BASE_URL: "https://api.groq.com/openai/v1",
  AMEN_MODEL: "qwen/qwen3.8-27b",
  AMEN_FALLBACK_MODEL: "openai/gpt-oss-120b",
  AMEN_HOST_NAME: "Groq",
  AMEN_MAX_TOKENS: "1600"
};
/* Groq's free plan counts requests and tokens for each model apart. The one-word checks of guard.js (two for every
   question) therefore go to other models, which leaves Qwen's allowance for answers. */
const CHECKERS = ["openai/gpt-oss-20b", "openai/gpt-oss-120b"];
const NAMES = { "qwen/qwen3.8-27b": "Qwen 3.8 27B", "openai/gpt-oss-120b": "gpt-oss-120b" };
/** Nobody named another host, so this is Groq and its free plan. */
const onGroq = env => !env.AMEN_BASE_URL;
const setting = (env, k) => (env[k] === undefined || env[k] === "" ? DEFAULTS[k] || "" : String(env[k]));

class ModelError extends Error {
  constructor(code, message) { super(message); this.code = code; }
}

/** Yields the JSON payload of each `data:` line. Copes with chunks that split a line or a character. */
async function* sseData(body) {
  const dec = new TextDecoder();
  let buf = "";
  for await (const chunk of body) {
    buf += dec.decode(chunk, { stream: true });
    let i;
    while ((i = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, i).trimEnd();
      buf = buf.slice(i + 1);
      if (!line.startsWith("data:")) continue;
      const data = line.slice(5).trim();
      if (data === "[DONE]") return;
      try { yield JSON.parse(data); } catch { /* a comment or keep-alive */ }
    }
  }
}

/* Some open models print their private reasoning between <think> tags. Learners should not see it. */
function hideThinking() {
  let hidden = false, held = "";
  const partial = (s, tag) => { for (let n = Math.min(tag.length - 1, s.length); n > 0; n--) if (tag.startsWith(s.slice(-n))) return n; return 0; };
  const step = text => {
    let s = held + text, out = "";
    held = "";
    for (;;) {
      const tag = hidden ? "</think>" : "<think>", i = s.indexOf(tag);
      if (i < 0) {
        const n = partial(s, tag);
        if (!hidden) out += s.slice(0, s.length - n);
        held = n ? s.slice(-n) : "";
        return out;
      }
      if (!hidden) out += s.slice(0, i);
      s = s.slice(i + tag.length);
      hidden = !hidden;
    }
  };
  step.end = () => { const rest = hidden ? "" : held; held = ""; return rest; };
  return step;
}

/**
 * Makes stream({ messages, signal, deadline }) for a host that sends its answer in pieces. It yields { text }
 * pieces, then { finish }: "stop", "length" (hit the size limit) or "time" (ran out of time; what was written so
 * far is kept). The next model is tried only while nothing has been shown yet, so an answer never changes voice
 * halfway. read(model, messages, signal, words) yields the same pieces for one model, and throws ModelError. words is
 * the list a one-word check must choose from.
 */
function streamWithFallback({ models, read, log }) {
  return async function* ({ messages, signal, deadline, words }) {
    let lastError;
    for (const model of models) {
      const left = deadline - Date.now();
      if (left < 1500) break;
      const timer = AbortSignal.timeout(left);
      const both = signal ? AbortSignal.any([signal, timer]) : timer;
      let shown = false;
      try {
        for await (const piece of read(model, messages, both, words)) {
          if (piece.text) shown = true;
          if (piece.finish && !shown) throw new ModelError("empty", "The model gave no answer.");
          yield piece;
        }
        return;
      } catch (e) {
        if (signal && signal.aborted) return;
        if (timer.aborted) {
          if (shown) { yield { finish: "time" }; return; }
          throw new ModelError("slow", "The model took too long.");
        }
        if (shown) throw e instanceof ModelError ? e : new ModelError("model_down", "The connection to the model broke.");
        lastError = e;
        if (!(e instanceof ModelError)) log.error("Could not reach the model host:", e && e.message);
        if (e.code === "not_ready") break;
      }
    }
    throw lastError instanceof ModelError ? lastError : new ModelError("model_down", "The model host could not be reached.");
  };
}

function createProvider(env, { fetchImpl = fetch, log = console } = {}) {
  const url = setting(env, "AMEN_BASE_URL").replace(/\/+$/, "") + "/chat/completions";
  const key = env.AMEN_API_KEY || "";
  const models = [...new Set([setting(env, "AMEN_MODEL"), env.AMEN_FALLBACK_MODEL === "none" ? "" : setting(env, "AMEN_FALLBACK_MODEL")].filter(Boolean))];
  /* A different host may not have the default fallback model, so it is used only with the default host. */
  if (!onGroq(env) && !env.AMEN_FALLBACK_MODEL) models.splice(1);

  function extras(model) {
    if (env.AMEN_EXTRA) { try { return JSON.parse(env.AMEN_EXTRA); } catch { log.error("AMEN_EXTRA is not valid JSON, so it is ignored."); } }
    /* Qwen's thinking is off: it is slow, and it uses up the same allowance as the answer */
    return /gpt-oss/.test(model) ? { reasoning_effort: "low" } : model === DEFAULTS.AMEN_MODEL ? { reasoning_effort: "none" } : {};
  }

  /* The host takes max_tokens off the allowance for this minute before it answers, so a check asks for little. */
  async function open(model, messages, signal, words) {
    const res = await fetchImpl(url, {
      method: "POST", signal,
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + key },
      body: JSON.stringify({
        model, ...(words ? { messages: [...messages, { role: "system", content: "Give your one word as JSON, under the key \"verdict\"." }], stream: false, temperature: 0, max_tokens: 400, response_format: choice(words) }
          : { messages, stream: true, temperature: 0.4, max_tokens: Number(setting(env, "AMEN_MAX_TOKENS")) || 1600 }), ...extras(model)
      })
    });
    if (res.ok) return res;
    const detail = (await res.text().catch(() => "")).slice(0, 500);
    log.error(`Model host answered ${res.status} for ${model}: ${detail}`);
    if (res.status === 429) throw new ModelError("busy", "The model host's allowance is used up for now.");
    if (res.status === 413) throw new ModelError("too_long", "The question and chat are too long for the model host.");
    if (res.status === 401 || res.status === 403) throw new ModelError("not_ready", "The model host refused the key.");
    throw new ModelError("model_down", "The model host could not answer.");
  }

  /* Asked in words alone, gpt-oss-20b does not keep to the list. Groq can hold it to one, but not while streaming. */
  const choice = words => ({ type: "json_schema", json_schema: { name: "check", strict: true, schema: { type: "object", properties: { verdict: { type: "string", enum: words } }, required: ["verdict"], additionalProperties: false } } });
  async function* choose(model, messages, signal, words) {
    const res = await open(model, messages, signal, words);
    let verdict;
    try { verdict = JSON.parse((await res.json()).choices[0].message.content).verdict; } catch (e) { if (signal.aborted) throw e; }
    if (!words.includes(verdict)) throw new ModelError("empty", `${model} did not choose a word.`);
    yield { text: verdict };
    yield { finish: "stop" };
  }

  /* one JSON object, for choosing a tool (mcp.js) */
  async function* pick(model, messages, signal) {
    const res = await fetchImpl(url, { method: "POST", signal, headers: { "Content-Type": "application/json", Authorization: "Bearer " + key }, body: JSON.stringify({ model, messages, stream: false, temperature: 0, max_tokens: 700, response_format: { type: "json_object" }, ...extras(model) }) });
    if (!res.ok) { log.error(`Model host answered ${res.status} for ${model} while choosing a tool.`); throw new ModelError("busy", "The model could not choose."); }
    yield { text: String((await res.json()).choices[0].message.content || "") };
    yield { finish: "stop" };
  }

  async function* read(model, messages, signal) {
    const res = await open(model, messages, signal);
    const clean = hideThinking();
    let finish = "stop";
    for await (const d of sseData(res.body)) {
      if (d.error) throw new ModelError(/rate|limit/i.test(JSON.stringify(d.error)) ? "busy" : "model_down", "The model host stopped.");
      const c = d.choices && d.choices[0];
      if (!c) continue;
      const text = c.delta && typeof c.delta.content === "string" ? clean(c.delta.content) : "";
      if (text) yield { text };
      if (c.finish_reason) finish = c.finish_reason === "length" ? "length" : "stop";
    }
    const rest = clean.end();
    if (rest) yield { text: rest };
    yield { finish };
  }

  return { ready: !!key, base: NAMES[models[0]] || models[0], host: setting(env, "AMEN_HOST_NAME"), stream: streamWithFallback({ models, read, log }),
    ...(onGroq(env) ? { quick: streamWithFallback({ models: CHECKERS, read: choose, log }), plan: streamWithFallback({ models: CHECKERS, read: pick, log }) } : {}) };
}

module.exports = { createProvider, onGroq, streamWithFallback, hideThinking, sseData, ModelError };
