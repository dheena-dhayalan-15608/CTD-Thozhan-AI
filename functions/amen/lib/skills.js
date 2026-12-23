"use strict";
/* Skills: teaching guides that CTD writes. The first ones are Markdown files in ../skills. The owner can change them on
   the page (Settings > Skills); the changed list is then kept in the Data Store and is used in place of the files, until
   the owner restores the originals. A learner picks one for a chat, and its text goes to the model in place of the
   "how should Amen help" mode. Learners cannot add their own. */
const fs = require("node:fs");
const path = require("node:path");
const { createChats } = require("./chats");
const { size, SKILL_ID, MAX_GUIDE } = require("./validate");

/* The list is one saved text in the table of chats. No learner can have this id: theirs are numbers. */
const SITE = "_site", LIST = "_skills";
const KEEP_MS = 60000, RETRY_MS = 10000;

function readSkill(file, text) {
  const m = /^---\n([\s\S]*?)\n---\n([\s\S]+)$/.exec(text.replace(/\r\n/g, "\n"));
  const id = path.basename(file, ".md");
  if (!m || !SKILL_ID.test(id)) throw new Error(`skills/${file} is not in the right form.`);
  const head = Object.fromEntries(m[1].split("\n").map(l => [l.slice(0, l.indexOf(":")).trim(), l.slice(l.indexOf(":") + 1).trim()]));
  const guide = m[2].trim();
  if (!head.name || !head.nameTa || !guide) throw new Error(`skills/${file} needs a name, a nameTa and a guide.`);
  if (size(guide) > MAX_GUIDE) throw new Error(`skills/${file} is too long: it goes to the model with every question of the chat.`);
  return { id, name: head.name, nameTa: head.nameTa, about: head.about || "", aboutTa: head.aboutTa || "", order: Number(head.order) || 99, guide };
}

function loadSkills(dir = path.join(__dirname, "..", "skills")) {
  return fs.readdirSync(dir).filter(f => f.endsWith(".md")).map(f => readSkill(f, fs.readFileSync(path.join(dir, f), "utf8"))).sort((a, b) => a.order - b.order);
}

/** The list in use. It is read again once a minute, so a change reaches everyone within about that time. */
function createSkills({ log = console, now = () => Date.now(), originals = loadSkills().map(({ order, ...s }) => ({ ...s, on: true })) } = {}) {
  let kept = null, until = 0;
  const first = { updated: 0, original: true, skills: originals };
  async function read(rows) {
    try { const d = await createChats(rows).load(SITE, LIST); return { updated: d.updated, original: false, skills: d.skills }; }
    catch (e) { if (e && e.code === "not_found") return first; throw e; }
  }
  const keep = doc => { kept = doc; until = now() + KEEP_MS; return doc; };
  return {
    /** Never fails: when the Data Store cannot be read, the last list, or the originals, are good enough to go on with. */
    async list(rows) {
      if (now() < until) return kept.skills;
      try { return keep(await read(rows)).skills; }
      catch (e) { log.error("Could not read the skills:", e && e.message); kept ||= first; until = now() + RETRY_MS; return kept.skills; }
    },
    async doc(rows) { return keep(await read(rows)); },
    /** base is the list the owner was looking at. If it has changed since, nothing is saved and the newer one comes back. */
    async save(rows, { base, skills }) {
      const have = await read(rows);
      if (have.updated !== base) return { saved: false, doc: keep(have) };
      const updated = Math.max(now(), have.updated + 1);
      await createChats(rows).save(SITE, { id: LIST, title: "Skills", updated, skills });
      return { saved: true, doc: keep({ updated, original: false, skills }) };
    },
    async restore(rows) { await createChats(rows).remove(SITE, LIST); return { saved: true, doc: keep(first) }; }
  };
}

module.exports = { loadSkills, readSkill, createSkills };
