/* Learn Spaces: making one, inviting, letting in, sharing chats, notes and a plan, comments, and leaving. Each learner has
   a browser of their own. */
import { test, expect } from "./base.js";

const errors = new WeakMap();
async function ready(page, { user = "", age = "adult", lang = "en", at = "/" } = {}) {
  const list = [];
  errors.set(page, list);
  page.on("pageerror", e => list.push(String(e)));
  await page.addInitScript(({ user, age, lang }) => {
    if (!localStorage.getItem("thozhan-age")) localStorage.setItem("thozhan-age", age);
    if (!localStorage.getItem("eaas-lang")) localStorage.setItem("eaas-lang", lang);
    user = localStorage.getItem("test-user") || user;
    if (!user) return;
    Object.defineProperty(window, "__noCatalyst", { get: () => undefined, set() {} });
    window.catalyst = { auth: { isUserAuthenticated: async () => ({ content: { user_id: user, first_name: user[0].toUpperCase() + user.slice(1) } }), generateAuthToken: async () => ({ access_token: "dev-" + user }) } };
  }, { user, age, lang });
  await page.route(/^https:\/\//, r => r.abort());
  await page.route("**/__catalyst/**", r => r.fulfill({ status: 404, body: "" }));
  await page.goto(at);
}
test.afterEach(async ({ page }) => { expect(errors.get(page) || []).toEqual([]); });
const other = async (browser, user, more = {}) => { const p = await (await browser.newContext()).newPage(); await ready(p, { user, ...more }); return p; };
const box = page => page.locator(".composer textarea"), tab = (page, name) => page.locator(".tabrow").getByRole("button", { name }).click(), part = (page, name) => page.locator(".page > .speaks").getByRole("radio", { name }).click();
const ask = async (page, words) => { await box(page).fill(words); await box(page).press("Enter"); await expect(page.locator(".amen .acts").last()).toBeVisible({ timeout: 20000 }); };
const shot = page => page.locator(".extlink").inputValue();
const fits = page => page.evaluate(() => [...document.querySelectorAll(".page, .setpart, .setmenu")].every(e => e.scrollWidth <= e.clientWidth + 1) && document.documentElement.scrollWidth <= innerWidth);
async function make(page, name) {
  await tab(page, "Projects");
  await page.getByRole("button", { name: "New Learn Space" }).click();
  await page.getByLabel("Name of the space").fill(name);
  await page.locator(".modal .btn").click();
  await expect(page.locator(".spacetop")).toContainText(name);
  await part(page, /Members/);
  return shot(page);
}
async function join(browser, owner, link, user, more) {
  const p = await other(browser, user, { at: "/" + new URL(link).hash, ...more });
  await p.locator(".modal").getByRole("button", { name: "Ask to join" }).click();
  await expect(p.locator(".modal")).toContainText("has your request");
  await p.locator(".modal .btn").click();
  await owner.reload();
  await part(owner, /Members/);
  await owner.getByRole("button", { name: new RegExp(`^Let ${user} in`, "i") }).click();
  await expect(owner.locator(".members")).toContainText(new RegExp(user, "i"));
  await p.reload();
  return p;
}

test("a link, a question and the owner's yes: then a chat is shared, commented on and carried on in a copy", async ({ page, browser }) => {
  await ready(page, { user: "asha" });
  await ask(page, "what is a loop");
  await ask(page, "html xss");
  await ask(page, "my private one");
  const link = await make(page, "Class 12");
  expect(new URL(link).hash).toMatch(/^#join-[a-z0-9]{14}-[a-z0-9]{12}$/);
  const ravi = await other(browser, "ravi", { at: "/" + new URL(link).hash });
  await expect(ravi.locator(".modal")).toContainText("Join Class 12?");
  await expect(ravi.locator(".modal")).toContainText("Asha invites you");
  expect(ravi.url()).not.toContain("join-");
  await ravi.getByLabel(/^Say who you are/).fill("Ravi from class B");
  await ravi.locator(".modal").getByRole("button", { name: "Ask to join" }).click();
  await expect(ravi.locator(".modal")).toContainText("Asha has your request");
  await ravi.locator(".modal .btn").click();
  await tab(ravi, "Projects");
  await expect(ravi.locator(".spaces")).toContainText("Waiting for the owner to let you in");
  /* the owner sees a number in the bar, and who it is in Settings */
  await page.goto("/#settings"); await page.reload();
  await expect(page.locator("[data-tab=projects] .count")).toContainText("1 asking to join");
  await page.locator(".setmenu nav").getByRole("button", { name: /^Learn Space members/ }).click();
  await expect(page.locator(".setmenu .branch")).toContainText("Class 12");
  await expect(page.locator(".setpart .people")).toContainText("Ravi from class B");
  await page.getByRole("button", { name: "Let Ravi in" }).click();
  await expect(page.locator(".members tbody tr")).toHaveCount(2);
  await expect(page.locator(".members tbody tr").first()).toContainText("Owner");
  await expect(page.locator(".room")).toContainText("2 of 30 members");
  await expect(page.locator(".setpart")).not.toContainText("example.com");
  await expect(page.locator("[data-tab=projects] .count")).toHaveCount(0);
  /* one chat is shared, and only that one */
  await tab(page, "Projects");
  await page.locator(".spaces").getByRole("button", { name: /Class 12/ }).click();
  await page.getByRole("button", { name: "Share a chat" }).click();
  await page.locator(".picker").getByRole("button", { name: /what is a loop/ }).click();
  await expect(page.locator(".page .notice")).toContainText("Shared with the space");
  await tab(ravi, "Projects");
  await ravi.reload();
  await ravi.locator(".spaces").getByRole("button", { name: /Class 12/ }).click();
  await expect(ravi.locator(".people li")).toHaveCount(1);
  await ravi.locator(".people").getByRole("button", { name: /what is a loop/ }).click();
  await expect(ravi.locator(".sharedtext")).toContainText("what is a loop");
  /* what another learner's chat holds is only text */
  await expect(ravi.locator(".sharedtext")).toContainText("Raw HTML is shown as text");
  expect(await ravi.evaluate(() => window.__hacked)).toBeUndefined();
  await expect(ravi.getByRole("button", { name: "Take out of the space" })).toHaveCount(0);
  await ravi.getByLabel("Write a comment").fill("Thanks! <b>x</b>");
  await ravi.getByRole("button", { name: "Post" }).click();
  await expect(ravi.locator(".comments .said")).toHaveText("Thanks! <b>x</b>");
  await ravi.getByRole("button", { name: "Continue in a copy" }).click();
  await expect(ravi.locator(".thread .mine").first()).toContainText("what is a loop");
  await ask(ravi, "and in Java?");
  await tab(page, "Projects");
  await page.locator(".spaces").getByRole("button", { name: /Class 12/ }).click();
  await page.locator(".people").getByRole("button", { name: /what is a loop/ }).click();
  await expect(page.locator(".sharedtext")).not.toContainText("and in Java");
  await expect(page.locator(".comments")).toContainText("Ravi");
  await page.getByRole("button", { name: "Delete the comment by Ravi" }).click();
  await expect(page.locator(".comments")).toHaveCount(0);
  await ravi.context().close();
});

test("notes and a study plan are shared, and copied to one's own", async ({ page, browser }) => {
  await ready(page, { user: "bala" });
  await tab(page, "Notes");
  await page.locator(".newnote").click();
  await page.getByLabel("Title").fill("Normal forms");
  await page.getByLabel("Note", { exact: true }).fill("1NF, 2NF, 3NF");
  await page.locator(".notewrite .btn").click();
  const link = await make(page, "DBMS group"), mina = await join(browser, page, link, "mina");
  await part(page, "Notes");
  await page.getByRole("button", { name: "Share a note" }).click();
  await page.locator(".picker").getByRole("button", { name: /Normal forms/ }).click();
  await part(page, "Study plan");
  await page.getByRole("button", { name: "Add to the plan" }).click();
  await page.locator(".planform input").first().fill("Joins");
  await page.locator(".planform .btn:not(.quiet)").click();
  await expect(page.locator(".people")).toContainText("Joins");
  await tab(mina, "Projects");
  await mina.locator(".spaces").getByRole("button", { name: /DBMS group/ }).click();
  await part(mina, "Notes");
  await mina.locator(".people").getByRole("button", { name: /Normal forms/ }).click();
  await mina.getByRole("button", { name: "Save to notes" }).click();
  await expect(mina.getByRole("button", { name: "In your notes" })).toBeVisible();
  await mina.locator(".backbtn").click();
  await part(mina, "Study plan");
  await expect(mina.getByRole("button", { name: "Delete Joins" })).toHaveCount(0);
  await mina.getByRole("button", { name: "Add Joins to my schedule" }).click();
  await expect(mina.locator(".people")).toContainText("In your schedule");
  await tab(mina, "Scheduler");
  await expect(mina.locator(".plan")).toContainText("Joins");
  /* a member leaves; the owner's space is then without them */
  await tab(mina, "Projects");
  await mina.locator(".spaces").getByRole("button", { name: /DBMS group/ }).click();
  await part(mina, /Members/);
  await expect(mina.locator(".extlink")).toHaveCount(0);
  await expect(mina.locator(".members .deeds")).toHaveCount(0);
  await mina.getByRole("button", { name: "Leave this space" }).click();
  await mina.locator(".btn.danger.small").click();
  await expect(mina.locator(".spaces")).not.toContainText("DBMS group");
  await page.reload();
  await part(page, /Members/);
  await expect(page.locator(".members tbody tr")).toHaveCount(1);
  await page.getByRole("button", { name: "Delete this space" }).click();
  await page.locator(".btn.danger.small").click();
  await expect(page.locator(".spaces")).not.toContainText("DBMS group");
  await mina.context().close();
});

test("a project becomes a space, someone is removed, and a new link ends the old one", async ({ page, browser }) => {
  await ready(page, { user: "chitra" });
  await tab(page, "Projects");
  await page.locator(".page").getByRole("button", { name: "New project" }).click();
  await page.getByLabel("Project name").fill("Physics");
  await page.getByRole("button", { name: "Create", exact: true }).click();
  await ask(page, "what is light");
  await tab(page, "Projects");
  await page.getByRole("button", { name: "Make Physics a Learn Space" }).click();
  await page.locator(".modal .btn").click();
  await expect(page.locator(".spacetop")).toContainText("Physics");
  /* nothing of the project is there by itself */
  await expect(page.locator(".page")).toContainText("No chats shared yet");
  await part(page, /Members/);
  const link = await shot(page), dev = await join(browser, page, link, "dev");
  await tab(dev, "Projects");
  await dev.locator(".spaces").getByRole("button", { name: /Physics/ }).click();
  await expect(dev.locator(".spacetop")).toBeVisible();
  await page.getByRole("button", { name: "Remove Dev" }).click();
  await page.locator(".members .btn.danger").click();
  await expect(page.locator(".members tbody tr")).toHaveCount(1);
  await dev.reload();
  await expect(dev.locator(".page")).toContainText("you are no longer in it");
  await page.getByRole("button", { name: "Make a new link" }).click();
  await expect(page.locator(".extlink")).not.toHaveValue(link);
  await dev.goto("/" + new URL(link).hash); await dev.reload();
  await expect(dev.locator(".modal")).toContainText("does not work any more");
  await dev.locator(".modal .iconbtn").click();
  await dev.reload();
  await expect(dev.locator(".modal")).toHaveCount(0);
  await tab(page, "Projects");
  await page.locator(".projectcard").getByRole("button", { name: "Open the space" }).click();
  await expect(page.locator(".spacetop")).toContainText("Physics");
  await dev.context().close();
});

test("an invitation waits for a sign-in, and is not for under-18s", async ({ page, browser }) => {
  await ready(page, { user: "esha" });
  const hash = new URL(await make(page, "Maths")).hash;
  const guest = await other(browser, "", { at: "/" + hash });
  await expect(guest.locator(".banner")).toContainText("You are invited to a Learn Space");
  await guest.evaluate(() => localStorage.setItem("test-user", "farid"));
  await guest.reload();
  await expect(guest.locator(".modal")).toContainText("Join Maths?");
  await guest.context().close();
  const young = await other(browser, "gita", { at: "/" + hash, age: "minor" });
  await expect(young.locator(".banner")).toContainText("only for people aged 18 or over");
  await expect(young.locator(".modal")).toHaveCount(0);
  await young.context().close();
});

for (const lang of ["en", "ta"]) test("Learn Spaces fit a small phone: " + lang, async ({ page }) => {
  await page.setViewportSize({ width: 340, height: 700 });
  await ready(page, { user: "hari" + lang, lang, at: "/#settings/spaces" });
  await page.locator(".setpart .ext .btn").click();
  await page.locator(".modal input").fill("A long name for a space that has many words");
  await page.locator(".modal .btn").click();
  await expect(page.locator(".members")).toBeVisible();
  expect(await fits(page)).toBe(true);
  await page.goto("/#projects");
  await page.locator(".spaces button.who-is").click();
  await expect(page.locator(".spacetop")).toBeVisible();
  for (let i = 0; i < 4; i++) { await page.locator(".page > .speaks button").nth(i).click(); expect(await fits(page), "part " + i).toBe(true); }
});
