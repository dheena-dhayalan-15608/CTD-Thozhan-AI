/* Runs Amen on your computer, without Catalyst:  npm run dev:api
   With AMEN_CLAUDE_API_KEY or AMEN_API_KEY set (in .env at the top of the repo) it answers with the real model. Without a key it uses
   the stand-in model and web search, which only send test text. Chats and limits are kept in memory until you stop it.
   Sign-in here is a stand-in too: an Authorization header of "dev-<name>" counts as that learner. */
import { createRequire } from "node:module";
import { existsSync } from "node:fs";
import { standIn } from "./stand-in-model.mjs";

const require = createRequire(import.meta.url);
const { createApp } = require("../functions/amen/app.js");
const { memoryCounter } = require("../functions/amen/lib/limits.js");
const { memoryRows } = require("../functions/amen/lib/chats.js");
const express = require("../functions/amen/node_modules/express");

const file = new URL("../.env", import.meta.url);
if (existsSync(file) && !process.env.AMEN_STAND_IN) process.loadEnvFile(file);

const env = { ...process.env };
let mcpSend;
if (!env.AMEN_API_KEY && !env.AMEN_CLAUDE_API_KEY && env.AMEN_STAND_IN !== "off") {
  const model = await standIn();
  mcpSend = model.mcpSend;
  Object.assign(env, { AMEN_BASE_URL: model.url, AMEN_API_KEY: "stand-in", AMEN_MODEL: "stand-in model", AMEN_HOST_NAME: "this computer (test replies only)", EXA_API_KEY: "stand-in", EXA_URL: model.url + "/search", AMEN_VOICE_URL: model.url + "/audio/transcriptions" });
}
const counter = memoryCounter(), rows = memoryRows();
const reports = { insert: async list => console.log("Saved to AmenReports:", JSON.stringify(list)) };
const services = req => ({ user: async () => (/^dev-([a-z0-9]+)$/.exec(req.headers.authorization || "") || [])[1] || "", name: async () => { const n = (/^dev-([a-z0-9]+)$/.exec(req.headers.authorization || "") || [])[1] || ""; return n && n[0].toUpperCase() + n.slice(1); }, email: async () => { const n = (/^dev-([a-z0-9]+)$/.exec(req.headers.authorization || "") || [])[1]; return n ? n + "@example.com" : ""; }, rename: async n => console.log("Renamed:", JSON.stringify(n)), removeUser: async () => console.log("Removed a user"), counter, rows, reports });
const port = Number(process.env.PORT) || 9100;
express().use("/server/amen", createApp({ env, services, mcpSend, lessons: require("../functions/amen/data/lessons.json") }))
  .listen(port, "127.0.0.1", () => console.log(`Amen is at http://127.0.0.1:${port}/server/amen (${env.AMEN_CLAUDE_API_KEY ? "Claude" : env.AMEN_MODEL || "default model"})`));
