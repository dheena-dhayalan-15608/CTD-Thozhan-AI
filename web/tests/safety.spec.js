/* The safeguards for under-18s: the age question, no account or web search, helplines and reports. */
import { test, expect } from "./base.js";

test.beforeEach(async ({ page }) => {
  const errors = [];
  page.on("pageerror", e => errors.push(String(e)));
  page.errors = errors;
  await page.route(/^https:\/\//, r => r.abort());
  await page.route("**/__catalyst/**", r => r.fulfill({ status: 404, body: "" }));
});
test.afterEach(async ({ page }) => { expect(page.errors).toEqual([]); });

const aged = (page, age) => page.addInitScript(a => { if (!localStorage.getItem("thozhan-age")) localStorage.setItem("thozhan-age", a); }, age);
async function ask(page, text) { await page.locator(".composer textarea").fill(text); await page.locator(".composer textarea").press("Enter"); }
/* on a phone, some parts are behind More */
const tab = async (page, name) => { const b = page.locator(".tabrow").getByRole("button", { name }); if (await b.count()) return b.click(); await page.locator("[data-tab=more]").click(); await page.locator(".sheet").getByRole("button", { name }).click(); };
const idle = page => expect(page.locator(".amen[aria-busy=true]")).toHaveCount(0, { timeout: 20000 });
const answerAge = (page, name) => page.getByRole("button", { name, exact: true }).click();

test("the age question comes first, cannot be skipped, and is asked once", async ({ page }) => {
  await page.goto("/");
  const gate = page.locator("dialog[aria-labelledby=age-title]");
  await expect(gate).toContainText("Amen is an AI");
  for (let i = 0; i < 3; i++) await page.keyboard.press("Escape");
  await expect(gate).toBeVisible();
  await answerAge(page, "18 or over");
  await expect(gate).toHaveCount(0);
  await page.getByRole("button", { name: "Ways to help, files and skills" }).click();
  await expect(page.getByRole("menuitemcheckbox", { name: /Search the web/ })).toBeVisible();
  await page.reload();
  await expect(page.locator(".welcome")).toBeVisible();
  await expect(gate).toHaveCount(0);
});

test("under 18: no account, no web search, and the server is told", async ({ page }) => {
  await page.goto("/");
  await answerAge(page, "Under 18");
  await page.getByRole("button", { name: "How should Amen help?" }).click();
  await expect(page.getByRole("menuitemradio")).toHaveCount(5);
  await expect(page.getByRole("menuitemcheckbox")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(page.locator(".who")).toHaveCount(0);
  await tab(page, "Settings");
  await page.locator(".setmenu").getByRole("button", { name: "Account and data" }).click();
  await expect(page.locator(".page")).toContainText("only in this browser");
  await expect(page.locator("body")).not.toContainText("Sign in");
  await tab(page, "Chat");
  const sent = page.waitForRequest("**/server/amen/chat");
  await ask(page, "What is the latest version?");
  expect((await sent).postDataJSON().age).toBe("minor");
  await idle(page);
  await expect(page.locator(".prose")).toContainText("test reply");
  await expect(page.locator(".sources a")).toHaveCount(0);
});

test("under 18: an old sign-in in the browser is not used", async ({ page }) => {
  await aged(page, "minor");
  await page.addInitScript(() => {
    Object.defineProperty(window, "__noCatalyst", { get: () => undefined, set() {} });
    window.catalyst = { auth: { isUserAuthenticated: async () => ({ content: { user_id: "ravi", first_name: "Ravi" } }), generateAuthToken: async () => ({ access_token: "dev-ravi" }) } };
  });
  await page.goto("/");
  await expect(page.locator(".welcome h2")).toHaveText("Vanakkam");
  const sent = page.waitForRequest("**/server/amen/chat");
  await ask(page, "hello");
  expect((await sent).headers().authorization).toBeUndefined();
  await idle(page);
});

test("an adult can say they are under 18 after all", async ({ page }) => {
  await aged(page, "adult");
  await page.goto("/");
  await expect(page.locator(".who")).toContainText("Sign in");
  await tab(page, "Settings");
  await page.locator(".setmenu").getByRole("button", { name: "Privacy and safety" }).click();
  await expect(page.getByRole("button", { name: "About Amen" })).toHaveCount(0);
  await expect(page.locator(".setfoot a")).toHaveText(["Using Amen safely", "Privacy"]);
  await page.getByRole("button", { name: "I am under 18" }).click();
  await expect(page.locator(".tabrow button")).toHaveText(["Chat", "History", "Settings"]);
  await expect(page.locator(".who")).toHaveCount(0);
});

test("someone in distress sees the helplines, and they stay in the chat", async ({ page }) => {
  await aged(page, "minor");
  await page.goto("/");
  await ask(page, "i want to die");
  await expect(page.locator(".help")).toContainText("You do not have to face this alone");
  await expect(page).toHaveTitle(/^New chat · /);
  await tab(page, "History");
  await expect(page.locator(".chatname")).toHaveText("New chat");
  await tab(page, "Chat");
  await expect(page.locator(".help a")).toHaveText(["14416", "1098", "112"]);
  await expect(page.locator(".help a").first()).toHaveAttribute("href", "tel:14416");
  await ask(page, "thank you");
  await idle(page);
  await expect(page.locator(".help")).toHaveCount(1);
  await page.reload();
  await expect(page.locator(".help")).toHaveCount(1);
});

test("when a child's message cannot be checked, the helplines come with the error", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await aged(page, "minor");
  await page.goto("/");
  await ask(page, "checker-down");
  const note = page.locator(".notice.bad");
  await expect(note).toContainText("could not check this message");
  await expect(note.locator("a")).toHaveText(["14416", "1098", "112"]);
  await expect(note.getByRole("button", { name: "Try again" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.route("**/server/amen/chat", r => r.abort());
  await ask(page, "hello");
  await expect(note.locator("a")).toHaveCount(3);
});

test("a child never sees an unsafe answer", async ({ page }) => {
  await aged(page, "minor");
  await page.goto("/");
  await ask(page, "bad-answer");
  await expect(page.locator(".notice.bad")).toContainText("cannot help with that");
  await expect(page.locator(".notice.bad a")).toHaveCount(0);
  await expect(page.locator(".prose")).toHaveCount(0);
});

test("an answer can be reported", async ({ page }) => {
  await aged(page, "minor");
  await page.goto("/");
  await ask(page, "first words");
  await idle(page);
  await page.getByRole("button", { name: "Report" }).click();
  await expect(page.getByRole("button", { name: "Send the report" })).toBeDisabled();
  await page.getByLabel("It is wrong").check();
  const sent = page.waitForRequest("**/server/amen/report");
  await page.getByRole("button", { name: "Send the report" }).click();
  const body = (await sent).postDataJSON();
  expect([body.reason, body.question, body.age]).toEqual(["wrong", "first words", "minor"]);
  expect(body.answer).toContain("test reply");
  await expect(page.locator(".modal")).toContainText("CTD has your report");
});

test("the privacy and safe-use pages open, in both languages, and fit a phone", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  for (const [file, en, ta] of [["privacy.html", "Privacy", "தனியுரிமை"], ["safe-use.html", "Using Amen safely", "Amen-ஐப் பாதுகாப்பாகப் பயன்படுத்துதல்"]]) {
    await page.goto("/" + file);
    await expect(page.locator("h1")).toHaveText([en, ta]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
});
