/* Memory, attached files and skills. The files in ./files are made for these tests. */
import { test, expect } from "./base.js";

const at = name => new URL("./files/" + name, import.meta.url).pathname;
test.beforeEach(async ({ page }) => {
  const errors = [];
  page.on("pageerror", e => errors.push(String(e)));
  page.errors = errors;
  await page.addInitScript(() => localStorage.setItem("thozhan-age", localStorage.getItem("thozhan-age") || "adult"));
  await page.route(/^https:\/\//, r => r.abort());
  await page.route("**/__catalyst/**", r => r.fulfill({ status: 404, body: "" }));
});
test.afterEach(async ({ page }) => { expect(page.errors).toEqual([]); });

const box = page => page.locator(".composer textarea");
/* on a phone, some parts are behind More */
const tab = async (page, name) => { const b = page.locator(".tabrow").getByRole("button", { name }); if (await b.count()) return b.click(); await page.locator("[data-tab=more]").click(); await page.locator(".sheet").getByRole("button", { name }).click(); };
const plus = async (page, name) => { await page.getByRole("button", { name: "Ways to help, files and skills" }).click(); await page.getByRole("menuitem", { name }).click(); };
async function ask(page, text) {
  const sent = page.waitForRequest(r => r.url().endsWith("/chat"));
  await box(page).fill(text);
  await box(page).press("Enter");
  const body = (await sent).postDataJSON();
  await expect(page.locator(".amen[aria-busy=true]")).toHaveCount(0, { timeout: 20000 });
  return body;
}
/* the limit on the free host, which is smaller than the stand-in model's */
const small = page => page.route("**/server/amen/health", async r => { const d = await (await r.fetch()).json(); d.can.files = 8000; await r.fulfill({ json: d }); });
const attach = (page, ...files) => page.locator(".composer input[type=file]").setInputFiles(files.map(f => (typeof f === "string" ? at(f) : f)));
const text = (name, body) => ({ name, mimeType: "text/plain", buffer: Buffer.from(body) });
async function signedIn(page, name) {
  await page.addInitScript(n => {
    Object.defineProperty(window, "__noCatalyst", { get: () => undefined, set() {} });
    window.catalyst = { auth: { isUserAuthenticated: async () => ({ content: { user_id: n, first_name: "Ravi" } }), generateAuthToken: async () => ({ access_token: "dev-" + n }) } };
  }, name);
}

test("a long PDF is read in the browser, one part at a time", async ({ page }) => {
  await signedIn(page, "pdfuser");
  await small(page);
  await page.goto("/");
  await attach(page, "friction.pdf");
  const chip = page.locator(".composer .filechip");
  await expect(chip).toContainText("friction.pdf");
  const parts = chip.locator("option");
  expect(await parts.count()).toBeGreaterThan(1);
  await expect(parts.first()).toHaveText(/^Pages? 1.* of 9$/);
  await expect(page.locator(".composer")).toContainText("one part at a time");
  await chip.locator("select").selectOption({ index: 1 });
  await page.getByRole("button", { name: /See the text Amen will read/ }).click();
  await expect(page.locator(".panel .filetext")).toContainText("Friction is the force");
  await expect(page.locator(".panel .filetext")).not.toContainText("Chapter page 1\n");
  await page.getByRole("button", { name: "Close the panel" }).click();

  const body = await ask(page, "Explain this");
  const [file] = body.messages[0].files;
  expect(file.name).toBe("friction.pdf");
  expect(file.part).toMatch(/^pages? \d.* of 9$/);
  expect(file.text).not.toContain("Chapter page 1\n");
  await expect(page.locator(".mine .filechip")).toContainText("friction.pdf");
  await expect(page.locator(".composer .filechip")).toHaveCount(0);

  /* the next question still has it, and so does the chat after a reload */
  expect((await ask(page, "And an example?")).messages[0].files).toHaveLength(1);
  await page.reload();
  await page.locator(".mine .filechip").click();
  await expect(page.locator(".panel .filetext")).toContainText("Friction is the force");
});

test("a Tamil PDF comes out in the right order", async ({ page }) => {
  await signedIn(page, "tamilpdf");
  await page.goto("/");
  await attach(page, "tamil.pdf");
  await expect(page.locator(".composer .filechip b")).toHaveText("tamil.pdf");
  const [file] = (await ask(page, "explain")).messages[0].files;
  expect(file.text.replace(/\s+/g, " ")).toBe("உராய்வு என்பது ஒன்றையொன்று தொடும் இரண்டு பரப்புகளுக்கு இடையே இயக்கத்தை எதிர்க்கும் விசை ஆகும். கொடுக்கப்பட்ட கேள்விகளுக்கு விடையளி.");
});

test("Word, text and code files; only the newest files go with a question", async ({ page }) => {
  await signedIn(page, "worduser");
  await page.goto("/");
  await attach(page, "project.docx");
  await expect(page.locator(".composer .filechip b")).toHaveText("project.docx");
  await attach(page, text("loop.py", "for i in range(3)\n    print(i)\n"));
  await expect(page.locator(".composer .filechip")).toHaveCount(2);
  let body = await ask(page, "Review these");
  expect(body.messages[0].files.map(f => f.text)).toEqual(["My project\nA library app.\nதலைப்பு", "for i in range(3)\n    print(i)"]);
  await attach(page, text("two.txt", "second file"));
  body = await ask(page, "Now this one");
  expect(body.messages.map(m => m.files?.length || 0)).toEqual([0, 0, 1]);
});

test("a file that cannot be read says why, and a file can be removed", async ({ page }) => {
  await signedIn(page, "badfiles");
  await page.goto("/");
  const says = t => expect(page.locator(".composer [role=alert]")).toContainText(t);
  await attach(page, "scan.pdf"); await says("is a scan");
  await attach(page, { name: "cat.png", mimeType: "image/png", buffer: Buffer.from("x") }); await says("cannot read pictures");
  await attach(page, { name: "old.doc", mimeType: "application/msword", buffer: Buffer.from("x") }); await says("cannot read old.doc");
  await attach(page, { name: "bad.pdf", mimeType: "application/pdf", buffer: Buffer.from("not a pdf") }); await says("could not be opened");
  await attach(page, { name: "bad.docx", mimeType: "", buffer: Buffer.from("not a zip") }); await says("could not be opened");
  await attach(page, text("empty.txt", "  \n")); await says("no text");
  await attach(page, { name: "app.bin", mimeType: "", buffer: Buffer.from([1, 0, 2, 0]) }); await says("cannot read app.bin");
  await expect(page.locator(".composer .filechip")).toHaveCount(0);
  await attach(page, text("ok.txt", "fine"));
  await expect(page.locator(".composer [role=alert]")).toHaveCount(0);
  await page.getByRole("button", { name: "Remove ok.txt" }).click();
  expect((await ask(page, "hello")).messages[0].files).toBeUndefined();
});

test("a skill is chosen from the plus menu, takes the place of the mode, and stays with the chat", async ({ page }) => {
  await signedIn(page, "skilluser");
  await page.goto("/");
  await page.getByRole("button", { name: "Ways to help, files and skills" }).click();
  await expect(page.getByRole("menuitem", { name: /Attach a file/ })).toBeFocused();
  await page.getByRole("menuitemradio", { name: /Exam practice/ }).click();
  await expect(page.locator(".skillchip")).toContainText("Exam practice");
  expect(await ask(page, "Light, class 10")).toMatchObject({ skill: "exam", mode: "answer" });
  await page.reload();
  await expect(page.locator(".skillchip")).toContainText("Exam practice");
  await page.getByRole("button", { name: "Ways to help, files and skills" }).click();
  await page.getByRole("menuitemradio", { name: /Quiz me/ }).click();
  await expect(page.locator(".skillchip")).toHaveCount(0);
  await expect(page.locator(".modechip")).toContainText("Quiz me");
  const body = await ask(page, "go on");
  expect(body.mode).toBe("quiz");
  expect(body.skill).toBeUndefined();
});

test("memory: add, change, turn off, delete; it goes with each question", async ({ page }) => {
  await signedIn(page, "noteuser");
  await page.goto("/");
  await plus(page, "Memory");
  await page.getByLabel("Add a note").fill("I am in Class 10");
  await page.getByLabel("Add a note").press("Enter");
  await page.getByLabel("Add a note").fill("My exam is in March");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await page.getByLabel("Note 1").fill("I am in Class 11");
  await page.getByLabel("Note 1").press("Tab");
  await tab(page, "Chat");
  expect((await ask(page, "what is force")).memory).toEqual(["I am in Class 11", "My exam is in March"]);

  await page.locator(".mine").hover();
  await page.getByRole("button", { name: "Remember this" }).click();
  await expect(page.getByLabel("Add a note")).toHaveValue("what is force");
  await page.getByRole("button", { name: "Delete the note: My exam is in March" }).click();
  await page.getByLabel("Use my notes in answers").uncheck();
  await tab(page, "Chat");
  expect((await ask(page, "and mass")).memory).toBeUndefined();
  await page.reload();
  await plus(page, "Memory");
  await expect(page.getByLabel("Use my notes in answers")).not.toBeChecked();
  await expect(page.locator(".notes li")).toHaveCount(1);
  await page.getByRole("button", { name: "Delete all notes" }).click();
  await page.locator(".pair").getByRole("button", { name: "Delete all notes" }).click();
  await expect(page.locator(".page")).toContainText("No notes yet");
});

test("an adult's notes follow the account, and stay when all chats are deleted", async ({ page, browser }) => {
  await signedIn(page, "memuser");
  await page.goto("/");
  await plus(page, "Memory");
  const saved = page.waitForResponse(r => r.url().endsWith("/memory") && r.request().method() === "PUT");
  await page.getByLabel("Add a note").fill("I study at night");
  await page.getByLabel("Add a note").press("Enter");
  expect((await saved).ok()).toBe(true);
  await tab(page, "Chat");
  await ask(page, "hello");
  await page.locator(".who").click();
  const again = page.waitForResponse(r => r.url().endsWith("/memory") && r.request().method() === "PUT");
  await page.locator(".setmenu").getByRole("button", { name: "Account and data" }).click();
  await page.getByRole("button", { name: "Delete all my chats" }).click();
  await page.locator(".pair").getByRole("button", { name: "Delete all my chats" }).click();
  expect((await again).ok()).toBe(true);

  const other = await (await browser.newContext()).newPage();
  await other.addInitScript(() => localStorage.setItem("thozhan-age", "adult"));
  await other.route(/^https:\/\//, r => r.abort());
  await other.route("**/__catalyst/**", r => r.fulfill({ status: 404, body: "" }));
  await signedIn(other, "memuser");
  await other.goto(page.url().split("#")[0]);
  await plus(other, "Memory");
  await expect(other.getByLabel("Note 1")).toHaveValue("I study at night");
  await expect(other.locator(".page")).toContainText("saved to your account");
});

test("a guest can chat at once; files, skills, memory and projects open the sign-in", async ({ page }) => {
  await page.goto("/");
  const signIn = page.locator(".modal"), shut = async () => { await expect(signIn).toBeVisible(); await page.keyboard.press("Escape"); await expect(signIn).toHaveCount(0); };
  await tab(page, "Projects"); await shut();
  await plus(page, "Memory"); await shut();
  const more = page.getByRole("button", { name: "Ways to help, files and skills" });
  await more.click();
  await expect(page.getByRole("menuitem", { name: "Manage skills" })).toHaveCount(0);
  await expect(page.locator(".plusmenu")).toContainText("need a free account");
  await page.getByRole("menuitem", { name: /Attach a file/ }).click(); await shut();
  await more.click();
  await page.getByRole("menuitemradio", { name: /Study plan/ }).click(); await shut();
  await attach(page, text("a.txt", "x")); await shut();
  await expect(page.locator(".composer .filechip")).toHaveCount(0);
  const body = await ask(page, "what is force");
  expect(Object.keys(body).sort()).toEqual(["age", "lang", "messages", "mode", "web"]);
  await expect(page.locator(".amen .prose")).toBeVisible();
  await page.locator(".mine").hover();
  await expect(page.getByRole("button", { name: "Remember this" })).toHaveCount(0);
});

test("under 18: only the chat is offered, because accounts are for adults", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("thozhan-age", "minor"));
  await signedIn(page, "child");
  await page.goto("/");
  await expect(page.getByRole("button", { name: /How should Amen help/ })).toBeVisible();
  const body = await ask(page, "what is force");
  expect(Object.keys(body).sort()).toEqual(["age", "lang", "messages", "mode", "web"]);
  await expect(page.getByRole("button", { name: "Ways to help, files and skills" })).toHaveCount(0);
  await expect(page.locator(".tabrow button")).toHaveText(["Chat", "History", "Settings"]);
});

test("with an older Amen that has none of this, the page offers none of it", async ({ page }) => {
  await page.route("**/server/amen/health", async r => { const d = await (await r.fetch()).json(); delete d.can; await r.fulfill({ json: d }); });
  await page.goto("/");
  await expect(page.getByRole("button", { name: /How should Amen help/ })).toBeVisible();
  await expect(page.getByRole("button", { name: "Ways to help, files and skills" })).toHaveCount(0);
  await expect(page.locator(".tabrow button")).toHaveText(["Chat", "History", "Projects", "HelpDesk", "Settings"]);
});

/* ---------- Skills ---------- */
test("a learner turns skills off for themselves, and cannot edit them", async ({ page }) => {
  await signedIn(page, "switcher");
  await page.goto("/");
  await plus(page, "Manage skills");
  await expect(page.locator(".page")).toContainText("Turn off the ones you do not use");
  await expect(page.getByRole("button", { name: "Add a skill" })).toHaveCount(0);
  const saved = page.waitForResponse(r => r.url().endsWith("/memory") && r.request().method() === "PUT");
  await page.getByRole("checkbox", { name: /Study plan/ }).uncheck();
  expect((await saved).request().postDataJSON().off).toEqual(["plan"]);
  await tab(page, "Chat");
  await page.getByRole("button", { name: "Ways to help, files and skills" }).click();
  await expect(page.getByRole("menuitemradio", { name: /Revision notes/ })).toBeVisible();
  await expect(page.getByRole("menuitemradio", { name: /Study plan/ })).toHaveCount(0);
});

test("the owner adds, edits, moves and deletes a skill for everyone", async ({ page, browser }) => {
  await signedIn(page, "owner");
  await page.goto("/");
  await plus(page, "Manage skills");
  const names = () => page.locator(".skillname b").allTextContents(), said = t => expect(page.locator(".page")).toContainText(t);
  await expect(page.locator(".skillname")).toHaveCount(6);
  await page.getByRole("button", { name: "Add a skill" }).click();
  await page.getByLabel("Name", { exact: true }).fill("Maths drill");
  await page.getByLabel(/^Guide for Amen/).fill("அ".repeat(401));
  await said("too long");
  await expect(page.getByRole("button", { name: "Save" })).toBeDisabled();
  await page.getByLabel(/^Guide for Amen/).fill("Give one sum at a time.");
  /* leaving by mistake does not lose what was written */
  await tab(page, "Chat");
  await plus(page, "Manage skills");
  await expect(page.getByLabel("Name", { exact: true })).toHaveValue("Maths drill");
  await page.getByRole("button", { name: "Save" }).click();
  await said("Saved for everyone");
  await page.getByRole("button", { name: "Move Maths drill up" }).click();
  await expect.poll(async () => (await names()).at(-2)).toBe("Maths drill");
  await page.getByRole("button", { name: "Edit Maths drill" }).click();
  await page.getByLabel("One line about it").fill("Sums, one by one");
  await page.getByRole("button", { name: "Save" }).click();
  await said("Sums, one by one");

  const other = await (await browser.newContext()).newPage();
  await other.addInitScript(() => localStorage.setItem("thozhan-age", "adult"));
  await other.route(/^https:\/\//, r => r.abort());
  await other.route("**/__catalyst/**", r => r.fulfill({ status: 404, body: "" }));
  await signedIn(other, "learner");
  await other.goto(page.url().split("#")[0]);
  await other.getByRole("button", { name: "Ways to help, files and skills" }).click();
  await other.getByRole("menuitemradio", { name: /Maths drill/ }).click();
  expect((await ask(other, "fractions")).skill).toBe("maths-drill");

  await page.getByRole("button", { name: "Edit Maths drill" }).click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await page.locator(".pair").getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.locator(".skillname")).toHaveCount(6);
  await page.getByRole("button", { name: "Restore the original skills" }).click();
  await page.locator(".pair").getByRole("button", { name: "Restore the original skills" }).click();
  await expect(page.getByRole("button", { name: "Restore the original skills" })).toHaveCount(0);
});

/* ---------- who wrote what, and when ---------- */
test("each message says who wrote it and when, here and in the account", async ({ page }) => {
  await signedIn(page, "timed");
  await page.goto("/");
  const saved = page.waitForRequest(r => /\/chats\/[\w-]+$/.test(r.url()) && r.method() === "PUT");
  await ask(page, "what is java");
  const mine = page.locator(".mine .by"), amen = page.locator(".amen .by");
  await expect(mine).toContainText(/You\s*\d{1,2}:\d{2}\s*[ap]m\s*R/i);
  await expect(amen).toContainText(/Amen\s*\d{1,2}:\d{2}\s*[ap]m/i);
  await expect(amen.locator("img")).toBeVisible();
  await tab(page, "Settings");
  const sent = (await saved).postDataJSON().messages;
  await tab(page, "Chat");
  expect(sent.every(m => Math.abs(Date.now() - m.at) < 60000)).toBe(true);
  await page.reload();
  await expect(mine.locator("time")).toHaveCount(1);
});

test("an older message shows its date, and one from before times were kept shows none", async ({ page }) => {
  await page.goto("/");
  await ask(page, "what is java");
  await page.evaluate(() => { const k = "thozhan-chats-v1", d = JSON.parse(localStorage.getItem(k)); d.chats[0].messages[0].at = new Date(2025, 0, 5, 9, 7).getTime(); delete d.chats[0].messages[1].at; localStorage.setItem(k, JSON.stringify(d)); });
  await page.reload();
  await expect(page.locator(".mine time")).toContainText(/5 Jan 2025.*9:07/);
  await expect(page.locator(".amen time")).toHaveCount(0);
  await expect(page.locator(".amen .by")).toContainText("Amen");
});

for (const lang of ["en", "ta"]) test("the logo and the name fit the top of a small phone, for a guest too: " + lang, async ({ page }) => {
  await page.addInitScript(l => localStorage.setItem("eaas-lang", l), lang);
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/");
  const cut = () => page.locator(".topbar h1 span, .who-name").evaluateAll(all => all.filter(e => e.scrollWidth > e.clientWidth + 1).map(e => e.textContent));
  await expect(page.locator(".topbar .mark")).toBeVisible();
  expect(await cut()).toEqual([]);
  await ask(page, "what is java");
  await expect(page.locator(".topnew")).toBeVisible();
  expect(await cut()).toEqual([]);
});

/* ---------- Settings ---------- */
test("a learner changes their name in Settings", async ({ page }) => {
  await signedIn(page, "namer");
  await page.goto("/");
  await page.locator(".who").click();
  await page.getByRole("button", { name: "Edit profile" }).click();
  await expect(page.getByLabel("First name")).toHaveValue("Ravi");
  await expect(page.getByRole("button", { name: "Save" })).toBeDisabled();
  await page.getByLabel("First name").fill("Kavin");
  await page.getByLabel("Last name").fill("M");
  await page.route("**/server/amen/profile", r => r.fulfill({ status: 500, json: { error: "server" } }));
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.locator(".page .bad")).toContainText("could not be changed");
  await expect(page.locator(".who")).toContainText("Ravi");
  await page.unroute("**/server/amen/profile");
  const sent = page.waitForRequest(r => r.url().endsWith("/profile"));
  await page.getByRole("button", { name: "Save" }).click();
  expect((await sent).postDataJSON()).toEqual({ age: "adult", first: "Kavin", last: "M" });
  await expect(page.locator(".page")).toContainText("Signed in as Kavin M");
  await expect(page.locator(".page")).toContainText("Your profile was changed");
  await expect(page.locator(".who")).toContainText("Kavin");
});

for (const owner of [true, false]) test("Settings opens Memory and Skills, " + (owner ? "with the editor for the owner" : "without the editor for a learner"), async ({ page }) => {
  await signedIn(page, owner ? "owner" : "plain");
  await page.goto("/");
  await tab(page, "Settings");
  await page.locator(".setmenu").getByRole("button", { name: "Memory" }).click();
  await expect(page.getByLabel("Add a note")).toBeVisible();
  await expect(current(page)).toHaveText("Settings");
  await page.locator(".setmenu").getByRole("button", { name: "Skills" }).click();
  await expect(page.locator(".setpart header")).toContainText(owner ? "for everyone" : "Choose which skills");
  await expect(page.locator(".skillset li")).toHaveCount(6);
  await expect(page.getByRole("button", { name: "Add a skill" })).toHaveCount(owner ? 1 : 0);
});

test("with an older function there is no profile editing", async ({ page }) => {
  await page.route("**/server/amen/health", async r => { const d = await (await r.fetch()).json(); delete d.can.profile; await r.fulfill({ json: d }); });
  await signedIn(page, "oldfn");
  await page.goto("/");
  await tab(page, "Settings");
  await expect(page.locator(".page")).toContainText("Signed in as Ravi");
  await expect(page.getByRole("button", { name: "Edit profile" })).toHaveCount(0);
});

test("a learner chooses one of five pictures; it is in the account and on every message", async ({ page, browser }, info) => {
  const user = "facer" + info.repeatEachIndex + info.retry;
  await signedIn(page, user);
  await page.goto("/");
  await page.locator(".who").click();
  await page.getByRole("button", { name: "Edit profile" }).click();
  await expect(page.locator(".faces input")).toHaveCount(6);
  await page.locator(".faces label").nth(3).click();
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.locator(".page")).toContainText("Your profile was changed");
  await expect(page.locator(".who [data-avatar=peacock]")).toBeVisible();
  await page.locator(".setmenu").getByRole("button", { name: "Account and data" }).click();
  await expect(page.locator(".kept")).toContainText("picture: Peacock");
  await tab(page, "Chat");
  await ask(page, "hello");
  await expect(page.locator(".mine [data-avatar=peacock]")).toBeVisible();
  const other = await (await browser.newContext()).newPage();
  await other.addInitScript(() => localStorage.setItem("thozhan-age", "adult"));
  await other.route(/^https:\/\//, r => r.abort());
  await other.route("**/__catalyst/**", r => r.fulfill({ status: 404, body: "" }));
  await signedIn(other, user);
  await other.goto(page.url().split("#")[0]);
  await expect(other.locator(".who [data-avatar=peacock]")).toBeVisible();
});

test("a chat is sent to the account after a pause, not at every answer, and at once when the page is left", async ({ page }) => {
  await signedIn(page, "thrifty");
  await page.goto("/");
  const puts = [];
  page.on("request", r => { if (r.method() === "PUT" && /\/chats\//.test(r.url())) puts.push(r.postDataJSON().messages.length); });
  for (const q of ["one", "two", "three"]) await ask(page, q);
  await page.waitForTimeout(1500);
  expect(puts).toEqual([]);
  await page.evaluate(() => { Object.defineProperty(document, "hidden", { configurable: true, get: () => true }); document.dispatchEvent(new Event("visibilitychange")); });
  await expect.poll(() => puts).toEqual([6]);
  await page.evaluate(() => { delete document.hidden; });
  await tab(page, "Settings");
  await page.locator(".setmenu").getByRole("button", { name: "Account and data" }).click();
  await expect(page.locator(".kept")).toContainText("chats 1,");
  await expect(page.locator(".page")).toContainText("Your chats are saved to your account");
  expect(puts).toEqual([6]);
});

test("a learner deletes their own account from Settings", async ({ page }) => {
  await signedIn(page, "leaver");
  await page.goto("/");
  await ask(page, "hello");
  await tab(page, "Settings");
  await page.locator(".setmenu").getByRole("button", { name: "Account and data" }).click();
  await expect(page.locator(".kept")).toContainText("chats 1,");
  const open = page.locator(".page").getByRole("button", { name: "Delete my account" }), sure = page.locator(".modal").getByRole("button", { name: "Delete my account" });
  await open.click();
  await expect(page.locator(".modal")).toContainText("Your accounts on other CTD sites stay as they are");
  await expect(sure).toBeDisabled();
  await page.getByRole("button", { name: "Cancel" }).click();
  await open.click();
  await expect(sure).toBeDisabled();
  await page.getByLabel(/I understand/).check();
  await page.route("**/server/amen/account", r => r.fulfill({ status: 502, json: { error: "account_kept" } }));
  await sure.click();
  await expect(page.locator(".modal .bad")).toContainText("the account itself is still there");
  await page.unroute("**/server/amen/account");
  /* the pretend Catalyst has no signOut, so the page goes back to its start by itself */
  await page.addInitScript(() => { window.catalyst.auth.isUserAuthenticated = async () => ({ content: {} }); });
  const sent = page.waitForRequest(r => r.url().endsWith("/account"));
  await sure.click();
  expect((await sent).postDataJSON()).toEqual({ confirm: "DELETE" });
  await expect(page.locator(".banner")).toContainText("have been deleted");
  await expect(page.locator(".who")).toContainText("Sign in");
  expect(await page.evaluate(() => Object.keys(localStorage).filter(k => k.includes(":leaver")))).toEqual([]);
  await page.reload();
  await expect(page.locator(".welcome")).toBeVisible();
  await expect(page.locator(".banner")).toHaveCount(0);
});

/* ---------- the + menu ---------- */
const openPlus = page => page.getByRole("button", { name: "Ways to help, files and skills" }).click();
test("a new chat is put in a project from the + menu, and an open one is moved", async ({ page }) => {
  await signedIn(page, "picker");
  await page.goto("/");
  await openPlus(page);
  await page.getByRole("menuitem", { name: /Add to a project/ }).click();
  await page.getByRole("menuitem", { name: "New project" }).click();
  await box(page).evaluate(b => { b.value = "half"; b.dispatchEvent(new Event("input")); });
  await page.getByLabel("Project name").fill("Science");
  await page.getByRole("button", { name: "Create", exact: true }).click();
  await expect(page.locator(".inwhich")).toContainText("Science");
  await expect(box(page)).toHaveValue("half");
  await page.getByRole("button", { name: "Leave" }).click();
  await openPlus(page);
  await page.getByRole("menuitem", { name: /Add to a project/ }).click();
  await page.getByRole("menuitemradio", { name: "Science" }).click();
  await expect(page.locator(".plusmenu")).toHaveCount(0);
  await expect(page.locator(".inwhich")).toContainText("Science");
  await ask(page, "what is light");
  await openPlus(page);
  await page.getByRole("menuitem", { name: /This chat is in Science/ }).click();
  await expect(page.getByRole("menuitemradio", { name: "Science" })).toHaveAttribute("aria-checked", "true");
  await page.getByRole("menuitemradio", { name: "No project" }).click();
  await expect(page.getByRole("menuitemradio", { name: "Science" })).toHaveAttribute("aria-checked", "false");
  await page.keyboard.press("Escape");
  await tab(page, "History");
  await expect(page.locator(".chatname")).toHaveCount(1);
  await expect(page.locator(".chatname small")).toHaveCount(0);
});

test("every choice in the + menu has its own icon, and a small box says what it does", async ({ page }) => {
  await signedIn(page, "tipper");
  await page.goto("/");
  await openPlus(page);
  const drawn = await page.locator(".plusmenu button").evaluateAll(all => all.map(b => b.querySelector("svg")?.innerHTML.replace(/ data-v-\w+=""/g, "") || ""));
  expect(drawn.length).toBeGreaterThanOrEqual(16);
  expect(drawn.every(Boolean)).toBe(true);
  expect(new Set(drawn).size).toBe(drawn.length);
  const quiz = page.getByRole("menuitemradio", { name: /Quiz me/ }), tip = page.locator(".tip"), boxOf = l => l.boundingBox();
  /* only icons, in one row, under the box and away from the greeting */
  expect((await boxOf(quiz)).width).toBeLessThan(50);
  const menu = await boxOf(page.locator(".plusmenu")), typed = await boxOf(page.locator(".cbox"));
  expect(menu.height).toBeLessThan(65);
  expect(menu.y).toBeGreaterThanOrEqual(typed.y + typed.height);
  await quiz.hover();
  await expect(tip).toHaveText("Quiz meOne question at a time, with a score");
  expect((await boxOf(tip)).y).toBeGreaterThanOrEqual((await boxOf(quiz)).y + (await boxOf(quiz)).height);
  await page.keyboard.press("ArrowRight");
  await expect(tip).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(tip).toHaveCount(0);
  /* in a chat the box is at the foot, so the icons and their words open over it */
  await ask(page, "hello");
  await openPlus(page);
  const over = await boxOf(page.locator(".plusmenu")), at = await boxOf(page.locator(".cbox"));
  expect(Math.abs(over.y + over.height - at.y + 7)).toBeLessThan(3);
  await page.getByRole("menuitem", { name: "Manage skills" }).hover();
  await expect(tip).toHaveText("Manage skills");
  const last = await boxOf(tip), whole = await boxOf(page.locator(".composer"));
  expect(last.x + last.width).toBeLessThanOrEqual(whole.x + whole.width + 1);
  expect(last.y + last.height).toBeLessThanOrEqual((await boxOf(page.getByRole("menuitem", { name: "Manage skills" }))).y);
});

test("on a touch screen the icons have their names under them, since nothing can hover", async ({ browser }) => {
  const page = await (await browser.newContext({ viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true })).newPage();
  await page.addInitScript(() => localStorage.setItem("thozhan-age", "adult"));
  await page.route(/^https:\/\//, r => r.abort());
  await page.route("**/__catalyst/**", r => r.fulfill({ status: 404, body: "" }));
  await page.goto("http://127.0.0.1:4180/");
  await page.getByRole("button", { name: "Ways to help, files and skills" }).tap();
  const word = page.getByRole("menuitemradio", { name: /Quiz me/ }).locator("b");
  await expect(word).toBeInViewport();
  expect((await word.boundingBox()).width).toBeGreaterThan(30);
  await expect(page.locator(".tip")).toHaveCount(0);
  await page.getByRole("menuitemradio", { name: /Quiz me/ }).tap();
  await expect(page.locator(".modechip")).toContainText("Quiz me");
});

test("the owner is told when no skill is shown to anyone", async ({ page }) => {
  await signedIn(page, "owner");
  await page.goto("/");
  await plus(page, "Manage skills");
  await page.route("**/server/amen/skills", async r => { if (r.request().method() !== "GET") return r.continue(); const d = await (await r.fetch()).json(); d.skills.forEach(s => { s.on = false; }); await r.fulfill({ json: d }); });
  await page.reload();
  await expect(page.locator(".page .notice")).toContainText("No learner can see any skill now");
});

/* ---------- the bar ---------- */
const phone = async (page, user, height = 740) => { await page.setViewportSize({ width: 360, height }); if (user) await signedIn(page, user); await page.goto("/"); };
const current = page => page.locator(".tabbar [aria-current=page]");
/* along the bar: sideways on a phone, up and down on a computer */
const upright = page => page.viewportSize().width > 860;
async function dragLeaf(page, by, steps = 8) {
  const b = await page.locator(".tabrow [aria-current=page]").boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2;
  await page.mouse.move(x, y); await page.mouse.down(); await (upright(page) ? page.mouse.move(x, y + by, { steps }) : page.mouse.move(x + by, y, { steps })); await page.mouse.up();
}
const tabSize = async page => (await page.locator(".tabrow button").first().boundingBox())[upright(page) ? "height" : "width"];

for (const wide of [false, true]) test("the bar: tap a tab, or drag the leaf to it, on a " + (wide ? "computer" : "phone"), async ({ page }) => {
  if (wide) { await signedIn(page, "bar1w"); await page.goto("/"); } else await phone(page, "bar1");
  await expect(page.locator(".tabrow button")).toHaveText(wide ? ["Chat", "History", "Projects", "Notes", "Scheduler", "Progress", "Extensions", "Customize", "HelpDesk", "Settings"] : ["Chat", "History", "Scheduler", "Progress", "More"]);
  await expect(current(page)).toHaveText("Chat");
  await box(page).fill("half a question");
  await tab(page, "Projects");
  await expect(current(page)).toHaveText(wide ? "Projects" : "More");
  await expect(box(page)).toBeHidden();
  await tab(page, "Chat");
  await expect(box(page)).toHaveValue("half a question");

  const w = await tabSize(page), near = Math.min(w * 0.4, 100);
  await dragLeaf(page, w); await expect(current(page)).toHaveText("History");
  await dragLeaf(page, near); await expect(current(page)).toHaveText(wide ? "Projects" : "Scheduler");
  await dragLeaf(page, near / 2); await expect(current(page)).toHaveText(wide ? "Projects" : "Scheduler");
  /* to the end of the bar: Settings, or the sheet that More opens */
  await dragLeaf(page, w * 9);
  if (!wide) await page.locator(".sheet").getByRole("button", { name: "Settings" }).click();
  await expect(current(page)).toHaveText(wide ? "Settings" : "More");
  await dragLeaf(page, -w * 9); await expect(current(page)).toHaveText("Chat");
  /* a drag that starts on another tab is not a drag of the leaf */
  const other = await page.locator(".tabrow button").nth(2).boundingBox();
  await page.mouse.move(other.x + 9, other.y + 9); await page.mouse.down(); await (wide ? page.mouse.move(other.x + 9, other.y + 9 - w, { steps: 5 }) : page.mouse.move(other.x + 9 - w, other.y + 9, { steps: 5 })); await page.mouse.up();
  await expect(current(page)).toHaveText("Chat");
  /* and the next tap still works */
  await tab(page, "History");
  await expect(current(page)).toHaveText("History");
  await page.goBack();
  await expect(current(page)).toHaveText("Chat");
});

test("the leaf follows the finger, and marks the tab it would settle on", async ({ page }) => {
  await phone(page, "bar2");
  const leaf = page.locator(".leaf"), start = await leaf.boundingBox(), y = start.y + 20;
  await page.mouse.move(start.x + 30, y); await page.mouse.down(); await page.mouse.move(start.x + 30 + 50, y, { steps: 5 });
  expect(Math.abs((await leaf.boundingBox()).x - start.x - 50)).toBeLessThan(2);
  await expect(page.locator(".tabrow .on")).toHaveText("History");
  await page.mouse.move(start.x + 30, y, { steps: 5 }); await page.mouse.up();
  await expect(current(page)).toHaveText("Chat");
});

test("the pages on a phone: projects, history, notes and settings", async ({ page }) => {
  await phone(page, "bar3");
  await tab(page, "Projects");
  await page.locator(".page").getByRole("button", { name: "New project" }).click();
  await page.getByLabel("Project name").fill("Science");
  await page.getByRole("button", { name: "Create", exact: true }).click();
  await expect(current(page)).toHaveText("Chat");
  await expect(page.locator(".inwhich")).toContainText("Science");
  await ask(page, "what is light");
  await page.locator(".mine .acts").getByRole("button", { name: "Remember this" }).click({ force: true });
  await expect(page.locator(".page h2")).toHaveText("Memory");
  await expect(page.getByLabel("Add a note")).toHaveValue("what is light");
  await page.getByRole("button", { name: "Back to the chat" }).click();
  await expect(page.locator(".mine")).toBeVisible();
  await tab(page, "History");
  await expect(page.locator(".chatname small")).toHaveText("Science");
  await page.locator(".chatname").click();
  await expect(page.locator(".mine")).toContainText("what is light");
  await tab(page, "Projects");
  await page.locator(".projectcard").getByRole("button", { name: "what is light" }).click();
  await expect(page.locator(".mine")).toContainText("what is light");
  await page.locator(".who").click();
  await expect(page.locator(".setwho")).toContainText("Ravi");
  await page.locator(".setmenu").getByRole("button", { name: "Look and language" }).click();
  const dark = page.getByRole("switch", { name: "Dark theme" }), was = await dark.getAttribute("aria-checked");
  await dark.click();
  await expect(dark).not.toHaveAttribute("aria-checked", was);
  await page.reload();
  await expect(page.locator(".page h2")).toHaveText("Look and language");
});

test("a guest: one sign-in, at the foot of the side bar, or at the top left of a phone; Projects opens it, History and Settings do not", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Sign in" })).toHaveCount(1);
  let who = await page.locator(".tabbar .who").boundingBox();
  expect(who.x).toBe(0); expect(Math.abs(who.y + who.height - 720)).toBeLessThan(2);
  await page.setViewportSize({ width: 360, height: 740 });
  await expect(page.locator(".topbar .who")).toBeVisible();
  await expect(page.getByRole("button", { name: "Sign in" })).toHaveCount(1);
  who = await page.locator(".topbar .who").boundingBox();
  const mark = await page.locator(".topbar .mark").boundingBox();
  expect(mark.x).toBeLessThan(12); expect(who.x - mark.x - mark.width).toBeLessThan(12); expect(who.y).toBeLessThan(30);
  await page.setViewportSize({ width: 320, height: 640 });
  expect(await page.locator(".topbar h1 span, .topbar .who-name").evaluateAll(all => all.every(e => e.scrollWidth <= e.clientWidth + 1))).toBe(true);
  await page.setViewportSize({ width: 1280, height: 720 });
  await expect(page.locator(".tabbar .who")).toBeVisible();
  await dragLeaf(page, await tabSize(page) * 2);
  await expect(page.locator(".modal")).toContainText("Sign in");
  await page.keyboard.press("Escape");
  await expect(current(page)).toHaveText("Chat");
  for (const name of ["History", "Settings"]) { await tab(page, name); await expect(current(page)).toHaveText(name); await expect(page.locator(".modal")).toHaveCount(0); }
  await page.locator(".setmenu").getByRole("button", { name: "Account and data" }).click();
  await expect(page.locator(".page")).toContainText("only in this browser");
  await tab(page, "Chat");
  await page.locator(".who").click();
  await expect(page.locator(".modal")).toContainText("Sign in");
});

test("the bar is along the foot of a phone, and down the left side of a computer with the account at its foot", async ({ page }) => {
  await signedIn(page, "edge");
  await page.goto("/");
  for (const width of [360, 860]) {
    await page.setViewportSize({ width, height: 800 });
    await expect.poll(() => page.locator(".tabbar").boundingBox().then(b => [b.x, b.width, b.y + b.height])).toEqual([0, width, 800]);
  }
  for (const width of [861, 1440, 1920]) {
    await page.setViewportSize({ width, height: 800 });
    await expect.poll(() => page.locator(".tabbar").boundingBox().then(b => [b.x, b.width, b.y + b.height])).toEqual([0, 104, 800]);
    const bar = await page.locator(".tabbar").boundingBox(), top = await page.locator(".topbar").boundingBox(), who = await page.locator(".tabbar .who").boundingBox(), brand = await page.locator(".topbar h1").boundingBox(), text = await page.locator(".composer").boundingBox();
    expect([top.x, top.width]).toEqual([0, width]);
    expect(Math.abs(bar.y - top.y - top.height)).toBeLessThanOrEqual(1);
    expect(Math.abs(who.y + who.height - 800)).toBeLessThan(2);
    expect(Math.abs(brand.x + brand.width / 2 - width / 2)).toBeLessThan(2);
    expect(text.x).toBeGreaterThan(bar.x + bar.width);
  }
  await page.setViewportSize({ width: 1440, height: 800 });
  await ask(page, "Write a number guessing game in Python");
  await expect(page.locator(".panel")).toBeVisible();
  await tab(page, "History");
  await expect(page.locator(".panel")).toHaveCount(0);
  /* a shorter window is not a keyboard: the bar stays, with every tab in reach */
  await tab(page, "Chat"); await box(page).focus();
  await page.setViewportSize({ width: 1440, height: 400 });
  await expect(page.locator(".tabbar")).toBeVisible();
  await page.locator(".tabrow button").last().scrollIntoViewIfNeeded();
  await expect(page.locator(".tabrow button").last()).toBeInViewport({ ratio: 1 });
  await expect(page.locator(".tabbar .who")).toBeInViewport({ ratio: 1 });
});

for (const lang of ["en", "ta"]) test("nothing is cut off or wider than the screen, at any width: " + lang, async ({ page }) => {
  await page.addInitScript(l => localStorage.setItem("eaas-lang", l), lang);
  await signedIn(page, "desk2" + lang);
  await page.goto("/");
  for (const width of [360, 600, 700, 900, 1280, 1920]) {
    await page.setViewportSize({ width, height: 720 });
    for (const n of width > 860 ? [1, 2, 3, 4, 5, 6, 7, 8, 9, 0] : [1, 2, 3, 0]) {
      await page.locator(".tabrow button").nth(n).click();
      const cut = await page.locator(".tabrow button > span, .topbar h1 span, .who-name").evaluateAll(all => all.filter(e => e.scrollWidth > e.clientWidth + 1).map(e => e.textContent));
      expect(cut, String(width)).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll(".page,.main,.topbar,.tabbar")].every(e => e.scrollWidth <= e.clientWidth + 1)), String(width)).toBe(true);
    }
  }
  await page.setViewportSize({ width: 360, height: 600 });
  expect(await box(page).evaluate(b => getComputedStyle(b).backgroundColor)).toBe("rgba(0, 0, 0, 0)");
  expect((await page.locator(".cbox").boundingBox()).height).toBeLessThan(64);
});
