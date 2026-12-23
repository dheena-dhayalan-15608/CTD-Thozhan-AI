/** Groups chats, newest first, as [{ key, chats }]. key is a name in i18n.js. */
export function byAge(chats, now = new Date()) {
  const day = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime(), DAY = 86400000;
  const groups = [["today", day], ["yesterday", day - DAY], ["week", day - 7 * DAY], ["older", -Infinity]].map(([key, from]) => ({ key, from, chats: [] }));
  for (const c of chats) groups.find(g => c.updated >= g.from).chats.push(c);
  return groups.filter(g => g.chats.length);
}

/** When a message was written: the time today, with the date before that. */
export function clock(at, lang, now = new Date()) {
  const d = new Date(at), today = d.toDateString() === now.toDateString();
  return new Intl.DateTimeFormat(lang === "ta" ? "ta-IN" : "en-IN", { hour: "numeric", minute: "2-digit", hour12: true, ...(today ? {} : { day: "numeric", month: "short", ...(d.getFullYear() === now.getFullYear() ? {} : { year: "numeric" }) }) }).format(d);
}
