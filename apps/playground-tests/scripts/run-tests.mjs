import { existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { chromium } from "@playwright/test";

const SKIPPED_CHECKS = [
  "ads-sponsored-label",
  "ads-consent-gate",
  "ads-house-fallback",
  "ads-empty-fill",
  "ads-consent-modes",
  "ads-adblock-fallback",
  "ads-source-timeout",
  "ads-frequency-cap",
  "ads-event-dedupe",
  "ads-reserved-space",
  "ads-cdn-pages",
  "payments-paystack-success",
  "payments-paystack-failure",
  "payments-monnify-test-mode",
  "payments-webhook-replay",
  "payments-wallet-actions",
  "payments-double-click",
  "payments-escrow-flow",
  "payments-bank-transfer-states",
  "payments-ledger-balance",
  "payments-reconciliation",
  "payments-reset",
  "theming-default-modes",
  "theming-host-a",
  "theming-host-b",
  "theming-tailwind",
  "axe-react-ads-light-and-dark",
  "axe-react-payments-light-and-dark",
  "axe-react-theming-light-and-dark",
  "axe-react-events-light-and-dark",
  "axe-cdn-blog-feed-gallery-light-and-dark",
  "responsive-375x812",
  "responsive-1280x800",
  "outside-origin-requests",
  "scenario-screenshots",
];

function findBrowser() {
  const candidates = [
    process.env.PLAYGROUND_BROWSER_EXECUTABLE,
    chromium.executablePath(),
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    "/usr/bin/google-chrome",
    "/usr/bin/google-chrome-stable",
  ].filter(Boolean);
  return candidates.find((candidate) => existsSync(candidate));
}

const executable = findBrowser();
if (!executable) {
  console.log("Playground browser tests SKIPPED: no Chromium executable was found.");
  console.log("Install Playwright browsers with: npx playwright install --with-deps chromium");
  console.log("Skipped checks:");
  for (const check of SKIPPED_CHECKS) {
    console.log("SKIPPED: " + check);
  }
  console.log("Skipped checks are not reported as passed.");
  process.exit(0);
}

console.log("Playground browser tests use Chromium at: " + executable);
const result = spawnSync("npx", ["playwright", "test", ...process.argv.slice(2)], {
  stdio: "inherit",
  env: { ...process.env, PLAYGROUND_BROWSER_EXECUTABLE: executable },
});
process.exit(result.status ?? 1);
