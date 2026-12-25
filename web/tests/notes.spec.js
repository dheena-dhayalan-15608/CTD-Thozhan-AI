/* The learner's own notes, the "/" shortcuts, and the drawings on the bar. */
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
const items = page => page.locator(".slash li"), marked = page => page.locator('.slash [aria-selected="true"] b');
async function ask(page, text) { await box(page).fill(text); await box(page).press("Enter"); await expect(page.locator(".amen .acts").last()).toBeVisible({ timeout: 20000 }); }
const saved = page => page.waitForResponse(r => r.url().endsWith("/notes") && r.request().method() === "PUT" && r.ok());

test("a note is written, found on another device, changed and deleted", async ({ page, browser }) => {
  await ready(page, { user: "book1" });
  await tab(page, "Notes");
  await expect(page.locator(".page")).toContainText("No notes yet");
  await page.getByRole("button", { name: "New note" }).click();
  await page.getByLabel("Title").fill("Loops");
  await page.getByLabel("Note", { exact: true }).fill("A loop **repeats**.\n\n```python\nfor i in range(3):\n    print(i)\n```");
  const sent = saved(page);
  await page.locator(".notewrite .btn").click();
  await sent;
  await expect(page.locator(".noteread strong")).toHaveText("repeats");
  await expect(page.locator(".noteread .codebox")).toContainText("print(i)");
  const other = await (await browser.newContext()).newPage();
  await ready(other, { user: "book1" });
  await tab(other, "Notes");
  await other.getByRole("button", { name: /^Loops/ }).click();
  await other.getByRole("button", { name: "Edit" }).click();
  await other.getByLabel("Title").fill("Loops in Python");
  const again = saved(other);
  await other.getByRole("button", { name: "All notes" }).click();
  await again;
  await page.reload();
  await expect(page.locator(".notelist")).toContainText("Loops in Python");
  await page.getByRole("button", { name: /^Loops in Python/ }).click();
  await page.getByRole("button", { name: "Delete" }).click();
  await expect(page.locator(".noteread")).toContainText("cannot be undone");
  const gone = saved(page);
  await page.locator(".notebtns .danger").click();
  await gone;
  await page.reload();
  await expect(page.locator(".page")).toContainText("No notes yet");
});

test("an answer is saved to Notes once, with its long code, and opens from the chat", async ({ page }) => {
  await ready(page, { user: "book2" });
  await ask(page, "make a guessing game");
  await page.getByRole("button", { name: "Save to notes" }).click();
  await page.getByRole("button", { name: "In your notes" }).click();
  await expect(page.locator(".noteread h3")).toHaveText("make a guessing game");
  await expect(page.locator(".noteread .codebox")).toContainText("import random");
  await page.getByRole("button", { name: "All notes" }).click();
  await expect(page.locator(".notelist li")).toHaveCount(1);
  /* deleting every chat leaves the notes */
  await tab(page, "Settings");
  await page.locator(".setmenu").getByRole("button", { name: "Account and data" }).click();
  await expect(page.locator(".kept")).toContainText("notes 1, schedule 0, memory notes 0");
  await page.getByRole("button", { name: "Delete all my chats" }).click();
  await page.locator(".modal").getByRole("button", { name: "Delete all my chats" }).click();
  await expect(page.locator(".modal")).toHaveCount(0);
  await page.evaluate(() => localStorage.removeItem("thozhan-notes-v1:book2"));
  await page.reload();
  await tab(page, "Notes");
  await expect(page.locator(".notelist")).toContainText("make a guessing game");
});

test("an empty note is not kept, notes can be searched, and a note cannot run anything", async ({ page }) => {
  await ready(page, { user: "book3" });
  await tab(page, "Notes");
  await page.getByRole("button", { name: "New note" }).click();
  await page.getByRole("button", { name: "All notes" }).click();
  await expect(page.locator(".notelist")).toHaveCount(0);
  for (const n of ["RAM", "ROM", "CPU", "SSD", "GPU", "<img src=x onerror=window.__hacked=1>"]) {
    await page.getByRole("button", { name: "New note" }).click();
    await page.getByLabel("Title").fill(n);
    await page.getByLabel("Note", { exact: true }).fill("about " + n);
    await page.locator(".notewrite .btn").click();
    await page.getByRole("button", { name: "All notes" }).click();
  }
  await page.getByRole("searchbox").fill("about r");
  await expect(page.locator(".notelist li")).toHaveCount(2);
  await page.getByRole("searchbox").fill("onerror");
  await page.locator(".notelist button").click();
  await expect(page.locator(".noteread")).toContainText("<img");
  expect(await page.evaluate(() => window.__hacked)).toBeUndefined();
});

test("a guest is asked to sign in for Notes; under-18s are not shown it", async ({ page, browser }) => {
  await ready(page);
  await tab(page, "Notes");
  await expect(page.getByRole("dialog")).toBeVisible();
  const young = await (await browser.newContext()).newPage();
  await ready(young, { age: "minor" });
  await expect(young.locator(".tabrow button")).toHaveText(["Chat", "History", "Settings"]);
  await box(young).fill("/");
  await expect(items(young).locator("b")).toHaveText(["/answer", "/simple", "/guide", "/quiz", "/debug", "/new", "/history", "/settings", "/theme", "/language"]);
});

test("/ lists shortcuts, letters narrow them, and the keys pick one", async ({ page }) => {
  await ready(page, { user: "slash1" });
  await box(page).pressSequentially("/");
  const greeting = await page.locator(".welcome h2").boundingBox(), list = await page.locator(".slash").boundingBox();
  expect(list.y).toBeGreaterThan(greeting.y + greeting.height);
  await expect(marked(page)).toHaveText("/answer");
  await box(page).press("ArrowUp");
  await expect(marked(page)).toHaveText("/language");
  await expect(page.locator('.slash [aria-selected="true"]')).toBeInViewport({ ratio: 1 });
  await box(page).pressSequentially("qu");
  await expect(items(page)).toHaveCount(1);
  await box(page).press("Enter");
  await expect(page.locator(".modechip")).toContainText("Quiz me");
  await expect(box(page)).toHaveValue("");
  await expect(box(page)).toBeFocused();
  await expect(page.locator(".msg")).toHaveCount(0);
  /* a command and the question in one go */
  await box(page).fill("/simple what is RAM");
  await expect(page.locator(".modechip")).toContainText("Explain simply");
  await expect(box(page)).toHaveValue("what is RAM");
  await box(page).fill("/the");
  await box(page).press("Tab");
  await expect(page.locator("html")).toHaveAttribute("data-theme", /dark|light/);
  await box(page).fill("/not");
  await items(page).first().click();
  await expect(page.locator(".page h2")).toHaveText("Notes");
  await tab(page, "Chat");
  await box(page).fill("/proj");
  await box(page).press("Enter");
  await expect(page.locator(".pickproject")).toBeVisible();
});

test("text that only looks like a shortcut is sent as it is", async ({ page }) => {
  await ready(page);
  for (const text of ["/home/user is what?", "what is /quiz", "/nothing-like-this"]) {
    await box(page).fill(text);
    await expect(page.locator(".slash")).toHaveCount(0);
  }
  await box(page).fill("/quiz");
  await box(page).press("Escape");
  await expect(page.locator(".slash")).toHaveCount(0);
  await box(page).press("Enter");
  await expect(page.locator(".bubble")).toHaveText("/quiz");
});

test("shortcuts work in Tamil and by touch on a small phone, and a guest's lead to the sign-in", async ({ browser }) => {
  const page = await (await browser.newContext({ viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true })).newPage();
  await ready(page, { lang: "ta" });
  await box(page).fill("/வினா");
  await expect(items(page).locator("b")).toHaveText(["/quiz"]);
  await items(page).first().tap();
  await expect(page.locator(".modechip")).toBeVisible();
  await box(page).fill("/file");
  await items(page).first().tap();
  await expect(page.getByRole("dialog")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test("the drawings are on the bar too, and go when they are turned off", async ({ page }) => {
  await ready(page);
  const look = () => page.locator(".tabbar").evaluate(b => { const s = getComputedStyle(b, "::before"); return [s.display, s.maskImage || s.webkitMaskImage]; });
  const [shown, picture] = await look();
  expect(shown).not.toBe("none");
  expect(picture).toContain("doodles.svg");
  await page.getByRole("button", { name: "Drawings in the background" }).click();
  expect((await look())[0]).toBe("none");
});
