/* Accounts, through Zoho Catalyst's own sign-in. The page never sees a password.
   The page is on Slate and Amen is on another address, so a signed-in learner's calls carry a Catalyst token
   (valid for an hour) instead of a cookie. */
import { reactive } from "vue";

/* trouble: "" | "trying" | "failed", when the sign-in service cannot be reached. Then nobody knows whether the learner is signed in,
   so the page must not say that they are not. ended: they were signed in here, and the service says that they no longer are. */
export const account = reactive({ ready: false, available: false, user: null, trouble: "", ended: false });
const sdk = () => window.catalyst?.auth;
const base = () => location.pathname.replace(/[^/]*$/, "");
const within = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error("too slow")), ms))]);

/* Has someone signed in here, and not signed out? Only that is kept, not who. In a browser from before 26 December 2026 the chats
   of an account say so. */
const MEMBER = "thozhan-member";
export function member() {
  try { const m = localStorage.getItem(MEMBER); return m ? m === "1" : Object.keys(localStorage).some(k => k.startsWith("thozhan-chats-v1:")); } catch { return false; }
}
function setMember(on) { try { localStorage.setItem(MEMBER, on ? "1" : "0"); } catch { /* storage blocked */ } }

const SDK = "https://static.zohocdn.com/catalyst/sdk/js/4.6.2/catalystWebSDK.js", INIT = "/__catalyst/sdk/init.js";      // as in index.html
const pause = ms => new Promise(go => setTimeout(go, ms));
const script = src => new Promise((ok, no) => { const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = no; document.head.append(s); });
/* The two scripts are asked for again when one of them did not load. "none": this address has no accounts, such as a developer's computer. */
async function bringSdk(waits) {
  for (const ms of waits) {
    await pause(ms);
    try {
      const r = await within(fetch(INIT, { cache: "no-store" }), 6000);
      if (r.status === 404 || (r.ok && !/javascript/.test(r.headers.get("content-type") || ""))) return "none";
      if (!r.ok) continue;
      if (!window.catalyst) await within(script(SDK), 8000);
      await within(script(INIT), 6000);
      if (sdk()) { window.__noCatalyst = undefined; return "ok"; }
    } catch { /* once more */ }
  }
  return "failed";
}
/* The SDK gives the same error for "nobody is signed in" and for a lost connection, so the service is asked for something that needs no account. */
const reachable = () => within(fetch("/__catalyst/auth/public-signup", { cache: "no-store" }), 6000).then(r => r.status < 500, () => false);
async function whoIsIt(waits, was) {
  for (const ms of waits) {
    await pause(ms);
    try {
      const r = await within(sdk().isUserAuthenticated(), 10000), u = r?.content;
      if (/^[\w-]+$/.test(String(u?.user_id ?? ""))) {
        account.user = { id: String(u.user_id), name: [u.first_name, u.last_name].filter(Boolean).join(" ").trim(), first: u.first_name || "", last: u.last_name || "", email: u.email_id || "" };
        return "in";
      }
      if (!(r?.status >= 500)) return "out";
    } catch (e) { if (e?.message !== "too slow" && await reachable()) return "out"; }
    if (was) account.trouble = "trying";
  }
  return "failed";
}

const WAITS = [0, 1500, 4000];
/** A learner who has signed in here waits some seconds for the account. A guest does not: chatting needs no account. */
export async function startAccount() {
  const was = member(), here = !window.__noCatalyst && !!sdk();
  if (!here && !was) return later();
  if (!here) account.trouble = "trying";
  const got = here ? "ok" : await bringSdk(WAITS), who = got === "ok" ? await whoIsIt(was ? WAITS : [0], was) : "";
  account.available = got === "ok";
  account.trouble = got === "failed" || who === "failed" ? "failed" : "";
  if (who === "in") setMember(true);
  account.ended = who === "out" && was;
  account.ready = true;
}
/* for a guest the scripts come in the background, so that signing in works when they want to */
function later() {
  account.trouble = "trying";
  account.ready = true;
  bringSdk([0, 3000, 10000]).then(got => { account.available = got === "ok"; account.trouble = got === "failed" ? "failed" : ""; });
}
/** The learner has read that they are signed out, and goes on as a guest. */
export function goOnAsGuest() { account.ended = false; setMember(false); }

let kept = "", until = 0, asking = null;
/** Under 18 there are no accounts, so an old sign-in in this browser is not used either. */
export function noAccount() { account.available = false; account.user = null; account.ready = true; }

/** After a new name has been saved. */
export function named({ first, last }) { Object.assign(account.user, { first, last, name: [first, last].filter(Boolean).join(" ") }); }

/** The learner's token, or "" for a guest. */
export async function token() {
  if (!account.user || !sdk()?.generateAuthToken) return "";
  if (kept && Date.now() < until) return kept;
  const ask = () => within(sdk().generateAuthToken(), 10000).then(r => { if (!r?.access_token) throw new Error("no token"); return r; });
  asking ||= ask().catch(() => pause(800).then(ask))
    .then(r => { kept = r?.access_token || ""; until = Date.now() + 50 * 60000; return kept; })
    .catch(() => "")
    .finally(() => { asking = null; });
  return asking;
}

/* Browsers keep these files for a year, so a change to one of them needs a new number here. */
const css = name => base() + "css/" + name + ".css?v=2";
export function showSignIn(elementId) {
  sdk().signIn(elementId, {
    service_url: base(), css_url: css("embeddediframe"),
    is_customize_forgot_password: true, forgot_password_id: elementId, forgot_password_css_url: css("forgotpwd")
  });
}
/** The SDK hands back a refusal like any other reply, so the status has to be read. Without this the page would say
    "check your email" when nothing was sent. */
export async function signUp(d) {
  const r = await sdk().signUp({ first_name: d.first, last_name: d.last, email_id: d.email, platform_type: "web", redirect_url: location.origin + base() });
  if (r?.status >= 200 && r.status < 300) return;
  throw Object.assign(new Error(r?.message || "The sign-up was refused."), { closed: /public signup/i.test(r?.message || "") });
}
export const signOut = () => { setMember(false); return sdk().signOut(location.origin + base()); };
