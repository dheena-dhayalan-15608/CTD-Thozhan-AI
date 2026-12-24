"use strict";
/* The study plan as a calendar that Google Calendar, Apple Calendar or Outlook can follow (RFC 5545). A calendar app
   cannot sign in, so the address holds a secret made for that learner. They can make a new one, or turn it off. */
const crypto = require("node:crypto");

const KEY = /^([0-9A-Za-z_]{1,64})-([0-9a-f]{40})$/, KEEP_MS = 30 * 60000;
const newSecret = () => crypto.randomBytes(20).toString("hex");
const same = (a, b) => a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
const clean = s => s.replace(/[\\;,]/g, c => "\\" + c).replace(/\r?\n/g, "\\n");
function fold(line) {
  const out = [];
  let now = "", n = 0;
  for (const c of line) { const size = Buffer.byteLength(c); if (n + size > 73) { out.push(now); now = " "; n = 1; } now += c; n += size; }
  return [...out, now].join("\r\n");
}

/** tz is the learner's time zone. India's is written out, since some apps know only the zones a file explains. */
function calendar(plans, tz, now = new Date()) {
  const stamp = now.toISOString().replace(/[-:]|\.\d+/g, ""), next = day => new Date(Date.parse(day + "T00:00:00Z") + 86400000).toISOString().slice(0, 10).replaceAll("-", "");
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//CTD//Thozhan AI//EN", "METHOD:PUBLISH", "X-WR-CALNAME:CTD Thozhan AI study plan", `X-WR-TIMEZONE:${tz}`, "REFRESH-INTERVAL;VALUE=DURATION:PT12H", "X-PUBLISHED-TTL:PT12H",
    ...(tz === "Asia/Kolkata" ? ["BEGIN:VTIMEZONE", "TZID:Asia/Kolkata", "BEGIN:STANDARD", "DTSTART:19700101T000000", "TZOFFSETFROM:+0530", "TZOFFSETTO:+0530", "TZNAME:IST", "END:STANDARD", "END:VTIMEZONE"] : []),
    ...plans.flatMap(p => { const d = p.day.replaceAll("-", ""); return ["BEGIN:VEVENT", `UID:${p.id}@ctd-thozhan-ai`, `DTSTAMP:${stamp}`,
      ...(p.time ? [`DTSTART;TZID=${tz}:${d}T${p.time.replace(":", "")}00`, "DURATION:PT45M"] : [`DTSTART;VALUE=DATE:${d}`, `DTEND;VALUE=DATE:${next(p.day)}`]),
      ...(p.repeat ? [`RRULE:FREQ=${p.repeat.toUpperCase()}`] : []), `SUMMARY:${clean(p.title)}`,
      "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${clean(p.title)}`, `TRIGGER:${p.time ? "-PT10M" : "PT9H"}`, "END:VALARM", "END:VEVENT"]; }),
    "END:VCALENDAR"];
  return lines.map(fold).join("\r\n") + "\r\n";
}

/* Calendar apps ask again and again, some every few minutes, and the free Data Store counts every read. So an answer is
   used again for half an hour. */
function createFeeds() {
  const held = new Map();
  return {
    async text(key, load) {
      const m = KEY.exec(key);
      if (!m) return "";
      const have = held.get(m[1]);
      if (have && Date.now() - have.at < KEEP_MS) return have.secret && same(have.secret, m[2]) ? have.text : "";
      const { secret = "", tz = "Asia/Kolkata", plans = [] } = await load(m[1]);
      if (held.size > 500) held.clear();
      held.set(m[1], { at: Date.now(), secret, text: secret ? calendar(plans, tz) : "" });
      return secret && same(secret, m[2]) ? held.get(m[1]).text : "";
    },
    forget: owner => held.delete(owner)
  };
}

module.exports = { createFeeds, calendar, newSecret };
