"use strict";
/* Runs Amen on Zoho Catalyst's own model (QuickML LLM Serving), in the same project as this function. There is
   no outside key: the function's own Catalyst access is enough.
   Two things differ from other hosts. The endpoint takes one piece of text rather than a list of messages, so the
   rules and the chat are written into one prompt; and the answer comes back whole, not word by word.
   The model, its size limit and its temperature are fixed in the console when the endpoint is made. */
const { ModelError, hideThinking } = require("./provider");

/* The learner's text must not be able to close a section and pretend to be the rules. */
const plain = s => String(s).replace(/<\/?\s*(rules|chat|notes|web)\b[^>]*>/gi, "");

function toPrompt(messages) {
  const rules = messages.filter(m => m.role === "system").map(m => m.content).join("\n\n");
  const chat = messages.filter(m => m.role !== "system").map(m => (m.role === "assistant" ? "Amen: " : "Learner: ") + plain(m.content)).join("\n\n");
  return `<rules>\n${rules}\n</rules>\n\n<chat>\n${chat}\n</chat>\n\nWrite Amen's next message in this chat. Write only the message itself, without the word "Amen:" in front.`;
}

/** Finds the text and the reason it ended in what QuickML sent back. */
function readReply(reply) {
  const r = typeof reply === "string" ? JSON.parse(reply) : reply;
  const body = r && r.data && (r.data.result || r.data.status) ? r.data : r;
  if (body && body.status && body.status !== "success") throw new Error("QuickML answered: " + JSON.stringify(body).slice(0, 300));
  const first = Array.isArray(body && body.result) ? body.result[0] : body && body.result;
  const text = typeof first === "string" ? first : first && first.content;
  if (typeof text !== "string") throw new Error("QuickML sent an answer in a shape that is not known: " + JSON.stringify(r).slice(0, 300));
  /* some models print private reasoning first and mark only where it ends */
  return { text: text.replace(/^[\s\S]*<\/think>/, ""), cut: first.finish_reason === "length" };
}

function createQuickml(env, { log = console } = {}) {
  /* ask(endpointKey, prompt) calls the endpoint; it comes from index.js, because it needs the request. */
  const make = write => async function* ({ messages, signal, deadline, ask }) {
    let timer;
    const late = new Promise((_, no) => { timer = setTimeout(() => no(new ModelError("slow", "The model took too long.")), Math.max(deadline - Date.now(), 0)); });
    try {
      const { text, cut } = readReply(await Promise.race([ask(env.AMEN_QUICKML_ENDPOINT, write(messages)), late]));
      if (signal && signal.aborted) return;
      const clean = hideThinking(), shown = (clean(text) + clean.end()).replace(/^\s*(Amen:\s*)?/, "");
      if (!shown.trim()) throw new ModelError("empty", "The model gave no answer.");
      yield { text: shown };
      yield { finish: cut ? "length" : "stop" };
    } catch (e) {
      if (e instanceof ModelError) throw e;
      const detail = [e && e.code, e && e.statusCode, e && e.message].filter(Boolean).join(" ");
      log.error("QuickML:", detail);
      throw new ModelError(/429|limit|exceed|quota|free.?tier|billing|payment/i.test(detail) ? "busy" : "model_down", "Catalyst's model could not answer.");
    } finally { clearTimeout(timer); }
  };
  return {
    ready: !!env.AMEN_QUICKML_ENDPOINT,
    base: env.AMEN_MODEL_NAME || "GLM 4.7 Flash",
    host: "Zoho Catalyst",
    stream: make(toPrompt),
    /* one-word checks (guard.js) are not part of a chat */
    quick: make(messages => messages.map(m => m.content).join("\n\n"))
  };
}

module.exports = { createQuickml, toPrompt, readReply };
