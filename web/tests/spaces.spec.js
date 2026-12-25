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

/* ---------- answers that come late ---------- */
/* holds the next answer for this address until go() */
async function hold(page, method, address) {
  let go, came;
  const free = new Promise(r => { go = r; }), asked = new Promise(r => { came = r; });
  let done = false;
  await page.route(address, async route => { if (done || route.request().method() !== method) return route.fallback(); done = true; const answer = await route.fetch(); came(); await free; await route.fulfill({ response: answer }); });
  return { go, asked };
}
const api = (page, user, method, path, body) => page.evaluate(async ([user, method, path, body]) => (await fetch("/server/amen/spaces" + path, { method, headers: { "Content-Type": "application/json", Authorization: "dev-" + user }, body: body && JSON.stringify({ age: "adult", ...body }) })).json(), [user, method, path, body]);
/* the page is looked at again, as after half a minute away */
const away = page => page.evaluate(() => { const now = Date.now; Date.now = () => now() + 60000; document.dispatchEvent(new Event("visibilitychange")); Date.now = now; });
const note = async (page, title, words) => { await tab(page, "Notes"); await page.locator(".newnote").click(); await page.getByLabel("Title").fill(title); await page.getByLabel("Note", { exact: true }).fill(words); await page.locator(".notewrite .btn").click(); if (await page.locator(".backbtn").count()) await page.locator(".backbtn").click(); };

test("a newer version is offered only while it is being chosen, and can be saved again", async ({ page }) => {
  await ready(page, { user: "late1" });
  await note(page, "Alpha", "first"); await note(page, "Beta", "second");
  await make(page, "Notes club");
  await part(page, "Notes");
  await page.getByRole("button", { name: "Share a note" }).click();
  await page.locator(".picker").getByRole("button", { name: /Alpha/ }).click();
  await page.locator(".people").getByRole("button", { name: /Alpha/ }).click();
  await page.getByRole("button", { name: "Save to notes" }).click();
  await expect(page.getByRole("button", { name: "In your notes" })).toBeDisabled();
  /* renewed from another device, and seen when the learner comes back to this page */
  const id = new URL(page.url()).hash.slice(7), item = (await api(page, "late1", "GET", "/" + id)).items[0].id;
  await api(page, "late1", "PUT", `/${id}/items/${item}`, { kind: "note", title: "Alpha", text: "first, and more" });
  await away(page);
  await expect(page.locator(".sharedtext")).toContainText("first, and more");
  await expect(page.getByRole("button", { name: "Save to notes" })).toBeEnabled();
  await page.getByRole("button", { name: "Share the newest version" }).click();
  await expect(page.locator(".picker")).toBeVisible();
  /* gone to another part and back: what is shared next is a new thing, not a newer Alpha */
  await part(page, "Chats"); await part(page, "Notes");
  await page.getByRole("button", { name: "Share a note" }).click();
  await page.locator(".picker").getByRole("button", { name: /Beta/ }).click();
  await expect(page.locator(".people li")).toHaveCount(2);
});

test("a shared session is in the learner's schedule only when it is the same one", async ({ page }) => {
  await ready(page, { user: "late2" });
  await make(page, "Plan club");
  await part(page, "Study plan");
  for (const time of ["09:00", "15:00"]) { await page.getByRole("button", { name: "Add to the plan" }).click(); await page.locator(".planform input").first().fill("Maths"); await page.locator(".planform input[type=time]").fill(time); await page.locator(".planform .btn:not(.quiet)").click(); await expect(page.locator(".planform")).toHaveCount(0); }
  await page.getByRole("button", { name: "Add Maths to my schedule" }).first().click();
  await expect(page.locator(".people li").first()).toContainText("In your schedule");
  await expect(page.locator(".people li").last()).not.toContainText("In your schedule");
});

test("a slow answer about one space is not shown in another", async ({ page }) => {
  await ready(page, { user: "late3" });
  const [a, b] = [await api(page, "late3", "POST", "", { name: "Slow one" }), await api(page, "late3", "POST", "", { name: "Quick one" })].map(x => x.id);
  for (const [at, title] of [["#space-", ".spacetop"], ["#settings/space-", ".spacehead h3"]]) {
    await page.goto("/#projects"); await page.reload();
    const slow = await hold(page, "GET", "**/spaces/" + a);
    await page.goto("/" + at + a); await slow.asked;
    await page.goto("/" + at + b);
    await expect(page.locator(title)).toContainText("Quick one");
    slow.go(); await page.waitForTimeout(300);
    await expect(page.locator(title)).toContainText("Quick one");
  }
});

test("a second invitation takes the place of the first, and a dialog closed early stays closed", async ({ page, browser }) => {
  await ready(page, { user: "late4" });
  const [a, b] = [await make(page, "Room A"), await make(page, "Room B")].map(l => new URL(l).hash), guest = await other(browser, "late5", { at: "/" + a });
  await expect(guest.locator(".modal")).toContainText("Join Room A?");
  await guest.evaluate(h => { location.hash = h; }, b);
  await expect(guest.locator(".modal")).toContainText("Join Room B?");
  await guest.context().close();
  /* closed while the space is being made: the next dialog is left alone */
  await tab(page, "Projects");
  await page.locator(".page").getByRole("button", { name: "New project" }).click();
  await page.getByLabel("Project name").fill("Chemistry"); await page.getByRole("button", { name: "Create", exact: true }).click();
  await tab(page, "Projects");
  const slow = await hold(page, "POST", "**/spaces");
  await page.getByRole("button", { name: "New Learn Space" }).click();
  await page.getByLabel("Name of the space").fill("Room C"); await page.locator(".modal .btn").click(); await slow.asked;
  await page.locator(".modal .iconbtn").click();
  await page.getByRole("button", { name: "Rename Chemistry" }).click();
  slow.go();
  await expect(page.locator(".spaces")).toContainText("Room C");
  await expect(page.locator(".modal input")).toHaveValue("Chemistry");
});

test("a project keeps its space while the list of spaces cannot be read", async ({ page }) => {
  await ready(page, { user: "late6" });
  await tab(page, "Projects");
  await page.locator(".page").getByRole("button", { name: "New project" }).click();
  await page.getByLabel("Project name").fill("Biology"); await page.getByRole("button", { name: "Create", exact: true }).click();
  await tab(page, "Projects");
  await page.getByRole("button", { name: "Make Biology a Learn Space" }).click(); await page.locator(".modal .btn").click();
  await expect(page.locator(".spacetop")).toContainText("Biology");
  await page.route("**/spaces", r => r.abort());
  await page.goto("/#projects"); await page.reload();
  const card = page.locator(".projectcard");
  await expect(card.getByRole("button", { name: "Try again" })).toBeVisible();
  await expect(card.getByRole("button", { name: "Make Biology a Learn Space" })).toHaveCount(0);
  await page.unroute("**/spaces");
  await card.getByRole("button", { name: "Try again" }).click();
  await expect(card.getByRole("button", { name: "Open the space" })).toBeVisible();
});

test("comments: what is typed while one is sent stays, and a refresh does not bring back a deleted one", async ({ page }) => {
  await ready(page, { user: "late7" });
  await note(page, "Gamma", "text"); await make(page, "Talk club"); await part(page, "Notes");
  await page.getByRole("button", { name: "Share a note" }).click(); await page.locator(".picker").getByRole("button", { name: /Gamma/ }).click();
  await page.locator(".people").getByRole("button", { name: /Gamma/ }).click();
  const box = page.getByLabel("Write a comment"), sending = await hold(page, "POST", "**/comments");
  await box.fill("one"); await page.getByRole("button", { name: "Post" }).click(); await sending.asked;
  await box.fill("one and more"); sending.go();
  await expect(page.locator(".comments .said")).toHaveText("one");
  await expect(box).toHaveValue("one and more");
  /* the page is looked at again while the comment is being deleted */
  const old = await hold(page, "GET", "**/items/*"); await away(page); await old.asked;
  const deleting = await hold(page, "DELETE", "**/comments/*");
  await page.getByRole("button", { name: /^Delete the comment/ }).click(); await deleting.asked;
  old.go(); await page.waitForTimeout(200); await away(page); deleting.go();
  await expect(page.locator(".comments")).toHaveCount(0);
  await page.waitForTimeout(400);
  await expect(page.locator(".comments")).toHaveCount(0);
});
