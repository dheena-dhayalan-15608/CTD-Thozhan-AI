/* Customize: a learner's own skills, hooks and plugins, the shared library, and the owner's approval. */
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
const thing = (page, name) => page.locator(".thing").filter({ hasText: name }), save = page => page.locator(".page form .btn:not(.quiet)").click(), add = (page, kind) => page.locator(".page").getByRole("button", { name: kind, exact: true }).click();
const saved = page => page.waitForResponse(r => r.url().endsWith("/custom") && r.request().method() === "PUT" && r.ok());
async function skill(page, name, guide) { await add(page, "Skill"); await page.getByLabel("Name", { exact: true }).fill(name); await page.getByLabel(/^Guide for Amen/).fill(guide); await save(page); await expect(thing(page, name)).toBeVisible(); }
const sent = async (page, words) => { const r = page.waitForRequest(q => q.url().endsWith("/chat") && q.method() === "POST"); await box(page).fill(words); await box(page).press("Enter"); const body = (await r).postDataJSON(); await expect(page.locator(".amen .acts").last()).toBeVisible({ timeout: 20000 }); return body; };
const other = async (browser, user, more) => { const p = await (await browser.newContext()).newPage(); await ready(p, { user, ...more }); return p; };

test("a skill, a hook and a plugin of the learner's own work at once and stay in the account", async ({ page, browser }) => {
  await ready(page, { user: "cus1" });
  await tab(page, "Customize");
  await expect(page.getByRole("radio", { name: /To approve/ })).toHaveCount(0);
  await add(page, "Skill");
  await save(page);
  await expect(page.locator(".page [role=alert]")).toHaveText("Give it a name.");
  await page.locator(".page form .quiet.btn").click();
  await skill(page, "Sum drill", "Give one sum at a time.");
  /* in the + menu, and with / */
  await tab(page, "Chat");
  await page.getByRole("button", { name: "Ways to help, files and skills" }).click();
  await page.getByRole("menuitemradio", { name: /Sum drill/ }).click();
  await expect(page.locator(".skillchip")).toContainText("Sum drill");
  expect((await sent(page, "start")).skill).toMatch(/^my-[a-z0-9]{8}$/);
  /* a hook that uses it in every new chat, and never sends anything */
  await tab(page, "Customize");
  await add(page, "Hook");
  await page.getByLabel("Name", { exact: true }).fill("Always drill");
  await page.getByLabel("Do this").selectOption("skill");
  await page.getByLabel(/^Skill/).selectOption({ label: "Sum drill" });
  await save(page);
  await thing(page, "Always drill").getByText("See what it does").click();
  await expect(thing(page, "Always drill")).toContainText("I start a new chat: the skill “Sum drill” is used");
  await page.getByRole("button", { name: "New chat" }).first().click();
  await expect(page.locator(".skillchip")).toContainText("Sum drill");
  await expect(page.locator(".msg")).toHaveCount(0);
  /* a hook that needs a skill of the learner's goes in a plugin with it */
  await tab(page, "Customize");
  await add(page, "Plugin");
  await page.getByLabel("Name", { exact: true }).fill("Maths pack");
  await page.getByRole("checkbox", { name: /Always drill/ }).check();
  await save(page);
  await expect(page.locator(".page [role=alert]")).toContainText("Put both in one plugin");
  await page.getByRole("checkbox", { name: /Sum drill/ }).check();
  await page.getByLabel(/^Questions to start with/).fill("Teach me fractions\nTeach me percentages");
  const kept = saved(page);
  await save(page);
  await expect(thing(page, "Maths pack")).toBeVisible();
  expect((await kept).request().postDataJSON().items.find(x => x.kind === "plugin")).toMatchObject({ hooks: [{ when: "chat", then: "skill", value: "#0" }], prompts: ["Teach me fractions", "Teach me percentages"] });
  /* turned off, it is out of the way */
  await page.getByRole("switch", { name: "Use Always drill" }).click();
  await page.getByRole("switch", { name: "Use Maths pack" }).click();
  const off = saved(page);
  await page.getByRole("button", { name: "New chat" }).first().click();
  await expect(page.locator(".skillchip")).toHaveCount(0);
  await off;
  /* on another device */
  const two = await other(browser, "cus1");
  await tab(two, "Customize");
  await expect(two.locator(".thing")).toHaveCount(3);
  await expect(two.getByRole("switch", { name: "Use Maths pack" })).toHaveAttribute("aria-checked", "false");
  await two.context().close();
});

test("hooks keep an answer in Notes, and offer the next step after a session", async ({ page }) => {
  await ready(page, { user: "cus2" });
  await tab(page, "Customize");
  await add(page, "Hook");
  await page.getByLabel("Name", { exact: true }).fill("Keeper");
  await page.getByLabel(/^When/).selectOption("answer");
  await page.getByLabel("Do this").selectOption("note");
  await save(page);
  await add(page, "Hook");
  await page.getByLabel("Name", { exact: true }).fill("Test me");
  await page.getByLabel(/^When/).selectOption("done");
  await page.getByLabel(/^Question/).fill("Ask me 3 questions on {topic}.");
  await save(page);
  await tab(page, "Chat");
  await sent(page, "what is a loop");
  await expect(page.locator(".banner.due")).toContainText("“Keeper” saved the answer");
  await tab(page, "Notes");
  await expect(page.locator(".notelist button")).toContainText(["what is a loop"]);
  await tab(page, "Scheduler");
  await page.locator(".newplan").click();
  await page.locator(".planform input").first().fill("Java loops");
  await page.locator(".planform .btn:not(.quiet)").click();
  await page.getByRole("checkbox", { name: "Done: Java loops" }).check();
  await page.locator(".banner.due").getByRole("button", { name: "Start" }).click();
  await expect(box(page)).toHaveValue("Ask me 3 questions on Java loops.");
  await expect(page.locator(".msg")).toHaveCount(0);
});

test("what is shared is seen by others after the owner approves it", async ({ page, browser }) => {
  await ready(page, { user: "cus3" });
  await tab(page, "Customize");
  await skill(page, "Exam coach", "Ask what the exam is first.");
  await thing(page, "Exam coach").getByRole("button", { name: "Share with everyone" }).click();
  await expect(thing(page, "Exam coach")).toContainText("Leave out personal details");
  await thing(page, "Exam coach").locator(".btn:not(.quiet)").click();
  await expect(thing(page, "Exam coach")).toContainText("Waiting for CTD");
  const two = await other(browser, "cus4");
  await tab(two, "Customize");
  await two.getByRole("radio", { name: "Shared by learners" }).click();
  await expect(two.locator(".thing").filter({ hasText: "Exam coach" })).toHaveCount(0);
  /* the owner sees a number in the bar, reads it and approves it */
  const boss = await other(browser, "owner");
  await expect(boss.locator("[data-tab=customize] .count")).toContainText("1 to approve");
  await tab(boss, "Customize");
  await boss.getByRole("radio", { name: /To approve/ }).click();
  await expect(thing(boss, "Exam coach").locator(".guide")).toHaveText("Ask what the exam is first.");
  await expect(boss.locator(".page")).not.toContainText("cus3");
  await thing(boss, "Exam coach").getByRole("button", { name: "Approve for everyone" }).click();
  await expect(boss.locator(".page")).toContainText("Everyone can use it now");
  await expect(boss.locator("[data-tab=customize] .count")).toHaveCount(0);
  await two.reload();
  await two.getByRole("radio", { name: "Shared by learners" }).click();
  await thing(two, "Exam coach").getByRole("button", { name: "Use it" }).click();
  await tab(two, "Chat");
  await box(two).fill("/exam-c");
  await box(two).press("Enter");
  await expect(two.locator(".skillchip")).toContainText("Exam coach");
  expect((await sent(two, "start")).skill).toMatch(/^lib-/);
  await page.reload();
  await expect(thing(page, "Exam coach")).toContainText("Shared with everyone.");
  /* taken out by the owner, it is gone for everyone */
  await boss.getByRole("radio", { name: "Shared by learners" }).click();
  await thing(boss, "Exam coach").getByRole("button", { name: "Take out for everyone" }).click();
  await thing(boss, "Exam coach").getByRole("button", { name: "Delete" }).click();
  await expect(boss.locator(".page")).toContainText("Nothing here yet");
  await two.goto("/#customize"); await two.reload();
  await expect(two.locator(".thing")).toHaveCount(0);
  await two.context().close(); await boss.context().close();
});

test("a server is suggested, checked by the owner, then asked by a learner who chose it", async ({ page, browser }) => {
  await ready(page, { user: "cus5" });
  await tab(page, "Customize");
  await add(page, "Suggest an MCP server");
  await page.getByLabel("Name", { exact: true }).fill("Docs finder");
  await page.getByLabel(/^Address of the server/).fill("https://docs.example.dev/mcp");
  await save(page);
  await expect(page.locator(".page")).toContainText("CTD will check the server");
  await expect(page.locator(".page")).toContainText("A server you suggested is waiting");
  const boss = await other(browser, "owner");
  await tab(boss, "Customize");
  await boss.getByRole("radio", { name: /To approve/ }).click();
  await expect(thing(boss, "Docs finder")).toContainText("https://docs.example.dev/mcp");
  await expect(thing(boss, "Docs finder").getByRole("button", { name: "Approve for everyone" })).toBeDisabled();
  await thing(boss, "Docs finder").getByRole("button", { name: "Connect and see its tools" }).click();
  await expect(boss.getByRole("checkbox", { name: /search_docs/ })).toBeChecked();
  await expect(boss.getByRole("checkbox", { name: /delete_page/ })).toBeDisabled();
  await expect(boss.getByRole("checkbox", { name: /read_page/ })).not.toBeChecked();
  await thing(boss, "Docs finder").getByRole("button", { name: "Approve for everyone" }).click();
  await expect(boss.locator(".page")).toContainText("Everyone can use it now");
  await boss.context().close();
  await page.reload();
  await page.getByRole("radio", { name: "Shared by learners" }).click();
  await expect(thing(page, "Docs finder")).toContainText("Words from your question go to this service");
  await thing(page, "Docs finder").getByRole("button", { name: "Use it" }).click();
  await tab(page, "Chat");
  await page.getByRole("button", { name: "Ways to help, files and skills" }).click();
  await page.getByRole("menuitemcheckbox", { name: /Docs finder/ }).click();
  await expect(page.locator(".filechip")).toContainText("Docs finder");
  expect((await sent(page, "explain loops")).server).toMatch(/^lib-/);
  await expect(page.locator(".msg.amen")).toContainText("Looked up in Docs finder");
});

test("a skill comes in as a file and goes out as one", async ({ page }) => {
  await ready(page, { user: "cus6" });
  await tab(page, "Customize");
  const up = (name, text) => page.locator(".page input[type=file]").setInputFiles({ name, mimeType: "text/plain", buffer: Buffer.from(text) });
  await up("bad.json", "{oops");
  await expect(page.locator(".page [role=alert]")).toContainText("cannot be used");
  await up("reading-coach.md", "---\nname: Reading coach\ndescription: Reads with you\n---\nRead one paragraph, then ask.");
  await expect(page.getByLabel("Name", { exact: true })).toHaveValue("Reading coach");
  await expect(page.getByLabel(/^Guide for Amen/)).toHaveValue("Read one paragraph, then ask.");
  await save(page);
  const down = page.waitForEvent("download");
  await thing(page, "Reading coach").getByRole("button", { name: "Download" }).click();
  const file = await down;
  expect(file.suggestedFilename()).toBe("reading-coach.json");
  const text = await (await import("node:fs/promises")).readFile(await file.path(), "utf8");
  expect(JSON.parse(text)).toMatchObject({ kind: "skill", name: "Reading coach", about: "Reads with you" });
  await thing(page, "Reading coach").getByRole("button", { name: "Delete" }).click();
  await thing(page, "Reading coach").locator(".btn.danger").click();
  await expect(page.locator(".thing")).toHaveCount(0);
  await up("x.json", text);
  await save(page);
  await expect(thing(page, "Reading coach")).toBeVisible();
});

test("Customize is for signed-in adults, and an older Amen has none", async ({ page, browser }) => {
  await ready(page);
  await tab(page, "Customize");
  await expect(page.locator(".modal")).toBeVisible();
  const young = await other(browser, "cus7", { age: "minor" });
  await expect(young.locator(".tabrow button")).toHaveText(["Chat", "History", "Settings"]);
  await young.context().close();
  const old = await (await browser.newContext()).newPage();
  await old.route("**/server/amen/health", async r => { const d = await (await r.fetch()).json(); delete d.can.custom; await r.fulfill({ json: d }); });
  await ready(old, { user: "cus8" });
  await expect(old.locator(".tabrow button")).toHaveText(["Chat", "History", "Projects", "Notes", "Scheduler", "Progress", "Extensions", "HelpDesk", "Settings"]);
  await old.context().close();
});

test("Customize on a phone in Tamil fits the screen", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await ready(page, { user: "cus9", lang: "ta" });
  await page.goto("/#customize");
  await page.locator(".page").getByRole("button", { name: "தூண்டி", exact: true }).click();
  await expect(page.locator(".page form")).toBeVisible();
  expect(await page.evaluate(() => { const p = document.querySelector(".page"); return p.scrollWidth <= p.clientWidth && document.documentElement.scrollWidth <= innerWidth; })).toBe(true);
});
