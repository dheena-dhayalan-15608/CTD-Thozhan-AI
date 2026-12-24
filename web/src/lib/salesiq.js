/* The team's chat, a widget from Zoho SalesIQ. It is loaded when Connect with us is first opened, not with the site: it
   shows a cookie notice of its own and tells Zoho that this browser is here, and neither belongs in a chat with Amen.
   The widget would float over the page in its own colours. Here it is laid over an empty panel that the page keeps for
   it (moving it into the page would reload it and lose the conversation), and dressed like the site (salesiq-look.js).
   A conversation goes on while the learner is elsewhere, and replies are counted. */
import { reactive } from "vue";
import { SALESIQ } from "../config.js";
import { look } from "./salesiq-look.js";

/* state: "", "loading", "ready" or "bad"; open: the learner has started a chat; seen: its window is dressed and in place;
   notice: the height of the widget's cookie notice, 0 when there is none */
export const desk = reactive({ state: "", open: false, seen: false, unread: 0, notice: 0 });
const root = document.documentElement, $ = id => document.getElementById(id);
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
    api().floatwindow.close?.(() => { desk.open = desk.seen = false; });
    drawn();
  };
  /* "ready" comes a few seconds before the widget is drawn, and until then nothing would open */
  const drawn = () => { if (desk.state !== "loading") return; if (document.querySelector(".zsiq_theme1")) { clearTimeout(slow); desk.state = "ready"; } else setTimeout(drawn, 200); };
  $("zsiqscript")?.remove();
  const script = Object.assign(document.createElement("script"), { id: "zsiqscript", src: SALESIQ, defer: true });
  const fail = () => { clearTimeout(slow); if (desk.state === "loading") desk.state = "bad"; };
  script.onerror = fail;
  /* Zoho answers with an empty script when this address is not on the widget's list of websites */
  script.onload = () => { if (!window._SIQ_WC) fail(); };
  slow = setTimeout(fail, 25000);
  document.head.append(script);
}

/* The chat window's document. It is one of this page's own, which Zoho fills in; null until then. */
const inside = () => { try { const d = $("siq_chatwindow")?.contentDocument; return d?.getElementById("app") ? d : null; } catch { return null; } };
let worn = "";
function dress() {
  const d = inside();
  if (!d) return false;
  const css = look(getComputedStyle(root), location.origin);
  let style = d.getElementById("ctd-look");
  if (!style) { style = Object.assign(d.createElement("style"), { id: "ctd-look" }); d.head.append(style); worn = ""; }
  if (worn !== css) style.textContent = worn = css;
  return true;
}

let room = null, clock = 0, sizes = null, started = 0, writing = 0;
/* puts the window and the notice over the places the page keeps for them */
function fit() {
  if (!room) return;
  const px = (name, r) => { for (const [k, v] of [["x", r.left], ["y", r.top], ["w", r.width], ["h", r.height]]) root.style.setProperty(`--${name}-${k}`, Math.round(v) + "px"); };
  const notice = $("gdpr_banner"), page = room.page.getBoundingClientRect();
  /* the page scrolls under the bars, and so must these */
  const place = (name, r) => { px(name, r); root.style.setProperty(`--${name}-cut`, `inset(${Math.max(0, page.top - r.top)}px 0 ${Math.max(0, r.bottom - page.bottom)}px 0)`); };
  place("desk", room.chat.getBoundingClientRect());
  place("notice", room.notice.getBoundingClientRect());
  desk.notice = notice?.offsetHeight || 0;
}
function tick() {
  if (desk.open && dress()) {
    /* Start chatting has been pressed already, so the widget's own menu is passed over once */
    if (started < 0) started = Date.now();      // counted from when there is a window: it can be slow to come
    if (started) { const card = inside().querySelector(".home-icon-optns .siqico-chat-start"); if (card) { started = 0; card.click(); } else if (Date.now() - started > 6000) started = 0; }
    if (!started && !desk.seen) { desk.seen = true; writing = matchMedia("(pointer:coarse)").matches ? 0 : Date.now(); }
    /* on a computer the message can be typed at once; on a phone the keyboard would come up unasked */
    else if (writing) { const words = inside().querySelector("textarea"); if (words) { writing = 0; words.focus(); } else if (Date.now() - writing > 8000) writing = 0; }
  }
  fit();
}
/** The widget is seen only between here() and away(). The page gives the elements that keep room for it. */
export function here(places) {
  room = places;
  root.setAttribute("data-connect", "");
  desk.unread = 0;
  sizes = new ResizeObserver(fit);
  for (const e of Object.values(room)) sizes.observe(e);
  room.page.addEventListener("scroll", fit, { passive: true });
  clock = setInterval(tick, 200);
  tick();
  load();
}
export function away() {
  root.removeAttribute("data-connect");
  clearInterval(clock); sizes?.disconnect(); room?.page.removeEventListener("scroll", fit);
  room = null;
}
/** Opens the chat. The team gets a learner's name and email address, so that it can answer; a guest has none. */
export function start(who) {
  if (who?.name) api().visitor.name(who.name);
  if (who?.email) api().visitor.email(who.email);
  desk.open = true;
  started = -1;
  api().floatwindow.visible("show");
}
export function stop() { desk.open = desk.seen = false; api().floatwindow.visible("hide"); }
/** On signing out: the next person at this browser must not find the conversation. */
export function forgetDesk() {
  try { api()?.reset?.(); } catch { /* not loaded */ }
  try { localStorage.removeItem("siq_embed"); for (const k of ["siq_embed", "utsdb"]) sessionStorage.removeItem(k); } catch { /* storage blocked */ }
  desk.unread = 0; desk.open = desk.seen = false;
}
