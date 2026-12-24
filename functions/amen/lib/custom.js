"use strict";
/* Customize: skills, hooks and plugins that learners write themselves, and the library of the ones everybody can use.
   - A skill is a guide for Amen, as CTD's own are. A hook is one of a few fixed "when this happens, do that" choices, and
     never code. A plugin is a set of skills, hooks and questions to start with. A server is an MCP server (mcp.js).
   - What a learner writes is theirs, and works for them at once. When they share it, it waits here until the owner of the
     site has read it. Nobody else sees it before that, and a server works for nobody before that. */
const { createHash, randomInt } = require("node:crypto");
const { createChats } = require("./chats");
const { Refusal, size, SKILL_ID, MAX_GUIDE, plainLine } = require("./validate");
const { MODES } = require("./persona");
const { withoutPrivate } = require("./guard");
const { checkUrl } = require("./mcp");

const SITE = "_site", LIBRARY = "_library", WAITING = "_waiting";      // no learner can have these ids: theirs are numbers
const OWN_ID = /^my-[a-z0-9]{8}$/, LIB_ID = /^lib-[a-z0-9]{8}$/, PART = /^((?:my|lib)-[a-z0-9]{8})(?:-(\d))?$/;
const MAX_OWN = 20, MAX_USED = 40, MAX_ASKED = 5, MAX_WAITING = 200, MAX_LIBRARY = 100, MAX_PART = 5, MAX_PROMPTS = 6, MAX_PROMPT = 300, KEEP_MS = 60000;
/* what each moment can set off. "ask" only writes in the box: nothing is ever sent by itself */
const HOOKS = { chat: ["mode", "skill", "ask"], answer: ["note", "ask"], done: ["ask"] };

const bad = m => { throw new Refusal(400, "bad_request", m); };
const list = v => (Array.isArray(v) ? v : []);
const guideOf = v => { const g = String(v || "").replace(/\r\n?/g, "\n").trim(); if (!g) bad("A skill needs a guide."); if (size(g) > MAX_GUIDE) throw new Refusal(413, "too_long", "A guide is too long."); return g; };
/** ref says whether a skill's id may be used by this hook. */
function hookOf(h, ref) {
  const when = String((h && h.when) || ""), then = String((h && h.then) || "");
  if (!Object.hasOwn(HOOKS, when) || !HOOKS[when].includes(then)) bad("There is no such hook.");
  const value = then === "note" ? "" : then === "ask" ? String((h && h.value) || "").replace(/\s+/g, " ").trim().slice(0, MAX_PROMPT) : String((h && h.value) || "");
  if (then === "mode" && !MODES.includes(value)) bad("There is no such way of helping.");
  if (then === "skill" && !ref(value)) throw new Refusal(400, "hook_skill", "The hook uses a skill that does not come with it.");
  if (then === "ask" && !value) bad("The hook has no words.");
  return { when, then, value };
}
/** What a thing holds, checked. shared: it is for everybody, so it may use only CTD's skills and what it brings itself. */
function contentOf(x, { shared = false } = {}) {
  const kind = String((x && x.kind) || ""), name = plainLine(x && x.name, 40), about = plainLine(x && x.about, 120);
  if (!name) bad("It needs a name.");
  const base = { kind, name, about }, site = v => SKILL_ID.test(v) && !/^(my|lib)-/.test(v);
  if (kind === "skill") return { ...base, guide: guideOf(x.guide) };
  if (kind === "hook") return { ...base, ...hookOf(x, v => site(v) || (!shared && PART.test(v))) };
  if (kind === "plugin") {
    const skills = list(x.skills).slice(0, MAX_PART).map(s => ({ name: plainLine(s && s.name, 40) || bad("A skill needs a name."), about: plainLine(s && s.about, 120), guide: guideOf(s && s.guide) }));
    const hooks = list(x.hooks).slice(0, MAX_PART).map(h => hookOf(h, v => site(v) || (/^#\d$/.test(v) && Number(v[1]) < skills.length)));
    const prompts = list(x.prompts).slice(0, MAX_PROMPTS).map(p => String(p || "").replace(/\s+/g, " ").trim().slice(0, MAX_PROMPT)).filter(Boolean);
    if (!skills.length && !hooks.length && !prompts.length) bad("The plugin is empty.");
    return { ...base, skills, hooks, prompts };
  }
  if (kind === "server" && shared) return { ...base, url: checkUrl(x.url) };
  return bad("There is no such kind.");
}
const time = v => Number.isSafeInteger(v) && v > 0 && v <= Date.now() + 86400000;
/** Everything a learner has under Customize: what they wrote, and the ids of what they use from the library. */
function savedCustom(body) {
  const b = body && typeof body === "object" ? body : {};
  if (b.age !== "adult") throw new Refusal(403, "adults_only", "Only learners aged 18 or over can save this to an account.");
  if (!time(b.updated)) bad("It has no valid time.");
  if (!Array.isArray(b.items) || b.items.length > (MAX_OWN + MAX_USED) * 2) bad("It is not in the right form.");
  const items = b.items.map(x => {
    const id = String((x && x.id) || ""), on = !!x && x.on !== false, at = time(x && x.at) ? x.at : b.updated;
    if (LIB_ID.test(id)) return { id, kind: "lib", on, at };
    if (!OWN_ID.test(id)) bad("It has no valid id.");
    return { id, ...contentOf(x), on, at, ...(x.asked === true ? { asked: true } : {}) };
  });
  if (new Set(items.map(x => x.id)).size !== items.length) bad("Two of them have the same id.");
  if (JSON.stringify(items).length > 90000) throw new Refusal(413, "too_long", "There is too much of it.");
  return { updated: b.updated, items };
}
/** The skill with this id, which can be one of a plugin's ("lib-abcd1234-0"); null when it is gone. */
function skillIn(items, id) {
  const m = PART.exec(String(id || "")), x = m && items.find(i => i.id === m[1]), s = x && (x.kind === "skill" && m[2] === undefined ? x : x.kind === "plugin" && m[2] !== undefined ? x.skills[Number(m[2])] : null);
  return s ? { id, name: s.name, guide: s.guide, from: id.startsWith("my-") ? "self" : "library" } : null;
}
/* phone numbers and addresses that were left in by mistake do not go to everybody */
const cleaned = v => (typeof v === "string" ? withoutPrivate(v) : Array.isArray(v) ? v.map(cleaned) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, k === "url" || k === "value" && !/\s/.test(x) ? x : cleaned(x)])) : v);
const mark = key => createHash("sha256").update("amen " + key).digest("hex").slice(0, 16);
const newId = () => "lib-" + Array.from({ length: 8 }, () => "abcdefghijklmnopqrstuvwxyz0123456789"[randomInt(36)]).join("");
/** What the page gets: not who it came from. */
const open = ({ src, ...x }) => (x.kind === "server" ? { ...x, tools: x.tools.map(({ schema, ...t }) => t) } : x);

function createLibrary({ now = () => Date.now(), log = console } = {}) {
  let kept = null, until = 0;
  async function read(rows) { try { return await createChats(rows).load(SITE, LIBRARY); } catch (e) { if (e && e.code === "not_found") return { updated: 0, items: [] }; throw e; } }
  async function write(rows, items) {
    const have = await read(rows), doc = { id: LIBRARY, title: "Library", updated: Math.max(now(), have.updated + 1), items };
    if (JSON.stringify(items).length > 400000) throw new Refusal(409, "library_full", "The library is full.");
    await createChats(rows).save(SITE, doc);
    kept = doc; until = now() + KEEP_MS;
  }
  const waiting = async rows => { const seen = new Map(); for (const r of await rows.list(WAITING)) if (!seen.has(r.chat_id)) seen.set(r.chat_id, r); return [...seen.keys()]; };
  return {
    /** Never fails: a library that cannot be read is the one read last, or an empty one. */
    async items(rows) {
      if (kept && now() < until) return kept.items;
      try { kept = await read(rows); until = now() + KEEP_MS; } catch (e) { log.error("Could not read the library:", e && e.message); kept ||= { updated: 0, items: [] }; until = now() + 10000; }
      return kept.items;
    },
    open,
    /** Which of this learner's own are waiting, and which are in the library: { id: "waiting" | "shared" } */
    async states(rows, uid) {
      const out = {}, all = await this.items(rows);
      for (const key of await waiting(rows)) if (key.startsWith(uid + "-")) out[key.slice(uid.length + 1)] = "waiting";
      const known = new Map(all.map(x => [x.src, x.id]));
      return { waiting: out, known: id => known.get(mark(uid + "-" + id)) || "" };
    },
    async ask(rows, uid, body) {
      const b = body && typeof body === "object" ? body : {}, x = b.item || {};
      if (b.age !== "adult") throw new Refusal(403, "adults_only", "Only learners aged 18 or over can share.");
      if (!OWN_ID.test(String(x.id))) bad("It has no valid id.");
      const item = cleaned(contentOf(x, { shared: true })), key = uid + "-" + x.id, all = await waiting(rows);
      if (!all.includes(key) && all.filter(k => k.startsWith(uid + "-")).length >= MAX_ASKED) throw new Refusal(409, "asked_full", "Wait until some of these have been read.");
      if (!all.includes(key) && all.length >= MAX_WAITING) throw new Refusal(409, "waiting_full", "Too many are waiting just now.");
      await createChats(rows).remove(WAITING, key);
      await createChats(rows).save(WAITING, { id: key, title: item.name, updated: now(), item });
      return item;
    },
    async takeBack(rows, uid, id) { if (!OWN_ID.test(id)) bad("It has no valid id."); await createChats(rows).remove(WAITING, uid + "-" + id); },
    /** For the owner: what waits, oldest first. The learner's number is part of the key and is not shown. */
    async queue(rows) {
      const keys = (await waiting(rows)).slice(-20), all = await this.items(rows), docs = await Promise.all(keys.map(k => createChats(rows).load(WAITING, k).catch(() => null)));
      return docs.filter(Boolean).sort((a, b) => a.updated - b.updated).map(d => ({ key: d.id, at: d.updated, item: d.item, again: all.some(x => x.src === mark(d.id)) }));
    },
    async waiting(rows) { return (await waiting(rows)).length; },
    async one(rows, key) { if (!/^[\w-]{12,60}$/.test(String(key))) bad("It has no valid key."); return createChats(rows).load(WAITING, String(key)); },
    /** tools: for a server, the tools the owner allows, as mcp.js gave them. */
    async approve(rows, key, tools) {
      const { item } = await this.one(rows, key), have = (await read(rows)).items, src = mark(key), old = have.find(x => x.src === src);
      if (!old && have.length >= MAX_LIBRARY) throw new Refusal(409, "library_full", "The library is full.");
      const made = { id: old ? old.id : newId(), ...item, ...(item.kind === "server" ? { tools } : {}), at: now(), src };
      await write(rows, old ? have.map(x => (x === old ? made : x)) : [...have, made]);
      await createChats(rows).remove(WAITING, String(key));
      return made;
    },
    async decline(rows, key) { await this.one(rows, key); await createChats(rows).remove(WAITING, String(key)); },
    async drop(rows, id) { if (!LIB_ID.test(id)) bad("It has no valid id."); await write(rows, (await read(rows)).items.filter(x => x.id !== id)); },
    /** The learner's account goes, and what of theirs still waits with it. What was shared stays, without their name. */
    async forget(rows, uid) { for (const k of await waiting(rows)) if (k.startsWith(uid + "-")) await createChats(rows).remove(WAITING, k); }
  };
}

module.exports = { createLibrary, savedCustom, contentOf, skillIn, HOOKS };
