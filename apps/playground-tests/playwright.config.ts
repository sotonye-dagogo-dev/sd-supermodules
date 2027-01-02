import { defineConfig } from "@playwright/test";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(here, "../..");
const executablePath = process.env.PLAYGROUND_BROWSER_EXECUTABLE;

export default defineConfig({
  testDir: "./tests",
  timeout: 60_000,
  expect: { timeout: 8_000 },
  fullyParallel: false,
  workers: process.env.CI ? 1 : undefined,
  retries: 0,
  reporter: [["list"]],
  use: {
    browserName: "chromium",
    headless: true,
    launchOptions: {
      args: ["--no-sandbox"],
      ...(executablePath ? { executablePath } : {}),
    },
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "mobile-375x812",
      use: { viewport: { width: 375, height: 812 } },
    },
    {
      name: "desktop-1280x800",
      use: { viewport: { width: 1280, height: 800 } },
    },
  ],
  webServer: [
    {
      command:
        "npm run preview --workspace @sd-supermodules/playground-react -- --port 4173 --strictPort",
      url: "http://127.0.0.1:4173",
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
      cwd: repoRoot,
    },
    {
      command: "node apps/playground-tests/scripts/serve-cdn.mjs",
      url: "http://127.0.0.1:4174",
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
      cwd: repoRoot,
    },
  ],
});
