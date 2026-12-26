/* When the sign-in service cannot be reached for a moment, a learner is not taken for a guest, and nothing seems lost. */
import { test, expect } from "./base.js";

/* A stand-in for the sign-in service. "fails": how often its script does not load; "who": what it says about the learner, each time it is asked
   ("in", "out", or "lost" for a lost connection). The SDK gives the same error for "out" and "lost". */
async function open(page, { fails = 0, who = ["in"], member = "", lang = "en", reach = true } = {}) {
  let asked = 0;
  await page.route(/^https:\/\//, r => r.abort());
  await page.route("**/catalystWebSDK.js", r => r.fulfill({ contentType: "application/javascript", body: "window.catalyst = window.catalyst || {};" }));
  await page.route("**/__catalyst/**", r => {
    if (r.request().url().includes("public-signup")) return reach ? r.fulfill({ json: { status: "success" } }) : r.abort();
    if (asked++ < fails) return r.abort();
    return r.fulfill({ contentType: "application/javascript", body: `window.asked = 0; window.catalyst = { auth: {
      isUserAuthenticated: async () => { const w = ${JSON.stringify(who)}, now = w[Math.min(window.asked++, w.length - 1)]; if (now !== "in") throw new Error("network"); return { status: 200, content: { user_id: "meena", first_name: "Meena" } }; },
      generateAuthToken: async () => ({ access_token: "dev-meena" }), signOut() {},
      signIn(id) { const f = document.createElement("iframe"); f.srcdoc = "<p>Sign-in box</p>"; document.getElementById(id).append(f); }
    } };` });
  });
  await page.addInitScript(([member, lang]) => {
    if (window !== top) return;
    localStorage.setItem("thozhan-age", "adult");
    localStorage.setItem("eaas-lang", lang);
    if (member && !localStorage.getItem("test-begun")) localStorage.setItem(member, member === "thozhan-member" ? "1" : '{"chats":[],"gone":[]}');
    localStorage.setItem("test-begun", "1");
  }, [member, lang]);
  await page.goto("/");
}
const name = page => page.locator(".who"), banner = page => page.locator(".banner"), hello = page => page.locator(".welcome h2");

/* the chats of an account in the browser say that someone signed in here before the note was kept */
for (const member of ["thozhan-member", "thozhan-chats-v1:meena"]) test(`the sign-in script did not load: it is asked for again, and the learner is still signed in (${member})`, async ({ page }) => {
  await open(page, { fails: 2, member });
  await expect(banner(page)).toContainText("Connecting to your account");
  await expect(hello(page)).toContainText("Meena", { timeout: 15000 });
  await expect(banner(page)).toHaveCount(0);
});

test("a lost connection while asking who is signed in is no sign-out", async ({ page }) => {
  await open(page, { who: ["lost", "in"], member: "thozhan-member", reach: false });
  await expect(hello(page)).toContainText("Meena", { timeout: 15000 });
  await expect(banner(page)).toHaveCount(0);
});

for (const [lang, words, dialog] of [["en", "safe in your account", "cannot be reached right now"], ["ta", "பாதுகாப்பாக உள்ளன", "உள்நுழைய முடியவில்லை"]])
  test(`the service stays away: the page says that nothing is lost, and lets the learner try again (${lang})`, async ({ page }) => {
    await open(page, { fails: 99, member: "thozhan-member", lang });
    await expect(banner(page)).toContainText(words, { timeout: 25000 });
    await expect(banner(page).getByRole("button")).toBeVisible();
    await name(page).click();
    await expect(page.locator(".modal")).toContainText(dialog);
    await expect(page.locator(".modal")).not.toContainText(/live site|நேரடித் தளத்தில்/);
  });

test("a session that has ended is said, once, and signing in is one step away", async ({ page }) => {
  await open(page, { who: ["out"], member: "thozhan-member" });
  await expect(banner(page)).toContainText("You are signed out");
  await banner(page).getByRole("button", { name: "Sign in" }).click();
  await expect(page.frameLocator("#signin-box iframe").getByText("Sign-in box")).toBeVisible();
  await page.locator(".modal").getByRole("button", { name: "Close" }).click();
  await banner(page).getByRole("button", { name: "Close" }).click();
  await expect(banner(page)).toHaveCount(0);
  await page.reload();
  await expect(name(page)).toBeVisible();
  await page.waitForTimeout(800);
  await expect(banner(page)).toHaveCount(0);
});

test("a guest does not wait for the sign-in service, and can sign in once it is there", async ({ page }) => {
  await open(page, { fails: 2 });
  await page.locator(".composer textarea").fill("What is a loop?");
  await expect(page.locator(".composer").getByRole("button", { name: "Send" })).toBeEnabled({ timeout: 2000 });
  await expect(banner(page)).toHaveCount(0);
  await page.locator(".composer textarea").fill("");
  await name(page).click();
  await expect(page.locator(".modal")).not.toContainText("live site");
  await expect(page.frameLocator("#signin-box iframe").getByText("Sign-in box")).toBeVisible({ timeout: 15000 });
});

test("who signs out is a guest afterwards, and is not told that a session ended", async ({ page }) => {
  await open(page);
  await expect(hello(page)).toContainText("Meena");
  const kept = () => page.evaluate(() => localStorage.getItem("thozhan-member"));
  expect(await kept()).toBe("1");
  await name(page).click();
  await page.locator(".setmenu").getByText("Account", { exact: false }).first().click().catch(() => {});
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect.poll(kept).toBe("0");
});
