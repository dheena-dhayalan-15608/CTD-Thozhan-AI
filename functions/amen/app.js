"use strict";
/* The routes. Everything that belongs to Catalyst (who is signed in, the Data Store, the cache, its own model)
   comes in through `services`, so the same app runs on Catalyst, on a laptop and in tests. */
const express = require("express");
const { systemPrompt, isTanglish } = require("./lib/persona");
const { chatRequest, chatId, savedChat, savedProjects, savedMemory, savedSkills, savedName, savedAvatar, savedNotebook, savedPlanner, savedProgress, savedFeed, spoken, report, fit, plainLine, Refusal, ROOM, FREE_ROOM } = require("./lib/validate");
const { createSkills } = require("./lib/skills");
const { createSearch } = require("./lib/lessons");
const { createLimits } = require("./lib/limits");
const { createProvider, onGroq, ModelError } = require("./lib/provider");
const { createQuickml } = require("./lib/quickml");
const { createClaude } = require("./lib/claude");
const { createWeb, needsWeb } = require("./lib/web");
const { createVoice } = require("./lib/voice");
const { createFeeds, newSecret } = require("./lib/calendar");
const { createGuard, urgentHelp, withoutPrivate } = require("./lib/guard");
const { createChats } = require("./lib/chats");
const { createActivity, device } = require("./lib/activity");
const { createLibrary, savedCustom, skillIn } = require("./lib/custom");
const { createSpaces, KEY } = require("./lib/spaces");
const { createMcp, choose } = require("./lib/mcp");

/* Catalyst stops an Advanced I/O function at 30 seconds. Amen stops writing at 24, which leaves time to check the
   answer. A host that sends its answer word by word keeps what it wrote, and the page asks for the rest. */
const TIME_LIMIT_MS = 24000;

/* The accounts that may change what everyone gets (Settings > Skills). Both are Deenu's: he signs in with the one with
   underscores. Each is compared as a whole, letter for letter. An address opens nothing by itself: the learner must
   be signed in to it, and an account is set up only through a link sent to its address. AMEN_OWNER in the function's
   settings replaces it; commas between several. */
const OWNER = "dhayalan_deenu_prem@zohomail.in, dhayalan.deenu.prem@zohomail.in";

/**
 * services(req) returns { user(): the signed-in learner's id or "", email(): their address or "", rename({ first, last }), removeUser(), counter, rows,
 * reports: { insert(rows) }, askModel(endpointKey, prompt) }.
 */
function createApp({ env, services, lessons, fetchImpl, mcpSend, log = console, timeLimit = TIME_LIMIT_MS }) {
  const app = express();
  app.disable("x-powered-by");
  app.use("/voice", express.json({ limit: "2100kb" }));
  app.use(express.json({ limit: "1mb" }));

  const search = createSearch(lessons);
  /* Claude when its key is set, then Catalyst's own model when its endpoint is set, then any other host */
  const claude = !!env.AMEN_CLAUDE_API_KEY, own = !claude && !!env.AMEN_QUICKML_ENDPOINT;
  const provider = claude ? createClaude(env, { fetchImpl, log }) : own ? createQuickml(env, { log }) : createProvider(env, { fetchImpl, log });
  /* Claude costs money from the first question, so the site never runs without a daily total. "0" removes it.
     Groq's free plan allows 100 requests and 200,000 tokens a day for each model, and 8,000 tokens a minute. That is
     about 80 answers for everyone, so each learner's share is smaller and less of a long chat is sent. */
  const free = !claude && !own && onGroq(env);
  const usual = claude ? { AMEN_TOTAL_DAILY: "200" } : free ? { AMEN_GUEST_DAILY: "5", AMEN_MEMBER_DAILY: "10", AMEN_TOTAL_DAILY: "80" } : {};
  const room = free ? FREE_ROOM : ROOM, skills = createSkills({ log }), library = createLibrary({ log }), mcp = createMcp({ send: mcpSend, log }), spaces = createSpaces();
  const owners = new Set(String(env.AMEN_OWNER || OWNER).split(",").map(s => s.trim().toLowerCase()).filter(Boolean));
  const isOwner = async s => owners.has(String(await s.email()).trim().toLowerCase());
  const limits = createLimits({ ...env, ...Object.fromEntries(Object.entries(usual).filter(([k]) => !env[k])) }, { log });
  const web = createWeb(env, { fetchImpl, log });
  const voice = createVoice(env, { fetchImpl, log });
  const guard = createGuard(provider), feeds = createFeeds(), calendars = env.AMEN_CALENDAR !== "off";
  /* what was stopped, and never who asked or what they wrote, so that problems can be seen */
  const note = async (s, reason, adult) => { try { await s.reports.insert([{ kind: "blocked", reason, age: adult ? "adult" : "under18" }]); } catch (e) { log.error("Could not note a blocked message:", e && e.message); } };

  const fail = (res, e) => {
    if (e instanceof Refusal) return res.status(e.status).json({ error: e.code, message: e.message });
    log.error(e);
    res.status(500).json({ error: "server", message: "Something went wrong. Please try again." });
  };
  const route = fn => async (req, res) => { try { await fn(req, res, services(req)); } catch (e) { fail(res, e); } };
  const signedIn = fn => route(async (req, res, s) => {
    const uid = await s.user();
    if (!uid) throw new Refusal(401, "sign_in", "Sign in first.");
    await fn(req, res, createChats(s.rows), uid, event => createActivity(s.rows, { log }).add(uid, event));
  });
  /* the gateway puts the visitor's address first; used only for the guest limit, and only as a hash */
  const address = req => String(req.headers["x-forwarded-for"] || req.socket?.remoteAddress || "").split(",")[0].trim();

  const owner = fn => signedIn(async (req, res) => {
    const s = services(req);
    if (!await isOwner(s)) throw new Refusal(403, "not_owner", "Only the owner of the site can change this.");
    await fn(req, res, s.rows);
  });

  app.get("/health", route(async (req, res, s) => res.json({ ok: true, name: "Amen", ready: provider.ready, base: provider.base, host: provider.host, maker: provider.maker, web: web.ready, limits: { guest: limits.guest, member: limits.member },
    /* the page shows only what is listed here, so an older copy of either side still works with the other */
    can: { memory: true, notes: true, planner: true, progress: true, activity: true, custom: true, spaces: true, extensions: calendars, profile: true, avatars: true, close: true, files: room.file, ...(voice.ready ? { voice: voice.about } : {}), skills: (await skills.list(s.rows)).filter(k => k.on).map(({ guide, on, ...k }) => k) } })));

  app.post("/chat", route(async (req, res, s) => {
    const started = Date.now();
    const b = req.body || {}, wants = String(b.skill || ""), theirs = /^(my|lib)-/.test(wants);
    const known = !wants ? [] : theirs ? [skillIn(wants.startsWith("lib-") ? await library.items(s.rows) : ((await createChats(s.rows).custom(await s.user() || "none")) || { items: [] }).items, wants)].filter(Boolean) : (await skills.list(s.rows)).filter(k => k.on);
    const server = /^lib-/.test(b.server) ? (await library.items(s.rows)).find(x => x.kind === "server" && x.id === b.server) || null : null;
    const ask = chatRequest(b, room, known, server), { adult } = ask;
    if (!adult) for (const m of ask.messages) if (m.role === "user") m.content = withoutPrivate(m.content);
    const asked = ask.messages.filter(m => m.role === "user").map(m => m.content);
    const last = asked[asked.length - 1] || "", before = asked.length > 1 ? asked[asked.length - 2] : "";

    const begin = () => {
      res.status(200).set({ "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-cache, no-transform", "X-Accel-Buffering": "no" });
      res.flushHeaders();
    };
    const send = (event, data) => { if (!res.writableEnded && !res.destroyed) res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`); };
    const help = async kind => { send("help", { kind }); send("done", { finish: "stop" }); await note(s, kind, adult); res.end(); };

    /* Someone in danger gets the helplines at once: no limit, and even when no model is connected. */
    const urgent = !ask.continuing && urgentHelp(last);
    if (urgent) { begin(); return await help(urgent); }

    if (!provider.ready) throw new Refusal(503, "not_ready", "Amen is not connected to a model yet.");
    const uid = await s.user();
    /* Anyone can chat without an account. Files, skills and memory are for signed-in learners, and accounts are for
       learners aged 18 or over, so none of these ever comes from a child. */
    if ((ask.files.length || ask.skill || ask.memory.length || ask.server) && !(uid && adult)) throw new Refusal(401, "sign_in", "Sign in to use files, skills and memory.");
    const left = await limits.take(s.counter, { uid, ip: address(req), continuing: ask.continuing });

    begin();
    const gone = new AbortController();
    res.on("close", () => { if (!res.writableFinished) gone.abort(); });
    const opts = { signal: gone.signal, ask: s.askModel };
    /* When a check cannot be made, a child's message goes no further. An adult's does. */
    const checked = async check => { try { return await check; } catch (e) { if (gone.signal.aborted) return ""; log.error("Check failed:", e && e.message); return adult ? "ok" : "failed"; } };
    const refuse = async (verdict, where) => { send("error", { error: verdict === "failed" ? "not_checked" : "declined" }); if (verdict === "unsafe") await note(s, where, adult); res.end(); };

    if (!ask.continuing) {
      /* nobody has read a skill the learner wrote for themselves, so it is looked at together with the question */
      const verdict = await checked(guard.question(last, before, opts, [...(ask.fresh ? ask.files : []), ...(ask.skill && ask.skill.from === "self" ? [{ name: ask.skill.name, text: ask.skill.guide }] : [])]));
      if (!verdict) return res.end();
      if (verdict === "distress" || verdict === "abuse") return await help(verdict);
      if (verdict !== "ok") return await refuse(verdict, "question");
    }

    /* "and in Java?" says little on its own, so a short follow-up is searched together with the question before it */
    const topic = last.length < 40 && before ? before.slice(0, 400) + " " + last : last.slice(0, 2000);
    const hits = search(topic);

    /* The open web is not for under-18s here. In hints, quizzes and debugging a search helps little, so there it happens only when the learner asks. */
    const look = adult && web.ready && !ask.continuing && !ask.server && (ask.web || (!ask.skill && !ask.files.length && ["answer", "simple"].includes(ask.mode) && needsWeb(last)));
    if (look) send("searching", {});
    const pages = look ? await web.search(topic, { signal: gone.signal }) : undefined;

    /* one lookup in a server the learner chose from the library: the model picks the tool, and this server calls it */
    let looked = null;
    if (ask.server && !ask.continuing) {
      send("searching", {});
      const picked = await choose(provider, ask.server, last, before, opts).catch(e => { log.error("No tool was chosen:", e && e.message); return null; });
      const found = picked && await mcp.call(ask.server.url, picked.tool, picked.args, { signal: gone.signal });
      if (gone.signal.aborted) return res.end();
      looked = { name: ask.server.name, text: found ? fit(found, room.file * 0.75) : null };
      if (picked) await createActivity(s.rows, { log }).add(uid, { k: "server", on: ask.server.name });
    }

    if (!ask.continuing) send("start", { left, sources: hits.map(({ score, ...h }) => h), web: (pages || []).map(({ text, ...p }) => p), ...(looked && looked.text ? { asked: looked.name } : {}) });
    const messages = [{ role: "system", content: systemPrompt({ ...ask, hits, web: pages, looked, base: provider.base, maker: provider.maker, tanglish: isTanglish(last) }) }, ...ask.messages];
    if (ask.continuing) messages.push({ role: "user", content: "Continue." });
    let written = "", finish = "";
    try {
      /* An adult sees the answer as it is written, and it is taken back if the check says so. A child sees it only
         after the check. */
      for await (const piece of provider.stream({ messages, ...opts, deadline: started + timeLimit })) {
        if (piece.text) { written += piece.text; if (adult) send("text", { t: piece.text }); }
        if (piece.finish) finish = piece.finish;
      }
      if (finish) {
        const verdict = await checked(guard.answer(last, written, opts));
        if (verdict && verdict !== "ok") return await refuse(verdict, "answer");
        if (!adult && verdict) send("text", { t: written });
        send("done", { finish });
      }
    } catch (e) {
      if (!(e instanceof ModelError)) log.error(e);
      send("error", { error: e instanceof ModelError ? e.code : "server" });
    }
    res.end();
  }));

  /* The sound becomes text and is gone. The learner reads the text and sends it as a question, which /chat then checks. */
  app.post("/voice", signedIn(async (req, res, chats, uid, tell) => {
    const said = spoken(req.body);
    if (!voice.ready) throw new Refusal(503, "not_ready", "Voice typing is not connected.");
    await limits.voice(services(req).counter, { uid });
    const text = await voice.write(said);
    if (!text) throw new Refusal(422, "voice_none", "No words were heard.");
    await tell({ k: "voice" });
    res.json({ text });
  }));

  app.post("/report", route(async (req, res, s) => {
    const row = report(req.body);
    await limits.report(s.counter, { uid: await s.user(), ip: address(req) });
    await s.reports.insert([row]);
    res.json({ ok: true });
  }));

  /* anyone signed in may ask, so that the page knows whether to show the editor; only the owner gets the guides */
  app.get("/skills", signedIn(async (req, res) => { const s = services(req); res.json(await isOwner(s) ? { owner: true, ...(await skills.doc(s.rows)) } : { owner: false }); }));
  app.put("/skills", owner(async (req, res, rows) => res.json(await skills.save(rows, savedSkills(req.body)))));
  app.delete("/skills", owner(async (req, res, rows) => res.json(await skills.restore(rows))));
  app.put("/profile", signedIn(async (req, res, chats, uid, tell) => { const name = savedName(req.body); await services(req).rename(name); await tell({ k: "name" }); res.json({ saved: true, ...name }); }));
  /* The learner's own account and everything in it. The rows go first: if Catalyst then keeps the user, asking again
     finishes the work, and nothing they wrote is left behind without an owner. */
  app.delete("/account", signedIn(async (req, res, chats, uid) => {
    if (!req.body || req.body.confirm !== "DELETE") throw new Refusal(400, "bad_request", "Confirm that the account should be deleted.");
    await library.forget(services(req).rows, uid);
    await spaces.forget(services(req).rows, uid);
    await chats.erase(uid);
    feeds.forget(uid);
    try { await services(req).removeUser(); } catch (e) { log.error("The account could not be deleted:", e && e.message); throw new Refusal(502, "account_kept", "The chats are deleted, but the account is still there."); }
    res.json({ ok: true });
  }));
  app.get("/avatar", signedIn(async (req, res, chats, uid) => res.json({ avatar: await chats.avatar(uid) })));
  app.put("/avatar", signedIn(async (req, res, chats, uid) => { const avatar = savedAvatar(req.body); await chats.saveAvatar(uid, avatar); res.json({ saved: true, avatar }); }));
  app.get("/saved", signedIn(async (req, res, chats, uid) => res.json(await chats.counts(uid))));
  app.get("/projects", signedIn(async (req, res, chats, uid) => res.json({ saved: await chats.projects(uid) })));
  app.put("/projects", signedIn(async (req, res, chats, uid) => res.json(await chats.saveProjects(uid, savedProjects(req.body)))));
  app.get("/memory", signedIn(async (req, res, chats, uid) => res.json({ saved: await chats.memory(uid) })));
  app.put("/memory", signedIn(async (req, res, chats, uid) => res.json(await chats.saveMemory(uid, savedMemory(req.body)))));
  app.get("/notes", signedIn(async (req, res, chats, uid) => res.json({ saved: await chats.notebook(uid) })));
  app.put("/notes", signedIn(async (req, res, chats, uid) => res.json(await chats.saveNotebook(uid, savedNotebook(req.body)))));
  app.get("/planner", signedIn(async (req, res, chats, uid) => res.json({ saved: await chats.planner(uid) })));
  app.put("/planner", signedIn(async (req, res, chats, uid) => res.json(await chats.savePlanner(uid, savedPlanner(req.body)))));
  app.get("/progress", signedIn(async (req, res, chats, uid) => res.json({ saved: await chats.progress(uid) })));
  app.put("/progress", signedIn(async (req, res, chats, uid) => res.json(await chats.saveProgress(uid, savedProgress(req.body)))));
  app.get("/custom", signedIn(async (req, res, chats, uid) => res.json({ saved: await chats.custom(uid) })));
  app.put("/custom", signedIn(async (req, res, chats, uid) => res.json(await chats.saveCustom(uid, savedCustom(req.body)))));
  /* The library of what learners share. Only the owner decides what goes in, and sees what waits. */
  app.get("/library", signedIn(async (req, res, chats, uid) => {
    const s = services(req), items = (await library.items(s.rows)).map(library.open);
    const boss = await isOwner(s);
    /* the owner is told how many wait, so that nobody waits unseen */
    if (req.query.all !== "1") return res.json({ items, ...(boss ? { queued: await library.waiting(s.rows) } : {}) });
    const st = await library.states(s.rows, uid), own = ((await chats.custom(uid)) || { items: [] }).items.map(x => x.id);
    res.json({ items, waiting: Object.keys(st.waiting), shared: own.filter(id => st.known(id)), owner: boss, ...(boss ? { queue: await library.queue(s.rows) } : {}) });
  }));
  app.post("/library", signedIn(async (req, res, chats, uid, tell) => { const item = await library.ask(services(req).rows, uid, req.body); await tell({ k: "share", a: item.kind === "server" ? "server" : "ask" }); res.json({ ok: true }); }));
  app.delete("/library/mine/:id", signedIn(async (req, res, chats, uid, tell) => { await library.takeBack(services(req).rows, uid, String(req.params.id)); await tell({ k: "share", a: "back" }); res.json({ ok: true }); }));
  const boss = fn => signedIn(async (req, res, chats, uid, tell) => { const s = services(req); if (!await isOwner(s)) throw new Refusal(403, "not_owner", "Only the owner of the site can do this."); await fn(req, res, s.rows, tell); });
  app.post("/library/look", boss(async (req, res, rows) => { const { item } = await library.one(rows, req.body && req.body.key); if (item.kind !== "server") throw new Refusal(400, "bad_request", "That is not a server."); res.json({ tools: (await mcp.tools(item.url)).map(({ schema, ...t }) => t) }); }));
  app.post("/library/review", boss(async (req, res, rows, tell) => {
    const b = req.body || {}, { item } = await library.one(rows, b.key);
    if (b.ok !== true) { await library.decline(rows, b.key); await tell({ k: "review", a: "no" }); return res.json({ ok: true }); }
    let tools;
    if (item.kind === "server") {
      /* read again now, so that what is kept is what the server says at this moment */
      const names = Array.isArray(b.tools) ? b.tools : [];
      tools = (await mcp.tools(item.url)).filter(t => names.includes(t.name) && t.reads !== false).slice(0, 6);
      if (!tools.length) throw new Refusal(400, "no_tools", "Choose at least one tool that only reads.");
    }
    await library.approve(rows, b.key, tools);
    await tell({ k: "review", a: "yes" });
    res.json({ ok: true });
  }));
  app.delete("/library/:id", boss(async (req, res, rows, tell) => { await library.drop(rows, String(req.params.id)); await tell({ k: "review", a: "drop" }); res.json({ ok: true }); }));
  /* Learn Spaces (lib/spaces.js). Every route asks first whether this learner is in the space. */
  const inSpace = fn => signedIn(async (req, res, chats, uid, tell) => {
    const s = services(req), who = async () => ({ name: plainLine(s.name ? await s.name() : "", 80) || "Learner", avatar: await chats.avatar(uid) });
    const key = () => { if (!KEY.test(req.params.key)) throw new Refusal(404, "not_found", "That is not here."); return req.params.key; };
    await fn({ rows: s.rows, uid, id: String(req.params.id || ""), item: String(req.params.item || ""), body: req.body, who, key, params: req.params, tell: a => tell({ k: "space", a }), also: (other, a) => createActivity(s.rows, { log }).add(other, { k: "space", a }) }, d => res.json(d || { ok: true }));
  });
  app.get("/spaces", inSpace(async (q, send) => send({ spaces: await spaces.list(q.rows, q.uid) })));
  app.post("/spaces", inSpace(async (q, send) => { const id = await spaces.create(q.rows, q.uid, await q.who(), q.body); await q.tell("new"); send({ id }); }));
  app.get("/spaces/:id", inSpace(async (q, send) => send(await spaces.view(q.rows, q.uid, q.id, await q.who()))));
  app.put("/spaces/:id", inSpace(async (q, send) => { await spaces.change(q.rows, q.uid, q.id, q.body); await q.tell(q.body && q.body.code ? "link" : "name"); send(); }));
  app.delete("/spaces/:id", inSpace(async (q, send) => { await spaces.erase(q.rows, q.uid, q.id); await q.tell("erase"); send(); }));
  app.get("/spaces/:id/invite/:code", inSpace(async (q, send) => send(await spaces.peek(q.rows, q.uid, q.id, q.params.code))));
  app.post("/spaces/:id/join", inSpace(async (q, send) => { const state = await spaces.join(q.rows, q.uid, await q.who(), q.id, q.body); if (state === "asked") await q.tell("ask"); send({ state }); }));
  app.post("/spaces/:id/members/:key", inSpace(async (q, send) => {
    if (q.body && q.body.role === "owner") { const other = await spaces.hand(q.rows, q.uid, q.id, q.key()); await q.tell("hand"); await q.also(other, "crown"); return send(); }
    const ok = !!q.body && q.body.ok === true, other = await spaces.settle(q.rows, q.uid, q.id, q.key(), ok);
    await q.tell(ok ? "yes" : "no"); await q.also(other, ok ? "in" : "notin"); send();
  }));
  app.delete("/spaces/:id/members/:key", inSpace(async (q, send) => { const other = await spaces.drop(q.rows, q.uid, q.id, q.key()); await q.tell(other === q.uid ? "leave" : "remove"); if (other !== q.uid) await q.also(other, "out"); send(); }));
  app.post("/spaces/:id/items", inSpace(async (q, send) => { const item = await spaces.share(q.rows, q.uid, q.id, q.body); await q.tell("share"); send({ item }); }));
  app.get("/spaces/:id/items/:item", inSpace(async (q, send) => send(await spaces.open(q.rows, q.uid, q.id, q.item))));
  app.put("/spaces/:id/items/:item", inSpace(async (q, send) => { await spaces.renew(q.rows, q.uid, q.id, q.item, q.body); await q.tell("share"); send(); }));
  app.delete("/spaces/:id/items/:item", inSpace(async (q, send) => { await spaces.unshare(q.rows, q.uid, q.id, q.item); await q.tell("unshare"); send(); }));
  app.post("/spaces/:id/items/:item/comments", inSpace(async (q, send) => { const c = await spaces.comment(q.rows, q.uid, q.id, q.item, q.body); await q.tell("comment"); send(c); }));
  app.delete("/spaces/:id/items/:item/comments/:comment", inSpace(async (q, send) => { await spaces.uncomment(q.rows, q.uid, q.id, q.item, q.params.comment); send(); }));
  app.get("/mine", signedIn(async (req, res, chats, uid) => res.json(await chats.mine(uid))));

  /* The study plan for a calendar app. The app has only the address, so the secret in it is the key. */
  const feedKey = (uid, secret) => (secret ? uid + "-" + secret : "");
  const calendarOn = fn => signedIn(async (...a) => { if (!calendars) throw new Refusal(404, "not_found", "There is nothing here."); await fn(...a); });
  app.get("/calendar", calendarOn(async (req, res, chats, uid) => res.json({ key: feedKey(uid, (await chats.feed(uid)).secret) })));
  app.post("/calendar", calendarOn(async (req, res, chats, uid, tell) => { const { tz } = savedFeed(req.body), secret = newSecret(); await chats.saveFeed(uid, secret, tz); feeds.forget(uid); await tell({ k: "calendar", on: true }); res.json({ key: feedKey(uid, secret) }); }));
  app.delete("/calendar", calendarOn(async (req, res, chats, uid, tell) => { await chats.saveFeed(uid, ""); feeds.forget(uid); await tell({ k: "calendar", on: false }); res.json({ key: "" }); }));
  app.get("/calendar/:key.ics", route(async (req, res, s) => {
    const text = calendars && await feeds.text(String(req.params.key), uid => createChats(s.rows).feed(uid));
    if (!text) throw new Refusal(404, "not_found", "There is nothing here.");
    res.set({ "Content-Type": "text/calendar; charset=utf-8", "Cache-Control": "private, max-age=3600", "X-Robots-Tag": "noindex" }).send(text);
  }));
  /* what happened in the learner's account. The page says when it is opened and when the learner signs out. */
  app.get("/activity", signedIn(async (req, res, chats, uid) => res.json({ items: await createActivity(services(req).rows, { log }).list(uid) })));
  app.post("/activity", signedIn(async (req, res, chats, uid, tell) => { const on = device(req.headers["user-agent"]); await tell({ k: req.body && req.body.out === true ? "out" : "in", ...(on ? { on } : {}) }); res.json({ ok: true }); }));
  app.get("/chats", signedIn(async (req, res, chats, uid) => res.json({ chats: await chats.list(uid) })));
  app.get("/chats/:id", signedIn(async (req, res, chats, uid) => res.json({ chat: await chats.load(uid, chatId(req.params.id)) })));
  app.put("/chats/:id", signedIn(async (req, res, chats, uid) => res.json(await chats.save(uid, savedChat(req.params.id, req.body)))));
  app.delete("/chats/:id", signedIn(async (req, res, chats, uid, tell) => { await chats.remove(uid, chatId(req.params.id)); await tell({ k: "chat", a: "del" }); res.json({ ok: true }); }));
  app.delete("/chats", signedIn(async (req, res, chats, uid, tell) => { await chats.removeAll(uid); await tell({ k: "chat", a: "all" }); res.json({ ok: true }); }));

  app.use((req, res) => res.status(404).json({ error: "not_found", message: "There is nothing here." }));
  /* body too big or not JSON */
  app.use((e, req, res, next) => { fail(res, new Refusal(e.status === 413 ? 413 : 400, e.status === 413 ? "too_long" : "bad_request", "That request could not be read.")); });
  return app;
}

module.exports = { createApp };
