"use strict";
/* Saved chats for signed-in learners, in the Data Store table AmenChats.
   A chat is saved as JSON text cut into pieces, one per row, because a Text column holds 10,000 characters.
   Data Store has no transactions, so each save writes a complete new copy (its own `rev`) and only then
   removes the old one. A save that breaks halfway leaves the older complete copy, and loading picks the
   newest complete one. */
const { Refusal } = require("./validate");

const PIECE = 9000;
const MAX_CHATS = 200;
/* The projects and the memory notes are each kept as one more saved text beside the chats. No chat can have these ids:
   validate.js allows no "_". */
const PROJECTS = "_projects", MEMORY = "_memory";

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
      if (stale.length) await rows.remove(stale);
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
    async remove(owner, id) {
      const ids = (await rows.chat(owner, id)).map(r => r.ROWID);
      if (ids.length) await rows.remove(ids);
    },
    async removeAll(owner) {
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
