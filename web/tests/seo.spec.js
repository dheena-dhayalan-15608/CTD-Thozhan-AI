/* What a search engine finds: the words on the front page before any script runs, the pages that say what the site is,
   and the list of pages. */
import { test, expect } from "./base.js";

const SITE = "https://coding-tamizhan-deenu-ai.onslate.in/", PAGES = ["", "ai-for-education.html", "ai-for-education-ta.html", "study-with-ai.html", "safe-use.html", "privacy.html"];
const read = async (request, path) => { const r = await request.get("/" + path); expect(r.status(), path).toBe(200); return r.text(); };

test("each page has its own title and description, one address, and data that can be read", async ({ request }) => {
  const titles = new Set();
  for (const path of PAGES) {
    const html = await read(request, path), one = re => { const all = [...html.matchAll(re)]; expect(all.length, path + " " + re).toBe(1); return all[0][1]; };
    titles.add(one(/<title>([^<]+)<\/title>/g));
    const about = one(/<meta name="description" content="([^"]+)"/g);
    expect(about.length, path).toBeGreaterThan(60); expect(about.length, path).toBeLessThan(165);
    expect(one(/<link rel="canonical" href="([^"]+)"/g)).toBe(SITE + path);
    expect(one(/<meta property="og:url" content="([^"]+)"/g)).toBe(SITE + path);
    expect(html).not.toMatch(/noindex/i);
    /* the data for search engines: on every page but the two about rules */
    const data = [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)];
    expect(data.length, path + " has its data").toBe(["safe-use.html", "privacy.html"].includes(path) ? 0 : 1);
    for (const [, json] of data) expect(JSON.parse(json)["@graph"].length).toBeGreaterThan(1);
  }
  expect(titles.size).toBe(PAGES.length);
  expect(await read(request, "")).toMatch(/<h1>CTD Thozhan AI: free AI for education<\/h1>/);
  expect((await request.get("/share.jpg")).headers()["content-type"]).toContain("image/jpeg");
});

test("the list for search engines has every page, and every link between the pages works", async ({ request }) => {
  expect(await read(request, "robots.txt")).toContain("Sitemap: " + SITE + "sitemap.xml");
  const map = await read(request, "sitemap.xml");
  expect([...map.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1].replace(SITE, "")).sort()).toEqual([...PAGES].sort());
  for (const path of PAGES) for (const [, to] of (await read(request, path)).matchAll(/<a [^>]*href="(?!https?:|mailto:|tel:|#)([^"]+)"/g)) await read(request, to.replace("./", "").split("#")[0]);
});

for (const width of [1280, 340]) test("the pages can be read at " + width, async ({ page }) => {
  await page.setViewportSize({ width, height: 800 });
  await page.route(/^https:\/\//, r => r.abort());
  await page.route("**/__catalyst/**", r => r.fulfill({ status: 404, body: "" }));
  for (const path of PAGES.slice(1, 4)) {
    await page.goto("/" + path);
    await expect(page.locator("h1")).toHaveCount(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), path).toBe(true);
    expect(await page.locator("body").innerText()).not.toMatch(/zoho/i);
  }
  await page.goto("/ai-for-education.html");
  await page.locator(".btn").first().click();
  await expect(page.locator("dialog.modal")).toContainText("A free AI tutor for education");
  await expect(page).toHaveTitle("CTD Thozhan AI: free AI for education, in English and Tamil");
  await expect(page.locator("dialog.modal").getByRole("link", { name: "What it can do" })).toHaveAttribute("href", /ai-for-education\.html/);
});
