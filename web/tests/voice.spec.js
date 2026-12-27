/* Voice typing. Two kinds of microphone: the browser's own pretend one, for a real recording from end to end, and one made
   here, so that each test decides what is "said". The stand-in host replies with fixed words. */
import { test, expect } from "./base.js";

const errors = new WeakMap();
async function ready(page, { user = "asha", age = "adult", lang = "en", mic = "tone" } = {}) {
  const list = [];
  errors.set(page, list);
  page.on("pageerror", e => list.push(String(e)));
  await page.addInitScript(({ user, age, lang, mic }) => {
    localStorage.setItem("thozhan-age", age);
    if (!localStorage.getItem("eaas-lang")) localStorage.setItem("eaas-lang", lang);
    if (user) {
      Object.defineProperty(window, "__noCatalyst", { get: () => undefined, set() {} });
      window.catalyst = { auth: { isUserAuthenticated: async () => ({ content: { user_id: user, first_name: "Asha" } }), generateAuthToken: async () => ({ access_token: "dev-" + user }) } };
    }
    window.__tracks = [];
    navigator.mediaDevices.getUserMedia = async () => {
      if (mic === "denied") throw new DOMException("no", "NotAllowedError");
      if (mic === "none") throw new DOMException("no", "NotFoundError");
      const c = new AudioContext(), to = c.createMediaStreamDestination(), g = c.createGain(), o = c.createOscillator();
      g.gain.value = mic === "silent" ? 0 : 0.4;
      o.connect(g).connect(to); o.start(); await c.resume();
      window.__tracks.push(...to.stream.getTracks());
      return to.stream;
    };
  }, { user, age, lang, mic });
  await page.route(/^https:\/\//, r => r.abort());
  await page.route("**/__catalyst/**", r => r.fulfill({ status: 404, body: "" }));
  await page.goto("/");
  await expect(page.locator(".composer")).toBeVisible();
}
test.afterEach(async ({ page }) => { expect(errors.get(page) || []).toEqual([]); });

const mic = page => page.getByRole("button", { name: "Voice typing" }), box = page => page.locator(".composer textarea"), finish = page => page.getByRole("button", { name: "Finish" });
const off = page => page.evaluate(() => window.__tracks.length > 0 && window.__tracks.every(t => t.readyState === "ended"));
async function say(page, ms = 700) { await mic(page).click(); await expect(finish(page)).toBeEnabled(); await page.waitForTimeout(ms); }

test("what is said becomes text to check, and is sent only by the learner", async ({ page }) => {
  await ready(page);
  const chats = [];
  page.on("request", r => { if (r.url().endsWith("/chat")) chats.push(r.postDataJSON()); });
  await say(page);
  await expect(page.locator(".cnote")).toContainText("turned into text. CTD does not keep it");
  await expect(page.locator(".voicetime")).toContainText("0:0");
  expect(await page.locator(".levels i").evaluateAll(all => Math.max(...all.map(i => new DOMMatrix(getComputedStyle(i).transform).d)))).toBeGreaterThan(0.3);
  const sent = page.waitForRequest(r => r.url().endsWith("/voice"));
  await finish(page).click();
  const body = (await sent).postDataJSON();
  expect([body.lang, body.age, body.type]).toEqual(["en", "adult", "webm"]);
  expect(body.audio.length).toBeGreaterThan(500);
  await expect(box(page)).toHaveValue("What is RAM?");
  await expect(page.locator(".cnote")).toContainText("Read the words");
  expect(await off(page)).toBe(true);
  expect(chats).toEqual([]);
  await expect(box(page)).toBeFocused();
  await box(page).press("Enter");
  await expect(page.locator(".bubble")).toHaveText("What is RAM?");
  expect(chats.length).toBe(1);
});

test("the words go where the cursor was, and what was typed stays", async ({ page }) => {
  await ready(page);
  await box(page).fill("Tell me: Thanks");
  await box(page).evaluate(a => a.setSelectionRange(8, 8));
  await say(page);
  await finish(page).click();
  await expect(box(page)).toHaveValue("Tell me: What is RAM? Thanks");
  await say(page);
  await page.keyboard.press("Escape");
  await expect(box(page)).toHaveValue("Tell me: What is RAM? Thanks");
  await expect(mic(page)).toBeFocused();
  expect(await off(page)).toBe(true);
});

test("the language spoken can be changed while speaking and is remembered, apart from the site's language", async ({ page }) => {
  await ready(page);
  await say(page);
  await expect(page.locator(".voice").getByRole("radio", { name: "English" })).toHaveAttribute("aria-checked", "true");
  await page.locator(".voice").getByRole("radio", { name: "தமிழ்" }).click();
  await finish(page).click();
  await expect(box(page)).toHaveValue("RAM என்றால் என்ன?");
  await page.reload();
  await page.locator(".tabrow").getByRole("button", { name: "Settings" }).click();
  await page.locator(".setmenu").getByRole("button", { name: "Look and language" }).click();
  const row = page.locator(".choose").filter({ hasText: "Voice typing" });
  await expect(row.getByRole("radio", { name: "தமிழ்" })).toHaveAttribute("aria-checked", "true");
  await row.getByRole("radio", { name: "English" }).click();
  expect(await page.evaluate(() => localStorage.getItem("thozhan-voice-lang"))).toBe("en");
});

test("a guest is asked to sign in, and under-18s are not shown the microphone", async ({ page, browser }) => {
  await ready(page, { user: "" });
  await mic(page).click();
  await expect(page.getByRole("dialog")).toContainText(/account/i);
  expect(await page.evaluate(() => window.__tracks.length)).toBe(0);
  const young = await (await browser.newContext()).newPage();
  await ready(young, { user: "", age: "minor" });
  await expect(young.locator(".sendbtn")).toBeVisible();
  await young.waitForTimeout(500);
  await expect(mic(young)).toHaveCount(0);
});

for (const [kind, words] of [["denied", "did not allow the microphone"], ["none", "No microphone was found"]])
  test("a microphone that is " + kind + " is explained", async ({ page }) => {
    await ready(page, { mic: kind });
    await mic(page).click();
    await expect(page.locator(".trouble")).toContainText(words);
    await expect(box(page)).toBeVisible();
  });

test("silence is not sent, and the host's refusals are explained", async ({ page, browser }) => {
  await ready(page, { mic: "silent" });
  let asked = 0;
  page.on("request", r => { if (r.url().endsWith("/voice")) asked++; });
  await say(page);
  await finish(page).click();
  await expect(page.locator(".trouble")).toContainText("heard no words");
  expect(asked).toBe(0);
  const other = await (await browser.newContext()).newPage();
  await ready(other);
  for (const [error, words] of [["voice_busy", "used up for the moment"], ["limit_voice", "used today's voice typing"], ["voice_down", "Try again, or type it"]]) {
    await other.route("**/server/amen/voice", r => r.fulfill({ status: 503, json: { error } }));
    await say(other, 300);
    await finish(other).click();
    await expect(other.locator(".trouble")).toContainText(words);
    await other.unroute("**/server/amen/voice");
  }
});

test("the microphone goes off at once when another page is opened, and what was said is kept", async ({ page }) => {
  await ready(page);
  await say(page);
  await page.locator(".tabrow").getByRole("button", { name: "History" }).click();
  await expect.poll(() => off(page), { timeout: 1500 }).toBe(true);
  await page.locator(".tabrow").getByRole("button", { name: "Chat" }).click();
  await expect(box(page)).toHaveValue("What is RAM?");
});

test("at the time limit the recording ends by itself", async ({ page }) => {
  await page.route("**/server/amen/health", async r => { const d = await (await r.fetch()).json(); d.can.voice.seconds = 2; await r.fulfill({ json: d }); });
  await ready(page);
  await say(page, 100);
  expect(await off(page)).toBe(false);
  await expect(box(page)).toHaveValue("What is RAM?", { timeout: 6000 });
  expect(await off(page)).toBe(true);
});

test("an older Amen without voice shows no microphone", async ({ page }) => {
  await page.route("**/server/amen/health", async r => { const d = await (await r.fetch()).json(); delete d.can.voice; await r.fulfill({ json: d }); });
  await ready(page);
  await expect(page.locator(".plusbtn")).toBeVisible();
  await expect(mic(page)).toHaveCount(0);
});

for (const lang of ["en", "ta"])
  test("the recording fits a small phone: " + lang, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await ready(page, { lang });
    await page.locator(".micbtn").click();
    await expect(page.locator(".voice .sendbtn")).toBeEnabled();
    for (const q of [".voice .sendbtn", ".voice .plusbtn", ".voicetime", ".speaks button:last-child"]) {
      const b = await page.locator(q).boundingBox();
      expect(b.x).toBeGreaterThanOrEqual(0);
      expect(b.x + b.width).toBeLessThanOrEqual(320);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    await page.locator(".voice .plusbtn").click();
  });
