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
      if (/^[\w-]+$/.test(String(u?.user_id ?? ""))) account.user = { id: String(u.user_id), name: [u.first_name, u.last_name].filter(Boolean).join(" ").trim(), first: u.first_name || "", email: u.email_id || "" };
    } catch { /* not signed in */ }
  }
  account.ready = true;
}

let kept = "", until = 0, asking = null;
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

export function showSignIn(elementId) {
  sdk().signIn(elementId, {
    service_url: base(), css_url: base() + "css/embeddediframe.css",
    is_customize_forgot_password: true, forgot_password_id: elementId, forgot_password_css_url: base() + "css/forgotpwd.css"
  });
}
export const signUp = d => sdk().signUp({ first_name: d.first, last_name: d.last, email_id: d.email, platform_type: "web", redirect_url: location.origin + base() });
export const signOut = () => sdk().signOut(location.origin + base());
