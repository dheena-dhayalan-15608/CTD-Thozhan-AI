/* HelpDesk. A stand-in is given in place of Zoho's script, so no test reaches the real SalesIQ. */
import { test, expect } from "./base.js";

const errors = new WeakMap();
async function ready(page, { user = "", age = "adult", lang = "en" } = {}) {
  const list = [];
  errors.set(page, list);
  page.on("pageerror", e => list.push(String(e)));
  await page.addInitScript(({ user, age, lang }) => {
    if (!localStorage.getItem("thozhan-age")) localStorage.setItem("thozhan-age", age);
    if (!localStorage.getItem("eaas-lang")) localStorage.setItem("eaas-lang", lang);
    if (!user) return;
    Object.defineProperty(window, "__noCatalyst", { get: () => undefined, set() {} });
    window.catalyst = { auth: { isUserAuthenticated: async () => ({ content: { user_id: user, first_name: "Asha", email_id: "asha@example.com" } }), signOut: async () => {}, generateAuthToken: async () => ({ access_token: "dev-" + user }) } };
  }, { user, age, lang });
  await page.route(/^https:\/\//, r => r.abort());
  await page.route("**/__catalyst/**", r => r.fulfill({ status: 404, body: "" }));
  await page.goto("/");
  await expect(page.locator(".composer")).toBeVisible();
}
test.afterEach(async ({ page }) => { expect(errors.get(page) || []).toEqual([]); });
const box = page => page.locator(".composer textarea"), tab = (page, name) => page.locator(".tabrow").getByRole("button", { name }).click();



const FAKE = `window._SIQ_WC = "test"; window.__siq = []; (() => {
  const s = $zoho.salesiq, log = n => (...a) => { __siq.push(n + ":" + a.map(String).join()); };
  document.body.insertAdjacentHTML("beforeend", '<div class="zsiq_theme1"><div id="zsiq_chat_wrap" style="position:fixed;right:8px;bottom:8px;width:380px;height:600px;visibility:hidden"></div><div id="zsiq_float" style="position:fixed;right:0;bottom:0">x</div></div><div id="consent_container"><div id="gdpr_banner" class="zoho-msgbanr" style="position:fixed;bottom:0;left:0;width:100%"><span>cookies</span><div class="zoho-clkoptn"><div class="zoho-okbtn" id="accept_all" onclick="consent_container.remove()">Accept All</div></div></div></div>');
  const wrap = document.getElementById("zsiq_chat_wrap");
  const show = v => { log("window")(v); wrap.className = v === "show" ? "chat-iframe-open" : ""; wrap.style.visibility = v === "show" ? "visible" : "hidden"; if (v !== "show" || wrap.firstChild) return;
    const f = document.createElement("iframe"); f.id = "siq_chatwindow"; wrap.append(f);
    f.contentDocument.body.innerHTML = '<div id="app"><div id="siq-embed-home" theme="lloyd"><div class="home-icon-optns"><em class="siqico-chat-start">Chat with us now</em></div></div></div>';
    f.contentDocument.querySelector(".home-icon-optns").onclick = () => { log("card")("chat"); f.contentDocument.getElementById("siq-embed-home").innerHTML = '<div class="siqcw-header">Chat</div><textarea></textarea>'; }; };
  Object.assign(s, { floatbutton: { visible: log("button") }, visitor: { name: log("name"), email: log("email") }, chat: { agentMessage: f => { window.__reply = f; } }, floatwindow: { visible: show, close: f => { window.__close = f; } }, reset: () => localStorage.setItem("was-reset", "1") });
  setTimeout(() => s.ready(), 50);
})();`;
const windowIn = page => page.evaluate(() => { const [a, b] = ["#zsiq_chat_wrap", ".connroom"].map(q => document.querySelector(q).getBoundingClientRect()); return Math.max(...["x", "y", "width", "height"].map(k => Math.abs(a[k] - b[k]))); });
async function salesiq(page, body = FAKE) { const got = []; await page.route("https://salesiq.zohopublic.in/**", r => { got.push(r.request().url()); return r.fulfill({ contentType: "text/javascript", body }); }); return got; }

test("the team's chat loads with its page, opens with the learner's name, and stays off the other pages", async ({ page }) => {
  await ready(page, { user: "conn1" });
  const got = await salesiq(page);
  await box(page).fill("hello");
  await box(page).press("Enter");
  await expect(page.locator(".amen .acts").last()).toBeVisible({ timeout: 20000 });
  expect(got).toHaveLength(0);
  await tab(page, "HelpDesk");
  await expect(page).toHaveTitle(/^HelpDesk/);
  await page.getByRole("button", { name: "Start chatting" }).click();
  expect(got).toHaveLength(1);
  const log = await page.evaluate(() => __siq);
  expect(log[0]).toBe("button:hide");
  expect(log).toContain("window:show");
  expect(log.some(l => l.startsWith("email:") && l.includes("@"))).toBe(true);
  await expect(page.locator("#siq_chatwindow")).toBeVisible();
  await expect(page.locator("#gdpr_banner")).toBeVisible();
  /* elsewhere it is out of sight, and a reply is counted on the bar */
  await tab(page, "History");
  await expect(page.locator("#siq_chatwindow")).toBeHidden();
  await expect(page.locator("#gdpr_banner")).toBeHidden();
  await page.evaluate(() => __reply("1", { message: "hi" }));
  await expect(page.locator("[data-tab=connect] .count")).toContainText("1 new");
  await tab(page, "HelpDesk");
  await expect(page.locator("[data-tab=connect] .count")).toHaveCount(0);
  await expect(page.locator("#siq_chatwindow")).toBeVisible();
  expect(got).toHaveLength(1);
});

test("when Zoho does not allow this address, email is offered, and trying again works", async ({ page }) => {
  await ready(page, { user: "conn2" });
  await salesiq(page, "\n\n");
  await tab(page, "HelpDesk");
  await expect(page.locator(".connstart .bad")).toContainText("could not be opened");
  await expect(page.locator(".mailto")).toHaveAttribute("href", /^mailto:.+@/);
  await page.unroute("https://salesiq.zohopublic.in/**");
  await salesiq(page);
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("button", { name: "Start chatting" })).toBeEnabled();
});

test("a guest can write to the team without an account; an under-18 is not shown it", async ({ page, browser }) => {
  await ready(page);
  const got = await salesiq(page);
  await tab(page, "HelpDesk");
  await expect(page.locator(".connwords")).toContainText("leave your email address in the chat");
  await page.getByRole("button", { name: "Start chatting" }).click();
  await expect(page.locator("#siq_chatwindow")).toBeVisible();
  expect(await page.evaluate(() => __siq)).toEqual(["button:hide", "window:show", "card:chat"]);
  expect(got).toHaveLength(1);
  await page.reload();
  await expect(page.locator(".page h2")).toHaveText("HelpDesk");
  await tab(page, "Chat");
  await box(page).fill("/conn");
  await box(page).press("Enter");
  await expect(page.locator(".page h2")).toHaveText("HelpDesk");
  const young = await (await browser.newContext()).newPage();
  await ready(young, { age: "minor" });
  await expect(young.locator(".tabrow button")).toHaveText(["Chat", "History", "Settings"]);
  const asked = await salesiq(young);
  await young.evaluate(() => { location.hash = "#connect"; });
  await young.reload();
  await expect(young.locator(".composer")).toBeVisible();
  await expect(young.locator(".page")).toHaveCount(0);
  expect(asked).toHaveLength(0);
});

test("signing out forgets the conversation", async ({ page }) => {
  await ready(page, { user: "conn3" });
  await salesiq(page);
  await tab(page, "HelpDesk");
  await expect(page.getByRole("button", { name: "Start chatting" })).toBeEnabled();
  await page.evaluate(() => localStorage.setItem("siq_embed", "{}"));
  await tab(page, "Settings");
  await page.locator(".setmenu").getByRole("button", { name: "Account and data" }).click();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect.poll(() => page.evaluate(() => [localStorage.getItem("was-reset"), localStorage.getItem("siq_embed")]).catch(() => null)).toEqual(["1", null]);
});

for (const lang of ["en", "ta"]) test("HelpDesk fits a small phone: " + lang, async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await ready(page, { user: "connsmall" + lang, lang });
  await salesiq(page);
  await page.locator("[data-tab=more]").click();
  await page.locator(".sheet button").nth(4).click();
  await expect(page.locator(".connstart .btn")).toBeEnabled();
  const over = await page.locator(".page").evaluate(e => Math.max(e.scrollWidth - e.clientWidth, ...[...e.querySelectorAll("button,a,h2,h3")].map(x => x.getBoundingClientRect().right - innerWidth)));
  expect(over).toBeLessThanOrEqual(1);
});

test("no page of the site names Zoho, except in the email address", async ({ page }) => {
  for (const lang of ["en", "ta"]) {
    if (lang === "en") await ready(page, { user: "conn4" }); else await page.evaluate(() => localStorage.setItem("eaas-lang", "ta"));
    for (const at of ["/#connect", "/#settings", "/#extensions", "/privacy.html", "/safe-use.html"]) {
      await page.goto(at); await page.reload();
      await expect(page.locator("h1").first()).toBeVisible();
      if (at.includes("#")) await expect(page.locator(".page h2")).toBeVisible();
      expect((await page.locator("body").innerText()).replaceAll("@zohomail.in", ""), lang + " " + at).not.toMatch(/zoho|salesiq|catalyst/i);
    }
  }
});

test("the chat sits in its own panel, covers no words, goes straight to the conversation and wears the site's theme", async ({ page }) => {
  await ready(page, { user: "conn5" });
  await salesiq(page);
  await tab(page, "HelpDesk");
  await page.getByRole("button", { name: "Start chatting" }).click();
  const chat = page.frameLocator("#siq_chatwindow");
  await expect(chat.locator("textarea")).toBeFocused();
  await expect(page.locator("#zsiq_float")).toBeHidden();
  await expect(page.locator(".connback")).toBeHidden();
  expect(await windowIn(page)).toBeLessThanOrEqual(1);
  const apart = () => page.evaluate(() => { const c = document.querySelector("#zsiq_chat_wrap").getBoundingClientRect(); return [...document.querySelectorAll(".connwords>*,.page>h2,#gdpr_banner")].every(e => { const r = e.getBoundingClientRect(); return r.right <= c.left || r.bottom <= c.top || r.left >= c.right || r.top >= c.bottom; }); });
  expect(await apart()).toBe(true);
  const ground = () => chat.locator("body").evaluate(b => b.ownerDocument.defaultView.getComputedStyle(b).backgroundColor);
  const before = await ground();
  await page.getByRole("button", { name: "Light or dark" }).click();
  await expect.poll(ground).not.toBe(before);
  /* it follows the panel when the size of the browser changes */
  await page.setViewportSize({ width: 1500, height: 900 });
  await expect.poll(() => windowIn(page)).toBeLessThanOrEqual(1);
  await page.locator("#accept_all").click();
  await expect.poll(() => page.locator(".connnotice").evaluate(e => e.offsetHeight)).toBe(0);
  /* a dialog is above it, and the widget's own way of closing brings the button back */
  await page.evaluate(() => __close());
  await expect(page.getByRole("button", { name: "Start chatting" })).toBeEnabled();
});

test("on a phone the chat fills the page between the bars, and can be closed", async ({ browser }) => {
  const page = await (await browser.newContext({ viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true })).newPage();
  await ready(page, { user: "conn6" });
  await salesiq(page);
  await page.locator("[data-tab=more]").tap();
  await page.locator(".sheet").getByRole("button", { name: "HelpDesk" }).tap();
  const go = page.getByRole("button", { name: "Start chatting" });
  await expect(go).toBeInViewport({ ratio: 1 });
  await go.tap();
  await expect(page.locator("#siq_chatwindow")).toBeVisible();
  await page.locator("#accept_all").tap();
  await expect.poll(() => windowIn(page)).toBeLessThanOrEqual(1);
  await expect.poll(async () => (await page.locator("#zsiq_chat_wrap").boundingBox()).height).toBeGreaterThan(500);
  /* the bar and its sheet are above it */
  await page.locator("[data-tab=more]").tap();
  expect(await page.locator(".sheet button").first().evaluate(b => { const r = b.getBoundingClientRect(); return b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)); })).toBe(true);
  await page.locator("[data-tab=more]").tap();
  await page.getByRole("button", { name: "Close the chat" }).tap();
  await expect(page.locator("#siq_chatwindow")).toBeHidden();
  await expect(go).toBeEnabled();
});
