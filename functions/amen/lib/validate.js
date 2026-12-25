"use strict";
/* Checks and trims what the browser sends, before any of it reaches the model. */
const { MODES } = require("./persona");
const { withoutPrivate } = require("./guard");

class Refusal extends Error {
  constructor(status, code, message) { super(message); this.status = status; this.code = code; }
}

const MAX_MESSAGE = 8000;   // characters in one question
const MAX_HISTORY = 14000;  // characters of the chat sent to the model
const MAX_MESSAGES = 200;
const MAX_FILES = 3;        // files with one question
const SKILL_ID = /^[a-z][a-z0-9-]{1,29}$/;
const MAX_SKILLS = 20, MAX_GUIDE = 2000;   // MAX_GUIDE is a size(): about 2,000 English letters or 400 Tamil ones
const MAX_NOTES = 10, MAX_NOTE = 150, NOTES_SIZE = 3000;

/* How much of the model's allowance a text uses, counted in English letters (about four to a token). Measured with
   Qwen's tokenizer, a Tamil letter uses about five times as much, so counting letters alone would let a Tamil chat
   go past the host's limit for a minute. */
const size = text => { let n = 0; for (let i = 0; i < text.length; i++) n += text.charCodeAt(i) > 127 ? 5 : 1; return n; };
function fit(text, room) {
  let n = 0;
  for (let i = 0; i < text.length; i++) { n += text.charCodeAt(i) > 127 ? 5 : 1; if (n > room) return text.slice(0, i); }
  return text;
}
/* history: letters of the chat; file: size of the attached text; room: size of the chat, files and notes together */
const ROOM = { history: MAX_HISTORY, file: 24000, room: 80000 }, FREE_ROOM = { history: 8000, file: 8000, room: 16000 };

function chatRequest(body, { history, file, room } = ROOM, skills = [], server = null) {
  const b = body && typeof body === "object" ? body : {};
  if (!Array.isArray(b.messages) || !b.messages.length || b.messages.length > MAX_MESSAGES) throw new Refusal(400, "bad_request", "Send a list of messages.");
  const messages = b.messages.map(m => {
    if (!m || (m.role !== "user" && m.role !== "assistant") || typeof m.content !== "string") throw new Refusal(400, "bad_request", "A message is not in the right form.");
    return { role: m.role, content: m.content, ...(m.role === "user" ? { files: attached(m.files) } : {}) };
  }).filter(m => m.content.trim());
  const last = messages[messages.length - 1];
  const continuing = b.continue === true;
  if (!last || last.role !== (continuing ? "assistant" : "user")) throw new Refusal(400, "bad_request", "The last message is not a question.");
  if (!continuing && last.content.length > MAX_MESSAGE) throw new Refusal(413, "too_long", "That message is too long.");

  /* The files of the newest question that has any stay with the chat, so "and the second one?" works. New files must
     fit whole; older ones give way to a long question. */
  const at = messages.findLastIndex(m => m.files && m.files.length), files = at < 0 ? [] : messages[at].files, fresh = at === messages.length - 1 || (continuing && at === messages.length - 2);
  const memory = notes(b.memory);
  let spare = room - size(memory.join("\n")) - size(last.content);
  if (fresh && files.reduce((n, f) => n + size(f.text), 0) > file) throw new Refusal(413, "too_long", "The attached text is too long.");
  if (continuing) spare = Math.max(0, spare);
  if (spare < 0) throw new Refusal(413, "too_long", "That message is too long.");
  let left = Math.min(file, spare);
  const given = files.map(f => { const text = fit(f.text, left); left -= size(text); spare -= size(text); return { ...f, text }; }).filter(f => f.text.trim());
  if (fresh && !continuing && files.some((f, i) => given[i]?.text !== f.text)) throw new Refusal(413, "too_long", "That message and its files are too long together.");
  return {
    messages: trimHistory(messages, history, size(last.content) + spare),
    files: given, fresh,
    memory,
    skill: skills.find(s => s.id === b.skill) || null,
    server,
    continuing,
    mode: MODES.includes(b.mode) ? b.mode : "answer",
    lang: b.lang === "ta" ? "ta" : "en",
    web: b.web === true,
    /* an age that is missing or unknown is treated as under 18 */
    adult: b.age === "adult"
  };
}

/* Keep the newest messages that fit. The oldest kept message is always the learner's, because many
   models refuse a chat that starts with the assistant. */
function trimHistory(messages, budget = MAX_HISTORY, room = Infinity) {
  const out = [];
  let used = 0, taken = 0;
  for (let i = messages.length - 1; i >= 0; i--) {
    let { role, content } = messages[i];
    if (used + content.length > budget || taken + size(content) > room) {
      if (out.length) break;
      content = content.slice(-budget);
    }
    used += content.length;
    taken += size(content);
    out.unshift({ role, content });
  }
  while (out.length > 1 && out[0].role === "assistant") out.shift();
  if (out[0].role === "assistant") {
    const asked = [...messages].reverse().find(m => m.role === "user");
    if (asked) out.unshift({ role: "user", content: asked.content.slice(0, 2000) });
  }
  return out;
}

/** The text of attached files. The page reads the file; the file itself never comes here. */
function attached(list) {
  if (list === undefined || list === null) return [];
  if (!Array.isArray(list) || list.length > MAX_FILES || list.some(f => !f || typeof f.text !== "string")) throw new Refusal(400, "bad_request", "A file is not in the right form.");
  return list.map(f => ({ name: oneLine(f.name, 80) || "file", part: oneLine(f.part, 40), text: f.text })).filter(f => f.text.trim());
}
const oneLine = (v, max) => String(v || "").replace(/[\s<>\[\]]+/g, " ").trim().slice(0, max);

/** What the learner asked Amen to remember: a few short notes in their own words. */
function notes(list) {
  const out = [];
  let used = 0;
  for (const n of Array.isArray(list) ? list.slice(0, MAX_NOTES) : []) {
    const text = typeof n === "string" ? n.replace(/\s+/g, " ").trim().slice(0, MAX_NOTE) : "";
    if (!text || (used += size(text)) > NOTES_SIZE) continue;
    out.push(text);
  }
  return out;
}

/** One line of plain text for a name or a description. */
const plainLine = (v, max) => String(v || "").replace(/[\s<>]+/g, " ").trim().slice(0, max);

const CHAT_ID = /^[0-9a-zA-Z-]{8,40}$/;
const MAX_CHAT = 200000;    // characters in one saved chat

function chatId(v) {
  if (!CHAT_ID.test(String(v))) throw new Refusal(400, "bad_request", "That chat id is not valid.");
  return String(v);
}

const HELP = ["distress", "abuse"], REASONS = ["wrong", "unsafe", "upset", "other"];
const noEmoji = s => s.replace(/[\u{10000}-\u{10FFFF}]/gu, "");   // Data Store turns these into "?"

/** A learner's report of one answer. It never holds who sent it. */
function report(body) {
  const b = body && typeof body === "object" ? body : {};
  if (!REASONS.includes(b.reason) || typeof b.answer !== "string" || !b.answer.trim()) throw new Refusal(400, "bad_request", "The report is not in the right form.");
  const text = (v, max) => noEmoji(withoutPrivate(String(v || ""))).slice(0, max);
  return { kind: "report", reason: b.reason, age: b.age === "adult" ? "adult" : "under18", question: text(b.question, 4000), answer: text(b.answer, 9000) };
}

/** A chat to save, holding only the fields the app uses. Under-18s' chats are never kept on the server. */
function savedChat(id, body) {
  const b = body && typeof body === "object" ? body : {};
  if (b.age !== "adult") throw new Refusal(403, "adults_only", "Only learners aged 18 or over can save chats to an account.");
  const updated = Number(b.updated);
  if (!Number.isSafeInteger(updated) || updated <= 0 || updated > Date.now() + 86400000) throw new Refusal(400, "bad_request", "The chat has no valid time.");
  if (!Array.isArray(b.messages) || b.messages.length > 1000) throw new Refusal(400, "bad_request", "The chat has no messages.");
  const messages = b.messages.map(m => {
    if (!m || (m.role !== "user" && m.role !== "assistant") || typeof m.content !== "string") throw new Refusal(400, "bad_request", "A message is not in the right form.");
    const out = { role: m.role, content: m.content };
    if (m.role === "user" && attached(m.files).length) out.files = attached(m.files).map(f => ({ ...f, text: f.text.slice(0, 24000) }));
    if (Array.isArray(m.sources)) out.sources = m.sources.slice(0, 4).map(s => ({ id: String(s?.id || "").slice(0, 40), title: String(s?.title || "").slice(0, 200), titleTa: String(s?.titleTa || "").slice(0, 200), courseName: String(s?.courseName || "").slice(0, 100), href: String(s?.href || "").replace(/[^\w-]/g, "").slice(0, 60), text: String(s?.text || "").slice(0, 3000) }));
    /* these become links on the page, so only real web addresses are kept */
    if (Array.isArray(m.web)) out.web = m.web.slice(0, 5).filter(w => /^https?:\/\//i.test(String(w?.url))).map(w => ({ n: Number(w.n) || 0, title: String(w.title || "").slice(0, 160), url: String(w.url).slice(0, 1000), site: String(w.site || "").slice(0, 100), date: String(w.date || "").slice(0, 10) }));
    if (Number.isSafeInteger(m.at) && m.at > 0 && m.at < Date.now() + 86400000) out.at = m.at;
    if (m.stopped === true) out.stopped = true;
    if (HELP.includes(m.help)) out.help = m.help;
    if (m.role === "assistant" && plainLine(m.asked, 40)) out.asked = plainLine(m.asked, 40);
    return out;
  });
  const chat = { id: chatId(id), title: String(b.title || "").slice(0, 120), mode: MODES.includes(b.mode) ? b.mode : "answer", ...(SKILL_ID.test(b.skill) ? { skill: b.skill } : {}), updated, messages };
  if (JSON.stringify(chat).length > MAX_CHAT) throw new Refusal(413, "chat_full", "This chat is too long to save.");
  return chat;
}

/** The learner's projects: named groups of chats. chats says which project each chat is in. */
function savedProjects(body) {
  const b = body && typeof body === "object" ? body : {}, bad = m => { throw new Refusal(400, "bad_request", m); };
  if (b.age !== "adult") throw new Refusal(403, "adults_only", "Only learners aged 18 or over can save projects to an account.");
  const updated = Number(b.updated);
  if (!Number.isSafeInteger(updated) || updated <= 0 || updated > Date.now() + 86400000) bad("The projects have no valid time.");
  if (!Array.isArray(b.projects) || b.projects.length > 50) bad("The projects are not in the right form.");
  const projects = b.projects.map(p => {
    const name = String(p?.name || "").trim().slice(0, 60);
    if (!name) bad("A project has no name.");
    /* the Learn Space made from this project, if there is one */
    return { id: chatId(p.id), name, ...(/^[a-z0-9]{14}$/.test(p.space) ? { space: p.space } : {}) };
  });
  const ids = new Set(projects.map(p => p.id));
  const chats = Object.fromEntries(Object.entries(b.chats && typeof b.chats === "object" ? b.chats : {}).filter(([c, p]) => CHAT_ID.test(c) && ids.has(p)).slice(0, 300));
  return { updated, projects, chats };
}

/** The memory notes to keep in an adult's account. */
function savedMemory(body) {
  const b = body && typeof body === "object" ? body : {};
  if (b.age !== "adult") throw new Refusal(403, "adults_only", "Only learners aged 18 or over can save notes to an account.");
  const updated = Number(b.updated);
  if (!Number.isSafeInteger(updated) || updated <= 0 || updated > Date.now() + 86400000) throw new Refusal(400, "bad_request", "The notes have no valid time.");
  if (!Array.isArray(b.notes) || b.notes.length > MAX_NOTES) throw new Refusal(400, "bad_request", "The notes are not in the right form.");
  return { updated, on: b.on !== false, off: (Array.isArray(b.off) ? b.off : []).filter(s => SKILL_ID.test(s)).slice(0, 40), notes: b.notes.map(n => ({ id: chatId(n && n.id), text: String((n && n.text) || "").replace(/\s+/g, " ").trim().slice(0, MAX_NOTE) })).filter(n => n.text) };
}

/** A learner's own name. Signs that could turn into a link or a tag in an email are left out. */
const MAX_BOOK = 60, MAX_BOOK_SIZE = 62000;      // the page stops a little before
function savedNotebook(body) {
  const b = body && typeof body === "object" ? body : {}, bad = m => { throw new Refusal(400, "bad_request", m); }, time = v => Number.isSafeInteger(v) && v > 0 && v <= Date.now() + 86400000;
  if (b.age !== "adult") throw new Refusal(403, "adults_only", "Only learners aged 18 or over can save notes to an account.");
  if (!time(b.updated)) bad("The notes have no valid time.");
  if (!Array.isArray(b.notes) || b.notes.length > MAX_BOOK + 60) bad("The notes are not in the right form.");
  const notes = b.notes.map(n => ({ id: chatId(n && n.id), title: String((n && n.title) || "").replace(/\s+/g, " ").trim().slice(0, 100), text: String((n && n.text) || "").slice(0, 20000), at: time(n && n.at) ? n.at : b.updated })).filter(n => n.title || n.text.trim());
  if (new Set(notes.map(n => n.id)).size !== notes.length) bad("Two notes have the same id.");
  if (JSON.stringify(notes).length > MAX_BOOK_SIZE * 2) throw new Refusal(413, "notes_full", "There are too many notes.");
  return { updated: b.updated, notes };
}
const MAX_PLANS = 100, DAY = /^20\d\d-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01])$/;
function savedPlanner(body) {
  const b = body && typeof body === "object" ? body : {}, bad = m => { throw new Refusal(400, "bad_request", m); }, time = v => Number.isSafeInteger(v) && v > 0 && v <= Date.now() + 86400000;
  if (b.age !== "adult") throw new Refusal(403, "adults_only", "Only learners aged 18 or over can save a plan to an account.");
  if (!time(b.updated)) bad("The plan has no valid time.");
  /* two devices joined can have more than one is allowed to add */
  if (!Array.isArray(b.plans) || b.plans.length > MAX_PLANS * 2) bad("The plan is not in the right form.");
  const plans = b.plans.map(p => {
    const title = String((p && p.title) || "").replace(/\s+/g, " ").trim().slice(0, 80), kind = p && p.kind === "exam" ? "exam" : "study";
    if (!title || !DAY.test(p.day)) bad("A session needs a topic and a day.");
    return { id: chatId(p.id), title, kind, day: p.day, time: /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(p.time) ? p.time : "", repeat: kind === "study" && ["daily", "weekly"].includes(p.repeat) ? p.repeat : "", done: (Array.isArray(p.done) ? p.done : []).filter(d => DAY.test(d)).slice(-40), at: time(p.at) ? p.at : b.updated };
  });
  if (new Set(plans.map(p => p.id)).size !== plans.length) bad("Two sessions have the same id.");
  return { updated: b.updated, plans };
}
const TOPIC = /^t-[0-9a-z]{1,40}$/;
/** Counts of what was done on each day, and the learner's topics. */
function savedProgress(body) {
  const b = body && typeof body === "object" ? body : {}, bad = m => { throw new Refusal(400, "bad_request", m); }, time = v => Number.isSafeInteger(v) && v > 0 && v <= Date.now() + 86400000;
  if (b.age !== "adult") throw new Refusal(403, "adults_only", "Only learners aged 18 or over can save progress to an account.");
  if (!time(b.updated)) bad("The progress has no valid time.");
  if (!Array.isArray(b.items) || b.items.length > 700) bad("The progress is not in the right form.");
  const n = v => (Number.isSafeInteger(v) && v > 0 ? Math.min(v, 1000000) : 0), numbers = x => ({ q: n(x.q), s: n(x.s), n: n(x.n) });
  const items = b.items.map(x => {
    const id = String((x && x.id) || "");
    if (DAY.test(id)) return { id, ...numbers(x) };
    if (id === "sum") return { id, best: n(x.best), ...numbers(x) };
    const name = String((x && x.name) || "").replace(/\s+/g, " ").trim().slice(0, 80);
    if (!TOPIC.test(id) || !name) bad("A topic is not in the right form.");
    return { id, name, done: n(x.done), mastered: DAY.test(x.mastered) ? x.mastered : "", at: time(x.at) ? x.at : b.updated };
  });
  if (new Set(items.map(x => x.id)).size !== items.length) bad("Two entries have the same id.");
  return { updated: b.updated, items };
}
/** Turning the calendar on: only the time zone comes from the page. */
function savedFeed(body) {
  const b = body && typeof body === "object" ? body : {};
  if (b.age !== "adult") throw new Refusal(403, "adults_only", "Only learners aged 18 or over can have a calendar.");
  try { return { tz: /^[A-Za-z0-9_+/-]{2,50}$/.test(b.tz) && new Intl.DateTimeFormat("en", { timeZone: b.tz }) ? (b.tz === "Asia/Calcutta" ? "Asia/Kolkata" : b.tz) : "Asia/Kolkata" }; } catch { return { tz: "Asia/Kolkata" }; }
}
function savedName(body) {
  const b = body && typeof body === "object" ? body : {};
  if (b.age !== "adult") throw new Refusal(403, "adults_only", "Accounts are for learners aged 18 or over.");
  const name = v => (typeof v === "string" ? v : "").replace(/[\u0000-\u001f\u007f<>"\\/@:]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 80).trim();
  const first = name(b.first), last = name(b.last);
  if (!first || !last) throw new Refusal(400, "bad_request", "Both names are needed.");
  return { first, last };
}

const AVATARS = ["owl", "elephant", "peacock", "robot", "tiger"];      // the same as in web/src/components/Face.vue
function savedAvatar(body) {
  const b = body && typeof body === "object" ? body : {};
  if (b.age !== "adult") throw new Refusal(403, "adults_only", "Accounts are for learners aged 18 or over.");
  if (b.avatar !== "" && !AVATARS.includes(b.avatar)) throw new Refusal(400, "bad_request", "There is no such picture.");
  return b.avatar;
}

const MAX_SOUND = 1500000;    // bytes; a minute from any browser is well under this
/* how each kind of recording begins, so that nothing else can be sent on */
const SOUNDS = { webm: b => b.readUInt32BE(0) === 0x1a45dfa3, ogg: b => b.toString("latin1", 0, 4) === "OggS", mp4: b => b.toString("latin1", 4, 8) === "ftyp" };
/** A short recording to be turned into text. Children's voices are never taken. */
function spoken(body) {
  const b = body && typeof body === "object" ? body : {}, bad = () => { throw new Refusal(400, "bad_request", "The recording is not in the right form."); };
  if (b.age !== "adult") throw new Refusal(403, "adults_only", "Voice typing is for learners aged 18 or over.");
  if (!Object.hasOwn(SOUNDS, String(b.type)) || typeof b.audio !== "string") bad();
  if (b.audio.length > MAX_SOUND * 4 / 3 + 4) throw new Refusal(413, "voice_long", "The recording is too long.");
  const audio = Buffer.from(b.audio, "base64");
  if (audio.length < 200 || !SOUNDS[b.type](audio)) bad();
  return { audio, type: b.type, lang: b.lang === "ta" ? "ta" : "en" };
}

/** The owner's list of skills, for everyone. */
function savedSkills(body) {
  const b = body && typeof body === "object" ? body : {}, bad = m => { throw new Refusal(400, "bad_request", m); };
  if (!Number.isSafeInteger(b.base) || b.base < 0) bad("The list has no valid time.");
  if (!Array.isArray(b.skills) || b.skills.length > MAX_SKILLS) bad(`There can be ${MAX_SKILLS} skills at most.`);
  const line = (v, max) => String(v || "").replace(/\s+/g, " ").trim().slice(0, max);
  const skills = b.skills.map(s => {
    const out = { id: String((s && s.id) || ""), name: line(s && s.name, 40), nameTa: line(s && s.nameTa, 60), about: line(s && s.about, 90), aboutTa: line(s && s.aboutTa, 120), on: !!s && s.on !== false, guide: String((s && s.guide) || "").replace(/\r\n?/g, "\n").trim() };
    if (!SKILL_ID.test(out.id)) bad("A skill has no valid id.");
    if (!out.name || !out.guide) bad("A skill needs a name and a guide.");
    if (size(out.guide) > MAX_GUIDE) throw new Refusal(413, "too_long", "A guide is too long.");
    return out;
  });
  if (new Set(skills.map(s => s.id)).size !== skills.length) bad("Two skills have the same id.");
  return { base: b.base, skills };
}

module.exports = { plainLine, fit, savedProgress, savedFeed, savedPlanner, savedNotebook, spoken, savedAvatar, savedName, savedSkills, SKILL_ID, MAX_GUIDE, savedMemory, size, ROOM, FREE_ROOM, savedProjects, Refusal, chatRequest, trimHistory, chatId, savedChat, report };
