/* The top bar: the language switch, by a tap, a drag or the keyboard, and the button for a new chat. */
import { test, expect } from "./base.js";

async function ready(page, { width = 1280, lang = "en", age = "adult", at = "/" } = {}) {
  await page.setViewportSize({ width, height: 760 });
  await page.addInitScript(([lang, age]) => { if (age) localStorage.setItem("thozhan-age", age); if (!localStorage.getItem("eaas-lang")) localStorage.setItem("eaas-lang", lang); }, [lang, age]);
  await page.route(/^https:\/\//, r => r.abort());
  await page.route("**/__catalyst/**", r => r.fulfill({ status: 404, body: "" }));
  await page.goto(at);
}
const lang = page => page.evaluate(() => [document.documentElement.lang, localStorage.getItem("eaas-lang")].join(" "));
/* takes hold of the leaf in its middle and moves it by this part of the switch's width */
async function drag(page, part, { drop = true, root = ".topbar" } = {}) {
  const leaf = await page.locator(root + " .langswitch i").boundingBox(), all = await page.locator(root + " .langswitch").boundingBox(), x = leaf.x + leaf.width / 2, y = leaf.y + leaf.height / 2;
  await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + all.width * part, y, { steps: 6 });
  if (drop) await page.mouse.up();
  return leaf;
}

for (const width of [1280, 360]) test(`the language: a tap on either side, or a drag of the leaf (${width} px)`, async ({ page }) => {
  await ready(page, { width });
  const pick = name => page.locator(".topbar").getByRole("radio", { name });
  await pick("தமிழ்").click(); expect(await lang(page)).toBe("ta ta");
  await expect(pick("தமிழ்")).toHaveAttribute("aria-checked", "true");
  await pick("English").click(); expect(await lang(page)).toBe("en en");
  /* a tap on the current one changes it too, as on any switch */
  await pick("English").click(); expect(await lang(page)).toBe("ta ta");
  await page.waitForTimeout(350);
  await drag(page, -.5); expect(await lang(page)).toBe("en en");
  await page.waitForTimeout(350);
  /* too short a way, or the wrong way, changes nothing, and the click that ends a drag is no tap */
  await drag(page, .1); expect(await lang(page)).toBe("en en");
  await page.waitForTimeout(350);
  await drag(page, -.6); expect(await lang(page)).toBe("en en");
  await page.waitForTimeout(350);
  await drag(page, 3); expect(await lang(page)).toBe("ta ta");
  await page.reload();
  await expect(pick("தமிழ்")).toHaveAttribute("aria-checked", "true");
  await pick("English").click(); expect(await lang(page)).toBe("en en");
});

test("letting go outside the switch or the bar of parts leaves nothing held", async ({ page }) => {
  await ready(page, {});
  for (const [leaf, side] of [[".topbar .langswitch i", [0, 200]], [".tabrow [data-tab=chat]", [300, 0]]]) {
    const b = await page.locator(leaf).boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2;
    await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + side[0], y + side[1]); await page.mouse.up();
    await page.mouse.move(x + (side[1] ? 20 : 0), y + (side[0] ? 30 : 0), { steps: 3 });
    await expect(page.locator(".dragging")).toHaveCount(0);
  }
  expect(await lang(page)).toBe("en en");
});

test("a key chooses at once after a drag, in the language switch and in the bar of parts", async ({ page }) => {
  await ready(page, {});
  await drag(page, .5); expect(await lang(page)).toBe("ta ta");
  await page.locator(".topbar").getByRole("radio", { name: "தமிழ்" }).focus(); await page.keyboard.press("ArrowLeft");
  expect(await lang(page)).toBe("en en");
  const tabs = page.locator(".tabrow > button, .tabrow button[data-tab]"), a = await tabs.nth(0).boundingBox(), b = await tabs.nth(1).boundingBox();
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2); await page.mouse.down(); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 8 }); await page.mouse.up();
  await expect(page.locator(".tabrow [aria-current=page]")).toHaveText("History");
  await page.locator('.tabrow [data-tab="chat"]').focus(); await page.keyboard.press("Enter");
  await expect(page.locator(".tabrow [aria-current=page]")).toHaveText("Chat");
});

test("the leaf follows the finger, stays inside the switch, and marks where it would settle", async ({ page }) => {
  await ready(page);
  const start = await drag(page, .25, { drop: false }), all = await page.locator(".langswitch").boundingBox(), leaf = () => page.locator(".langswitch i").boundingBox();
  expect(Math.abs((await leaf()).x - start.x - all.width * .25)).toBeLessThan(2);
  await expect(page.locator(".langswitch .on")).toHaveAttribute("lang", "ta");
  await page.mouse.move(start.x + 900, start.y + 5, { steps: 3 });
  expect((await leaf()).x + start.width).toBeLessThanOrEqual(all.x + all.width + 1);
  await page.mouse.move(start.x + start.width / 2, start.y + 5, { steps: 3 }); await page.mouse.up();
  expect(await lang(page)).toBe("en en");
});

test("the keyboard: one stop, the arrow keys choose, and the space bar on the current one changes nothing", async ({ page }) => {
  await ready(page);
  const en = page.locator(".topbar").getByRole("radio", { name: "English" }), ta = page.locator(".topbar").getByRole("radio", { name: "தமிழ்" });
  await expect(ta).toHaveAttribute("tabindex", "-1");
  await en.focus(); await page.keyboard.press("Space"); expect(await lang(page)).toBe("en en");
  await page.keyboard.press("ArrowRight"); expect(await lang(page)).toBe("ta ta"); await expect(ta).toBeFocused();
});

test("the age question has the same switch", async ({ page }) => {
  await ready(page, { age: "" });
  await expect(page.locator(".modal .langswitch")).toBeVisible();
  await drag(page, .5, { root: ".modal" }); expect(await lang(page)).toBe("ta ta");
  await expect(page.locator(".modal")).toBeVisible();
});

for (const width of [1280, 360]) test(`a new chat is an icon with a name (${width} px)`, async ({ page }) => {
  await ready(page, { width, at: "/#history" });
  const b = page.locator(".topbar").getByRole("button", { name: "New chat" });
  await expect(b).toHaveAttribute("title", "New chat"); await expect(b).toHaveText("");
  const r = await b.boundingBox(); expect(r.width).toBe(r.height); expect(r.width).toBeGreaterThanOrEqual(44);
  await b.click(); await expect(page.locator(".welcome")).toBeVisible();
});

for (const width of [320, 360, 390, 641, 900]) for (const l of ["en", "ta"]) test(`the top bar has room for the switch: ${width} px, ${l}`, async ({ page }) => {
  await ready(page, { width, lang: l });
  expect(await page.evaluate(() => { const b = document.querySelector(".topbar"), h = b.querySelector("h1 span"), r = [...b.children].map(e => e.getBoundingClientRect()); return [b.scrollWidth <= b.clientWidth + 1, document.documentElement.scrollWidth <= innerWidth, h.scrollWidth <= h.clientWidth + 1, r[0].right <= r[1].left + 1 && r[1].right <= r[2].left + 1, [...b.querySelectorAll(".langswitch button")].every(e => e.scrollWidth <= e.clientWidth + 1)]; })).toEqual([true, true, true, true, true]);
});
