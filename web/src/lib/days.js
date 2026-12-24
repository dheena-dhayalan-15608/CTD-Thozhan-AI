/* Days for the study plan, as "YYYY-MM-DD" in the learner's own time. A plan is { id, title, kind: "study" | "exam", day,
   time: "HH:MM" or "", repeat: "" | "daily" | "weekly", done: [days], at }. */
const two = n => String(n).padStart(2, "0");
export const dayOf = d => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
export const dateOf = (day, time = "") => { const [y, m, d] = day.split("-").map(Number), [h, i] = (time || "0:0").split(":").map(Number); return new Date(y, m - 1, d, h, i); };
export const plus = (day, n) => { const d = dateOf(day); d.setDate(d.getDate() + n); return dayOf(d); };
export const daysTo = (from, to) => Math.round((dateOf(to) - dateOf(from)) / 86400000);

/** Is there a session of this plan on this day? */
export const falls = (p, day) => (p.repeat === "daily" ? day >= p.day : p.repeat === "weekly" ? day >= p.day && dateOf(day).getDay() === dateOf(p.day).getDay() : day === p.day);
/** The first day from `from` on, or "". */
export function nextDay(p, from) {
  if (!p.repeat) return p.day >= from ? p.day : "";
  for (let i = 0, day = p.day > from ? p.day : from; i < 7; i++, day = plus(day, 1)) if (falls(p, day)) return day;
  return "";
}
const byTime = (a, b) => (a.day + (a.plan.time || "24")).localeCompare(b.day + (b.plan.time || "24")) || a.plan.title.localeCompare(b.plan.title);
/** What there is on one day, as [{ plan, day, done }]. */
export const onDay = (plans, day) => plans.filter(p => falls(p, day)).map(plan => ({ plan, day, done: plan.done.includes(day) })).sort(byTime);
/** Each plan once, where it comes next, in groups: [{ key, list }]. key is a name in i18n.js. */
export function ahead(plans, today) {
  const groups = { missed: [], today: [], tomorrow: [], next7: [], later: [] };
  for (const plan of plans) {
    const day = nextDay(plan, today);
    if (!day) { if (plan.kind !== "exam" && !plan.done.includes(plan.day)) groups.missed.push({ plan, day: plan.day, done: false }); continue; }
    const n = daysTo(today, day);
    groups[n === 0 ? "today" : n === 1 ? "tomorrow" : n < 7 ? "next7" : "later"].push({ plan, day, done: plan.done.includes(day) });
  }
  return Object.entries(groups).map(([key, list]) => ({ key, list: list.sort(byTime) })).filter(g => g.list.length);
}
export const niceDay = (day, lang, today) => new Intl.DateTimeFormat(lang === "ta" ? "ta-IN" : "en-IN", { weekday: "short", day: "numeric", month: "short", ...(today && day.slice(0, 4) !== today.slice(0, 4) ? { year: "numeric" } : {}) }).format(dateOf(day));
export const niceTime = (time, lang) => new Intl.DateTimeFormat(lang === "ta" ? "ta-IN" : "en-IN", { hour: "numeric", minute: "2-digit", hour12: true }).format(dateOf("2026-01-01", time));

/* A calendar file (RFC 5545), so that the learner's own calendar can remind them when this site is closed. Times have no
   zone: they mean the learner's clock. Lines are cut at 75 bytes, which a Tamil title soon reaches. */
const clean = s => s.replace(/[\\;,]/g, c => "\\" + c).replace(/\r?\n/g, "\\n");
function fold(line) {
  const size = c => new TextEncoder().encode(c).length, out = [];
  let now = "", n = 0;
  for (const c of line) { if (n + size(c) > 73) { out.push(now); now = " "; n = 1; } now += c; n += size(c); }
  return [...out, now].join("\r\n");
}
export function calendarFile(p, link, now = new Date()) {
  const d = p.day.replaceAll("-", ""), stamp = now.toISOString().replace(/[-:]|\.\d+/g, "");
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//CTD//Thozhan AI//EN", "BEGIN:VEVENT", `UID:${p.id}@ctd-thozhan-ai`, `DTSTAMP:${stamp}`,
    ...(p.time ? [`DTSTART:${d}T${p.time.replace(":", "")}00`, "DURATION:PT45M"] : [`DTSTART;VALUE=DATE:${d}`]),
    ...(p.repeat ? [`RRULE:FREQ=${p.repeat.toUpperCase()}`] : []), `SUMMARY:${clean(p.title)}`, `URL:${link}`,
    /* ten minutes before, or at nine in the morning when there is no time; for an exam also the evening before */
    ...[p.time ? "-PT10M" : "PT9H", ...(p.kind === "exam" ? [p.time ? "-P1D" : "-PT6H"] : [])].flatMap(when => ["BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${clean(p.title)}`, `TRIGGER:${when}`, "END:VALARM"]),
    "END:VEVENT", "END:VCALENDAR"];
  return lines.map(fold).join("\r\n") + "\r\n";
}
