"use strict";
/* The routes. Everything that belongs to Catalyst (who is signed in, the Data Store, the cache) comes in
   through `services`, so the same app runs on Catalyst, on a laptop and in tests. */
const express = require("express");
const { systemPrompt } = require("./lib/persona");
const { chatRequest, chatId, savedChat, Refusal } = require("./lib/validate");
const { createSearch } = require("./lib/lessons");
const { createLimits } = require("./lib/limits");
const { createProvider, ModelError } = require("./lib/provider");
const { createChats } = require("./lib/chats");

/* Catalyst stops an Advanced I/O function at 30 seconds. Amen stops itself first, keeps what it wrote, and
   the page asks for the rest. */
const TIME_LIMIT_MS = 24000;

/**
 * services(req) returns { user(): the signed-in learner's id or "", counter, rows }.
 */
function createApp({ env, services, lessons, fetchImpl, log = console, timeLimit = TIME_LIMIT_MS }) {
  const app = express();
  app.disable("x-powered-by");
  app.use(express.json({ limit: "1mb" }));

  const search = createSearch(lessons);
  const limits = createLimits(env, { log });
  const provider = createProvider(env, { fetchImpl, log });

  const fail = (res, e) => {
    if (e instanceof Refusal) return res.status(e.status).json({ error: e.code, message: e.message });
    log.error(e);
    res.status(500).json({ error: "server", message: "Something went wrong. Please try again." });
  };
  const route = fn => async (req, res) => { try { await fn(req, res, services(req)); } catch (e) { fail(res, e); } };
  const signedIn = fn => route(async (req, res, s) => {
    const uid = await s.user();
    if (!uid) throw new Refusal(401, "sign_in", "Sign in first.");
    await fn(req, res, createChats(s.rows), uid);
  });
  /* the gateway puts the visitor's address first; used only for the guest limit, and only as a hash */
  const address = req => String(req.headers["x-forwarded-for"] || req.socket?.remoteAddress || "").split(",")[0].trim();

  app.get("/health", (req, res) => res.json({ ok: true, name: "Amen", ready: provider.ready, base: provider.base, host: provider.host, limits: { guest: limits.guest, member: limits.member } }));

  app.post("/chat", route(async (req, res, s) => {
    const started = Date.now();
    const ask = chatRequest(req.body);
    if (!provider.ready) throw new Refusal(503, "not_ready", "Amen is not connected to a model yet.");
    const uid = await s.user();
    const left = await limits.take(s.counter, { uid, ip: address(req), continuing: ask.continuing });

    const asked = ask.messages.filter(m => m.role === "user").map(m => m.content);
    const last = asked[asked.length - 1] || "";
    /* "and in Java?" says little on its own, so a short follow-up is searched together with the question before it */
    const hits = search(last.length < 40 && asked.length > 1 ? asked[asked.length - 2].slice(0, 400) + " " + last : last.slice(0, 2000));

    res.status(200).set({ "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-cache, no-transform", "X-Accel-Buffering": "no" });
    res.flushHeaders();
    const send = (event, data) => { if (!res.writableEnded && !res.destroyed) res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`); };
    const gone = new AbortController();
    res.on("close", () => { if (!res.writableFinished) gone.abort(); });

    if (!ask.continuing) send("start", { left, sources: hits.map(({ score, ...h }) => h) });
    const messages = [{ role: "system", content: systemPrompt({ ...ask, hits, base: provider.base }) }, ...ask.messages];
    if (ask.continuing) messages.push({ role: "user", content: "Continue." });
    try {
      for await (const piece of provider.stream({ messages, signal: gone.signal, deadline: started + timeLimit })) {
        if (piece.text) send("text", { t: piece.text });
        if (piece.finish) send("done", { finish: piece.finish });
      }
    } catch (e) {
      if (!(e instanceof ModelError)) log.error(e);
      send("error", { error: e instanceof ModelError ? e.code : "server" });
    }
    res.end();
  }));

  app.get("/chats", signedIn(async (req, res, chats, uid) => res.json({ chats: await chats.list(uid) })));
  app.get("/chats/:id", signedIn(async (req, res, chats, uid) => res.json({ chat: await chats.load(uid, chatId(req.params.id)) })));
  app.put("/chats/:id", signedIn(async (req, res, chats, uid) => res.json(await chats.save(uid, savedChat(req.params.id, req.body)))));
  app.delete("/chats/:id", signedIn(async (req, res, chats, uid) => { await chats.remove(uid, chatId(req.params.id)); res.json({ ok: true }); }));
  app.delete("/chats", signedIn(async (req, res, chats, uid) => { await chats.removeAll(uid); res.json({ ok: true }); }));

  app.use((req, res) => res.status(404).json({ error: "not_found", message: "There is nothing here." }));
  /* body too big or not JSON */
  app.use((e, req, res, next) => { fail(res, new Refusal(e.status === 413 ? 413 : 400, e.status === 413 ? "too_long" : "bad_request", "That request could not be read.")); });
  return app;
}

module.exports = { createApp };
