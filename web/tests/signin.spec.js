/* The sign-in box (Catalyst's page in a frame): its messages have room, and a right address is not refused. */
import { test, expect } from "./base.js";

const WRONG = "Invalid email address or mobile number. Check if you are entering it correctly.";
/* The rules of Catalyst's own stylesheet that matter here, as they were on 26 December 2026. */
const BASE = `.textbox_div{display:block;margin-bottom:30px;position:relative}
.textbox{display:block;width:100%;height:44px;box-sizing:border-box;border:1px solid #E4E4E4;outline:none}
.textbox:valid{border:2px solid #F4F6F8}.errorborder:focus,.textbox.errorborder{border-bottom:2px solid #ff8484}
.btn{display:block;width:100%;height:44px;margin:auto auto 30px;border:none}
.fielderror{display:none;font-size:14px;margin-top:10px}
@media only screen and (max-width:600px){.btn{margin-top:10px;border-radius:4px}.fielderror{position:absolute;margin-top:5px}}`;
/* A page like Catalyst's. The first "refuse" lookups are refused as if the address were wrong. */
const box = `<!doctype html><html><head><link rel="stylesheet" href="/css/embeddediframe.css"></head><body><div class="signin_container"><div class="signin_box">
<div class="signin_head">Sign in</div><div id="login_id_container"><div class="textbox_div"><input id="login_id" class="textbox" required><div class="fielderror" role="alert"></div></div></div>
<button id="nextbtn" class="btn blue">Next</button></div></div><script>
window.I18N = { get: k => k === "IAM.NEW.SIGNIN.INVALID.LOOKUP.IDENTIFIER" ? ${JSON.stringify(WRONG)} : k };
const id = document.getElementById("login_id"), err = document.querySelector(".fielderror");
document.getElementById("nextbtn").onclick = () => { const n = ++parent.lookups, v = id.value; parent.asked.push(v);
  const say = m => { err.textContent = m; err.className = "fielderror errorlabel"; err.style.display = "block"; id.classList.add("errorborder"); id.focus(); };
  id.oninput = () => { err.style.display = "none"; };
  setTimeout(() => v === "nobody@example.com" ? say("This account does not exist") : n <= parent.refuse ? say(${JSON.stringify(WRONG)}) : (document.querySelector(".signin_head").textContent = "Enter password"), parent.slow || 60); };
</script></body></html>`;

async function open(page, refuse) {
  await page.addInitScript(() => localStorage.setItem("thozhan-age", "adult"));      // the age question has its own tests in safety.spec.js
  await page.route(/^https:\/\//, r => r.abort());
  await page.route("**/__catalyst/**", r => r.fulfill({ status: 404, body: "" }));
  await page.route(/embedded_signin\.css/, r => r.fulfill({ contentType: "text/css", body: BASE }));
  await page.route("**/fake-signin", r => r.fulfill({ contentType: "text/html", body: box }));
  await page.addInitScript(n => {
    if (window !== top) return;
    Object.defineProperty(window, "__noCatalyst", { get: () => undefined, set() {} });
    Object.assign(window, { lookups: 0, asked: [], refuse: n });
    window.catalyst = { auth: { isUserAuthenticated: async () => ({ status: 401, content: {} }), signIn(id, o) { window.look = o; const f = document.createElement("iframe"); f.src = "/fake-signin"; document.getElementById(id).append(f); } } };
  }, refuse);
  await page.goto("/");
  await page.locator(".who").click();
  const frame = page.frameLocator("#signin-box iframe");
  await expect(frame.locator("#login_id")).toBeVisible();
  return frame;
}
const next = async (frame, address) => { await frame.locator("#login_id").fill(address); await frame.locator("#nextbtn").click(); };

for (const width of [1280, 360]) test(`a long message has its own room above the button (${width} px)`, async ({ page }) => {
  await page.setViewportSize({ width, height: 800 });
  const frame = await open(page, 0);
  await next(frame, "nobody@example.com");
  const message = frame.locator(".fielderror");
  await expect(message).toBeVisible();
  await message.evaluate((e, m) => { e.textContent = m + " " + m; }, "Check if you are entering the address correctly, or create an account.");
  const [m, b] = [await message.boundingBox(), await frame.locator("#nextbtn").boundingBox()];
  expect(m.height).toBeGreaterThan(30);
  expect(b.y - (m.y + m.height)).toBeGreaterThan(8);
  /* the field is marked in the colour of the message */
  await expect.poll(() => frame.locator("#login_id").evaluate(e => getComputedStyle(e).borderTopColor)).toBe(await message.evaluate(e => getComputedStyle(e).color));
  expect(await page.evaluate(() => window.look.css_url)).toMatch(/\?v=\d+$/);
});

test("a right address that is refused once is asked again by itself", async ({ page }) => {
  const frame = await open(page, 1);
  await next(frame, "ravi_k@example.com");
  await expect(frame.locator(".signin_head")).toHaveText("Enter password");
  expect(await page.evaluate(() => window.asked)).toEqual(["ravi_k@example.com", "ravi_k@example.com"]);
});

test("an address that was changed while the first one was asked about is not sent by itself", async ({ page }) => {
  const frame = await open(page, 1);
  await page.evaluate(() => { window.slow = 1500; });
  await next(frame, "ravi_k@example.com");
  await frame.locator("#login_id").fill("meena@example.com");
  await page.waitForTimeout(2600);
  expect(await page.evaluate(() => window.asked)).toEqual(["ravi_k@example.com"]);
  /* what the learner typed stays, and the refusal of the other address is not shown for it */
  await expect(frame.locator("#login_id")).toHaveValue("meena@example.com");
  await expect(frame.locator(".fielderror")).not.toContainText("Invalid");
  await frame.locator("#nextbtn").click();
  await expect(frame.locator(".signin_head")).toHaveText("Enter password");
  expect(await page.evaluate(() => window.asked)).toEqual(["ravi_k@example.com", "meena@example.com"]);
});

test("refused twice, the learner is told that the address is not the trouble", async ({ page }) => {
  const frame = await open(page, 9);
  await next(frame, "ravi_k@example.com");
  await expect(frame.locator(".fielderror")).toContainText("Your address looks right");
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => window.lookups)).toBe(2);
});

test("an unknown or unfinished address is not asked again, and hidden characters are taken out", async ({ page }) => {
  const frame = await open(page, 1);
  await next(frame, "nobody@example.com");
  await expect(frame.locator(".fielderror")).toHaveText("This account does not exist");
  await next(frame, "ravi_k@example.com\u200B\uFEFF");
  await expect(frame.locator(".signin_head")).toHaveText("Enter password");
  expect(await page.evaluate(() => window.asked)).toEqual(["nobody@example.com", "ravi_k@example.com"]);
  const other = await page.context().newPage(), f2 = await open(other, 1);
  await next(f2, "ravi_k@example");
  await expect(f2.locator(".fielderror")).toHaveText(WRONG);
  expect(await other.evaluate(() => window.lookups)).toBe(1);
});
