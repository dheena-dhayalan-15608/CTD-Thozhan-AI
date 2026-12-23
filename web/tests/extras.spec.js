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
const tab = (page, name) => page.locator(".tabrow").getByRole("button", { name }).click();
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
  await tab(page, "Memory");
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
  await tab(page, "Memory");
  await expect(page.getByLabel("Use my notes in answers")).not.toBeChecked();
  await expect(page.locator(".notes li")).toHaveCount(1);
  await page.getByRole("button", { name: "Delete all notes" }).click();
  await page.locator(".pair").getByRole("button", { name: "Delete all notes" }).click();
  await expect(page.locator(".page")).toContainText("No notes yet");
});

test("an adult's notes follow the account, and stay when all chats are deleted", async ({ page, browser }) => {
  await signedIn(page, "memuser");
  await page.goto("/");
  await tab(page, "Memory");
  const saved = page.waitForResponse(r => r.url().endsWith("/memory") && r.request().method() === "PUT");
  await page.getByLabel("Add a note").fill("I study at night");
  await page.getByLabel("Add a note").press("Enter");
  expect((await saved).ok()).toBe(true);
  await tab(page, "Chat");
  await ask(page, "hello");
  await page.locator(".who").click();
  const again = page.waitForResponse(r => r.url().endsWith("/memory") && r.request().method() === "PUT");
  await page.getByRole("button", { name: "Delete all my chats" }).click();
  await page.locator(".pair").getByRole("button", { name: "Delete all my chats" }).click();
  expect((await again).ok()).toBe(true);

  const other = await (await browser.newContext()).newPage();
  await other.addInitScript(() => localStorage.setItem("thozhan-age", "adult"));
  await other.route(/^https:\/\//, r => r.abort());
  await other.route("**/__catalyst/**", r => r.fulfill({ status: 404, body: "" }));
  await signedIn(other, "memuser");
  await other.goto(page.url().split("#")[0]);
  await tab(other, "Memory");
  await expect(other.getByLabel("Note 1")).toHaveValue("I study at night");
  await expect(other.locator(".page")).toContainText("saved to your account");
});

test("a guest can chat at once; files, skills, memory and projects open the sign-in", async ({ page }) => {
  await page.goto("/");
  const signIn = page.locator(".modal"), shut = async () => { await expect(signIn).toBeVisible(); await page.keyboard.press("Escape"); await expect(signIn).toHaveCount(0); };
  await page.locator(".side").getByRole("button", { name: "New project", exact: true }).click(); await shut();
  for (const name of ["Projects", "Memory", "Skills"]) { await tab(page, name); await shut(); }
  const plus = page.getByRole("button", { name: "Ways to help, files and skills" });
  await plus.click();
  await expect(page.locator(".plusmenu")).toContainText("need a free account");
  await page.getByRole("menuitem", { name: /Attach a file/ }).click(); await shut();
  await plus.click();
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
  await expect(page.locator(".side").getByRole("button", { name: "New project", exact: true })).toHaveCount(0);
  await expect(page.locator(".tabbar")).toHaveCount(0);
});

test("with an older Amen that has none of this, the page offers none of it", async ({ page }) => {
  await page.route("**/server/amen/health", async r => { const d = await (await r.fetch()).json(); delete d.can; await r.fulfill({ json: d }); });
  await page.goto("/");
  await expect(page.getByRole("button", { name: /How should Amen help/ })).toBeVisible();
  await expect(page.getByRole("button", { name: "Ways to help, files and skills" })).toHaveCount(0);
  await expect(page.locator(".tabrow button")).toHaveText(["Chat", "Projects"]);
});

/* ---------- Skills ---------- */
test("a learner turns skills off for themselves, and cannot edit them", async ({ page }) => {
  await signedIn(page, "switcher");
  await page.goto("/");
  await tab(page, "Skills");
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
  await tab(page, "Skills");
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
  await tab(page, "Skills");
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

/* ---------- the bar ---------- */
const phone = async (page, user, height = 740) => { await page.setViewportSize({ width: 360, height }); if (user) await signedIn(page, user); await page.goto("/"); };
const current = page => page.locator(".tabbar [aria-current=page]");
async function dragLeaf(page, dx, steps = 8) {
  const b = await page.locator(".tabrow [aria-current=page]").boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2;
  await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + dx, y, { steps }); await page.mouse.up();
  return b.width;
}

test("the bar: tap a tab, or drag the leaf to it", async ({ page }) => {
  await phone(page, "bar1");
  await expect(current(page)).toHaveText("Chat");
  await box(page).fill("half a question");
  await page.locator(".tabrow").getByRole("button", { name: "Memory" }).click();
  await expect(current(page)).toHaveText("Memory");
  await expect(page.locator(".page")).toContainText("Amen reads these notes");
  await expect(box(page)).toBeHidden();
  await page.locator(".tabrow").getByRole("button", { name: "Chat" }).click();
  await expect(box(page)).toHaveValue("half a question");

  const w = (await page.locator(".tabrow button").first().boundingBox()).width;
  await dragLeaf(page, w); await expect(current(page)).toHaveText("Projects");
  await dragLeaf(page, w * 0.4); await expect(current(page)).toHaveText("Memory");
  await dragLeaf(page, w * 0.2); await expect(current(page)).toHaveText("Memory");
  await dragLeaf(page, w * 5); await expect(current(page)).toHaveText("Skills");
  await dragLeaf(page, -w * 3); await expect(current(page)).toHaveText("Chat");
  /* a drag that starts on another tab is not a drag of the leaf */
  const other = await page.locator(".tabrow button").nth(2).boundingBox();
  await page.mouse.move(other.x + 9, other.y + 9); await page.mouse.down(); await page.mouse.move(other.x + 9 - w, other.y + 9, { steps: 5 }); await page.mouse.up();
  await expect(current(page)).toHaveText("Chat");
  /* and the next tap still works */
  await page.locator(".tabrow").getByRole("button", { name: "Skills" }).click();
  await expect(current(page)).toHaveText("Skills");
  await page.goBack();
  await expect(current(page)).toHaveText("Chat");
});

test("the leaf follows the finger, and marks the tab it would settle on", async ({ page }) => {
  await phone(page, "bar2");
  const leaf = page.locator(".leaf"), start = await leaf.boundingBox(), y = start.y + 20;
  await page.mouse.move(start.x + 30, y); await page.mouse.down(); await page.mouse.move(start.x + 30 + 50, y, { steps: 5 });
  expect(Math.abs((await leaf.boundingBox()).x - start.x - 50)).toBeLessThan(2);
  await expect(page.locator(".tabrow .on")).toHaveText("Projects");
  await page.mouse.move(start.x + 30, y, { steps: 5 }); await page.mouse.up();
  await expect(current(page)).toHaveText("Chat");
});

test("phone pages: projects, notes and settings", async ({ page }) => {
  await phone(page, "bar3");
  await page.locator(".tabrow").getByRole("button", { name: "Projects" }).click();
  await page.locator(".page").getByRole("button", { name: "New project" }).click();
  await page.getByLabel("Project name").fill("Science");
  await page.getByRole("button", { name: "Create", exact: true }).click();
  await expect(current(page)).toHaveText("Chat");
  await expect(page.locator(".inwhich")).toContainText("Science");
  await ask(page, "what is light");
  await page.locator(".mine .acts").getByRole("button", { name: "Remember this" }).click({ force: true });
  await expect(current(page)).toHaveText("Memory");
  await expect(page.getByLabel("Add a note")).toHaveValue("what is light");
  await page.locator(".tabrow").getByRole("button", { name: "Projects" }).click();
  await page.locator(".projectcard").getByRole("button", { name: "what is light" }).click();
  await expect(page.locator(".mine")).toContainText("what is light");
  await page.locator(".tabme").click();
  await expect(page.locator(".page")).toContainText("Signed in as Ravi");
  const dark = page.getByRole("switch", { name: "Dark theme" }), was = await dark.getAttribute("aria-checked");
  await dark.click();
  await expect(dark).not.toHaveAttribute("aria-checked", was);
  await page.reload();
  await expect(page.locator(".tabme")).toHaveAttribute("aria-current", "page");
});

test("the bar for a guest opens the sign-in; under-18s have no bar", async ({ page }) => {
  await phone(page, "");
  await dragLeaf(page, 70);
  await expect(page.locator(".modal")).toContainText("Sign in");
  await page.keyboard.press("Escape");
  await expect(current(page)).toHaveText("Chat");
  await page.evaluate(() => localStorage.setItem("thozhan-age", "minor"));
  await page.reload();
  await expect(box(page)).toBeVisible();
  await expect(page.locator(".tabbar")).toHaveCount(0);
});

test("in Tamil on the smallest phones nothing is wider than the screen or cut off", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("eaas-lang", "ta"));
  await phone(page, "bar4", 600);
  for (const n of [0, 1, 2, 3]) {
    await page.locator(".tabrow button").nth(n).click();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll(".page,.tabbar")].every(e => e.scrollWidth <= e.clientWidth + 1))).toBe(true);
    const bar = await page.locator(".tabbar").boundingBox();
    expect(bar.y + bar.height).toBeLessThanOrEqual(601);
    expect(await page.locator(".tabbar button > span:last-child").evaluateAll(all => all.every(e => e.scrollWidth <= e.clientWidth + 1))).toBe(true);
  }
  await page.locator(".tabrow button").first().click();
  expect(await box(page).evaluate(b => getComputedStyle(b).backgroundColor)).toBe("rgba(0, 0, 0, 0)");
  expect((await page.locator(".cbox").boundingBox()).height).toBeLessThan(64);
});

test("on a computer the bar is there too, beside the sidebar: click, drag, Back", async ({ page }) => {
  await signedIn(page, "desk1");
  await page.goto("/");
  await expect(page.locator(".side")).toBeVisible();
  const bar = await page.locator(".tabbar").boundingBox(), main = await page.locator(".main").boundingBox();
  expect(bar.x).toBeGreaterThanOrEqual(main.x);
  expect(bar.y + bar.height).toBeLessThanOrEqual(720);
  expect(bar.height).toBeLessThan(80);
  const w = (await page.locator(".tabrow button").first().boundingBox()).width;
  await dragLeaf(page, w); await expect(current(page)).toHaveText("Projects");
  await dragLeaf(page, w * 2); await expect(current(page)).toHaveText("Skills");
  await tab(page, "Memory"); await expect(page.locator(".page")).toContainText("Amen reads these notes");
  await page.locator(".who").click(); await expect(page.locator(".page")).toContainText("Signed in as Ravi");
  await expect(page.locator(".tabme")).toHaveAttribute("aria-current", "page");
  await page.goBack(); await expect(current(page)).toHaveText("Memory");
  await tab(page, "Chat"); await expect(box(page)).toBeVisible();
  /* a shorter window is not a keyboard: the bar stays */
  await box(page).focus();
  await page.setViewportSize({ width: 1280, height: 480 });
  await expect(page.locator(".tabbar")).toBeVisible();
});

for (const lang of ["en", "ta"]) test("the bar's names are never cut off, at any width: " + lang, async ({ page }) => {
  await page.addInitScript(l => localStorage.setItem("eaas-lang", l), lang);
  await signedIn(page, "desk2" + lang);
  await page.goto("/");
  for (const width of [360, 600, 700, 861, 900, 960, 1024, 1280, 1920]) {
    await page.setViewportSize({ width, height: 720 });
    await expect(page.locator(".tabbar")).toBeVisible();
    const cut = await page.locator(".tabbar button > span:last-child").evaluateAll(all => all.filter(e => e.scrollWidth > e.clientWidth + 1).map(e => e.textContent));
    expect(cut, String(width)).toEqual([]);
    expect(await page.evaluate(() => document.querySelector(".main").scrollWidth <= document.querySelector(".main").clientWidth), String(width)).toBe(true);
  }
});
