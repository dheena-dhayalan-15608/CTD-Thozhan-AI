/* The Scheduler. The clock is set to Thursday 24 December 2026, 6:58 in the evening. */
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

const clock = page => page.clock.install({ time: new Date(2026, 11, 24, 18, 58, 0) });
const saved = page => page.waitForResponse(r => r.url().endsWith("/planner") && r.request().method() === "PUT" && r.ok());
async function add(page, { title, kind, day, time, repeat }) {
  await page.locator(".newplan").click();
  if (kind === "exam") await page.getByRole("radio", { name: "Exam" }).click();
  await page.locator(".planform input").first().fill(title);
  if (day) await page.locator("input[type=date]").fill(day);
  if (time) await page.getByLabel("Time").fill(time);
  if (repeat) await page.getByLabel("Repeat").selectOption(repeat);
  await page.locator(".planform .btn:not(.quiet)").click();
  await expect(page.locator(".planform")).toHaveCount(0);
}
const section = (page, name) => page.locator(".plans").filter({ has: page.getByRole("heading", { name, exact: true }) });

test("sessions and exams are planned, ticked off, and there on another device", async ({ page, browser }) => {
  await clock(page);
  await ready(page, { user: "plan1" });
  await tab(page, "Scheduler");
  await expect(page.locator(".page")).toContainText("Nothing planned yet");
  await add(page, { title: "Java loops", time: "20:00", repeat: "daily" });
  await add(page, { title: "SQL joins", day: "2026-12-25" });
  await add(page, { title: "DBMS semester exam", kind: "exam", day: "2027-01-05" });
  await expect(section(page, "Today")).toContainText("Java loops");
  await expect(section(page, "Today")).toContainText(/8:00 pm · Every day/i);
  await expect(section(page, "Tomorrow")).toContainText("SQL joins");
  await expect(section(page, "Exams")).toContainText("In 12 days");
  await expect(page.locator(".tabrow .count")).toContainText("1");
  await page.getByRole("checkbox", { name: "Done: Java loops" }).check();
  await expect(page.locator(".plan.done")).toContainText("Java loops");
  await expect(page.locator(".tabrow .count")).toHaveCount(0);
  /* one day of the week, and adding on it */
  await page.locator(".week button").nth(1).click();
  await expect(page.locator(".plans li")).toHaveCount(2);
  await page.locator(".newplan").click();
  await expect(page.locator("input[type=date]")).toHaveValue("2026-12-25");
  await page.getByRole("button", { name: "Cancel" }).click();
  const sent = saved(page);
  await tab(page, "Chat");
  await sent;
  const other = await (await browser.newContext()).newPage();
  await clock(other);
  await ready(other, { user: "plan1" });
  await tab(other, "Scheduler");
  await expect(other.locator(".plan.done")).toContainText("Java loops");
  await other.getByRole("button", { name: /SQL joins/ }).click();
  await other.locator(".planmenu").getByRole("button", { name: "Delete" }).click();
  await expect(other.locator(".planmenu")).toContainText("Delete this?");
  await other.locator(".planmenu .bad").click();
  await expect(other.locator(".page")).not.toContainText("SQL joins");
});

test("Start writes the topic in a new chat and asks nothing by itself", async ({ page }) => {
  await clock(page);
  await ready(page, { user: "plan2" });
  let asked = 0;
  page.on("request", r => { if (r.url().endsWith("/chat")) asked++; });
  await tab(page, "Scheduler");
  await add(page, { title: "Java loops" });
  await page.getByRole("button", { name: "Start" }).click();
  await expect(box(page)).toHaveValue("Teach me about Java loops.");
  await page.waitForTimeout(300);
  expect(asked).toBe(0);
  await tab(page, "Scheduler");
  await page.getByRole("button", { name: /Options|options|Java loops/ }).last().click();
  const file = page.waitForEvent("download");
  await page.getByRole("button", { name: "Add to my calendar" }).click();
  const got = await file, body = fs.readFileSync(await got.path(), "utf8");
  expect(got.suggestedFilename()).toBe("ctd-study-plan.ics");
  expect(body).toContain("DTSTART;VALUE=DATE:20261224");
  await page.getByRole("button", { name: "Edit" }).click();
  await page.locator(".planform input").first().fill("Java arrays");
  await page.locator(".planform .btn:not(.quiet)").click();
  await expect(page.locator(".plans")).toContainText("Java arrays");
});

test("when the time comes, a reminder shows on any page, once", async ({ page }) => {
  await clock(page);
  await ready(page, { user: "plan3" });
  await tab(page, "Scheduler");
  await add(page, { title: "Java loops", time: "19:00" });
  await tab(page, "History");
  await expect(page.locator(".due")).toHaveCount(0);
  await page.clock.runFor(150000);
  await expect(page.locator(".due")).toContainText(/time for Java loops \(7:00 pm\)/i);
  await page.locator(".due").getByRole("button", { name: "Close" }).click();
  await expect(page.locator(".due")).toHaveCount(0);
  await page.reload();
  await page.clock.runFor(30000);
  await expect(page.locator(".tabrow .count")).toContainText("1");
  await expect(page.locator(".due")).toHaveCount(0);
});

test("a guest is asked to sign in for the Scheduler, and an older Amen has none", async ({ page, browser }) => {
  await ready(page);
  await tab(page, "Scheduler");
  await expect(page.getByRole("dialog")).toBeVisible();
  const old = await (await browser.newContext()).newPage();
  await old.route("**/server/amen/health", async r => { const d = await (await r.fetch()).json(); delete d.can.planner; await r.fulfill({ json: d }); });
  await ready(old, { user: "plan4" });
  await expect(old.locator(".tabrow button")).toHaveText(["Chat", "History", "Projects", "Notes", "Progress", "Extensions", "Customize", "HelpDesk", "Settings"]);
});

for (const lang of ["en", "ta"]) test("the Scheduler fits a small phone: " + lang, async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await clock(page);
  await ready(page, { user: "plan5" + lang, lang });
  await page.locator("[data-tab=planner]").click();
  await page.locator(".newplan").click();
  await page.locator(".planform input").first().fill("தரவுத்தள மேலாண்மை அமைப்புகள் Database management systems");
  await page.locator(".planform .btn:not(.quiet)").click();
  await page.locator(".plan .chatmore").click();
  const wide = await page.locator(".page").evaluate(e => [e.scrollWidth - e.clientWidth, ...[...e.querySelectorAll("button,b,small,input")].map(x => x.getBoundingClientRect().right - innerWidth)]);
  expect(Math.max(...wide)).toBeLessThanOrEqual(1);
});
