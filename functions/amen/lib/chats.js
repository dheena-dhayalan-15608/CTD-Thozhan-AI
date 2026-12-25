"use strict";
/* Saved chats for signed-in learners, in the Data Store table AmenChats.
   A chat is saved as JSON text cut into pieces, one per row, because a Text column holds 10,000 characters.
   Data Store has no transactions, so each save writes a complete new copy (its own `rev`), and loading picks the newest
   complete one: a save that breaks halfway leaves the copy before it. The free plan has only 1,000 deletes and 1,000
   updates a month for all projects together, so older copies are cleared a few at a time, in one call, and not at every
   save. Deleting a chat removes every copy of it. */
const { Refusal } = require("./validate");
const { describe, entry, logOf } = require("./activity");

const PIECE = 9000;
const MAX_CHATS = 200;
const COPIES = 5, ROWS = 60;      // older copies, and rows of one chat, before they are cleared. A query sees 300 rows at most
/* The projects, the memory notes, the notebook, the study plan, the progress, the calendar's secret and the profile picture are each kept as one more saved text beside the chats. No chat can have these ids:
   validate.js allows no "_". */
const PROJECTS = "_projects", MEMORY = "_memory", PROFILE = "_profile", NOTEBOOK = "_notebook", PLANNER = "_planner", PROGRESS = "_progress", FEED = "_feed", CUSTOM = "_custom";
const OWN = [PROJECTS, MEMORY, PROFILE, NOTEBOOK, PLANNER, PROGRESS, CUSTOM];

/* Data Store turns emoji and other 4-byte characters into "?", so they are written as \u escapes. */
const encode = chat => JSON.stringify(chat).replace(/[\u{10000}-\u{10FFFF}]/gu, c => "\\u" + c.charCodeAt(0).toString(16) + "\\u" + c.charCodeAt(1).toString(16));
const plainTitle = t => t.replace(/[\u{10000}-\u{10FFFF}]/gu, "").trim().slice(0, 120);

function newestComplete(rows) {
  const revs = new Map();
  for (const r of rows) { const k = Number(r.rev); if (!revs.has(k)) revs.set(k, []); revs.get(k).push(r); }
  for (const rev of [...revs.keys()].sort((a, b) => b - a)) {
    const list = revs.get(rev).sort((a, b) => a.part - b.part);
    if (list.length !== Number(list[0].parts) || list.some((r, i) => Number(r.part) !== i)) continue;
    try { return { rev, chat: JSON.parse(list.map(r => r.body).join("")) }; } catch { /* damaged: try the one before */ }
  }
  return null;
}

/** rows: { list(owner), chat(owner, id), several(owner, ids), insert(rows), remove(rowIds), page(owner) } */
function createChats(rows) {
  return {
    async list(owner) {
      const newest = new Map();
      for (const r of await rows.list(owner)) {
        if (r.chat_id.startsWith("_")) continue;
        const have = newest.get(r.chat_id);
        if (!have || Number(r.rev) > have.updated) newest.set(r.chat_id, { id: r.chat_id, title: r.title || "", updated: Number(r.rev) });
      }
      return [...newest.values()].sort((a, b) => b.updated - a.updated);
    },
    async load(owner, id) {
      const got = newestComplete(await rows.chat(owner, id));
      if (!got) throw new Refusal(404, "not_found", "That chat is not here.");
      return got.chat;
    },
    /** Saves the chat, unless a newer copy is already there; then that copy comes back instead. What changed goes to the
        activity log in the same call; tell is false when the learner did nothing. */
    async save(owner, chat, { tell = !owner.startsWith("_") } = {}) {
      const old = await rows.chat(owner, chat.id);
      const have = newestComplete(old);
      if (have && have.rev > chat.updated) return { saved: false, chat: have.chat };
      if (have && have.rev === chat.updated) return { saved: true };
      if (!old.length && !chat.id.startsWith("_") && (await this.list(owner)).length >= MAX_CHATS) throw new Refusal(409, "too_many_chats", "Delete some old chats first.");
      const text = encode(chat), pieces = [];
      for (let i = 0; i < text.length; i += PIECE) pieces.push(text.slice(i, i + PIECE));
      const stale = old.map(r => r.ROWID);
      const event = tell && describe(chat.id, have && have.chat, chat);
      await rows.insert([...pieces.map((body, part) => ({ owner, chat_id: chat.id, title: plainTitle(chat.title), rev: chat.updated, part, parts: pieces.length, body })), ...(event ? [entry(owner, event)] : [])]);
      if (stale.length && (new Set(old.map(r => Number(r.rev))).size >= COPIES || stale.length + pieces.length > ROWS)) await rows.remove(stale);
      return { saved: true };
    },
    async projects(owner) {
      const got = newestComplete(await rows.chat(owner, PROJECTS));
      return got && { updated: got.chat.updated, projects: got.chat.projects, chats: got.chat.chats };
    },
    async saveProjects(owner, doc) {
      const r = await this.save(owner, { id: PROJECTS, title: "Projects", ...doc });
      return r.saved ? r : { saved: false, doc: await this.projects(owner) };
    },
    async memory(owner) {
      const got = newestComplete(await rows.chat(owner, MEMORY));
      return got && { updated: got.chat.updated, on: got.chat.on, off: got.chat.off || [], notes: got.chat.notes };
    },
    async saveMemory(owner, doc) {
      const r = await this.save(owner, { id: MEMORY, title: "Memory", ...doc });
      return r.saved ? r : { saved: false, doc: await this.memory(owner) };
    },
    /** The learner's own study notes. Amen never reads them. */
    async notebook(owner) {
      const got = newestComplete(await rows.chat(owner, NOTEBOOK));
      return got && { updated: got.chat.updated, notes: got.chat.notes };
    },
    async saveNotebook(owner, doc) {
      const r = await this.save(owner, { id: NOTEBOOK, title: "Notes", ...doc });
      return r.saved ? r : { saved: false, doc: await this.notebook(owner) };
    },
    async planner(owner) {
      const got = newestComplete(await rows.chat(owner, PLANNER));
      return got && { updated: got.chat.updated, plans: got.chat.plans };
    },
    async savePlanner(owner, doc) {
      const r = await this.save(owner, { id: PLANNER, title: "Study plan", ...doc });
      return r.saved ? r : { saved: false, doc: await this.planner(owner) };
    },
    async progress(owner) {
      const got = newestComplete(await rows.chat(owner, PROGRESS));
      return got && { updated: got.chat.updated, items: got.chat.items };
    },
    async saveProgress(owner, doc) {
      const r = await this.save(owner, { id: PROGRESS, title: "Progress", ...doc });
      return r.saved ? r : { saved: false, doc: await this.progress(owner) };
    },
    /** The skills, hooks and plugins the learner wrote, and what they use from the library. */
    async custom(owner) {
      const got = newestComplete(await rows.chat(owner, CUSTOM));
      return got && { updated: got.chat.updated, items: got.chat.items };
    },
    async saveCustom(owner, doc) {
      const r = await this.save(owner, { id: CUSTOM, title: "Customize", ...doc });
      return r.saved ? r : { saved: false, doc: await this.custom(owner) };
    },
    /** The newest copy of several saved texts, by id, in one read. When there may be more rows than one query gives, or
        the query fails, each is read by itself, so that an old copy is never taken for the newest. */
    async several(owner, ids) {
      let all = null;
      try { all = await rows.several(owner, ids); } catch (e) { console.error("Reading several at once failed:", e && e.message); }
      const out = {};
      for (const id of ids) out[id] = (newestComplete(all && all.length < 300 ? all.filter(r => r.chat_id === id) : await rows.chat(owner, id)) || {}).chat || null;
      return out;
    },
    /** Everything the page needs at the start, besides the list of chats. */
    async mine(owner) {
      const d = await this.several(owner, OWN), pick = (x, f) => x && Object.fromEntries(["updated", ...f].map(k => [k, x[k]]));
      return { projects: pick(d[PROJECTS], ["projects", "chats"]), memory: d[MEMORY] && { ...pick(d[MEMORY], ["on", "notes"]), off: d[MEMORY].off || [] }, notes: pick(d[NOTEBOOK], ["notes"]), planner: pick(d[PLANNER], ["plans"]), progress: pick(d[PROGRESS], ["items"]), custom: pick(d[CUSTOM], ["items"]), avatar: (d[PROFILE] && d[PROFILE].avatar) || "" };
    },
    /** The secret in the address of the learner's calendar, and what the calendar shows. */
    async feed(owner) { const d = await this.several(owner, [FEED, PLANNER]); return { secret: (d[FEED] && d[FEED].secret) || "", tz: d[FEED] ? d[FEED].tz : undefined, plans: d[PLANNER] ? d[PLANNER].plans : [] }; },
    async saveFeed(owner, secret, tz) { await this.remove(owner, FEED); if (secret) await this.save(owner, { id: FEED, title: "Calendar", secret, tz, updated: Date.now() }); },
    /** The name of the chosen picture, or "". The learner's name is in Catalyst's own list of users. */
    async avatar(owner) { const got = newestComplete(await rows.chat(owner, PROFILE)); return (got && got.chat.avatar) || ""; },
    async saveAvatar(owner, avatar) { await this.save(owner, { id: PROFILE, title: "Profile", avatar, updated: Date.now() }); },
    /** How much of the learner's is in the Data Store at this moment, counted from the table itself. */
    async counts(owner) {
      const [list, d] = await Promise.all([this.list(owner), this.mine(owner)]), n = (x, k) => (x ? x[k].length : 0);
      return { chats: list.length, projects: n(d.projects, "projects"), notes: n(d.memory, "notes"), notebook: n(d.notes, "notes"), plans: n(d.planner, "plans"), avatar: d.avatar };
    },
    async remove(owner, id) {
      const ids = (await rows.chat(owner, id)).map(r => r.ROWID);
      if (ids.length) await rows.remove(ids);
    },
    /** "Delete all my chats" empties the learner's rows. What is not a chat or a project is put back; the page sends the
        memory notes again itself. */
    async removeAll(owner) {
      const keep = await this.several(owner, [PROFILE, NOTEBOOK, PLANNER, PROGRESS, FEED, CUSTOM]);
      await this.empty(owner);
      for (const doc of Object.values(keep)) if (doc) await this.save(owner, doc, { tell: false });
    },
    /** Everything of a learner whose account goes, the log as well. */
    async erase(owner) { await this.empty(owner); await this.empty(logOf(owner)); },
    async empty(owner) {
      for (let i = 0; i < 100; i++) {
        const ids = (await rows.page(owner)).map(r => r.ROWID);
        if (!ids.length) return;
        await rows.remove(ids);
      }
      throw new Error("Chats were still there after 100 rounds of deleting.");
    }
  };
}

function memoryRows() {
  let table = [], next = 1;
  return {
    async list(owner) { return table.filter(r => r.owner === owner && r.part === 0); },
    async chat(owner, id) { return table.filter(r => r.owner === owner && r.chat_id === id).map(r => ({ ...r })); },
    async several(owner, ids) { return table.filter(r => r.owner === owner && ids.includes(r.chat_id)).map(r => ({ ...r })); },
    async insert(rows) { for (const r of rows) table.push({ ...r, ROWID: String(next++) }); },
    /* only the columns given change, and a row that is gone stays gone */
    async update(rows) { for (const { ROWID, ...cols } of rows) { const r = table.find(x => x.ROWID === ROWID); if (!r) throw new Error("There is no such row."); Object.assign(r, cols); } },
    async remove(ids) { table = table.filter(r => !ids.includes(r.ROWID)); },
    async log(owner) { return table.filter(r => r.owner === owner).sort((a, b) => b.rev - a.rev).slice(0, 300).map(r => ({ ...r })); },
    async titled(owners, titles) { return table.filter(r => owners.includes(r.owner) && titles.includes(r.title)).slice(0, 300).map(r => ({ ...r })); },
    async page(owner) { return table.filter(r => r.owner === owner).slice(0, 100); },
    /* for tests: size leaves the activity log out, total does not */
    get size() { return table.filter(r => r.chat_id !== "_log").length; },
    get total() { return table.length; }
  };
}

module.exports = { createChats, memoryRows, encode };
