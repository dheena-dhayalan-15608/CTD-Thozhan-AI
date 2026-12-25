"use strict";
/* Amen on Zoho Catalyst (Advanced I/O function), reached at /server/amen. */
const catalyst = require("zcatalyst-sdk-node");
const { createApp } = require("./app");
const { rename } = require("./lib/account");
const lessons = require("./data/lessons.json");

const TABLE = "AmenChats", REPORTS = "AmenReports";
const safe = v => String(v || "").replace(/[^0-9A-Za-z_-]/g, "");

function services(req) {
  let admin, asked;
  const db = () => (admin ||= catalyst.initialize(req, { scope: "admin" }));
  const query = async sql => (await db().zcql().executeZCQLQuery(sql) || []).map(r => r[TABLE]).filter(Boolean);
  const table = () => db().datastore().table(TABLE);
  const current = () => (asked ||= (async () => { try { return await catalyst.initialize(req).userManagement().getCurrentUser(); } catch { return null; } })());
  return {
    /* Guests may chat, so not being signed in is normal here and is not an error. */
    async user() { return safe((await current())?.user_id); },
    async name() { const u = await current(); return [u?.first_name, u?.last_name].filter(Boolean).join(" "); },
    async email() { return String((await current())?.email_id || ""); },
    async rename(names) { await rename(db().userManagement(), await current(), names); },
    /** Takes the learner out of this site's own list of users. Their rows are removed before this. */
    async removeUser() { await db().userManagement().deleteUser(String((await current()).user_id)); },
    counter: {
      async get(key) { return Number(await db().cache().segment().getValue(key)) || 0; },
      /* expiry is in hours: a day's count is not needed the day after */
      async set(key, n) {
        const seg = db().cache().segment();
        if (n > 1) await seg.update(key, String(n), 30); else await seg.put(key, String(n), 30);
      }
    },
    /* owner and id are limited to letters, digits, - and _ before they get here */
    rows: {
      /* one query gives 300 rows at most, and a chat can have a few older copies */
      async list(owner) {
        const all = [];
        for (let from = 0; from < 1500; from += 300) {
          const some = await query(`SELECT chat_id, title, rev FROM ${TABLE} WHERE owner = '${safe(owner)}' AND part = 0 ORDER BY rev DESC LIMIT ${from}, 300`);
          all.push(...some);
          if (some.length < 300) break;
        }
        return all;
      },
      chat: (owner, id) => query(`SELECT ROWID, rev, part, parts, body FROM ${TABLE} WHERE owner = '${safe(owner)}' AND chat_id = '${safe(id)}' LIMIT 0, 300`),
      /* several of the learner's own lists in one query, each with its older copies; ids are written in chats.js */
      several: (owner, ids) => query(`SELECT ROWID, chat_id, rev, part, parts, body FROM ${TABLE} WHERE owner = '${safe(owner)}' AND chat_id IN (${ids.map(id => `'${safe(id)}'`).join(", ")}) LIMIT 0, 300`),
      log: owner => query(`SELECT ROWID, chat_id, title, rev, body FROM ${TABLE} WHERE owner = '${safe(owner)}' ORDER BY rev DESC LIMIT 0, 300`),
      /* rows of several owners by their title, for Learn Spaces. Asked for one by one when the query with IN fails */
      async titled(owners, titles) {
        const list = v => v.map(x => `'${safe(x)}'`).join(", "), ask = (o, t) => query(`SELECT ROWID, owner, chat_id, title, body FROM ${TABLE} WHERE owner IN (${list(o)}) AND title IN (${list(t)}) LIMIT 0, 300`);
        try { return await ask(owners, titles); } catch (e) {
          console.error("Reading by title failed:", e && e.message);
          const all = [];
          for (const o of owners) for (const t of titles) all.push(...await query(`SELECT ROWID, owner, chat_id, title, body FROM ${TABLE} WHERE owner = '${safe(o)}' AND title = '${safe(t)}' LIMIT 0, 300`));
          return all;
        }
      },
      page: owner => query(`SELECT ROWID FROM ${TABLE} WHERE owner = '${safe(owner)}' LIMIT 0, 100`),
      insert: rows => table().insertRows(rows),
      update: rows => table().updateRows(rows),
      /* one call deletes 200 rows at most */
      async remove(ids) { for (let i = 0; i < ids.length; i += 200) await table().deleteRows(ids.slice(i, i + 200)); }
    },
    reports: { insert: rows => db().datastore().table(REPORTS).insertRows(rows) },
    /* Catalyst's own model. The Java and Python SDKs have a call for this (askLlm); the Node SDK 3.4.0 has only
       predict(), which reaches the same address. NOT CONFIRMED on a live endpoint: compare { prompt } with the
       sample request on the endpoint's page in the QuickML console. */
    askModel(endpointKey, prompt) {
      const quickml = db().quickML();
      return typeof quickml.askLlm === "function" ? quickml.askLlm(endpointKey, prompt) : quickml.predict(endpointKey, { prompt });
    }
  };
}

module.exports = createApp({ env: process.env, services, lessons });
