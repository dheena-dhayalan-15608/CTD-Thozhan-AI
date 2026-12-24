"use strict";
/* Voice typing: turns a short recording into text with Whisper, an open model, on the same free Groq plan as the
   answers. Nothing is kept: the sound is in memory while it is sent on, and only the text goes back to the page, where
   the learner reads it before sending it. What they send is then checked like any other question. */
const { Refusal } = require("./validate");
const { onGroq } = require("./provider");

const SECONDS = 60, TIME_LIMIT_MS = 22000;
/* The free plan counts each model apart (100 recordings a day each, for the whole site), so when one is used up the
   other takes over. The larger one makes fewer mistakes in Tamil; the turbo one is quicker and as good in English. */
const BEST = "whisper-large-v3", QUICK = "whisper-large-v3-turbo";
/* A line in the language being spoken, with words learners use, helps Whisper to spell them. It is not an order. */
const PROMPTS = {
  en: "A student asks about Java, Python, SQL, HTML, CSS, DBMS, RAM, CPU, arrays, loops and pointers.",
  ta: "ஒரு மாணவர் Java, Python, SQL, HTML, RAM, CPU, array, loop பற்றித் தமிழில் கேட்கிறார்."
};
const plain = s => s.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, " ").trim();

/** Whisper makes up a polite sentence when there is only silence or noise. It also says how sure it is, so pieces that
    are probably not speech are left out, and so is its own hint when it only repeats that. */
function spokenText(d, lang) {
  const parts = Array.isArray(d && d.segments) ? d.segments.filter(s => !(s.no_speech_prob > 0.9 || (s.no_speech_prob > 0.6 && s.avg_logprob < -0.5))).map(s => String(s.text || "")) : [String((d && d.text) || "")];
  const text = parts.join("").replace(/\s+/g, " ").trim().slice(0, 4000), said = plain(text);
  return !said || (said.length > 15 && plain(PROMPTS[lang]).includes(said)) ? "" : text;
}

function createVoice(env, { fetchImpl = fetch, log = console, timeLimit = TIME_LIMIT_MS } = {}) {
  const url = env.AMEN_VOICE_URL || (onGroq(env) ? "https://api.groq.com/openai/v1/audio/transcriptions" : "");
  const ready = !!(url && env.AMEN_API_KEY) && env.AMEN_VOICE !== "off";

  async function write({ audio, type, lang }) {
    const until = AbortSignal.timeout(timeLimit);
    let busy = false;
    for (const model of lang === "ta" ? [BEST, QUICK] : [QUICK, BEST]) {
      const form = new FormData();
      form.append("file", new Blob([audio], { type: "audio/" + type }), "voice." + type);
      for (const [k, v] of Object.entries({ model, language: lang, prompt: PROMPTS[lang], response_format: "verbose_json", temperature: "0" })) form.append(k, v);
      try {
        const res = await fetchImpl(url, { method: "POST", signal: until, headers: { Authorization: "Bearer " + env.AMEN_API_KEY }, body: form });
        if (res.ok) return spokenText(await res.json(), lang);
        log.error(`Voice host answered ${res.status} for ${model}: ${(await res.text().catch(() => "")).slice(0, 300)}`);
        busy = res.status === 429;
        /* the sound itself is broken, so the other model would say the same */
        if (res.status === 400) throw new Refusal(422, "voice_none", "The recording could not be read.");
      } catch (e) {
        if (e instanceof Refusal) throw e;
        if (until.aborted) throw new Refusal(504, "voice_down", "Turning the recording into text took too long.");
        busy = false;
        log.error("Could not reach the voice host:", e && e.message);
      }
    }
    throw busy ? new Refusal(503, "voice_busy", "Voice typing is used up for now.") : new Refusal(502, "voice_down", "The recording could not be turned into text.");
  }
  return { ready, about: { seconds: SECONDS, host: env.AMEN_VOICE_URL ? "" : "Groq" }, write };
}

module.exports = { createVoice, spokenText, PROMPTS };
