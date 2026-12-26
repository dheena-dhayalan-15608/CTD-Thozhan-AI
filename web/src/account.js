/* Accounts, through Zoho Catalyst's own sign-in. The page never sees a password.
   The page is on Slate and Amen is on another address, so a signed-in learner's calls carry a Catalyst token
   (valid for an hour) instead of a cookie. */
import { reactive } from "vue";

export const account = reactive({ ready: false, available: false, user: null });
const sdk = () => window.catalyst?.auth;
const base = () => location.pathname.replace(/[^/]*$/, "");
const within = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error("too slow")), ms))]);

export async function startAccount() {
  account.available = !window.__noCatalyst && !!sdk();
  if (account.available) {
    try {
      const u = (await within(sdk().isUserAuthenticated(), 10000))?.content;
      if (/^[\w-]+$/.test(String(u?.user_id ?? ""))) account.user = { id: String(u.user_id), name: [u.first_name, u.last_name].filter(Boolean).join(" ").trim(), first: u.first_name || "", last: u.last_name || "", email: u.email_id || "" };
    } catch { /* not signed in */ }
  }
  account.ready = true;
}

let kept = "", until = 0, asking = null;
/** Under 18 there are no accounts, so an old sign-in in this browser is not used either. */
export function noAccount() { account.available = false; account.user = null; account.ready = true; }

/** After a new name has been saved. */
export function named({ first, last }) { Object.assign(account.user, { first, last, name: [first, last].filter(Boolean).join(" ") }); }

/** The learner's token, or "" for a guest. */
export async function token() {
  if (!account.user || !sdk()?.generateAuthToken) return "";
  if (kept && Date.now() < until) return kept;
  asking ||= within(sdk().generateAuthToken(), 10000)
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
export const signOut = () => sdk().signOut(location.origin + base());
