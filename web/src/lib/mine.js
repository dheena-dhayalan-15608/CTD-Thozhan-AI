/* What the learner has in their account besides chats, in one request: the free Data Store counts every read, and each
   visit needs all of it. An older function does not have it, and is asked for each part. */
import { request } from "../api.js";
import { account } from "../account.js";

let asked = null;
export async function mine(field, path) {
  const who = account.user?.id;
  if (!asked || asked.who !== who || Date.now() - asked.at > 5000) asked = { who, at: Date.now(), all: request("GET", "/mine").catch(e => { if (e?.status === 404) return null; throw e; }) };
  const all = await asked.all;
  if (all) return all[field] ?? null;
  const one = await request("GET", path);
  return one.saved ?? one[field] ?? null;
}
