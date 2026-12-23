/* The host tells browsers to keep the page itself for a year, so without this a returning learner could stay on an old
   version. When the site opens, and when someone comes back to its tab, the page asks the host which version is newest
   and loads that one. It never does so while something is being written, attached or answered, and it tries each new
   version once, so it cannot go round in circles. */
const EVERY = 10 * 60000, KEY = "thozhan-loaded";
const script = html => /<script[^>]+type="module"[^>]+src="([^"]+)"/.exec(html)?.[1].replace(/^.*\//, "") || "";
const busy = () => [...document.querySelectorAll("textarea, .modal input")].some(e => e.value.trim()) || !!document.querySelector(".composer .filechip, .amen[aria-busy=true]");
let last = 0;

async function check() {
  if (document.hidden || Date.now() - last < EVERY) return;
  last = Date.now();
  try {
    const mine = script(document.documentElement.outerHTML), page = location.pathname;
    const res = await fetch(page, { cache: "no-store" });
    const newest = res.ok ? script(await res.text()) : "";
    if (!mine || !newest || newest === mine || sessionStorage.getItem(KEY) === newest) return;
    if (busy()) { last = 0; return; }
    sessionStorage.setItem(KEY, newest);
    await fetch(page, { cache: "reload" });      // puts the newest page in the browser's store, where the reload finds it
    if (!busy()) location.reload();
  } catch { /* offline, or storage is blocked: the version that is here works */ }
}

export function keepUpToDate() {
  if (import.meta.env.DEV) return;
  check();
  document.addEventListener("visibilitychange", check);
}
