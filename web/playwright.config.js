import { defineConfig } from "@playwright/test";

/* Runs the built page against Amen with the stand-in model (dev/server.mjs), so no key is needed.
   Needs a browser, one of:
     npm test                    Playwright's own (run "npx playwright install chromium" once)
     CHROME=1 npm test           the Google Chrome on this computer
     CHROME=/path/to/it npm test any other Chromium browser, such as Ulaa: the program inside the .app */
const chrome = process.env.CHROME;
const browser = !chrome ? {} : chrome.includes("/") ? { launchOptions: { executablePath: chrome } } : { channel: "chrome" };

export default defineConfig({
  testDir: "./tests",
  outputDir: "./test-results",
  timeout: 30000,
  workers: 2,
  use: { baseURL: "http://127.0.0.1:4180", ...browser },
  webServer: [
    { command: "node ../dev/server.mjs", url: "http://127.0.0.1:9180/server/amen/health", env: { PORT: "9180", AMEN_STAND_IN: "1", AMEN_API_KEY: "", AMEN_OWNER: "owner@example.com", AMEN_GUEST_DAILY: "500", AMEN_MEMBER_DAILY: "500", AMEN_VOICE_DAILY: "500" } },
    { command: "npx vite build --outDir ../.build/web --emptyOutDir && npx vite preview --outDir ../.build/web --port 4180 --strictPort --host 127.0.0.1", url: "http://127.0.0.1:4180/", env: { VITE_AMEN_API: "/server/amen", AMEN_DEV_API: "http://127.0.0.1:9180" }, timeout: 60000 }
  ]
});
