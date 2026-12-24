/* Connect with us. A stand-in is given in place of Zoho's script, so no test reaches the real SalesIQ. */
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
  document.body.insertAdjacentHTML("beforeend", '<div class="zsiq_theme1"><div id="fakechat" style="position:fixed;right:8px;bottom:8px;width:90px;height:90px;visibility:hidden">chat</div></div><div id="consent_container" style="position:fixed;bottom:0;left:200px">cookies</div>');
  Object.assign(s, { floatbutton: { visible: log("button") }, visitor: { name: log("name"), email: log("email") }, chat: { agentMessage: f => { window.__reply = f; } },
    floatwindow: { visible: v => { log("window")(v); fakechat.style.visibility = v === "show" ? "visible" : "hidden"; } }, reset: () => localStorage.setItem("was-reset", "1") });
  setTimeout(() => s.ready(), 50);
})();`;
async function salesiq(page, body = FAKE) { const got = []; await page.route("https://salesiq.zohopublic.in/**", r => { got.push(r.request().url()); return r.fulfill({ contentType: "text/javascript", body }); }); return got; }

test("the team's chat loads with its page, opens with the learner's name, and stays off the other pages", async ({ page }) => {
  await ready(page, { user: "conn1" });
  const got = await salesiq(page);
  await box(page).fill("hello");
  await box(page).press("Enter");
  await expect(page.locator(".amen .acts").last()).toBeVisible({ timeout: 20000 });
  expect(got).toHaveLength(0);
  await tab(page, "Connect with us");
  await expect(page).toHaveTitle(/^Connect with us/);
  await page.getByRole("button", { name: "Start chatting" }).click();
  expect(got).toHaveLength(1);
  const log = await page.evaluate(() => __siq);
  expect(log[0]).toBe("button:hide");
  expect(log.at(-1)).toBe("window:show");
  expect(log.some(l => l.startsWith("email:") && l.includes("@"))).toBe(true);
  await expect(page.locator("#fakechat")).toBeVisible();
  await expect(page.locator("#consent_container")).toBeVisible();
  /* elsewhere it is out of sight, and a reply is counted on the bar */
  await tab(page, "History");
  await expect(page.locator("#fakechat")).toBeHidden();
  await expect(page.locator("#consent_container")).toBeHidden();
  await page.evaluate(() => __reply("1", { message: "hi" }));
  await expect(page.locator("[data-tab=connect] .count")).toContainText("1 new");
  await tab(page, "Connect with us");
  await expect(page.locator("[data-tab=connect] .count")).toHaveCount(0);
  await expect(page.locator("#fakechat")).toBeVisible();
  expect(got).toHaveLength(1);
});

test("when Zoho does not allow this address, email is offered, and trying again works", async ({ page }) => {
  await ready(page, { user: "conn2" });
  await salesiq(page, "\n\n");
  await tab(page, "Connect with us");
  await expect(page.locator(".ext .bad")).toContainText("could not be opened");
  await expect(page.locator(".mailto")).toHaveAttribute("href", /^mailto:.+@/);
  await page.unroute("https://salesiq.zohopublic.in/**");
  await salesiq(page);
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("button", { name: "Start chatting" })).toBeEnabled();
});

test("a guest can write to the team without an account; an under-18 is not shown it", async ({ page, browser }) => {
  await ready(page);
  const got = await salesiq(page);
  await tab(page, "Connect with us");
  await expect(page.locator(".ext").first()).toContainText("leave your email address in the chat");
  await page.getByRole("button", { name: "Start chatting" }).click();
  await expect(page.locator("#fakechat")).toBeVisible();
  expect(await page.evaluate(() => __siq)).toEqual(["button:hide", "window:show"]);
  expect(got).toHaveLength(1);
  await page.reload();
  await expect(page.locator(".page h2")).toHaveText("Connect with us");
  await tab(page, "Chat");
  await box(page).fill("/conn");
  await box(page).press("Enter");
  await expect(page.locator(".page h2")).toHaveText("Connect with us");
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
  await tab(page, "Connect with us");
  await expect(page.getByRole("button", { name: "Start chatting" })).toBeEnabled();
  await page.evaluate(() => localStorage.setItem("siq_embed", "{}"));
  await tab(page, "Settings");
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect.poll(() => page.evaluate(() => [localStorage.getItem("was-reset"), localStorage.getItem("siq_embed")]).catch(() => null)).toEqual(["1", null]);
});

for (const lang of ["en", "ta"]) test("Connect with us fits a small phone: " + lang, async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await ready(page, { user: "connsmall" + lang, lang });
  await salesiq(page);
  await page.locator("[data-tab=more]").click();
  await page.locator(".sheet button").nth(3).click();
  await expect(page.locator(".ext .btn")).toBeEnabled();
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
