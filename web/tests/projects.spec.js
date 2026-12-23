/* Projects (named groups of chats) and the drawings behind the page. */
import { test, expect } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  const errors = [];
  page.on("pageerror", e => errors.push(String(e)));
  page.errors = errors;
  await page.addInitScript(() => localStorage.setItem("thozhan-age", localStorage.getItem("thozhan-age") || "adult"));
  await page.route(/^https:\/\//, r => r.abort());
  await page.route("**/__catalyst/**", r => r.fulfill({ status: 404, body: "" }));
});
test.afterEach(async ({ page }) => { expect(page.errors).toEqual([]); });

async function ask(page, text) { await page.locator(".composer textarea").fill(text); await page.locator(".composer textarea").press("Enter"); }
const idle = page => expect(page.locator(".amen[aria-busy=true]")).toHaveCount(0, { timeout: 20000 });
async function make(page, name) {
  await page.getByRole("button", { name: "New project", exact: true }).click();
  await page.getByLabel("Project name").fill(name);
  await page.getByRole("button", { name: "Create", exact: true }).click();
}
async function signedIn(page, name) {
  await page.addInitScript(n => {
    Object.defineProperty(window, "__noCatalyst", { get: () => undefined, set() {} });
    window.catalyst = { auth: { isUserAuthenticated: async () => ({ content: { user_id: n, first_name: "Ravi" } }), generateAuthToken: async () => ({ access_token: "dev-" + n }) } };
  }, name);
}

test("a project keeps its chats together; chats can be moved; deleting it keeps them", async ({ page }) => {
  await signedIn(page, "projone");
  await page.goto("/");
  await ask(page, "outside chat");
  await idle(page);
  await make(page, "Science");
  await expect(page.locator(".inwhich")).toContainText("Science");
  await ask(page, "inside chat");
  await idle(page);
  const project = page.locator(".projects");
  await expect(project.locator(".inproject .chatname")).toHaveText(["inside chat"]);
  await page.getByRole("button", { name: "New chat", exact: true }).first().click();
  await expect(page.locator(".inwhich")).toHaveCount(0);

  await page.getByRole("button", { name: "Options for outside chat" }).click();
  await page.getByRole("button", { name: "Move to a project" }).click();
  await page.locator(".movelist").getByRole("button", { name: "Science" }).click();
  await expect(project.locator(".inproject .chatname")).toHaveCount(2);
  await page.reload();
  await expect(project.locator(".inproject .chatname")).toHaveCount(2);

  await project.locator(".projectrow .chatname").click();
  await expect(project.locator(".inproject")).toHaveCount(0);
  await page.getByRole("button", { name: "Options for project Science" }).click();
  await page.locator(".rowmenu").getByRole("button", { name: "Rename" }).click();
  await page.getByLabel("Project name").fill("Class 10");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(project).toContainText("Class 10");
  await page.getByRole("button", { name: "Options for project Class 10" }).click();
  await page.locator(".rowmenu").getByRole("button", { name: "Delete" }).click();
  await page.locator(".modal").getByRole("button", { name: "Delete" }).click();
  await expect(project).toHaveCount(0);
  await expect(page.locator(".chatname")).toHaveCount(2);
});

test("a signed-in learner finds projects on another device", async ({ page, browser }) => {
  await signedIn(page, "projuser");
  await page.goto("/");
  await make(page, "Physics");
  const saved = page.waitForResponse(r => r.url().endsWith("/projects") && r.request().method() === "PUT" && Object.keys(r.request().postDataJSON().chats).length === 1);
  await ask(page, "what is force");
  await idle(page);
  await saved;
  const other = await (await browser.newContext()).newPage();
  await other.addInitScript(() => localStorage.setItem("thozhan-age", "adult"));
  await other.route(/^https:\/\//, r => r.abort());
  await other.route("**/__catalyst/**", r => r.fulfill({ status: 404, body: "" }));
  await signedIn(other, "projuser");
  await other.goto(page.url().split("#")[0]);
  await expect(other.locator(".projects .projectrow")).toContainText("Physics");
  await expect(other.locator(".inproject .chatname")).toHaveText(["what is force"]);
});

test("the drawings cover the page in both themes, and can be turned off for good", async ({ page }) => {
  await page.goto("/");
  const shown = () => page.evaluate(() => { const s = getComputedStyle(document.body, "::before"); return s.display !== "none" && s.maskImage.includes("doodles.svg") && +s.opacity; });
  expect(await shown()).toBeGreaterThan(0);
  expect((await page.request.get("/doodles.svg")).ok()).toBe(true);
  await page.getByRole("button", { name: "Light or dark" }).click();
  expect(await shown()).toBeGreaterThan(0);
  const button = page.getByRole("button", { name: "Drawings in the background" });
  await expect(button).toHaveAttribute("aria-pressed", "true");
  await button.click();
  expect(await shown()).toBe(false);
  await page.reload();
  await expect(button).toHaveAttribute("aria-pressed", "false");
  expect(await shown()).toBe(false);
});
