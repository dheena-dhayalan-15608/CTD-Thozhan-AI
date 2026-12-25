/* The activity log: what happened in the learner's account, kept by the server. */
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
    window.catalyst = { auth: { isUserAuthenticated: async () => ({ content: { user_id: user, first_name: "Asha" } }), generateAuthToken: async () => ({ access_token: "dev-" + user }), signOut: () => { window.__out = true; } } };
  }, { user, age, lang });
  await page.route(/^https:\/\//, r => r.abort());
  await page.route("**/__catalyst/**", r => r.fulfill({ status: 404, body: "" }));
  await page.goto("/");
  await expect(page.locator(".composer")).toBeVisible();
}
test.afterEach(async ({ page }) => { expect(errors.get(page) || []).toEqual([]); });
const box = page => page.locator(".composer textarea"), tab = (page, name) => page.locator(".tabrow").getByRole("button", { name }).click(), events = page => page.locator(".event");
const openLog = async page => { await tab(page, "Chat"); await box(page).fill("/activity"); await box(page).press("Enter"); await expect(page.locator(".page h2")).toHaveText("Activity log"); };

test("a learner sees what happened in their account, and the words they wrote are not in it", async ({ page, context }) => {
  await ready(page, { user: "act1" });
  await expect.poll(async () => (await (await page.request.get("/server/amen/activity", { headers: { Authorization: "dev-act1" } })).json()).items.length).toBe(1);
  await box(page).fill("what is a loop");
  await box(page).press("Enter");
  await expect(page.locator(".amen .acts")).toBeVisible({ timeout: 20000 });
  await tab(page, "Notes");
  await page.locator(".newnote").click();
  await page.getByLabel("Title").fill("My secret note");
  /* from Settings, and what was only in the browser is there at once */
  await tab(page, "Settings");
  await page.getByRole("button", { name: /Activity log/ }).click();
  await expect(events(page).filter({ hasText: "Started a chat" })).toContainText("Questions: 1");
  await expect(events(page).filter({ hasText: /^Notes/ })).toContainText("Added: 1");
  await expect(events(page).last()).toContainText("Opened the site");
  await expect(page.locator(".chatlist h3")).toHaveText(["Today"]);
  await expect(page.locator(".page")).not.toContainText("secret");
  await expect(events(page).first().locator("time")).toHaveText(/\d{1,2}:\d\d/);
  /* one kind at a time */
  await page.getByRole("radio", { name: "Study" }).click();
  await expect(events(page)).toHaveCount(1);
  await page.getByRole("radio", { name: "All" }).click();
  /* the chat opens from here; once deleted, it has no name */
  await events(page).filter({ hasText: "Started a chat" }).getByRole("button", { name: "what is a loop" }).click();
  await expect(page.locator(".mine")).toContainText("what is a loop");
  const gone = page.waitForResponse(r => r.request().method() === "DELETE" && r.ok());
  await tab(page, "History");
  await page.locator(".chatmore").click();
  await page.locator(".rowmenu .danger").click();
  await page.locator(".modal .danger").click();
  await gone;
  await openLog(page);
  await expect(events(page).first()).toContainText("Deleted a chat");
  await expect(events(page).filter({ hasText: "Started a chat" })).toContainText("A deleted chat");
  await expect(page.locator(".page")).not.toContainText("what is a loop");
  /* a reload is the same visit; signing out is in the log */
  await page.reload();
  await expect(events(page).first()).toContainText("Deleted a chat");
  await expect(events(page).filter({ hasText: "Opened the site" })).toHaveCount(1);
  await tab(page, "Settings");
  await page.locator(".setmenu").getByRole("button", { name: "Account and data" }).click();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect.poll(() => page.evaluate(() => window.__out)).toBe(true);
  expect((await (await page.request.get("/server/amen/activity", { headers: { Authorization: "dev-act1" } })).json()).items[0].k).toBe("out");
});

test("the log is for signed-in learners, and an older Amen has none", async ({ page, browser }) => {
  await ready(page);
  await box(page).fill("/activity");
  await box(page).press("Enter");
  await expect(page.locator(".modal")).toBeVisible();
  const young = await (await browser.newContext()).newPage();
  await ready(young, { user: "act2", age: "minor" });
  await young.goto("/#activity");
  await expect(young.locator(".composer")).toBeVisible();
  await young.context().close();
  const old = await (await browser.newContext()).newPage();
  await old.route("**/server/amen/health", async r => { const d = await (await r.fetch()).json(); delete d.can.activity; await r.fulfill({ json: d }); });
  let told = 0;
  old.on("request", r => { if (r.url().endsWith("/activity")) told++; });
  await ready(old, { user: "act3" });
  await tab(old, "Settings");
  await expect(old.getByRole("button", { name: /Memory/ })).toBeVisible();
  await expect(old.getByRole("button", { name: /Activity log/ })).toHaveCount(0);
  expect(told).toBe(0);
  await old.context().close();
});

test("the log in Tamil on a phone, and when it cannot be reached", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await ready(page, { user: "act4", lang: "ta" });
  await page.route("**/server/amen/activity", r => (r.request().method() === "GET" ? r.fulfill({ status: 500, json: { error: "server" } }) : r.continue()));
  await page.goto("/#activity");
  await expect(page.locator(".page [role=alert]")).toBeVisible();
  await page.unroute("**/server/amen/activity");
  await page.locator(".page [role=alert] button").click();
  await expect(events(page).first()).toContainText("தளத்தைத் திறந்தீர்கள்");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
