"use strict";
/* Skills: teaching guides that CTD writes, one Markdown file each in ../skills. Adding a file there adds a skill, on
   the page too, because the page asks for this list. A learner picks one for a chat; its text then goes to the model
   in place of the "how should Amen help" mode. Learners cannot add their own. */
const fs = require("node:fs");
const path = require("node:path");

const MAX = 1200;   // characters: the guide is sent with every question of the chat

function readSkill(file, text) {
  const m = /^---\n([\s\S]*?)\n---\n([\s\S]+)$/.exec(text.replace(/\r\n/g, "\n"));
  const id = path.basename(file, ".md");
  if (!m || !/^[a-z][a-z-]{1,29}$/.test(id)) throw new Error(`skills/${file} is not in the right form.`);
  const head = Object.fromEntries(m[1].split("\n").map(l => [l.slice(0, l.indexOf(":")).trim(), l.slice(l.indexOf(":") + 1).trim()]));
  const guide = m[2].trim();
  if (!head.name || !head.nameTa || !guide) throw new Error(`skills/${file} needs a name, a nameTa and a guide.`);
  if (guide.length > MAX) throw new Error(`skills/${file} is ${guide.length} characters; ${MAX} is the most.`);
  return { id, name: head.name, nameTa: head.nameTa, about: head.about || "", aboutTa: head.aboutTa || "", order: Number(head.order) || 99, guide };
}

function loadSkills(dir = path.join(__dirname, "..", "skills")) {
  return fs.readdirSync(dir).filter(f => f.endsWith(".md")).map(f => readSkill(f, fs.readFileSync(path.join(dir, f), "utf8"))).sort((a, b) => a.order - b.order);
}

module.exports = { loadSkills, readSkill };
