/* The picture a signed-in learner chose for themselves. It is kept in the account; a copy in this browser lets it show at
   once. */
import { account } from "./account.js";
import { request } from "./api.js";
import { mine } from "./lib/mine.js";
const key = () => "thozhan-avatar:" + account.user.id;
function show(avatar) {
  account.user.avatar = avatar;
  try { if (avatar) localStorage.setItem(key(), avatar); else localStorage.removeItem(key()); } catch { /* storage blocked */ }
}
export async function loadAvatar() {
  if (!account.user) return;
  const who = account.user.id;
  try { account.user.avatar = localStorage.getItem(key()) || ""; } catch { /* storage blocked */ }
  try { const avatar = await mine("avatar", "/avatar"); if (account.user?.id === who) show(avatar || ""); } catch { /* offline, or an older function */ }
}
export async function saveAvatar(avatar) { show((await request("PUT", "/avatar", { age: "adult", avatar })).avatar); }
/** Before signing out: others may use this browser. */
export function forgetAvatar() { try { localStorage.removeItem(key()); } catch { /* storage blocked */ } }
