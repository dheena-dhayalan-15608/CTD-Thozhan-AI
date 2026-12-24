/* Progress and Extensions. The clock is set to Thursday 24 December 2026, in the morning. */
import fs from "node:fs";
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
    window.catalyst = { auth: { isUserAuthenticated: async () => ({ content: { user_id: user, first_name: "Asha" } }), generateAuthToken: async () => ({ access_token: "dev-" + user }) } };
  }, { user, age, lang });
  await page.route(/^https:\/\//, r => r.abort());
  await page.route("**/__catalyst/**", r => r.fulfill({ status: 404, body: "" }));
  await page.goto("/");
  await expect(page.locator(".composer")).toBeVisible();
}
test.afterEach(async ({ page }) => { expect(errors.get(page) || []).toEqual([]); });
const box = page => page.locator(".composer textarea"), tab = (page, name) => page.locator(".tabrow").getByRole("button", { name }).click();


const clock = (page, day = 24) => page.clock.install({ time: new Date(2026, 11, day, 10, 0, 0) });
const tile = (page, name) => page.locator(".tiles > div").filter({ hasText: name }).locator("dd");
const saved = (page, path) => page.waitForResponse(r => r.url().endsWith(path) && r.request().method() === "PUT" && r.ok());
/* what an earlier visit left in this browser */
const before = (page, user, items) => page.addInitScript(([k, d]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, JSON.stringify(d)); }, ["thozhan-progress-v1:" + user, { items, at: { updated: 5, base: 0, dirty: true } }]);

test("questions, sessions and notes make a day count, and a streak goes on until a day is missed", async ({ page, browser }) => {
  await clock(page);
  await before(page, "prog1", [{ id: "2026-12-23", q: 2, s: 0, n: 0 }, { id: "2026-12-22", q: 0, s: 1, n: 0 }, ...[1, 2, 3, 4, 5].map(d => ({ id: "2026-12-0" + d, q: 1, s: 1, n: 0 }))]);
  await ready(page, { user: "prog1" });
  await tab(page, "Progress");
  await expect(tile(page, "Days in a row")).toHaveText("2");
  await expect(page.locator(".tiles .lead")).toContainText("Study today to keep it going");
  await expect(tile(page, "Longest run")).toHaveText("5");
  await expect(tile(page, "Sessions done")).toHaveText("6");
  /* a finished session counts, and is taken back when unticked */
  await tab(page, "Scheduler");
  await page.locator(".newplan").click();
  await page.locator(".planform input").first().fill("Java loops");
  await page.locator(".planform .btn:not(.quiet)").click();
  await page.getByRole("checkbox", { name: "Done: Java loops" }).check();
  await tab(page, "Progress");
  await expect(tile(page, "Days in a row")).toHaveText("3");
  await expect(tile(page, "Sessions done")).toHaveText("7");
  await expect(page.locator(".plan")).toContainText("Sessions done: 1");
  await expect(page.locator(".read").first()).toContainText("questions 0, sessions 1, notes 0");
  await tab(page, "Scheduler");
  await page.getByRole("checkbox", { name: "Done: Java loops" }).uncheck();
  await tab(page, "Progress");
  await expect(tile(page, "Days in a row")).toHaveText("2");
  await tab(page, "Chat");
  await box(page).fill("hello");
  await box(page).press("Enter");
  await expect(page.locator(".amen .acts").last()).toBeVisible({ timeout: 20000 });
  const sent = saved(page, "/progress");
  await tab(page, "Settings");
  const body = (await (await sent).request()).postData();
  expect(body).not.toContain("hello");
  /* two days later, on another device, the run is over but the longest stays */
  const other = await (await browser.newContext()).newPage();
  await clock(other, 26);
  await ready(other, { user: "prog1" });
  await tab(other, "Progress");
  await expect(tile(other, "Days in a row")).toHaveText("0");
  await expect(tile(other, "Longest run")).toHaveText("5");
});

test("a topic is tested with a quiz and marked as mastered by the learner", async ({ page }) => {
  await clock(page);
  await ready(page, { user: "prog2" });
  let asked = 0;
  page.on("request", r => { if (r.url().endsWith("/chat")) asked++; });
  await tab(page, "Progress");
  await page.getByRole("textbox", { name: "Add a topic" }).fill("SQL joins");
  await page.getByRole("button", { name: "Add a topic" }).click();
  await page.getByRole("checkbox", { name: "Mastered: SQL joins" }).check();
  await expect(tile(page, "Topics mastered")).toHaveText("1");
  await expect(page.locator(".plan")).toContainText("Mastered on Thu");
  await page.reload();
  await expect(tile(page, "Topics mastered")).toHaveText("1");
  await page.locator(".plan").getByRole("button", { name: "Quiz me" }).click();
  await expect(page.locator(".modechip")).toContainText("Quiz me");
  await expect(box(page)).toHaveValue("Quiz me on SQL joins.");
  expect(asked).toBe(0);
  await tab(page, "Progress");
  await page.locator(".plan .chatmore").click();
  await expect(page.locator(".plan")).toHaveCount(0);
});

test("pointing at a day says what was done, and the days are also a list", async ({ page }) => {
  await clock(page);
  await before(page, "prog3", [{ id: "2026-12-16", q: 9, s: 2, n: 1 }]);
  await ready(page, { user: "prog3" });
  await tab(page, "Progress");
  await page.locator(".grid .l3").hover();
  await expect(page.locator(".read").first()).toContainText("16 Dec: questions 9, sessions 2, notes 1");
  await page.locator(".bars > div").nth(6).hover();
  await expect(page.locator(".read").nth(1)).toContainText("14 Dec: 2 done");
  await page.getByText("Show the days as a list").click();
  await expect(page.locator(".aslist li")).toHaveText([/16 Dec: questions 9/]);
});

test("calendar sync gives a private link that shows the plan, until it is turned off", async ({ page, request }) => {
  await ready(page, { user: "ext1" });
  await tab(page, "Scheduler");
  await page.locator(".newplan").click();
  await page.locator(".planform input").first().fill("Java loops");
  const sent = saved(page, "/planner");
  await page.locator(".planform .btn:not(.quiet)").click();
  await tab(page, "Extensions");
  await sent;
  await page.getByRole("button", { name: "Turn on calendar sync" }).click();
  const link = await page.locator(".extlink").inputValue();
  expect(link).toMatch(/\/calendar\/ext1-[0-9a-f]{40}\.ics$/);
  expect(await page.getByRole("link", { name: "Add to Google Calendar" }).getAttribute("href")).toBe("https://calendar.google.com/calendar/render?cid=" + encodeURIComponent(link.replace(/^https?/, "webcal")));
  expect(await (await request.get(link)).text()).toContain("SUMMARY:Java loops");
  await page.reload();
  await expect(page.locator(".extlink")).toHaveValue(link);
  await page.getByRole("button", { name: "Turn off" }).click();
  await page.locator(".extbtns .danger").click();
  await expect(page.getByRole("button", { name: "Turn on calendar sync" })).toBeVisible();
  expect((await request.get(link)).status()).toBe(404);
});

test("a public GitHub file goes to a new chat; what cannot be read is explained", async ({ page }) => {
  await ready(page, { user: "ext2" });
  const cors = { "Access-Control-Allow-Origin": "*" };
  await page.route("https://raw.githubusercontent.com/**", r => r.fulfill(/game\.py$/.test(r.request().url()) ? { status: 200, headers: cors, body: "print('hi from github')" } : { status: 404, headers: cors, body: "" }));
  await page.route("https://api.github.com/**", r => r.fulfill({ status: 403, headers: cors, body: "" }));
  await tab(page, "Extensions");
  const go = async link => { await page.getByRole("textbox", { name: "GitHub link" }).fill(link); await page.getByRole("button", { name: "Attach to a chat" }).click(); };
  await go("https://example.com/x"); await expect(page.locator(".ext .bad")).toContainText("not a link to a file or a project");
  await go("https://github.com/a/b/blob/main/none.py"); await expect(page.locator(".ext .bad")).toContainText("nothing public there");
  await go("a/b"); await expect(page.locator(".ext .bad")).toContainText("only some requests an hour");
  await go("https://github.com/a/b/blob/main/game.py");
  await expect(page.locator(".composer .filechip")).toContainText("game.py");
  const sent = page.waitForRequest(r => r.url().endsWith("/chat"));
  await box(page).fill("what does it do");
  await box(page).press("Enter");
  expect((await sent).postDataJSON().messages.at(-1).files[0].text).toContain("hi from github");
});

test("on a phone, More opens the other parts, says where you are, and closes", async ({ browser }) => {
  const page = await (await browser.newContext({ viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true })).newPage();
  await ready(page, { user: "more1" });
  const more = page.locator("[data-tab=more]");
  await more.tap();
  await expect(page.locator(".sheet button")).toHaveText(["Projects", "Notes", "Extensions", "Customize", "HelpDesk", "Settings"]);
  await page.locator(".welcome h2").tap();
  await expect(page.locator(".sheet")).toHaveCount(0);
  await more.tap();
  await page.locator(".sheet").getByRole("button", { name: "Extensions" }).tap();
  await expect(page.locator(".page h2")).toHaveText("Extensions");
  await expect(more).toHaveAttribute("aria-current", "page");
  await more.tap();
  await expect(page.locator(".sheet [aria-current]")).toHaveText("Extensions");
  await page.keyboard.press("Escape");
  await expect(page.locator(".sheet")).toHaveCount(0);
});

for (const lang of ["en", "ta"]) test("Progress and Extensions fit a small phone: " + lang, async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await ready(page, { user: "small" + lang, lang });
  for (const where of ["progress", "extensions"]) {
    if (where === "progress") await page.locator("[data-tab=progress]").click(); else { await page.locator("[data-tab=more]").click(); await page.locator(".sheet button").nth(2).click(); await page.locator(".ext").first().locator("> .btn").click(); await expect(page.locator(".extlink")).toBeVisible(); }
    const over = await page.locator(".page").evaluate(e => Math.max(e.scrollWidth - e.clientWidth, ...[...e.querySelectorAll("button,a,b,dd,dt,input,i")].map(x => x.getBoundingClientRect().right - innerWidth)));
    expect(over, where).toBeLessThanOrEqual(1);
    if (where === "progress") {
      /* a topic's name has the room to be read */
      await page.locator(".topicadd input").fill("Database management systems"); await page.locator(".topicadd .btn").click();
      expect((await page.locator(".planname b").boundingBox()).height).toBeLessThan(60);
    }
  }
});
