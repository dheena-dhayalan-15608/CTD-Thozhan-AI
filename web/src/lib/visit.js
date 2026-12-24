/* Tells the activity log once that the site was opened: again only in a new browser session, or after signing out. */
import { request } from "../api.js";
import { account } from "../account.js";
const KEY = "thozhan-visit";
let told = "";
export async function tellVisit() {
  const who = account.user?.id;
  try { if (!who || told === who || sessionStorage.getItem(KEY) === who) return; } catch { /* storage blocked */ }
  told = who;
  try { await request("POST", "/activity", {}); sessionStorage.setItem(KEY, who); } catch { /* the visit is not in the log, and nothing else is lost */ }
}
export function forgetVisit() { told = ""; try { sessionStorage.removeItem(KEY); } catch { /* storage blocked */ } }
