/* The Settings panel: its menu and search, its parts, and the cards that turn tools on and off. */
import { test, expect } from "./base.js";

const errors = new WeakMap();
async function ready(page, { user = "", age = "adult", lang = "en", at = "/" } = {}) {
  const list = [];
  errors.set(page, list);
  page.on("pageerror", e => list.push(String(e)));
  await page.addInitScript(({ user, age, lang }) => {
    if (!localStorage.getItem("thozhan-age")) localStorage.setItem("thozhan-age", age);
    if (!localStorage.getItem("eaas-lang")) localStorage.setItem("eaas-lang", lang);
    if (!user) return;
    Object.defineProperty(window, "__noCatalyst", { get: () => undefined, set() {} });
    window.catalyst = { auth: { isUserAuthenticated: async () => ({ content: { user_id: user, first_name: "Asha", last_name: "K", email_id: "asha@example.com" } }), generateAuthToken: async () => ({ access_token: "dev-" + user }) } };
  }, { user, age, lang });
  await page.route(/^https:\/\//, r => r.abort());
  await page.route("**/__catalyst/**", r => r.fulfill({ status: 404, body: "" }));
  await page.goto(at);
}
test.afterEach(async ({ page }) => { expect(errors.get(page) || []).toEqual([]); });
const menu = (page, name) => page.locator(".setmenu nav").getByRole("button", { name }), names = page => page.locator(".setmenu nav button > span"), title = page => page.locator(".setpart h2"), card = (page, name) => page.locator(".tool").filter({ has: page.locator("h4", { hasText: name }) });
const fits = page => page.evaluate(() => [...document.querySelectorAll(".page, .setpart, .setmenu")].every(e => e.scrollWidth <= e.clientWidth + 1) && document.documentElement.scrollWidth <= innerWidth);

test("the menu leads to each part, its address works, and the search finds a part by other words", async ({ page }) => {
  await ready(page, { user: "set1", at: "/#settings" });
  await expect(names(page)).toHaveText(["Profile", "Learn Space members", "Tools", "Memory", "Skills", "Look and language", "Activity log", "Account and data", "Privacy and safety"]);
  await expect(page.locator(".setwho")).toContainText("asha@example.com");
  await expect(title(page)).toHaveText("Profile");
  for (const [name, at] of [["Tools", "#settings/tools"], ["Memory", "#memory"], ["Account and data", "#settings/account"]]) {
    await menu(page, name).click();
    await expect(title(page)).toHaveText(name);
    expect(new URL(page.url()).hash).toBe(at);
    await expect(menu(page, name)).toHaveAttribute("aria-current", "page");
    await expect(page.locator(".tabrow [aria-current=page]")).toHaveText("Settings");
  }
  await expect(page.locator(".backbtn")).toHaveText("Back to the chat");
  await page.goBack();
  await expect(title(page)).toHaveText("Memory");
  await page.reload();
  await expect(title(page)).toHaveText("Memory");
  await page.getByLabel("Add a note").fill("I am in Class 12");
  await page.getByLabel("Add a note").press("Enter");
  await expect(page.locator(".tally")).toHaveText("1");
  await page.getByLabel("Search settings").fill("dark");
  await expect(names(page)).toHaveText(["Look and language"]);
  await page.getByLabel("Search settings").fill("zzz");
  await expect(page.locator(".setmenu")).toContainText("No setting matches that");
});

test("tools are turned on and off from their cards", async ({ page }) => {
  await ready(page, { user: "set2", at: "/#settings/tools" });
  const flip = name => card(page, name).getByRole("switch");
  await expect(flip("Memory")).toHaveAttribute("aria-checked", "true");
  await flip("Memory").click();
  await expect(flip("Memory")).toHaveAttribute("aria-checked", "false");
  /* the calendar makes a private link; turning it off asks first */
  await expect(flip("Calendar")).toHaveAttribute("aria-checked", "false");
  await flip("Calendar").click();
  await expect(flip("Calendar")).toHaveAttribute("aria-checked", "true");
  await page.getByRole("radio", { name: "On", exact: true }).click();
  await expect(page.locator(".tool h4")).toHaveText(["Voice typing", "Calendar"]);
  await flip("Calendar").click();
  await expect(card(page, "Calendar")).toContainText("will stop getting changes");
  await card(page, "Calendar").getByRole("button", { name: "Turn off" }).click();
  await expect(page.locator(".tool h4")).toHaveText(["Voice typing"]);
  await flip("Voice typing").click();
  await expect(page.locator(".setpart")).toContainText("No tool matches that");
  await page.getByRole("radio", { name: "All" }).click();
  await page.getByLabel("Search tools").fill("git");
  await expect(page.locator(".tool h4")).toHaveText(["GitHub"]);
  await expect(page.locator(".micbtn")).toHaveCount(0);
  await page.getByRole("button", { name: "Details of GitHub" }).click();
  await expect(page.locator(".page h2")).toHaveText("Extensions");
});

test("what a learner added under Customize has a card too", async ({ page }) => {
  await ready(page, { user: "set3", at: "/#settings/tools" });
  await page.getByRole("button", { name: "Add your own" }).click();
  await page.locator(".page").getByRole("button", { name: "Skill", exact: true }).click();
  await page.getByLabel("Name", { exact: true }).fill("Sum drill");
  await page.getByLabel(/^Guide for Amen/).fill("One sum at a time.");
  await page.locator(".page form .btn:not(.quiet)").click();
  await page.goto("/#settings/tools");
  await card(page, "Sum drill").getByRole("switch").click();
  await expect(card(page, "Sum drill").getByRole("switch")).toHaveAttribute("aria-checked", "false");
  await card(page, "Sum drill").getByRole("button", { name: "Delete" }).click();
  await card(page, "Sum drill").locator(".btn.danger").click();
  await expect(card(page, "Sum drill")).toHaveCount(0);
});

test("a guest and an under-18 have only what is theirs", async ({ page, browser }) => {
  await ready(page, { at: "/#settings" });
  await expect(names(page)).toHaveText(["Look and language", "Account and data", "Privacy and safety"]);
  const young = await (await browser.newContext()).newPage();
  await ready(young, { user: "set4", age: "minor", at: "/#settings/tools" });
  await expect(names(young)).toHaveText(["Look and language", "Account and data", "Privacy and safety"]);
  await expect(title(young)).toHaveText("Look and language");
  await young.context().close();
});

for (const lang of ["en", "ta"]) test("on a phone the menu comes first, then one part with a way back: " + lang, async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await ready(page, { user: "set5" + lang, lang, at: "/#settings" });
  await expect(page.locator(".setpart")).toHaveCount(0);
  await expect(page.locator(".setmenu h2")).toBeVisible();
  await expect.poll(() => fits(page)).toBe(true);      // the leaf behind the open tab slides into its place first
  for (let i = 0; i < 9; i++) {
    await names(page).nth(i).click();
    await expect(title(page)).toBeVisible();
    expect(await fits(page), "part " + i).toBe(true);
    await page.locator(".backbtn").click();
    await expect(page.locator(".setmenu")).toBeVisible();
  }
});

test("the arrow keys choose in a group, and the Tab key stops there once", async ({ page }) => {
  await ready(page, { at: "/#settings/looks" });
  const en = page.locator(".setpart").getByRole("radio", { name: "English" }), ta = page.locator(".setpart").getByRole("radio", { name: "தமிழ்" });
  await expect(ta).toHaveAttribute("tabindex", "-1");
  await en.focus(); await en.press("ArrowRight");
  await expect(ta).toHaveAttribute("aria-checked", "true"); await expect(ta).toBeFocused();
  await expect(en).toHaveAttribute("tabindex", "-1");
  await ta.press("ArrowRight");
  await expect(en).toHaveAttribute("aria-checked", "true"); await expect(en).toBeFocused();
});

test("the calendar has its switch even when Amen answers after the page is shown", async ({ page }) => {
  let go; const wait = new Promise(r => { go = r; });
  await page.route("**/health", async r => { await wait; await r.fallback(); });
  await ready(page, { user: "set9", at: "/#settings/tools" });
  await expect(page.locator(".setmenu, .page").first()).toBeVisible();
  await page.waitForTimeout(500); go();
  await expect(card(page, "Calendar").getByRole("switch")).toHaveAttribute("aria-checked", "false");
});

for (const width of [1280, 800, 360]) test(`every part leads back to where it was opened from (${width} px)`, async ({ page }) => {
  await page.setViewportSize({ width, height: 800 });
  await ready(page, { user: "setb" + width, at: "/#customize" });
  const back = page.locator(".backbtn"), into = n => page.locator(".looks .into").filter({ hasText: n }).click();
  /* from Customize */
  for (const n of ["Memory", "CTD's skills"]) { await into(n); await expect(back).toHaveText("Back to Customize"); await back.click(); await expect(page.locator(".page > h2")).toHaveText("Customize"); expect(new URL(page.url()).hash).toBe("#customize"); }
  /* on to another part by the menu: a small screen goes back to the menu first */
  await page.goto("/#settings"); await page.reload();
  await menu(page, "Memory").click(); await expect(title(page)).toHaveText("Memory");
  await expect(back).toHaveText(width >= 960 ? "Back to the chat" : "Back to Settings");
  await back.click();
  await expect(width >= 960 ? page.locator(".composer") : page.locator(".setmenu")).toBeVisible();
});
