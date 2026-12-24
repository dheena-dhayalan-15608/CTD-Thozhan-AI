"use strict";
/* Saved chats for signed-in learners, in the Data Store table AmenChats.
   A chat is saved as JSON text cut into pieces, one per row, because a Text column holds 10,000 characters.
   Data Store has no transactions, so each save writes a complete new copy (its own `rev`), and loading picks the newest
   complete one: a save that breaks halfway leaves the copy before it. The free plan has only 1,000 deletes and 1,000
   updates a month for all projects together, so older copies are cleared a few at a time, in one call, and not at every
   save. Deleting a chat removes every copy of it. */
const { Refusal } = require("./validate");

const PIECE = 9000;
const MAX_CHATS = 200;
const COPIES = 5, ROWS = 60;      // older copies, and rows of one chat, before they are cleared. A query sees 300 rows at most
/* The projects, the memory notes, the notebook, the study plan and the profile picture are each kept as one more saved text beside the chats. No chat can have these ids:
   validate.js allows no "_". */
const PROJECTS = "_projects", MEMORY = "_memory", PROFILE = "_profile", NOTEBOOK = "_notebook", PLANNER = "_planner";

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

/** rows: { list(owner), chat(owner, id), insert(rows), remove(rowIds), page(owner) } */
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
    /** Saves the chat, unless a newer copy is already there; then that copy comes back instead. */
    async save(owner, chat) {
      const old = await rows.chat(owner, chat.id);
      const have = newestComplete(old);
      if (have && have.rev > chat.updated) return { saved: false, chat: have.chat };
      if (have && have.rev === chat.updated) return { saved: true };
      if (!old.length && !chat.id.startsWith("_") && (await this.list(owner)).length >= MAX_CHATS) throw new Refusal(409, "too_many_chats", "Delete some old chats first.");
      const text = encode(chat), pieces = [];
      for (let i = 0; i < text.length; i += PIECE) pieces.push(text.slice(i, i + PIECE));
      const stale = old.map(r => r.ROWID);
      await rows.insert(pieces.map((body, part) => ({ owner, chat_id: chat.id, title: plainTitle(chat.title), rev: chat.updated, part, parts: pieces.length, body })));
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
    /** The name of the chosen picture, or "". The learner's name is in Catalyst's own list of users. */
    async avatar(owner) { const got = newestComplete(await rows.chat(owner, PROFILE)); return (got && got.chat.avatar) || ""; },
    async saveAvatar(owner, avatar) { await this.save(owner, { id: PROFILE, title: "Profile", avatar, updated: Date.now() }); },
    /** How much of the learner's is in the Data Store at this moment, counted from the table itself. */
    async counts(owner) {
      const [list, projects, memory, avatar, book, plan] = await Promise.all([this.list(owner), this.projects(owner), this.memory(owner), this.avatar(owner), this.notebook(owner), this.planner(owner)]);
      return { chats: list.length, projects: projects ? projects.projects.length : 0, notes: memory ? memory.notes.length : 0, notebook: book ? book.notes.length : 0, plans: plan ? plan.plans.length : 0, avatar };
    },
    async remove(owner, id) {
      const ids = (await rows.chat(owner, id)).map(r => r.ROWID);
      if (ids.length) await rows.remove(ids);
    },
    /** "Delete all my chats" empties the learner's rows. The picture, the study notes and the study plan are not chats, so they are put back. */
    async removeAll(owner) {
      const avatar = await this.avatar(owner), book = await this.notebook(owner), plan = await this.planner(owner);
      await this.empty(owner);
      if (book) await this.saveNotebook(owner, book);
      if (plan) await this.savePlanner(owner, plan);
      if (avatar) await this.saveAvatar(owner, avatar);
    },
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
    async insert(rows) { for (const r of rows) table.push({ ...r, ROWID: String(next++) }); },
    async remove(ids) { table = table.filter(r => !ids.includes(r.ROWID)); },
    async page(owner) { return table.filter(r => r.owner === owner).slice(0, 100); },
    get size() { return table.length; }
  };
}

module.exports = { createChats, memoryRows };
