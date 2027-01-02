import { test as base, expect, type Page, type TestInfo } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";

export const REACT_URL = "http://127.0.0.1:4173";
export const CDN_URL = "http://127.0.0.1:4174";

type Options = {
  allowedOrigin: string;
};

export const test = base.extend<Options & { pageGuard: void }>({
  allowedOrigin: [REACT_URL, { option: true }],
  pageGuard: [
    async ({ page, allowedOrigin }, use) => {
      const outsideRequests: string[] = [];
      const pageErrors: string[] = [];
      page.on("request", (request) => {
        const url = new URL(request.url());
        if (
          (url.protocol === "http:" || url.protocol === "https:") &&
          url.origin !== allowedOrigin
        ) {
          outsideRequests.push(request.url());
        }
      });
      page.on("pageerror", (error) => {
        pageErrors.push("pageerror: " + error.message);
      });
      page.on("console", (message) => {
        if (message.type() === "error") {
          pageErrors.push("console: " + message.text());
        }
      });
      await use();
      expect(outsideRequests, "requests outside the app origin").toEqual([]);
      expect(pageErrors, "browser console and page errors").toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

export async function gotoReact(page: Page, path = "/"): Promise<void> {
  await page.goto(REACT_URL + path, { waitUntil: "networkidle" });
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("SD Supermodules Playground");
  await expect(
    page.getByRole("status").filter({ hasText: "Test playground. Fake data. Not a product." }),
  ).toBeVisible();
}

export async function gotoCdn(page: Page, path: string): Promise<void> {
  await page.goto(CDN_URL + path, { waitUntil: "networkidle" });
  await expect(
    page.getByRole("status").filter({ hasText: "Test playground. Fake data. Not a product." }),
  ).toBeVisible();
}

export async function openPaymentsTab(page: Page): Promise<void> {
  await page.getByRole("tab", { name: "Payments" }).click();
  await expect(page.getByRole("heading", { level: 2, name: "Payments" })).toBeVisible();
}

export async function chooseSelectByLabel(page: Page, label: string, value: string): Promise<void> {
  const select = page.getByRole("combobox", { name: label, exact: true });
  await select.selectOption(value);
}

export async function expectNoSeriousAxe(page: Page, label: string): Promise<void> {
  const results = await new AxeBuilder({ page }).analyze();
  const serious = results.violations.filter(
    (violation) => violation.impact === "serious" || violation.impact === "critical",
  );
  expect(
    serious.map((violation) => ({
      id: violation.id,
      impact: violation.impact,
      nodes: violation.nodes.map((node) => node.target.join(" ")),
    })),
    "serious or critical axe violations on " + label,
  ).toEqual([]);
}

export async function saveScreenshot(page: Page, testInfo: TestInfo, name: string): Promise<void> {
  const path = testInfo.outputPath("screenshots", testInfo.project.name, name + ".png");
  mkdirSync(dirname(path), { recursive: true });
  await page.screenshot({ path, fullPage: true });
  await testInfo.attach(name + ".png", { path, contentType: "image/png" });
}

export async function waitForAdsFill(page: Page, expectedSource: string): Promise<void> {
  await expect(page.getByTestId("ads-fill-summary")).toContainText(
    "Last fill: filled from " + expectedSource,
  );
}

export function parseLayoutShift(text: string | null): number {
  const match = /Layout shift:\s*([0-9.]+)/.exec(text ?? "");
  if (!match) {
    throw new Error("Layout shift meter text is missing: " + String(text));
  }
  return Number(match[1]);
}

export async function assertResponsiveNoOverflow(page: Page): Promise<void> {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow, "horizontal overflow in pixels").toBeLessThanOrEqual(1);
}
