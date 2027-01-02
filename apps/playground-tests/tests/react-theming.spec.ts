import { expect, gotoReact, saveScreenshot, test } from "./fixtures.js";

async function readToken(page: import("@playwright/test").Page, token: string): Promise<string> {
  return page.evaluate(
    (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim(),
    token,
  );
}

async function openThemingTab(page: import("@playwright/test").Page): Promise<void> {
  await page.getByRole("tab", { name: "Theming" }).click();
  await expect(page.getByRole("heading", { level: 2, name: "Theming" })).toBeVisible();
}

test.describe("React playground theming", () => {
  test("[theming-default-modes] default theme switches light and dark tokens", async ({
    page,
  }, testInfo) => {
    await gotoReact(page);
    await openThemingTab(page);
    const lightBackground = await readToken(page, "--color-background");
    const lightText = await readToken(page, "--color-text-primary");
    await expect(page.locator("html")).toHaveAttribute("data-playground-theme", "default");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await page.getByRole("button", { name: "Switch to dark" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    const darkBackground = await readToken(page, "--color-background");
    const darkText = await readToken(page, "--color-text-primary");
    expect(darkBackground).not.toBe(lightBackground);
    expect(darkText).not.toBe(lightText);
    await expect(page.locator(".playground-theme-preview")).toHaveCount(6);
    await expect(page.getByRole("button", { name: "Switch to light" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await saveScreenshot(page, testInfo, "theming-default-modes");
  });

  test("[theming-host-a] Host A theme maps aliases and values", async ({ page }, testInfo) => {
    await gotoReact(page);
    await openThemingTab(page);
    await page.getByRole("combobox", { name: "Theme", exact: true }).selectOption("host-a");
    await expect(page.locator("html")).toHaveAttribute("data-playground-theme", "host-a");
    await expect(page.getByRole("columnheader", { name: "Host variable" })).toBeVisible();
    await expect(page.getByRole("cell", { name: "--color-canvas", exact: true })).toBeVisible();
    expect(await readToken(page, "--color-background")).toBe("#f4efe4");
    expect(await readToken(page, "--color-text-primary")).toBe("#1c1917");
    await expect(page.locator(".playground-token-table")).toContainText("#f4efe4");
    await page.getByRole("button", { name: "Switch to dark" }).click();
    expect(await readToken(page, "--color-background")).toBe("#14110f");
    expect(await readToken(page, "--color-text-primary")).toBe("#f5f5f4");
    await saveScreenshot(page, testInfo, "theming-host-a");
  });

  test("[theming-host-b] Host B theme maps aliases and values", async ({ page }, testInfo) => {
    await gotoReact(page);
    await openThemingTab(page);
    await page.getByRole("combobox", { name: "Theme", exact: true }).selectOption("host-b");
    await expect(page.locator("html")).toHaveAttribute("data-playground-theme", "host-b");
    await expect(page.getByRole("cell", { name: "--color-bg", exact: true })).toBeVisible();
    await expect(page.getByRole("cell", { name: "--color-accent", exact: true })).toBeVisible();
    expect(await readToken(page, "--color-primary")).toBe("#7c3aed");
    expect(await readToken(page, "--color-background")).toBe("#f5f3ff");
    await page.getByRole("button", { name: "Switch to dark" }).click();
    expect(await readToken(page, "--color-primary")).toBe("#c4b5fd");
    expect(await readToken(page, "--color-background")).toBe("#0f0d24");
    await saveScreenshot(page, testInfo, "theming-host-b");
  });

  test("[theming-tailwind] Tailwind v4 example shows token import", async ({ page }, testInfo) => {
    await gotoReact(page);
    await openThemingTab(page);
    const example = page.getByLabel("Tailwind v4 theme example");
    await expect(example).toContainText(
      '@import "@sd-supermodules/shared/styles/tailwind-v4.css";',
    );
    await expect(example).toContainText("@theme");
    await expect(example).toContainText("--color-primary");
    await saveScreenshot(page, testInfo, "theming-tailwind");
  });
});
