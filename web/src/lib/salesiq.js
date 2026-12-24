/* The team's chat, a widget from Zoho SalesIQ. It is loaded when Connect with us is first opened, not with the site: it
   shows a cookie notice of its own and tells Zoho that this browser is here, and neither belongs in a chat with Amen.
   main.css keeps it off the other pages. A conversation goes on while the learner is elsewhere, and replies are counted. */
import { reactive } from "vue";
import { SALESIQ } from "../config.js";

export const desk = reactive({ state: "", unread: 0 });      // state: "", "loading", "ready" or "bad"
const root = document.documentElement;
const api = () => window.$zoho?.salesiq;
let slow = 0;

export function load() {
  if (desk.state === "loading" || desk.state === "ready") return;
  desk.state = "loading";
  window.$zoho = window.$zoho || {};
  window.$zoho.salesiq = window.$zoho.salesiq || {};
  window.$zoho.salesiq.ready = () => {
    api().floatbutton.visible("hide");      // the page has a button of its own
    api().chat.agentMessage(() => { if (!root.hasAttribute("data-connect")) desk.unread++; });
    drawn();
  };
  /* "ready" comes a few seconds before the widget is drawn, and until then nothing would open */
  const drawn = () => { if (desk.state !== "loading") return; if (document.querySelector(".zsiq_theme1")) { clearTimeout(slow); desk.state = "ready"; } else setTimeout(drawn, 200); };
  document.getElementById("zsiqscript")?.remove();
  const script = Object.assign(document.createElement("script"), { id: "zsiqscript", src: SALESIQ, defer: true });
  const fail = () => { clearTimeout(slow); if (desk.state === "loading") desk.state = "bad"; };
  script.onerror = fail;
  /* Zoho answers with an empty script when this address is not on the widget's list of websites */
  script.onload = () => { if (!window._SIQ_WC) fail(); };
  slow = setTimeout(fail, 25000);
  document.head.append(script);
}
/** The widget is seen only between here() and away(). */
export function here() { root.setAttribute("data-connect", ""); desk.unread = 0; load(); }
export function away() { root.removeAttribute("data-connect"); }
/** Opens the chat. The team gets a learner's name and email address, so that it can answer; a guest has none. */
export function start(who) {
  if (who?.name) api().visitor.name(who.name);
  if (who?.email) api().visitor.email(who.email);
  api().floatwindow.visible("show");
}
/** On signing out: the next person at this browser must not find the conversation. */
export function forgetDesk() {
  try { api()?.reset?.(); } catch { /* not loaded */ }
  try { localStorage.removeItem("siq_embed"); for (const k of ["siq_embed", "utsdb"]) sessionStorage.removeItem(k); } catch { /* storage blocked */ }
  desk.unread = 0;
}
