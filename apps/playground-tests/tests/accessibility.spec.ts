import {
  CDN_URL,
  expect,
  expectNoSeriousAxe,
  gotoReact,
  gotoCdn,
  saveScreenshot,
  test,
} from "./fixtures.js";

const reactTabs = ["Ads", "Payments", "Theming", "Events and ledger"] as const;
const modes = ["light", "dark"] as const;
const cdnPages = [
  { name: "blog", path: "/blog.html" },
  { name: "feed", path: "/feed.html" },
  { name: "gallery", path: "/gallery.html" },
];

test.describe("React playground accessibility", () => {
  for (const tab of reactTabs) {
    for (const mode of modes) {
      test(`axe has no serious violations on React ${tab} in ${mode} mode`, async ({
        page,
      }, testInfo) => {
        await gotoReact(page);
        if (mode === "dark") {
          await page.getByRole("button", { name: "Switch to dark" }).click();
          await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
        }
        await page.getByRole("tab", { name: tab, exact: true }).click();
        await page.waitForTimeout(300);
        await expectNoSeriousAxe(page, `React ${tab} ${mode}`);
        await saveScreenshot(
          page,
          testInfo,
          `axe-react-${tab.toLowerCase().replaceAll(" ", "-")}-${mode}`,
        );
      });
    }
  }
});

test.describe("CDN playground accessibility", () => {
  test.use({ allowedOrigin: CDN_URL });
  for (const item of cdnPages) {
    for (const mode of modes) {
      test(`axe has no serious violations on CDN ${item.name} in ${mode} mode`, async ({
        page,
      }, testInfo) => {
        await gotoCdn(page, item.path);
        if (mode === "dark") {
          await page.getByRole("button", { name: "Switch to dark" }).click();
          await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
        }
        await page.waitForTimeout(300);
        await expectNoSeriousAxe(page, `CDN ${item.name} ${mode}`);
        await saveScreenshot(page, testInfo, `axe-cdn-${item.name}-${mode}`);
      });
    }
  }
});
