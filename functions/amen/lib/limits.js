"use strict";
/* Daily question limits, so that a few people (or one script) cannot use up the free allowance that every
   learner shares. Counts are kept in Catalyst Cache. They are read then written, so two questions at the same
   moment can count as one: fine for fair use, not meant for billing. If the cache is unavailable the count
   carries on in memory, so the limits get looser but never vanish. */
const crypto = require("crypto");
const { Refusal } = require("./validate");

const number = (v, d) => { const n = Number(v); return v !== undefined && v !== "" && Number.isFinite(n) && n >= 0 ? n : d; };

function memoryCounter() {
  const m = new Map();
  return {
    async get(k) { return m.get(k) || 0; },
    async set(k, n) { if (m.size > 5000) m.clear(); m.set(k, n); }
  };
}
const spare = memoryCounter();

function createLimits(env, { log = console, now = () => Date.now() } = {}) {
  const guest = number(env.AMEN_GUEST_DAILY, 10), member = number(env.AMEN_MEMBER_DAILY, 40), total = number(env.AMEN_TOTAL_DAILY, 0), voice = number(env.AMEN_VOICE_DAILY, 15);
  /* the day in India, where a new day starts at 18:30 UTC */
  const day = () => new Date(now() + 19800000).toISOString().slice(0, 10).replace(/-/g, "");

  async function bump(counter, key, max) {
    let store = counter, n;
    try { n = await store.get(key); } catch (e) { log.error("Cache read failed:", e && e.message); store = spare; n = await store.get(key); }
    if (n >= max) return -1;
    try { await store.set(key, n + 1); } catch (e) { log.error("Cache write failed:", e && e.message); await spare.set(key, Math.max(n, await spare.get(key)) + 1); }
    return max - n - 1;
  }

  const person = (uid, ip) => (uid ? "u" + uid : "g" + crypto.createHash("sha256").update(String(env.AMEN_SALT || "ctd-amen") + "|" + (ip || "unknown")).digest("hex").slice(0, 16));

  return {
    guest, member,
    /** Reports are few for a real learner; more than 20 a day from one place is someone filling the table. */
    async report(counter, { uid, ip }) {
      if (await bump(counter, `amen:${day()}:r:${person(uid, ip)}`, 20) < 0) throw new Refusal(429, "limit_member", "Too many reports today.");
    },
    /** One recording. The voice host keeps the total for the whole site itself: it is free and stops when it is used up. */
    async voice(counter, { uid }) {
      if (await bump(counter, `amen:${day()}:v:${person(uid)}`, voice) < 0) throw new Refusal(429, "limit_voice", "Daily limit for voice reached.");
    },
    /** Counts one question. Returns how many are left today, or refuses. */
    async take(counter, { uid, ip, continuing }) {
      const max = uid ? member : guest;
      const who = person(uid, ip);
      /* finishing a cut-off answer is not a new question, but it cannot be free without end */
      if (continuing) {
        if (await bump(counter, `amen:${day()}:c:${who}`, max * 3) < 0) throw new Refusal(429, uid ? "limit_member" : "limit_guest", "Daily limit reached.");
        return null;
      }
      const left = await bump(counter, `amen:${day()}:q:${who}`, max);
      if (left < 0) throw new Refusal(429, uid ? "limit_member" : "limit_guest", "Daily limit reached.");
      if (total && await bump(counter, `amen:${day()}:all`, total) < 0) throw new Refusal(429, "limit_total", "Amen has answered all of today's questions.");
      return left;
    }
  };
}

module.exports = { createLimits, memoryCounter };
