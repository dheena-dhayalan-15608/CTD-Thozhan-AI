"use strict";
/* Learn Spaces: projects that learners share. The person who makes a space owns it, gives others a link, and lets in each
   one who asks. Members see one another's name and picture, never an email address or an account number, and see of a
   learner only what that learner chose to share: a copy of a chat, a note, or a session for the shared study plan. When
   someone leaves, what they shared and wrote there goes with them.
   Everything is in the table of chats, under owners that no learner can have:
     _sp-<space>  one row each for the space itself, a member, someone who waits, and a shared thing
     _sb-<space>  the long part of a shared chat or note
     _sc-<space>  the comments; the row's title is the writer's key
     <learner>_in one row for each space of a learner; its title is "owner", "in" or "asked" */
const { createHash, randomInt, timingSafeEqual } = require("node:crypto");
const { createChats, encode } = require("./chats");
const { Refusal, plainLine } = require("./validate");

const SPACE = /^[a-z0-9]{14}$/, ITEM = /^it-[a-z0-9]{10}$/, KEY = /^[a-f0-9]{16}$/, DAY = /^20\d\d-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01])$/;
const MAX_OWNED = 5, MAX_SPACES = 10, MAX_MEMBERS = 30, MAX_WAITING = 20, MAX_ITEMS = 100, MAX_COMMENTS = 100, MAX_COMMENT = 1000, MAX_LONG = 100000;
const random = n => Array.from({ length: n }, () => "abcdefghijklmnopqrstuvwxyz0123456789"[randomInt(36)]).join("");
const keyOf = (space, uid) => createHash("sha256").update(space + " " + uid).digest("hex").slice(0, 16);
const gone = () => new Refusal(404, "not_found", "That is not here."), bad = m => { throw new Refusal(400, "bad_request", m); };
const text = (v, max) => String(v || "").replace(/\r\n?/g, "\n").trim().slice(0, max);
const row = (owner, chat_id, title, body, at) => ({ owner, chat_id, title, rev: at, part: 0, parts: 1, body: encode(body) });

/** What is shared, checked: { index: what the list shows, long: what opens with it, or null }. */
function shared(body) {
  const b = body && typeof body === "object" ? body : {}, title = plainLine(b.title, 100);
  if (b.age !== "adult") throw new Refusal(403, "adults_only", "Only learners aged 18 or over can share.");
  if (!title) bad("It needs a title.");
  if (b.kind === "plan") {
    if (!DAY.test(b.day)) bad("A session needs a day.");
    const what = b.what === "exam" ? "exam" : "study";
    return { index: { kind: "plan", title: title.slice(0, 80), what, day: b.day, time: /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(b.time) ? b.time : "", repeat: what === "study" && ["daily", "weekly"].includes(b.repeat) ? b.repeat : "" }, long: null };
  }
  let long;
  if (b.kind === "note") { long = { text: text(b.text, 20000) }; if (!long.text) bad("The note is empty."); }
  else if (b.kind === "chat") {
    /* names of attached files stay out as well: a file was given to Amen, not to the space */
    const messages = (Array.isArray(b.messages) ? b.messages : []).slice(-200).filter(m => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string" && m.content.trim())
      .map(m => ({ role: m.role, content: m.content, ...(Array.isArray(m.web) ? { web: m.web.slice(0, 5).filter(w => /^https?:\/\//i.test(String(w && w.url))).map(w => ({ n: Number(w.n) || 0, title: plainLine(w.title, 160), url: String(w.url).slice(0, 1000), site: plainLine(w.site, 100) })) } : {}) }));
    if (!messages.length) bad("The chat is empty.");
    long = { messages };
  } else bad("There is no such kind.");
  if (JSON.stringify(long).length > MAX_LONG) throw new Refusal(413, "too_long", "That is too long to share.");
  return { index: { kind: b.kind, title }, long };
}

function createSpaces({ now = () => Date.now() } = {}) {
  const sp = id => "_sp-" + id, sb = id => "_sb-" + id, sc = id => "_sc-" + id, mine = uid => uid + "_in";
  const check = (id, re = SPACE) => { if (!re.test(String(id))) throw gone(); return String(id); };
  /** The newest row of each thing. */
  const parse = list => { const seen = new Map(); for (const r of list) { if (seen.has(r.chat_id)) continue; try { seen.set(r.chat_id, { row: r.ROWID, id: r.chat_id, type: r.title, ...JSON.parse(r.body) }); } catch { /* damaged */ } } return [...seen.values()]; };
  async function load(rows, id) {
    const raw = await rows.log(sp(check(id))), all = parse(raw), head = all.find(x => x.type === "space");
    if (!head) throw gone();
    const of = type => all.filter(x => x.type === type).sort((a, b) => a.at - b.at);
    return { head, members: of("member"), waiting: of("waiting"), items: of("item"), rowsOf: chatId => raw.filter(r => r.chat_id === chatId).map(r => r.ROWID) };
  }
  async function inside(rows, uid, id) {
    const s = await load(rows, id), key = keyOf(id, uid), me = s.members.find(m => m.id === "mem-" + key);
    /* the same words whether the space is not there or not theirs */
    if (!me) throw gone();
    return { ...s, key, me, owner: me.role === "owner" };
  }
  async function owned(rows, uid, id) { const s = await inside(rows, uid, id); if (!s.owner) throw new Refusal(403, "not_owner", "Only the owner of the space can do this."); return s; }
  /** Puts a row in place of the older ones: the new one first, so that nothing is lost if the second step fails. */
  async function swap(rows, news, olds) { if (news.length) await rows.insert(news); if (olds.length) await rows.remove(olds); }
  const memberships = async (rows, uid) => { const seen = new Map(); for (const r of await rows.log(mine(uid))) if (!seen.has(r.chat_id)) seen.set(r.chat_id, { id: r.chat_id, state: r.title }); return [...seen.values()]; };
  const mineRows = async (rows, uid, id) => (await rows.chat(mine(uid), id)).map(r => r.ROWID);
  const empty = (rows, owner) => createChats(rows).empty(owner);

  async function takeItem(rows, id, s, item) {
    await rows.remove([...s.rowsOf(item.id), ...(await rows.chat(sb(id), item.id)).map(r => r.ROWID), ...(await rows.chat(sc(id), item.id)).map(r => r.ROWID)]);
  }
  /** A member goes, and everything of theirs in the space. */
  async function takeOut(rows, id, s, member) {
    const key = member.id.slice(4);
    for (const item of s.items.filter(x => x.by === key)) await takeItem(rows, id, s, item);
    for (let i = 0; i < 20; i++) { const theirs = (await rows.titled([sc(id)], [key])).map(r => r.ROWID); if (!theirs.length) break; await rows.remove(theirs); }
    const last = [...s.rowsOf(member.id), ...await mineRows(rows, member.uid, id)];
    if (last.length) await rows.remove(last);
  }
  async function erase(rows, id, s) {
    for (const m of [...s.members, ...s.waiting]) { const r = await mineRows(rows, m.uid, id); if (r.length) await rows.remove(r); }
    for (const owner of [sc(id), sb(id), sp(id)]) await empty(rows, owner);
  }
  const face = m => ({ key: m.id.slice(4), name: m.name, avatar: m.avatar || "", at: m.at });

  return {
    /** The learner's spaces, and how many wait at the door of each one they own. */
    async list(rows, uid) {
      const all = (await memberships(rows, uid)).filter(m => SPACE.test(m.id));
      if (!all.length) return [];
      const heads = await rows.titled(all.map(m => sp(m.id)), ["space", "waiting"]), seen = new Map();
      for (const h of heads) { const id = h.owner.slice(4), s = seen.get(id) || { waiting: new Set() }; if (h.title === "waiting") s.waiting.add(h.chat_id); else try { s.head = JSON.parse(h.body); } catch { /* damaged */ } seen.set(id, s); }
      return all.filter(m => seen.get(m.id)?.head).map(m => ({ id: m.id, name: seen.get(m.id).head.name, state: m.state, ...(m.state === "owner" ? { waiting: seen.get(m.id).waiting.size } : {}) })).sort((a, b) => a.name.localeCompare(b.name));
    },
    async create(rows, uid, who, body) {
      const name = plainLine(body && body.name, 60), have = await memberships(rows, uid);
      if (!body || body.age !== "adult") throw new Refusal(403, "adults_only", "Only learners aged 18 or over can have a Learn Space.");
      if (!name) bad("It needs a name.");
      if (have.filter(m => m.state === "owner").length >= MAX_OWNED || have.length >= MAX_SPACES) throw new Refusal(409, "spaces_full", "That is too many spaces.");
      const id = random(14), at = now();
      await rows.insert([row(sp(id), "_space", "space", { name, code: random(12), at }, at), row(sp(id), "mem-" + keyOf(id, uid), "member", { uid, ...who, role: "owner", at }, at), row(mine(uid), id, "owner", { at }, at)]);
      return id;
    },
    async view(rows, uid, id, who) {
      const s = await inside(rows, uid, id);
      /* a new name or picture shows here from the next visit on */
      if (who && (who.name !== s.me.name || who.avatar !== s.me.avatar)) { const { row: old, id: chatId, type, ...rest } = s.me; await swap(rows, [row(sp(id), chatId, "member", { ...rest, ...who }, now())], s.rowsOf(chatId)); Object.assign(s.me, who); }
      return { id, name: s.head.name, me: s.key, owner: s.owner, ...(s.owner ? { code: s.head.code || "", waiting: s.waiting.map(w => ({ ...face(w), say: w.say || "" })) } : {}),
        members: s.members.map(m => ({ ...face(m), role: m.role })).sort((a, b) => (b.role === "owner") - (a.role === "owner") || a.at - b.at),
        items: s.items.map(({ row: r, type, ...x }) => x).sort((a, b) => b.at - a.at) };
    },
    /** name: a new name; code: "new" for a new link, "off" for none. Links given before stop working. */
    async change(rows, uid, id, body) {
      const s = await owned(rows, uid, id), b = body || {}, name = b.name === undefined ? s.head.name : plainLine(b.name, 60);
      if (!name) bad("It needs a name.");
      await swap(rows, [row(sp(id), "_space", "space", { name, code: b.code === "new" ? random(12) : b.code === "off" ? "" : s.head.code || "", at: s.head.at }, now())], s.rowsOf("_space"));
    },
    async erase(rows, uid, id) { await erase(rows, id, await owned(rows, uid, id)); },
    async invited(rows, id, code) {
      const s = await load(rows, id), a = Buffer.from(String(code || "")), b = Buffer.from(s.head.code || "");
      if (!b.length || a.length !== b.length || !timingSafeEqual(a, b)) throw gone();
      return s;
    },
    async peek(rows, uid, id, code) {
      const s = await this.invited(rows, id, code), key = keyOf(id, uid), owner = s.members.find(m => m.role === "owner");
      return { id, name: s.head.name, owner: owner ? owner.name : "", members: s.members.length, state: s.members.some(m => m.id === "mem-" + key) ? "in" : s.waiting.some(m => m.id === "ask-" + key) ? "asked" : "" };
    },
    async join(rows, uid, who, id, body) {
      const b = body || {};
      if (b.age !== "adult") throw new Refusal(403, "adults_only", "Only learners aged 18 or over can join a Learn Space.");
      const s = await this.invited(rows, id, b.code), key = keyOf(id, uid), at = now();
      if (s.members.some(m => m.id === "mem-" + key)) return "in";
      if (s.waiting.some(m => m.id === "ask-" + key)) return "asked";
      if (s.members.length >= MAX_MEMBERS || s.waiting.length >= MAX_WAITING) throw new Refusal(409, "space_full", "The space is full.");
      if ((await memberships(rows, uid)).length >= MAX_SPACES) throw new Refusal(409, "spaces_full", "That is too many spaces.");
      await rows.insert([row(sp(id), "ask-" + key, "waiting", { uid, ...who, say: plainLine(b.say, 120), at }, at), row(mine(uid), id, "asked", { at }, at)]);
      return "asked";
    },
    /** Lets someone in, or not. Returns their account, for the activity log. */
    async settle(rows, uid, id, key, ok) {
      const s = await owned(rows, uid, id), w = s.waiting.find(x => x.id === "ask-" + key), at = now();
      if (!w) throw gone();
      if (ok && s.members.length >= MAX_MEMBERS) throw new Refusal(409, "space_full", "The space is full.");
      await swap(rows, ok ? [row(sp(id), "mem-" + key, "member", { uid: w.uid, name: w.name, avatar: w.avatar, role: "member", at }, at), row(mine(w.uid), id, "in", { at }, at)] : [], [...s.rowsOf(w.id), ...await mineRows(rows, w.uid, id)]);
      return w.uid;
    },
    async hand(rows, uid, id, key) {
      const s = await owned(rows, uid, id), to = s.members.find(m => m.id === "mem-" + key);
      if (!to || to === s.me) throw gone();
      await this.crown(rows, id, s, s.me, to);
      return to.uid;
    },
    async crown(rows, id, s, from, to) {
      const at = now(), as = (m, role) => { const { row: r, id: chatId, type, ...rest } = m; return row(sp(id), chatId, "member", { ...rest, role }, at); };
      const olds = [...s.rowsOf(from.id), ...s.rowsOf(to.id), ...await mineRows(rows, from.uid, id), ...await mineRows(rows, to.uid, id)];
      await swap(rows, [as(to, "owner"), as(from, "member"), row(mine(to.uid), id, "owner", { at }, at), row(mine(from.uid), id, "in", { at }, at)], olds);
    },
    /** A member leaves, or the owner takes one out; or someone who waits takes the question back. */
    async drop(rows, uid, id, key) {
      const own = keyOf(id, uid);
      if (key === own) {
        const s = await load(rows, id), w = s.waiting.find(x => x.id === "ask-" + own);
        if (w) { await rows.remove([...s.rowsOf(w.id), ...await mineRows(rows, uid, id)]); return uid; }
      }
      const s = await inside(rows, uid, id), m = s.members.find(x => x.id === "mem-" + key);
      if (!m) throw gone();
      if (m !== s.me && !s.owner) throw new Refusal(403, "not_owner", "Only the owner of the space can do this.");
      if (m.role === "owner") throw new Refusal(409, "owner_stays", "Give the space to someone else first, or delete it.");
      await takeOut(rows, id, s, m);
      return m.uid;
    },
    async share(rows, uid, id, body) {
      const { index, long } = shared(body), s = await inside(rows, uid, id), at = now(), item = "it-" + random(10);
      if (s.items.length >= MAX_ITEMS) throw new Refusal(409, "space_things", "The space has no room for more.");
      if (long) await createChats(rows).save(sb(id), { id: item, title: "long", updated: at, ...long });
      await rows.insert([row(sp(id), item, "item", { ...index, by: s.key, at }, at)]);
      return item;
    },
    /** A newer copy of what the learner shared before. */
    async renew(rows, uid, id, item, body) {
      const s = await inside(rows, uid, id), old = s.items.find(x => x.id === check(item, ITEM)), at = now();
      if (!old || old.by !== s.key) throw gone();
      const { index, long } = shared(body);
      if (index.kind !== old.kind) bad("That is another kind.");
      const before = (await rows.chat(sb(id), item)).map(r => r.ROWID);
      if (long) await createChats(rows).save(sb(id), { id: item, title: "long", updated: at, ...long });
      await swap(rows, [row(sp(id), item, "item", { ...index, by: s.key, at }, at)], [...s.rowsOf(item), ...before]);
    },
    async open(rows, uid, id, item) {
      const s = await inside(rows, uid, id), x = s.items.find(i => i.id === check(item, ITEM));
      if (!x) throw gone();
      const [long, said] = await Promise.all([x.kind === "plan" ? {} : createChats(rows).load(sb(id), item), rows.chat(sc(id), item)]);
      const comments = said.flatMap(r => { try { return [JSON.parse(r.body)]; } catch { return []; } }).sort((a, b) => a.at - b.at);
      const { row: r, type, ...rest } = x;
      return { ...rest, ...(long.text !== undefined ? { text: long.text } : {}), ...(long.messages ? { messages: long.messages } : {}), comments };
    },
    async unshare(rows, uid, id, item) {
      const s = await inside(rows, uid, id), x = s.items.find(i => i.id === check(item, ITEM));
      if (!x) throw gone();
      if (x.by !== s.key && !s.owner) throw new Refusal(403, "not_owner", "Only the owner of the space can do this.");
      await takeItem(rows, id, s, x);
    },
    async comment(rows, uid, id, item, body) {
      const s = await inside(rows, uid, id), x = s.items.find(i => i.id === check(item, ITEM)), said = text(body && body.text, MAX_COMMENT), at = now();
      if (!x) throw gone();
      if (!said) bad("The comment is empty.");
      if ((await rows.chat(sc(id), item)).length >= MAX_COMMENTS) throw new Refusal(409, "comments_full", "There is no room for more comments here.");
      const c = { id: random(10), by: s.key, text: said, at };
      await rows.insert([row(sc(id), item, s.key, c, at)]);
      return c;
    },
    async uncomment(rows, uid, id, item, comment) {
      const s = await inside(rows, uid, id), said = await rows.chat(sc(id), check(item, ITEM)), r = said.find(x => { try { return JSON.parse(x.body).id === comment; } catch { return false; } });
      if (!r) throw gone();
      if (JSON.parse(r.body).by !== s.key && !s.owner) throw new Refusal(403, "not_owner", "Only the owner of the space can do this.");
      await rows.remove([r.ROWID]);
    },
    /** The account goes. A space of theirs with others in it passes to the one who has been there longest. */
    async forget(rows, uid) {
      for (const m of await memberships(rows, uid)) {
        let s; try { s = await load(rows, m.id); } catch (e) { if (e && e.code === "not_found") continue; throw e; }
        const key = keyOf(m.id, uid), me = s.members.find(x => x.id === "mem-" + key), w = s.waiting.find(x => x.id === "ask-" + key);
        if (w) await rows.remove(s.rowsOf(w.id));
        if (!me) continue;
        const next = s.members.find(x => x !== me);
        if (me.role === "owner" && !next) { await erase(rows, m.id, s); continue; }
        if (me.role === "owner") { await this.crown(rows, m.id, s, me, next); s = await load(rows, m.id); }
        await takeOut(rows, m.id, s, s.members.find(x => x.id === "mem-" + key));
      }
      await empty(rows, mine(uid));
    }
  };
}

module.exports = { createSpaces, SPACE, KEY };
