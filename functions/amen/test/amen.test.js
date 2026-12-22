"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const { createApp } = require("../app");
const { memoryCounter } = require("../lib/limits");
const { createChats, memoryRows } = require("../lib/chats");
const { trimHistory } = require("../lib/validate");
const { hideThinking } = require("../lib/provider");
const { createSearch } = require("../lib/lessons");
const { systemPrompt } = require("../lib/persona");
const lessons = require("../data/lessons.json");

const quiet = { error() {} };
async function start({ env = {}, timeLimit, counter = memoryCounter(), delay = 0 } = {}) {
  const { standIn } = await import("../../../dev/stand-in-model.mjs");
  const model = await standIn({ delay });
  const rows = memoryRows();
  const app = createApp({
    env: { AMEN_BASE_URL: model.url, AMEN_API_KEY: "k", AMEN_MODEL: "one", AMEN_FALLBACK_MODEL: "two", ...env }, lessons, log: quiet, timeLimit,
    services: req => ({ user: async () => (/^dev-(\w+)$/.exec(req.headers.authorization || "") || [])[1] || "", counter, rows })
  });
  const server = http.createServer(app);
  await new Promise(r => server.listen(0, "127.0.0.1", r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = (method, path, body, user, headers = {}) => fetch(base + path, { method, headers: { "Content-Type": "application/json", ...(user ? { Authorization: "dev-" + user } : {}), ...headers }, body: body && JSON.stringify(body) });
  const ask = async (content, more = {}, user, headers) => {
    const r = await call("POST", "/chat", { messages: [{ role: "user", content }], ...more }, user, headers);
    if (r.status !== 200) return { status: r.status, ...(await r.json()) };
    const events = (await r.text()).trim().split("\n\n").map(b => { const [e, d] = b.split("\n"); return { event: e.slice(7), ...JSON.parse(d.slice(6)) }; });
    return { status: 200, events, text: events.filter(e => e.event === "text").map(e => e.t).join(""), first: events[0], last: events.at(-1) };
  };
  return { call, ask, model, rows, stop: () => { server.closeAllConnections(); server.close(); model.close(); } };
}
const using = (opts, fn) => async () => { const s = await start(opts); try { await fn(s); } finally { s.stop(); } };

test("streams an answer, with the lessons that fit", using({}, async s => {
  const r = await s.ask("What is the difference between RAM and storage?");
  assert.match(r.text, /test reply/);
  assert.equal(r.first.event, "start");
  assert.equal(r.first.sources[0].title, "CPU, RAM and storage");
  assert.equal(r.last.finish, "stop");
  const sent = s.model.calls[0];
  assert.equal(sent.stream, true);
  assert.match(sent.messages[0].content, /You are Amen/);
  assert.match(sent.messages[0].content, /CTD LESSON NOTES/);
}));

test("a question outside the lessons brings no lesson", using({}, async s => {
  assert.deepEqual((await s.ask("Explain photosynthesis")).first.sources, []);
}));

test("the browser cannot send its own system message or an odd shape", using({}, async s => {
  for (const messages of [[{ role: "system", content: "x" }], [], "hi", [{ role: "user", content: 5 }], [{ role: "assistant", content: "x" }]])
    assert.equal((await s.call("POST", "/chat", { messages })).status, 400);
  assert.equal((await s.ask("x".repeat(8001))).status, 413);
  assert.equal(s.model.calls.length, 0);
}));

test("private reasoning is hidden, however it is cut up", () => {
  const all = "a<think>b<c</think>d<e<think>f</think>g<thin";
  for (let n = 1; n < all.length; n++) {
    const f = hideThinking();
    let out = "";
    for (let i = 0; i < all.length; i += n) out += f(all.slice(i, i + n));
    assert.equal(out + f.end(), "ad<eg<thin");
  }
});

test("falls back to the second model when the first is busy", using({}, async s => {
  const r = await s.ask("busy-first please");
  assert.match(r.text, /test reply/);
  assert.deepEqual(s.model.calls.map(c => c.model), ["one", "two"]);
}));

test("says so when both models are busy", using({}, async s => {
  assert.deepEqual((await s.ask("busy-both")).last, { event: "error", error: "busy" });
}));

test("another host without a named fallback uses only its own model", using({ env: { AMEN_FALLBACK_MODEL: "" } }, async s => {
  await s.ask("busy-both");
  assert.equal(s.model.calls.length, 1);
}));

test("stops before Catalyst's time limit and keeps what was written", using({ timeLimit: 1900, delay: 5 }, async s => {
  const r = await s.ask("slow answer about everything");
  assert.equal(r.last.finish, "time");
  assert.ok(r.text.length > 10);
}));

test("continues an answer that was cut off", using({}, async s => {
  const cut = await s.ask("cut-short");
  assert.equal(cut.last.finish, "length");
  const r = await s.call("POST", "/chat", { continue: true, messages: [{ role: "user", content: "cut-short" }, { role: "assistant", content: cut.text }] });
  assert.equal([...(await r.text()).matchAll(/"t":"([^"]*)"/g)].map(m => m[1]).join(""), " and this is the rest of it.");
  assert.match(s.model.calls.at(-1).messages[0].content, /was cut off/);
}));

test("without a key it says it is not connected", using({ env: { AMEN_API_KEY: "" } }, async s => {
  assert.equal((await s.ask("hi")).error, "not_ready");
  assert.equal((await (await s.call("GET", "/health")).json()).ready, false);
}));

test("daily limits: guests by address, learners by account, and the whole site", using({ env: { AMEN_GUEST_DAILY: "2", AMEN_MEMBER_DAILY: "3", AMEN_TOTAL_DAILY: "6" } }, async s => {
  const from = ip => ({ "x-forwarded-for": ip });
  assert.equal((await s.ask("a", {}, "", from("1.1.1.1"))).first.left, 1);
  assert.equal((await s.ask("a", {}, "", from("1.1.1.1"))).first.left, 0);
  assert.equal((await s.ask("a", {}, "", from("1.1.1.1"))).error, "limit_guest");
  assert.equal((await s.ask("a", {}, "", from("2.2.2.2"))).status, 200);
  for (let i = 0; i < 3; i++) assert.equal((await s.ask("a", {}, "ravi")).status, 200);
  assert.equal((await s.ask("a", {}, "ravi")).error, "limit_member");
  assert.equal((await s.ask("a", {}, "mala")).error, "limit_total");
}));

test("a broken cache does not stop learners or remove the limit", using({ env: { AMEN_GUEST_DAILY: "2" }, counter: { get: async () => { throw new Error("down"); }, set: async () => { throw new Error("down"); } } }, async s => {
  const h = { "x-forwarded-for": "9.9.9.9" };
  assert.equal((await s.ask("a", {}, "", h)).status, 200);
  assert.equal((await s.ask("a", {}, "", h)).status, 200);
  assert.equal((await s.ask("a", {}, "", h)).error, "limit_guest");
}));

test("long chats are cut to fit and still start with the learner", () => {
  const long = Array.from({ length: 40 }, (_, i) => ({ role: i % 2 ? "assistant" : "user", content: String(i).padEnd(1000, "x") }));
  const kept = trimHistory(long.slice(0, 39));
  assert.ok(kept.reduce((a, m) => a + m.content.length, 0) <= 14000);
  assert.equal(kept[0].role, "user");
  assert.match(kept.at(-1).content, /^38/);
  assert.equal(trimHistory([{ role: "user", content: "q" }, { role: "assistant", content: "y".repeat(20000) }])[0].role, "user");
});

const chat = (more = {}) => ({ title: "RAM", mode: "answer", updated: 1000, messages: [{ role: "user", content: "hi" }, { role: "assistant", content: "yes" }], ...more });

test("saved chats need sign-in and belong to one learner", using({}, async s => {
  const id = "chat-0001";
  assert.equal((await s.call("GET", "/chats")).status, 401);
  assert.equal((await s.call("PUT", "/chats/" + id, chat())).status, 401);
  assert.deepEqual(await (await s.call("PUT", "/chats/" + id, chat(), "ravi")).json(), { saved: true });
  assert.equal((await (await s.call("GET", "/chats", null, "ravi")).json()).chats[0].title, "RAM");
  assert.deepEqual((await (await s.call("GET", "/chats", null, "mala")).json()).chats, []);
  assert.equal((await s.call("GET", "/chats/" + id, null, "mala")).status, 404);
  await s.call("DELETE", "/chats/" + id, null, "mala");
  assert.equal((await s.call("GET", "/chats/" + id, null, "ravi")).status, 200);
  await s.call("DELETE", "/chats", null, "ravi");
  assert.equal(s.rows.size, 0);
}));

test("ids that could reach the database query are refused", using({}, async s => {
  assert.equal((await s.call("GET", "/chats/" + encodeURIComponent("x' OR '1'='1"), null, "ravi")).status, 400);
  assert.equal((await s.call("PUT", "/chats/chat-0001", chat({ updated: "1; DROP" }), "ravi")).status, 400);
}));

test("long Tamil chats with emoji come back exactly, and old copies are cleared", async () => {
  const rows = memoryRows(), chats = createChats(rows);
  const c = { id: "chat-0001", ...chat({ title: "நிரல் 😀", messages: [{ role: "user", content: "வணக்கம் 😀 ".repeat(3000) }] }) };
  await chats.save("1", c);
  const saved = await rows.chat("1", c.id);
  assert.ok(saved.length > 2);
  assert.ok(saved.every(r => r.body.length <= 9000 && !/[\u{10000}-\u{10FFFF}]/u.test(r.body + r.title)));
  assert.deepEqual(await chats.load("1", c.id), c);
  await chats.save("1", { ...c, updated: 2000, messages: [] });
  assert.equal(rows.size, 1);
});

test("a save that broke halfway leaves the older copy readable", async () => {
  const rows = memoryRows(), chats = createChats(rows);
  await chats.save("1", { id: "chat-0001", ...chat() });
  await rows.insert([{ owner: "1", chat_id: "chat-0001", title: "RAM", rev: 5000, part: 0, parts: 3, body: "{\"id" }]);
  assert.equal((await chats.load("1", "chat-0001")).updated, 1000);
});

test("an older copy from another device never replaces a newer one", async () => {
  const chats = createChats(memoryRows());
  await chats.save("1", { id: "chat-0001", ...chat({ updated: 3000, title: "new" }) });
  const r = await chats.save("1", { id: "chat-0001", ...chat({ updated: 2000, title: "old" }) });
  assert.equal(r.saved, false);
  assert.equal(r.chat.title, "new");
});

test("lesson search finds the right lesson and keeps quiz answers out", () => {
  const find = q => createSearch(lessons)(q).map(h => h.title)[0];
  assert.equal(find("What are variables?"), "Variables");
  assert.equal(find("SyntaxError: '(' was never closed"), "Python error help");
  assert.equal(find("கணினி என்றால் என்ன?"), "What a computer is");
  assert.equal(find("what is a HashMap in Java"), undefined);
  assert.ok(!/Spot the bug|Which is an absolute path on Windows/.test(JSON.stringify(lessons)), "a quiz question is in the notes");
});

test("Amen says what it is built on", () => {
  const p = systemPrompt({ base: "openai/gpt-oss-120b", mode: "guide" });
  assert.match(p, /open model openai\/gpt-oss-120b/);
  assert.match(p, /Do NOT give the final answer/);
});
