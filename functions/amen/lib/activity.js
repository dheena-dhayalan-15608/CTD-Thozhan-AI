"use strict";
/* The activity log: what happened in a learner's account, and when. The learner can read it, and no route changes it.
   Each entry is one row in the table of chats, under an owner of its own, and it is written in the same call as the
   change it is about: the free plan counts calls, and a change then never comes without its entry.
   An entry holds what kind of thing happened and how many, never the words: no question, note, topic or title. The page
   finds the title of a chat that is still there by its id, so a deleted chat leaves no title behind. */
const DAYS = 90, MOST = 280, KEEP = 180;      // a query gives 300 rows at most
const logOf = owner => owner + "_log";
const entry = (owner, event, at = Date.now()) => ({ owner: logOf(owner), chat_id: "_log", title: "", rev: at, part: 0, parts: 1, body: JSON.stringify(event) });

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
/** What was added, changed and deleted between two lists of things with ids; null when nothing was. */
function diff(before, after, view = x => ({ ...x, at: 0 })) {
  const old = new Map((before || []).map(x => [x.id, x])), out = { add: 0, chg: 0, del: 0 };
  for (const x of after || []) { const was = old.get(x.id); old.delete(x.id); if (!was) out.add++; else if (!same(view(was), view(x))) out.chg++; }
  out.del = old.size;
  const some = Object.fromEntries(Object.entries(out).filter(([, n]) => n));
  return Object.keys(some).length ? some : null;
}
const about = (k, d) => (d ? { k, ...d } : null);
const asked = c => (c ? c.messages.filter(m => m.role === "user") : []);
const KINDS = {
  _projects(was, now) {
    const d = diff(was && was.projects, now.projects) || {}, a = (was && was.chats) || {}, b = now.chats || {};
    const moved = [...new Set([...Object.keys(a), ...Object.keys(b)])].filter(c => a[c] !== b[c]).length;
    return about("projects", Object.keys(d).length || moved ? { ...d, ...(moved ? { moved } : {}) } : null);
  },
  _memory(was, now) {
    const d = diff(was && was.notes, now.notes) || {}, on = (was ? was.on : true) === now.on ? {} : { on: now.on }, skills = same((was && was.off) || [], now.off || []) ? {} : { skills: 1 };
    return about("memory", Object.keys({ ...d, ...on, ...skills }).length ? { ...d, ...on, ...skills } : null);
  },
  _notebook: (was, now) => about("notes", diff(was && was.notes, now.notes)),
  _planner(was, now) {
    const old = new Map(((was && was.plans) || []).map(p => [p.id, p.done.length])), done = now.plans.reduce((n, p) => n + Math.max(0, p.done.length - (old.get(p.id) || 0)), 0);
    const d = diff(was && was.plans, now.plans, p => ({ ...p, at: 0, done: 0 })) || {};
    return about("planner", Object.keys(d).length || done ? { ...d, ...(done ? { done } : {}) } : null);
  },
  /* the counts of each day come from the other parts, which have entries of their own */
  _progress: (was, now) => about("topics", diff(((was && was.items) || []).filter(x => x.name), now.items.filter(x => x.name), x => ({ name: x.name, mastered: x.mastered }))),
  _profile: (was, now) => ((was && was.avatar) === now.avatar ? null : { k: "picture" }),
  _custom: (was, now) => about("custom", diff(was && was.items, now.items, x => ({ ...x, at: 0, asked: 0 }))),
  _feed: () => null
};
/** The entry for a saved text, made from the copy before it and the new one; null when nothing worth telling changed. */
function describe(id, was, now) {
  if (Object.hasOwn(KINDS, id)) return KINDS[id](was, now);
  if (id.startsWith("_")) return null;
  const before = asked(was), after = asked(now), q = Math.max(0, after.length - before.length), files = after.slice(before.length).reduce((n, m) => n + ((m.files && m.files.length) || 0), 0);
  const renamed = !!was && was.title !== now.title;
  if (was && !q && !renamed && same(was.messages, now.messages)) return null;
  return { k: "chat", id, a: was ? (q ? "ask" : renamed ? "name" : "edit") : "new", ...(q ? { q } : {}), ...(files ? { files } : {}) };
}

const BROWSERS = [["Ulaa", /Ulaa|Primeum/i], ["Edge", /Edg(e|A|iOS)?\//], ["Opera", /OPR\/|Opera/], ["Samsung Internet", /SamsungBrowser/], ["Firefox", /Firefox|FxiOS/], ["Chrome", /Chrome|CriOS/], ["Safari", /Safari/]];
const SYSTEMS = [["iPhone", /iPhone/], ["iPad", /iPad/], ["Android", /Android/], ["Windows", /Windows/], ["Mac", /Mac OS X|Macintosh/], ["Chromebook", /CrOS/], ["Linux", /Linux/]];
/** "Chrome, Windows": enough to notice a device that is not yours. No address is kept. */
const device = agent => [BROWSERS, SYSTEMS].map(list => (list.find(([, re]) => re.test(String(agent || ""))) || [""])[0]).filter(Boolean).join(", ");

function createActivity(rows, { log = console, now = () => Date.now() } = {}) {
  return {
    async add(owner, event) { try { await rows.insert([entry(owner, event, now())]); } catch (e) { log.error("Could not write to the activity log:", e && e.message); } },
    /** Newest first. What is over 90 days old goes, and the oldest when there are too many, in one call. */
    async list(owner) {
      const all = (await rows.log(logOf(owner))).map(r => ({ row: String(r.ROWID), at: Number(r.rev), body: r.body })).sort((a, b) => b.at - a.at || b.row.length - a.row.length || (b.row > a.row ? 1 : -1)), old = now() - DAYS * 86400000;
      const drop = all.filter((r, i) => r.at < old || (all.length >= MOST && i >= KEEP));
      if (drop.length > 20 || all.length >= MOST) try { await rows.remove(drop.map(r => r.row)); } catch (e) { log.error("Could not shorten the activity log:", e && e.message); }
      return all.filter(r => !drop.includes(r)).flatMap(r => { try { return [{ ...JSON.parse(r.body), at: r.at }]; } catch { return []; } });
    }
  };
}

module.exports = { createActivity, describe, diff, device, entry, logOf };
