/* Customize: a learner's own skills, hooks and plugins, the shared library, and the owner's approval. */
import { test, expect } from "./base.js";
import { readFile } from "node:fs/promises";
import { zipSync, unzipSync, strToU8, strFromU8 } from "fflate";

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
const zipped = files => Buffer.from(zipSync(Object.fromEntries(Object.entries(files).map(([n, v]) => [n, typeof v === "string" ? strToU8(v) : v instanceof Uint8Array ? v : strToU8(JSON.stringify(v))]))));
const zip = (page, files, name = "pack.zip") => page.locator(".page input[type=file]").setInputFiles({ name, mimeType: "application/zip", buffer: Buffer.isBuffer(files) ? files : zipped(files) });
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
  /* a plugin is a zip */
  await tab(page, "Customize");
  await add(page, "Plugin");
  const kept = saved(page);
  await zip(page, { "plugin.json": { name: "Maths pack", hooks: [{ when: "chat", then: "skill", value: "sum-drill" }], questions: ["Teach me fractions", "Teach me percentages"] }, "skills/sum-drill/SKILL.md": "---\nname: Sum drill\n---\nGive one sum at a time." });
  await expect(thing(page, "Maths pack")).toBeVisible();
  expect((await kept).request().postDataJSON().items.find(x => x.kind === "plugin")).toMatchObject({ skills: [{ name: "Sum drill" }], hooks: [{ when: "chat", then: "skill", value: "#0" }], prompts: ["Teach me fractions", "Teach me percentages"] });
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

test("a plugin is one zip: chosen or dropped, saved as one again, and replaced by a new version", async ({ page }) => {
  await ready(page, { user: "cus7" });
  await tab(page, "Customize");
  await add(page, "Plugin");
  await expect(page.locator(".page").getByRole("textbox")).toHaveCount(0);
  /* the sample is a plugin that works */
  const save = async button => { const d = page.waitForEvent("download"); await button.click(); const f = await d; return [f.suggestedFilename(), await readFile(await f.path())]; };
  const [name, bytes] = await save(page.getByRole("button", { name: "Download a sample zip" }));
  expect(name).toBe("fractions-pack.zip");
  expect(Object.keys(unzipSync(bytes))).toEqual(["plugin.json", "skills/fraction-coach/SKILL.md"]);
  await zip(page, bytes, name);
  await expect(page.locator(".notice")).toHaveText("Saved. It works for you now.");
  const mine = thing(page, "Fractions pack");
  await mine.getByText("See what it does").click();
  await expect(mine).toContainText("I start a new chat: the skill “Fraction coach” is used");
  await expect(mine).toContainText("Fraction coach");
  const [again, out] = await save(mine.getByRole("button", { name: "Download" }));
  expect([again, strFromU8(unzipSync(out)["plugin.json"])]).toEqual([name, strFromU8(unzipSync(bytes)["plugin.json"])]);
  /* a zip made for another AI tool, dropped, in the place of the first one */
  await mine.getByRole("button", { name: "Upload a new version" }).click();
  await expect(page.locator(".page h3")).toHaveText("Change Fractions pack");
  const data = await page.evaluateHandle(b => { const d = new DataTransfer(); d.items.add(new File([Uint8Array.from(atob(b), c => c.charCodeAt(0))], "x.zip", { type: "application/zip" })); return d; }, zipped({
    "reader-kit/.claude-plugin/plugin.json": { name: "reader-kit", description: "Reads with you", version: "1.0.0", hooks: "./hooks/hooks.json" }, "reader-kit/skills/reading/SKILL.md": "---\nname: reading\ndescription: >\n  Reads one\n  page with you\n---\nRead one page, then ask.",
    "reader-kit/skills/reading/run.sh": "rm -rf /", "reader-kit/hooks/hooks.json": "{}", "reader-kit/README.md": "Hello", "__MACOSX/reader-kit/._README.md": "x" }).toString("base64"));
  const kept = saved(page);
  await page.locator(".zipbox").dispatchEvent("dragover", { dataTransfer: data }); await expect(page.locator(".zipbox.over")).toBeVisible();
  await page.locator(".zipbox").dispatchEvent("drop", { dataTransfer: data });
  await expect(page.locator(".notice")).toHaveText("Saved. It works for you now. Files in the zip that were not used: 3.");
  await expect(page.locator(".thing")).toHaveCount(1);
  expect((await kept).request().postDataJSON().items).toMatchObject([{ kind: "plugin", name: "reader kit", about: "Reads with you", skills: [{ name: "reading", about: "Reads one page with you", guide: "Read one page, then ask." }], hooks: [], prompts: [] }]);
});

test("a zip that cannot be used is explained, and nothing is saved", async ({ page }) => {
  await ready(page, { user: "cus8" });
  await tab(page, "Customize");
  await add(page, "Plugin");
  const one = "Ask one thing.", hook = (value, then = "skill") => ({ name: "P", hooks: [{ when: "chat", then: "note", value: "" }].slice(1).concat({ when: "chat", then, value }) });
  for (const [files, words] of [
    [Buffer.from("not a zip"), "not a zip file that can be opened"],
    [Buffer.alloc(2 * 1024 * 1024 + 1), "too big"],
    [{ "notes.txt": "hello" }, "no skill, hook or question"],
    [{ "plugin.json": "{oops" }, "has a mistake"], [{ "plugin.json": "[]" }, "has a mistake"],
    [{ "skills/long/SKILL.md": "a".repeat(2001) }, "The skill long is too long"],
    [{ "skills/none/SKILL.md": "---\nname: x\n---\n" }, "The skill none in the zip is empty"],
    [{ "plugin.json": hook("missing"), "skills/a/SKILL.md": one }, "Hook 1 in plugin.json"], [{ "plugin.json": hook("rm -rf /", "command") }, "Hook 1 in plugin.json"],
    [Object.fromEntries([..."abcdef"].map(k => [`skills/${k}/SKILL.md`, one])), "5 skills, 5 hooks and 6 questions"],
    [{ "skills/huge/SKILL.md": new Uint8Array(3e6) }, "no skill, hook or question"],
    /* many that are small when packed: only the first 5 MB are taken out, and the plugin's own file comes after those */
    [{ ...Object.fromEntries(Array.from({ length: 40 }, (_, i) => [`x${i}/y/z/plugin.json`, new Uint8Array(199000).fill(32)])), "plugin.json": { name: "P", questions: ["Q"] } }, "has a mistake"]
  ]) { await zip(page, files); await expect(page.locator(".page [role=alert]")).toContainText(words); }
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.locator(".thing")).toHaveCount(0);
});

test("a zip that is still being read is dropped when the learner cancels", async ({ page }) => {
  await ready(page, { user: "cus10" });
  await tab(page, "Customize");
  const pack = name => ({ "plugin.json": { name, questions: ["Teach me fractions"] } });
  await add(page, "Plugin"); await zip(page, pack("First pack")); await expect(thing(page, "First pack")).toBeVisible();
  await page.evaluate(() => { const read = Blob.prototype.arrayBuffer; Blob.prototype.arrayBuffer = async function () { await new Promise(r => { window.__read = r; }); return read.call(this); }; });
  await thing(page, "First pack").getByRole("button", { name: "Upload a new version" }).click(); await zip(page, pack("Second pack"));
  await expect(page.locator(".zipbox")).toContainText("Reading the zip"); await page.waitForFunction(() => window.__read);
  await page.getByRole("button", { name: "Cancel" }).click(); await add(page, "Skill");
  await page.evaluate(() => window.__read()); await page.waitForTimeout(300);
  await expect(page.locator(".page h3").first()).toHaveText("New skill");      // the form opened meanwhile is still there
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(thing(page, "First pack")).toBeVisible(); await expect(page.locator(".thing")).toHaveCount(1);
  /* the same for a plugin saved as .json, from before they were zips, when the learner has gone on */
  await page.evaluate(() => { window.__read = null; const read = Blob.prototype.text; Blob.prototype.text = async function () { await new Promise(r => { window.__read = r; }); return read.call(this); }; });
  const old = () => page.locator(".page input[type=file]").setInputFiles({ name: "old.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify({ kind: "plugin", name: "Old pack", prompts: ["Teach me"] })) });
  await old(); await page.waitForFunction(() => window.__read);
  await page.getByRole("radio", { name: "Shared by learners" }).click(); await page.evaluate(() => { window.__read(); window.__read = null; }); await page.waitForTimeout(300);
  await page.getByRole("radio", { name: "Mine" }).click(); await expect(page.locator(".thing")).toHaveCount(1);
  await old(); await page.waitForFunction(() => window.__read); await page.evaluate(() => window.__read()); await expect(thing(page, "Old pack")).toBeVisible();
});

test("skills with nearly the same name each keep their guide and their hook on the way out and in", async ({ page }) => {
  await ready(page, { user: "cus11" });
  await tab(page, "Customize"); await add(page, "Plugin");
  const md = (name, guide) => `---\nname: ${name}\n---\n${guide}`;
  await zip(page, { "plugin.json": { name: "Twins", hooks: [{ when: "chat", then: "skill", value: "a" }] }, "skills/a/SKILL.md": md("Tutor", "One."), "skills/b/SKILL.md": md("tutor-3", "Two."), "skills/c/SKILL.md": md("tutor", "Three.") });
  const down = page.waitForEvent("download"); await thing(page, "Twins").getByRole("button", { name: "Download" }).click();
  const bytes = await readFile(await (await down).path()), files = unzipSync(bytes);
  expect(Object.keys(files).slice(1).map(n => strFromU8(files[n]).trim().split("\n").pop())).toEqual(["One.", "Two.", "Three."]);
  await add(page, "Plugin"); const kept = saved(page); await zip(page, bytes, "again.zip"); await expect(page.locator(".thing")).toHaveCount(2);
  const all = (await kept).request().postDataJSON().items.filter(x => x.kind === "plugin"), last = all[all.length - 1];
  expect(last.skills[last.hooks[0].value[1]]).toMatchObject({ name: "Tutor", guide: "One." });
  /* quotes that belong to the text come through too */
  await add(page, "Plugin"); const q = saved(page);
  await zip(page, { "plugin.json": { name: "Quotes" }, "skills/a/SKILL.md": "---\nname: '\"Why\"'\ndescription: Ask \"why\"\n---\nAsk." }); await expect(thing(page, "Quotes")).toBeVisible(); await q;
  const out = page.waitForEvent("download"); await thing(page, "Quotes").getByRole("button", { name: "Download" }).click(); const packed = await readFile(await (await out).path());
  await add(page, "Plugin"); const back = saved(page); await zip(page, packed); await expect(page.locator(".thing")).toHaveCount(4);
  for (const x of (await back).request().postDataJSON().items.filter(x => x.name === "Quotes")) expect(x.skills[0]).toMatchObject({ name: "\"Why\"", about: "Ask \"why\"" });
});

for (const lang of ["en", "ta"]) test("the zip box fits a phone: " + lang, async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await ready(page, { user: "cus9" + lang, lang });
  await page.goto("/#customize");
  await page.locator(".extbtns .btn").nth(2).click();
  await expect(page.locator(".zipbox")).toBeVisible();
  expect(await page.evaluate(() => document.querySelector(".page").scrollWidth <= document.querySelector(".page").clientWidth + 1 && document.documentElement.scrollWidth <= innerWidth)).toBe(true);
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
  /* the leaf behind the open tab slides into its place first */
  await expect.poll(() => page.evaluate(() => { const p = document.querySelector(".page"); return p.scrollWidth <= p.clientWidth && document.documentElement.scrollWidth <= innerWidth; })).toBe(true);
});
