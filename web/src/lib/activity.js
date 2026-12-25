/* Turns an entry of the activity log (functions/amen/lib/activity.js) into words. An entry of a kind this page does not
   know, from a newer Amen, is left out. */
import { t } from "../i18n.js";

/* kind: [part of the site it is shown under, icon] */
const KINDS = {
  in: ["account", "in"], out: ["account", "out"], name: ["account", "user"], picture: ["account", "user"],
  chat: ["chats", "chat"], voice: ["chats", "mic"], projects: ["chats", "project"],
  notes: ["study", "note"], planner: ["study", "planner"], topics: ["study", "progress"], calendar: ["study", "extensions"],
  memory: ["amen", "memory"], custom: ["amen", "customize"], server: ["chats", "extensions"], space: ["spaces", "space"], share: ["amen", "customize"], review: ["amen", "customize"]
};
export const GROUPS = ["all", "chats", "study", "spaces", "amen", "account"];
const COUNTS = [["add", "actAdd"], ["chg", "actChg"], ["del", "actDel"], ["done", "progTimes"], ["moved", "actMoved"], ["q", "actAsked"], ["files", "actFiles"]];

/** { group, icon, title, details: [text], chat: the chat's id } or null */
export function inWords(e) {
  const kind = Object.hasOwn(KINDS, e.k) && KINDS[e.k];
  if (!kind) return null;
  const details = COUNTS.filter(([k]) => e[k] > 0).map(([k, key]) => t(key, { n: e[k] }));
  if (e.k === "memory" && "on" in e) details.push(t(e.on ? "actOn" : "actOff"));
  if (e.skills) details.push(t("actSkills"));
  if (typeof e.on === "string" && e.on) details.push(e.on);
  const more = { chat: "_" + e.a, calendar: e.on ? "_on" : "_off", share: "_" + e.a, review: "_" + e.a, space: "_" + e.a }[e.k] || "";
  return { group: kind[0], icon: kind[1], title: t("act_" + e.k + more), details, chat: e.k === "chat" ? e.id || "" : "" };
}

/** Groups entries, newest first, as [{ day: Date, items }]. */
export function byDay(items) {
  const out = [];
  for (const e of items) { const d = new Date(e.at), last = out[out.length - 1]; if (last && last.day.toDateString() === d.toDateString()) last.items.push(e); else out.push({ day: d, items: [e] }); }
  return out;
}
