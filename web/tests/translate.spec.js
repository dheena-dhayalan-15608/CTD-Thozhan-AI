/* Learners' own text in Tamil, with a stand-in for the browser's translator: it puts "தமிழ்" in front of what it is given. */
import { test, expect } from "./base.js";

async function ready(page, { user = "", lang = "en", has = "downloadable", none = false, at = "/", age = "adult" } = {}) {
  await page.addInitScript(({ user, lang, has, none, age }) => {
    if (!localStorage.getItem("thozhan-age")) localStorage.setItem("thozhan-age", age);
    if (!localStorage.getItem("eaas-lang")) localStorage.setItem("eaas-lang", lang);
    delete window.Translator;
    /* not to be deleted: base.js does that for the other tests, and which script runs first is not promised */
    if (!none) Object.defineProperty(window, "Translator", { configurable: false, value: {
      availability: async () => { if (window.__hold) await new Promise(r => { window.__free = r; }); return localStorage.getItem("__has") || has; },
      create: async ({ monitor }) => {
        if ((localStorage.getItem("__has") || has) !== "available" && !navigator.userActivation.isActive) throw new DOMException("a tap is needed", "NotAllowedError");
        if (window.__fail) throw new Error("no room");
        const e = new EventTarget(); monitor(e); (window.__at = loaded => e.dispatchEvent(Object.assign(new Event("downloadprogress"), { loaded })))(.5);
        if (window.__slow) await new Promise(r => { window.__go = r; });
        localStorage.setItem("__has", "available");
        return { translate: async x => { (window.__asked ||= []).push(x); if (window.__wait) await new Promise(r => setTimeout(r, window.__wait)); return "தமிழ் " + (window.__lose ? x.replace(/\{1\}/, "") : x); } };
      }
    } });
    if (!user) return;
    Object.defineProperty(window, "__noCatalyst", { get: () => undefined, set() {} });
    window.catalyst = { auth: { isUserAuthenticated: async () => ({ content: { user_id: user, first_name: "Asha" } }), generateAuthToken: async () => ({ access_token: "dev-" + user }) } };
  }, { user, lang, has, none, age });
  await page.route(/^https:\/\//, r => r.abort());
  await page.route("**/__catalyst/**", r => r.fulfill({ status: 404, body: "" }));
  await page.goto(at);
  await expect(page.locator(".topbar .langswitch")).toBeVisible();
}
const box = page => page.locator(".composer textarea"), ask = async (page, words) => { await box(page).fill(words); const n = await page.locator(".amen").count(); await box(page).press("Enter"); await expect(page.locator(".amen .acts")).toHaveCount(n + 1); };
const to = (page, name) => page.locator(".topbar .langswitch").getByRole("radio", { name }).click(), tab = (page, name) => page.locator(".tabrow").getByRole("button", { name }).click();
const banner = page => page.locator(".banner").filter({ hasText: "மொழிபெயர்ப்பி" }), asked = page => page.evaluate(() => window.__asked || []);

test("a chat is shown in Tamil after one yes, with a way to the original, and English brings it back", async ({ page }) => {
  await ready(page);
  await ask(page, "What is a loop?");
  const first = await page.locator(".amen .prose").innerText();
  await expect(page.locator(".machine")).toHaveCount(0);
  await to(page, "தமிழ்");
  /* asked once, before 100 MB are fetched */
  await expect(banner(page)).toContainText("100 MB"); expect(await asked(page)).toEqual([]);
  await expect(page.locator(".bubble")).toHaveText("What is a loop?");
  await page.evaluate(() => { window.__slow = true; });
  await page.getByRole("button", { name: "தமிழில் காட்டு" }).click();
  await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "50"); await expect(page.locator(".fetch-n")).toHaveText("50%");
  await page.evaluate(() => window.__at(1));      // all here, but not started yet: no number
  await expect(page.locator(".fetchbar")).toContainText("கிட்டத்தட்ட தயார்"); await expect(page.locator(".fetch-n")).toHaveCount(0); await expect(page.getByRole("progressbar")).not.toHaveAttribute("aria-valuenow", /./);
  await page.evaluate(() => window.__go());
  await expect(page.locator(".bubble")).toHaveText("தமிழ் What is a loop?");
  await expect(page.locator(".amen .prose")).toContainText("தமிழ் ");
  await expect(page.locator(".amen .why")).toContainText("எப்படி பதிலளித்தேன்: ");
  await expect(banner(page)).toHaveCount(0);
  await expect(page).toHaveTitle(/^தமிழ் What is a loop\?/);
  await expect(page.locator(".amen .machine")).toContainText("தவறு இருக்கலாம்");
  await page.locator(".amen .machine button").click();
  await expect(page.locator(".amen .prose")).toHaveText(first.replace(/\s+/g, " "), { useInnerText: false });
  await page.locator(".amen .machine button").click(); await expect(page.locator(".amen .prose")).toContainText("தமிழ் ");
  /* only the original is kept */
  expect(await page.evaluate(() => Object.entries(localStorage).filter(([k, v]) => /தமிழ் /.test(v)).map(([k]) => k))).toEqual([]);
  await to(page, "English");
  await expect(page.locator(".bubble")).toHaveText("What is a loop?"); await expect(page.locator(".machine")).toHaveCount(0);
  /* next time it is there at once */
  await to(page, "தமிழ்"); await expect(page.locator(".bubble")).toHaveText("தமிழ் What is a loop?");
  await page.reload(); await tab(page, "வரலாறு"); await expect(page.locator(".chatname")).toHaveText("தமிழ் What is a loop?"); await expect(page.locator(".chatname")).toHaveAttribute("title", "What is a loop?");
});

test("no is kept, Settings can turn it on again, and a failed download says so", async ({ page }) => {
  await ready(page, { lang: "ta" });
  await expect(banner(page)).toHaveCount(0);      // nothing to translate yet
  await ask(page, "What is a loop?");
  await page.getByRole("button", { name: "வேண்டாம்" }).click();
  await expect(banner(page)).toHaveCount(0);
  await page.reload(); await tab(page, "வரலாறு"); await expect(page.locator(".chatname")).toHaveText("What is a loop?"); await expect(banner(page)).toHaveCount(0);
  await page.goto("/#settings/looks");
  const on = page.getByRole("switch", { name: /கருத்துகளையும் தமிழில் காட்டு/ });
  await expect(on).toHaveAttribute("aria-checked", "false");
  await page.evaluate(() => { window.__fail = true; });
  await on.click(); await tab(page, "வரலாறு");
  await expect(page.locator(".banner")).toContainText("பதிவிறக்க முடியவில்லை");
  await page.evaluate(() => { window.__fail = false; });
  await page.locator(".banner .btn").first().click();
  await expect(page.locator(".chatname")).toHaveText("தமிழ் What is a loop?");
});

test("projects, notes and what a Learn Space shares are in Tamil, and writing is in the original", async ({ page }) => {
  await ready(page, { user: "trl1", has: "available" });
  await tab(page, "Projects"); await page.locator(".page").getByRole("button", { name: "New project" }).click();
  await page.getByLabel("Project name").fill("Science work"); await page.getByRole("button", { name: "Create", exact: true }).click();
  await ask(page, "What is force?");
  await tab(page, "Notes"); await page.locator(".newnote").click(); await page.getByLabel("Title").fill("My notes"); await page.getByLabel("Note", { exact: true }).fill("Use `print(x)` to **show** it.\n\nYou **must not** touch it.\n\n```python\nprint('hello')\n```"); await page.locator(".notewrite .btn").click();
  await to(page, "தமிழ்");
  await expect(page.locator(".noteread h3")).toHaveText("தமிழ் My notes");
  await expect(page.locator(".noteread .prose p").first()).toHaveText("தமிழ் Use print(x) to show it.");
  await expect(page.locator(".noteread .prose p code")).toHaveText("print(x)"); await expect(page.locator(".noteread .prose strong").first()).toHaveText("show");
  await expect(page.locator(".noteread pre")).toHaveText(/^print\('hello'\)\s*$/);
  /* the stand-in loses the "not", as the real one does with a bold one, so the sentence stays in English */
  await expect(page.locator(".noteread .prose p").nth(1)).toHaveText("You must not touch it."); expect(await asked(page)).toContain("You must not touch it.");
  expect((await asked(page)).join("\n")).not.toContain("print");
  await page.getByRole("button", { name: "திருத்து" }).click(); await expect(page.locator(".notewrite input")).toHaveValue("My notes"); await page.locator(".notewrite .btn").click();
  await page.locator(".backbtn").click(); await expect(page.locator(".notelist b")).toHaveText("தமிழ் My notes");
  await tab(page, "திட்டங்கள்");
  await expect(page.locator(".projectcard h3")).toHaveText("தமிழ் Science work"); await expect(page.locator(".projectchat").first()).toHaveText("தமிழ் What is force?");
  await page.getByRole("button", { name: /Science work.*பெயர்|பெயர்.*Science work/ }).click(); await expect(page.locator(".modal input")).toHaveValue("Science work"); await page.keyboard.press("Escape");
  /* a Learn Space: a shared note and a comment */
  await page.locator(".spaces > .btn").click(); await page.locator(".modal input").fill("Study group"); await page.locator(".modal .btn").last().click();
  await expect(page.locator(".spacetop h3")).toHaveText("தமிழ் Study group");
  await page.locator(".speaks").first().getByRole("radio").nth(1).click(); await page.locator(".page > .btn").click(); await page.locator(".picker .notelist button").first().click();
  await page.locator(".people .who-is").first().click();
  await expect(page.locator(".shareby h3")).toHaveText("தமிழ் My notes");
  await page.locator(".toolset textarea").fill("Good intro info"); await page.locator(".toolset .btn").click();
  await expect(page.locator(".comments .said")).toHaveText("தமிழ் Good intro info");
  await page.locator(".page .machine button").click();
  await expect(page.locator(".comments .said")).toHaveText("Good intro info"); await expect(page.locator(".shareby h3")).toHaveText("My notes");
});

test("a lost not, a lost piece of code, Tamil and Tanglish stay as they were written", async ({ page }) => {
  await ready(page, { lang: "ta", has: "available" });
  await ask(page, "bro intha code la enna thappu?");
  await expect(page.locator(".bubble")).toHaveText("bro intha code la enna thappu?"); expect((await asked(page)).join()).not.toContain("intha");
  /* the rules themselves, on a question */
  await page.evaluate(() => { window.__asked = []; });
  await ask(page, "It is 5 N, so F = ma in SalesIQ.\nYou must not touch the wire.\nA) four\nx = 5\nprint(x);");
  await expect(page.locator(".bubble").last()).toHaveText("தமிழ் It is 5 N, so F = ma in SalesIQ.\nYou must not touch the wire.\nதமிழ் A) four\nx = 5\nprint(x);");
  expect(await asked(page)).toEqual(expect.arrayContaining(["It is {1}, so {2} in {3}.", "You must not touch the wire.", "{1} four"]));
  await ask(page, "Tell me about Zoho SalesIQ\nUse SalesIQ now"); expect(await asked(page)).toEqual(expect.arrayContaining(["Tell me about {1}", "Use {1} now"]));
  await ask(page, "The speed is 5 m/s here\nIt fell at 9.8 m/s² and drove 60 km/h then"); expect(await asked(page)).toEqual(expect.arrayContaining(["The speed is {1} here", "It fell at {1} and drove {2} then"]));
  await page.evaluate(() => { window.__lose = true; });
  await ask(page, "Why does print(y) fail here?");
  await expect(page.locator(".bubble").last()).toHaveText("Why does print(y) fail here?");
});

test("a browser without a translator shows the original and says so in Settings", async ({ page }) => {
  await ready(page, { lang: "ta", none: true });
  await ask(page, "What is a loop?");
  await expect(page.locator(".bubble")).toHaveText("What is a loop?"); await expect(page.locator(".banner")).toHaveCount(0); await expect(page.locator(".machine")).toHaveCount(0);
  await page.goto("/#settings/looks"); await expect(page.locator(".looks")).toContainText("இந்த உலாவியில் மொழிபெயர்ப்பி இல்லை");
});

for (const width of [320, 1280]) test(`the question, the label and the setting fit (${width} px)`, async ({ page }) => {
  await page.setViewportSize({ width, height: 740 });
  await ready(page, { lang: "ta" });
  const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll(".banner,.machine,.looks,.msg")].every(e => e.scrollWidth <= e.clientWidth + 1));
  await ask(page, "What is a loop?"); await expect(banner(page)).toBeVisible(); expect(await fits()).toBe(true);
  await page.evaluate(() => { window.__slow = true; });
  await page.getByRole("button", { name: "தமிழில் காட்டு" }).click(); await expect(page.locator(".fetchbar")).toBeVisible(); expect(await fits()).toBe(true);
  await page.evaluate(() => window.__go()); await expect(page.locator(".amen .machine")).toBeVisible(); expect(await fits()).toBe(true);
  await page.goto("/#settings/looks"); await expect(page.locator(".looks")).toBeVisible(); expect(await fits()).toBe(true);
});

test("a text is asked for once while it is on its way, and a no during the first look is kept", async ({ page }) => {
  await ready(page, { user: "trl2", has: "available" });
  await tab(page, "Notes");
  for (let i = 0; i < 6; i++) { await page.locator(".newnote").click(); await page.getByLabel("Title").fill("Note " + "abcdef"[i]); await page.getByLabel("Note", { exact: true }).fill("The " + ["sun", "moon", "sea", "hill", "tree", "bird"][i] + " is nice"); await page.locator(".notewrite .btn").click(); await page.locator(".backbtn").click(); }
  await page.evaluate(() => { window.__wait = 60; });
  await to(page, "தமிழ்");
  await expect(page.locator(".notelist small").filter({ hasText: "தமிழ் The" })).toHaveCount(6);
  const all = await asked(page); expect(all.length).toBe(new Set(all).size);
  /* found by the Tamil of what is seen of it */
  await page.locator(".find input").fill("தமிழ் The moon"); await expect(page.locator(".notelist li")).toHaveCount(1);
  await page.addInitScript(() => { window.__hold = true; }); await page.goto("/#settings/looks"); await page.reload();
  await page.waitForFunction(() => window.__free);
  const on = page.getByRole("switch", { name: /கருத்துகளையும் தமிழில் காட்டு/ }); await on.click(); await page.evaluate(() => window.__free()); await page.waitForTimeout(200);
  await expect(on).toHaveAttribute("aria-checked", "false"); expect(await page.evaluate(() => localStorage.getItem("thozhan-translate"))).toBe("off");
});
