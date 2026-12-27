/* The same test and expect as Playwright's, with one change for a browser named by its path, such as Ulaa. Ulaa 159
   crashes when a page opens in the private windows that Playwright uses, so there each test gets the browser with a new,
   empty profile instead. The learner's own profile is never touched. */
import { test as base, expect, chromium } from "@playwright/test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const executablePath = process.env.CHROME?.includes("/") ? process.env.CHROME : "";

function profiles(baseURL) {
  const open = [];
  return {
    async newContext(options = {}) {
      const dir = await mkdtemp(join(tmpdir(), "amen-test-"));
      const context = await chromium.launchPersistentContext(dir, { executablePath, baseURL, viewport: { width: 1280, height: 720 }, ...options });
      await context.addInitScript(() => { delete window.Translator; });      // Ulaa has a real one, which would fetch 100 MB; translate.spec.js has a stand-in
      open.push({ context, dir });
      return context;
    },
    async close() { for (const { context, dir } of open) { await context.close().catch(() => {}); await rm(dir, { recursive: true, force: true, maxRetries: 5 }).catch(() => {}); } }
  };
}

export const test = !executablePath ? base : base.extend({
  browser: [async ({}, use) => { const b = profiles("http://127.0.0.1:4180"); await use(b); await b.close(); }, { scope: "worker" }],
  context: async ({ baseURL }, use) => { const b = profiles(baseURL); await use(await b.newContext()); await b.close(); },
  page: async ({ context }, use) => {
    const page = await context.newPage(), on = page.on.bind(page);
    /* a script that Ulaa adds to every page breaks with this message, even on a page with nothing in it */
    page.on = (event, fn) => on(event, event === "pageerror" ? e => { if (e.message !== "Identifier 'imageData' has already been declared") fn(e); } : fn);
    await use(page);
  }
});
export { expect };
