import { test, expect } from "./base.js";

const RAM = "What is the difference between RAM and storage?";
/* outside addresses (fonts, the Catalyst script) are not needed here and would slow the tests down */
test.beforeEach(async ({ page }) => {
  const errors = [];
  page.on("pageerror", e => errors.push(String(e)));
  page.errors = errors;
  /* the age question has its own tests in safety.spec.js */
  await page.addInitScript(() => localStorage.setItem("thozhan-age", "adult"));
  await page.route(/^https:\/\//, r => r.abort());
  await page.route("**/__catalyst/**", r => r.fulfill({ status: 404, body: "" }));
});
test.afterEach(async ({ page }) => { expect(page.errors).toEqual([]); });

async function ask(page, text) {
  await page.locator(".composer textarea").fill(text);
  await page.locator(".composer textarea").press("Enter");
}
const tab = (page, name) => page.locator(".tabrow").getByRole("button", { name }).click();
const idle = page => expect(page.locator(".amen[aria-busy=true]")).toHaveCount(0, { timeout: 20000 });

/** A pretend Catalyst sign-in. dev/server.mjs accepts "dev-<name>" as that learner's token. */
async function signedIn(page, name) {
  await page.addInitScript(n => {
    localStorage.setItem("thozhan-age", "adult");
    Object.defineProperty(window, "__noCatalyst", { get: () => undefined, set() {} });
    window.catalyst = { auth: { isUserAuthenticated: async () => ({ content: { user_id: n, first_name: "Ravi", last_name: "K", email_id: "r@example.com" } }), generateAuthToken: async () => ({ access_token: "dev-" + n }), signOut: async () => { window.__signedOut = true; } } };
  }, name);
}

test("asks a question, shows the lesson, keeps the chat after a reload", async ({ page }) => {
  await page.goto("/");
  await ask(page, RAM);
  await expect(page.locator(".prose")).toContainText("test reply");
  await idle(page);
  await expect(page.locator(".prose .why")).toContainText("How I answered");
  await page.getByRole("button", { name: "CPU, RAM and storage" }).click();
  await expect(page.locator(".panel")).toContainText("The full lesson opens");
  await page.keyboard.press("Escape");
  await expect(page.locator(".panel")).toHaveCount(0);
  await page.reload();
  await expect(page.locator(".bubble")).toHaveText(RAM);
  await page.goBack();
  await expect(page.locator(".welcome")).toBeVisible();
});

test("long code opens beside the chat and can go to Code Kalam", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await ask(page, "Write a number guessing game in Python");
  await expect(page.locator(".panel h2")).toHaveText("main.py");
  await idle(page);
  const href = await page.locator(".panel footer a").getAttribute("href");
  const packed = href.split("#open=")[1].replace(/-/g, "+").replace(/_/g, "/");
  const got = JSON.parse(Buffer.from(packed, "base64").toString());
  expect(got.lang).toBe("python");
  expect(got.code).toContain("random.randint(1, 10)");
});

test("what the model writes cannot run in the page", async ({ page }) => {
  await page.goto("/");
  await ask(page, "html test");
  await idle(page);
  expect(await page.evaluate(() => window.__hacked)).toBeUndefined();
  await expect(page.locator(".prose img, .prose script, .prose a")).toHaveCount(0);
  await expect(page.locator(".prose")).toContainText("<img src=x");
});

test("maths is drawn, and money is left alone", async ({ page }) => {
  await page.goto("/");
  await ask(page, "show a maths formula");
  await idle(page);
  await expect(page.locator(".prose .katex").first()).toBeVisible();
  await expect(page.locator(".prose")).toContainText("It costs $5 and $HOME stays");
});

test("a quiz can be answered by tapping", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Ways to help, files and skills" }).click();
  await page.getByRole("menuitemradio", { name: /Quiz me/ }).click();
  await ask(page, "quiz on memory");
  await idle(page);
  await page.getByRole("button", { name: "Answer B" }).click();
  await expect(page.locator(".bubble").last()).toHaveText("B");
  await idle(page);
});

test("every way of helping, and every skill, can be reached on a small phone", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await page.addInitScript(() => localStorage.setItem("eaas-lang", "ta"));
  await page.goto("/");
  await page.getByRole("button", { name: "உதவும் வழிகள், கோப்புகள், திறன்கள்" }).click();
  const items = page.getByRole("menuitemradio");
  await expect(items).toHaveCount(11);
  const bar = await page.locator(".topbar").boundingBox(), menu = await page.locator(".plusmenu").boundingBox();
  expect(menu.y).toBeGreaterThanOrEqual(bar.y + bar.height);
  expect(menu.x + menu.width).toBeLessThanOrEqual(360);
  const lefts = await page.locator(".plusmenu button").evaluateAll(all => all.map(b => Math.round(b.getBoundingClientRect().left)));
  expect(new Set(lefts).size).toBe(1);
  for (let i = 0; i < 11; i++) { await items.nth(i).scrollIntoViewIfNeeded(); await expect(items.nth(i)).toBeInViewport({ ratio: 0.98 }); }
});

test("an answer cut off by the size limit is finished by itself", async ({ page }) => {
  await page.goto("/");
  await ask(page, "cut-short");
  await idle(page);
  await expect(page.locator(".prose")).toHaveText("This answer was cut and this is the rest of it.");
});

test("while Amen thinks, the line fits the mode, changes if it takes long, and goes when the answer comes", async ({ page }) => {
  let release;
  await page.route("**/server/amen/chat", async r => { await new Promise(ok => { release = ok; }); await r.continue(); });
  await page.goto("/");
  await page.getByRole("button", { name: "Ways to help, files and skills" }).click();
  await page.getByRole("menuitemradio", { name: /Quiz me/ }).click();
  await ask(page, "quiz me on files");
  const line = page.locator(".thinking");
  await expect(line).toHaveText("Preparing a question…");
  await expect(line.locator("svg")).toHaveAttribute("aria-hidden", "true");
  await expect(line).toHaveText("Breaking it into small steps…", { timeout: 5000 });
  release();
  await expect(page.locator(".prose")).toContainText("Question 1 of 5");
  await expect(line).toHaveCount(0);
});

test("stop, then continue", async ({ page }) => {
  await page.goto("/");
  await ask(page, "a slow answer please");
  await expect(page.locator(".prose")).toContainText("This is");
  await page.getByRole("button", { name: "Stop" }).click();
  await expect(page.locator(".notice")).toContainText("You stopped this answer");
  await page.getByRole("button", { name: "Continue" }).click();
  await idle(page);
  await expect(page.locator(".prose")).toContainText("the rest of it");
});

test("a busy model says so, and the question can be asked again", async ({ page }) => {
  await page.goto("/");
  await ask(page, "busy-both");
  await expect(page.locator(".notice.bad")).toContainText("free allowance");
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.locator(".notice.bad")).toContainText("free allowance");
  await expect(page.locator(".amen")).toHaveCount(1);
});

test("edit, rename and delete", async ({ page }) => {
  await page.goto("/");
  await ask(page, "first words");
  await idle(page);
  await page.locator(".mine").hover();
  await page.getByRole("button", { name: "Edit" }).click();
  await page.locator(".editbox textarea").fill("better words");
  await page.getByRole("button", { name: "Send again" }).click();
  await idle(page);
  await expect(page.locator(".bubble")).toHaveText(["better words"]);
  await tab(page, "History");
  await page.getByRole("button", { name: /Options for/ }).click();
  await page.getByRole("button", { name: "Rename" }).click();
  await page.getByLabel("Chat name").fill("My chat");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.locator(".chatname")).toHaveText("My chat");
  await page.getByRole("button", { name: /Options for/ }).click();
  await page.locator(".rowmenu").getByRole("button", { name: "Delete" }).click();
  await page.locator(".modal").getByRole("button", { name: "Delete" }).click();
  await expect(page.locator(".chatname")).toHaveCount(0);
  await tab(page, "Chat");
  await expect(page.locator(".welcome")).toBeVisible();
});

test("a signed-in learner finds the chat on another device, and signing out clears this one", async ({ browser }) => {
  const name = "ravi" + Date.now();
  const open = async () => { const c = await browser.newContext(), p = await c.newPage(); await p.route(/^https:\/\//, r => r.abort()); await signedIn(p, name); await p.goto("/"); return p; };
  const a = await open();
  await expect(a.locator(".welcome h2")).toHaveText("Vanakkam, Ravi");
  await ask(a, "வணக்கம் 😀 RAM என்றால் என்ன?");
  await idle(a);
  const kept = a.waitForResponse(r => /\/chats\//.test(r.url()) && r.request().method() === "PUT" && r.ok());
  await tab(a, "Settings");      // sends at once what is still to be saved
  await kept;
  await tab(a, "Chat");
  const b = await open();
  await tab(b, "History");
  await b.locator(".chatname").click();
  await expect(b.locator(".bubble")).toHaveText("வணக்கம் 😀 RAM என்றால் என்ன?");
  await tab(b, "History");
  await b.getByRole("button", { name: /Options for/ }).click();
  await b.locator(".rowmenu").getByRole("button", { name: "Delete" }).click();
  await b.locator(".modal").getByRole("button", { name: "Delete" }).click();
  await b.waitForResponse(r => r.request().method() === "DELETE" && r.ok());
  await a.reload();
  await tab(a, "History");
  await expect(a.locator(".page")).toContainText("Your chats will appear here");
  await tab(a, "Chat");
  await ask(a, "another one");
  await idle(a);
  await a.locator(".who").click();
  await a.getByRole("button", { name: "Sign out" }).click();
  await expect.poll(() => a.evaluate(() => window.__signedOut)).toBe(true);
  expect(await a.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith("thozhan-chats")))).toEqual([]);
});

test("Tamil, on a phone, with nothing wider than the screen", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/");
  await page.locator(".langbtn").click();
  await expect(page.locator(".welcome h2")).toHaveText("வணக்கம்");
  const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll(".welcome,.scroller,.topbar,.tabbar")].every(e => e.scrollWidth <= e.clientWidth + 1));
  expect(await fits()).toBe(true);
  await page.getByRole("button", { name: "உதவும் வழிகள், கோப்புகள், திறன்கள்" }).click();
  await page.getByRole("menuitemradio").nth(2).click();
  await expect(page.locator(".modechip")).toBeVisible();
  expect(await fits()).toBe(true);
  await ask(page, "show a table");
  await page.locator(".sendbtn").click().catch(() => {});
  await idle(page);
  expect(await fits()).toBe(true);
});

test("a question about today is searched, with sources that can be opened", async ({ page }) => {
  await page.goto("/");
  await ask(page, "What is the latest version?");
  await idle(page);
  const cites = page.locator(".prose .cite");
  await expect(cites).toHaveText(["1", "2"]);
  await expect(cites.first()).toHaveAttribute("href", "https://www.example.com/releases");
  await expect(page.locator(".prose")).toContainText("no source seven [7]");
  await expect(page.locator(".sources a")).toHaveText(["1example.com", "2blog.example.org"]);
  await page.reload();
  await expect(page.locator(".sources a")).toHaveCount(2);
});

test("Search the web makes Amen search for any question, and a new chat turns it off", async ({ page }) => {
  await page.goto("/");
  await ask(page, "plain words");
  await idle(page);
  await expect(page.locator(".sources a")).toHaveCount(0);
  await page.getByRole("button", { name: "Ways to help, files and skills" }).click();
  await page.getByRole("menuitemcheckbox", { name: /Search the web/ }).click();
  await ask(page, "plain words again");
  await idle(page);
  await expect(page.locator(".sources a")).toHaveCount(2);
  await page.getByRole("button", { name: "New chat" }).click();
  await expect(page.locator(".composer .filechip")).toHaveCount(0);
});

test("About names Claude and its maker, not an open model", async ({ page }) => {
  await page.route("**/server/amen/health", r => r.fulfill({ json: { ready: true, base: "Claude Sonnet 5.6", host: "Anthropic", maker: "Anthropic", web: false } }));
  await page.goto("/");
  await tab(page, "Settings");
  await page.getByRole("button", { name: "About Amen" }).click();
  await expect(page.locator(".modal")).toContainText("built on Claude Sonnet 5.6, a model made by Anthropic");
  await expect(page.locator(".modal")).not.toContainText("open model");
});

test("a declined question keeps no half answer and offers no retry", async ({ page }) => {
  await page.route("**/server/amen/chat", r => r.fulfill({ contentType: "text/event-stream", body: 'event: start\ndata: {"left":9}\n\nevent: text\ndata: {"t":"Half an"}\n\nevent: error\ndata: {"error":"declined"}\n\n' }));
  await page.goto("/");
  await ask(page, "something");
  await expect(page.locator(".notice.bad")).toContainText("cannot help with that");
  await expect(page.locator(".prose")).toHaveCount(0);
  await expect(page.locator(".notice.bad button")).toHaveCount(0);
});

test("a refused sign-up never says that an email was sent", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "__noCatalyst", { get: () => undefined, set() {} });
    const replies = [{ status: 403, content: {}, message: "You cannot perform this action. Public Signup restricted." }, { status: 500, content: {} }, { status: 200, content: {} }];
    window.catalyst = { auth: { isUserAuthenticated: async () => ({ status: 401, content: {} }), signIn() {}, signUp: async () => replies.shift() } };
  });
  await page.goto("/");
  await page.locator(".who").click();
  await page.getByRole("button", { name: "Create an account" }).click();
  await page.getByLabel("First name").fill("Ravi");
  await page.getByLabel("Last name").fill("K");
  await page.getByRole("textbox", { name: "Email address" }).fill("ravi@example.com");
  await page.getByLabel(/I am 18 or over/).check();
  const create = page.locator(".modal form").getByRole("button", { name: "Create an account" });
  await create.click();
  await expect(page.locator(".modal .bad")).toContainText("not open yet");
  await create.click();
  await expect(page.locator(".modal .bad")).toContainText("could not be created");
  await create.click();
  await expect(page.locator(".modal")).toContainText("We sent a link to ravi@example.com");
});

test("a newer version is loaded when the site opens, once, and never while someone writes", async ({ page }) => {
  let loads = 0, asked = 0;
  await page.route(url => url.pathname === "/", async r => {
    if (r.request().resourceType() !== "fetch") { loads++; return r.continue(); }
    asked++;
    const res = await r.fetch();
    await r.fulfill({ response: res, body: (await res.text()).replace(/index-[\w-]+\.js/, "index-newer.js") });
  });
  await page.goto("/");
  await expect.poll(() => loads).toBe(2);
  await expect(page.locator(".welcome")).toBeVisible();
  await expect.poll(() => asked).toBe(3);
  await page.waitForTimeout(800);
  expect(loads).toBe(2);

  await page.evaluate(() => sessionStorage.clear());
  await page.addInitScript(() => addEventListener("DOMContentLoaded", () => { const t = document.createElement("textarea"); t.value = "half a question"; document.body.append(t); }));
  await page.reload();
  await expect.poll(() => asked).toBe(4);
  await page.waitForTimeout(800);
  expect(loads).toBe(3);
});
