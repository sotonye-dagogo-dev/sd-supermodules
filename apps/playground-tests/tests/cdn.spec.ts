import {
  assertResponsiveNoOverflow,
  CDN_URL,
  chooseSelectByLabel,
  expect,
  expectNoSeriousAxe,
  gotoCdn,
  parseLayoutShift,
  saveScreenshot,
  test,
} from "./fixtures.js";

test.describe("CDN playground", () => {
  test.use({ allowedOrigin: CDN_URL });

  const pages = [
    {
      name: "blog",
      path: "/blog.html",
      slots: ["blog-banner", "blog-sidebar"],
      placements: ["banner", "sidebar"],
    },
    {
      name: "feed",
      path: "/feed.html",
      slots: ["feed-post"],
      placements: ["feed_post"],
    },
    {
      name: "gallery",
      path: "/gallery.html",
      slots: ["gallery-card"],
      placements: ["gallery_card"],
    },
  ];

  for (const item of pages) {
    test(`[ads-cdn-pages] mounts ${item.name} slots from the built CDN script`, async ({
      page,
    }, testInfo) => {
      await gotoCdn(page, item.path);
      await expect(page.getByTestId("cdn-page")).toHaveAttribute("data-page", item.name);
      for (const slotId of item.slots) {
        const slot = page.locator(`[data-sd-ad-slot="${slotId}"]`);
        await expect(slot).toHaveAttribute("data-sd-ad-state", "filled");
        await expect(slot.locator("[data-sd-ad-provider]").first()).toBeVisible();
      }
      await expect(page.locator(".pg-slot [data-sd-ad-provider]")).toHaveCount(item.slots.length);
      const slots = await page.locator(".pg-slot").evaluateAll((elements) =>
        elements.map((element) => ({
          placement: element.getAttribute("data-sd-ad-placement"),
          minHeight: getComputedStyle(element).minHeight,
        })),
      );
      expect(slots.map((slot) => slot.placement)).toEqual(item.placements);
      for (const slot of slots) {
        expect(Number.parseFloat(slot.minHeight)).toBeGreaterThan(100);
      }
      await expect(page.getByTestId("fake-network-unit")).toContainText(
        "Fake network ad (stand-in for AdSense)",
      );
      await page.waitForTimeout(400);
      const shift = parseLayoutShift(await page.getByTestId("layout-shift-meter").textContent());
      expect(shift).toBeLessThan(0.1);
      await assertResponsiveNoOverflow(page);
      await saveScreenshot(page, testInfo, `cdn-${item.name}`);
    });
  }

  test("[ads-consent-gate] blocks third-party script nodes with consent off", async ({
    page,
  }, testInfo) => {
    await gotoCdn(page, "/blog.html");
    await expect(page.getByTestId("consent-state")).toHaveText("Consent gate: closed");
    await expect(page.locator("iframe[data-sd-ad-network]")).toHaveCount(0);
    const externalScripts = await page.evaluate(() =>
      Array.from(document.querySelectorAll("script[src]"))
        .map((script) => script.getAttribute("src") ?? "")
        .filter((src) => src.startsWith("http://") || src.startsWith("https://")),
    );
    expect(externalScripts).toEqual([]);
    await page.getByLabel("Advertising consent", { exact: true }).check();
    await expect(page.getByTestId("consent-state")).toHaveText("Consent gate: open");
    await expect(page.getByTestId("event-log")).toContainText("ad.network.script_loaded");
    await expect(page.locator("iframe[data-sd-ad-network]").first()).toBeVisible();
    await page.getByLabel("Advertising consent", { exact: true }).uncheck();
    await expect(page.getByTestId("consent-state")).toHaveText("Consent gate: closed");
    await expect(page.locator("iframe[data-sd-ad-network]")).toHaveCount(0);
    await saveScreenshot(page, testInfo, "cdn-consent-gate");
  });

  test("[ads-house-fallback] fills house ads when the network has no fill", async ({
    page,
  }, testInfo) => {
    await gotoCdn(page, "/feed.html");
    await chooseSelectByLabel(page, "Fake network mode", "no-fill");
    await expect(page.getByTestId("event-log")).toContainText("network_no_fill");
    const slot = page.locator('[data-sd-ad-slot="feed-post"]');
    await expect(slot).toHaveAttribute("data-sd-ad-state", "filled");
    await expect(slot.locator('[data-sd-ad-provider="house"]')).toBeVisible();
    await saveScreenshot(page, testInfo, "cdn-house-fallback");
  });

  test("[ads-adblock-fallback] falls back to house ads when ad block is on", async ({
    page,
  }, testInfo) => {
    await gotoCdn(page, "/gallery.html");
    await page.getByLabel("Simulate ad blocker", { exact: true }).check();
    await expect(page.getByTestId("event-log")).toContainText("ad_block_house_fallback");
    const slot = page.locator('[data-sd-ad-slot="gallery-card"]');
    await expect(slot).toHaveAttribute("data-sd-ad-state", "filled");
    await expect(slot.locator('[data-sd-ad-provider="house"]')).toBeVisible();
    await saveScreenshot(page, testInfo, "cdn-adblock-fallback");
  });

  test("[ads-event-dedupe] records one impression and one click per event", async ({
    page,
  }, testInfo) => {
    await gotoCdn(page, "/blog.html");
    await expect(
      page.locator('[data-testid="event-log"] li[data-event-name="ad.impression"]'),
    ).toHaveCount(2);
    await page.getByRole("button", { name: "Run fill" }).click();
    await expect(page.getByTestId("event-log")).toContainText("Duplicate impression skipped");
    await expect(
      page.locator('[data-testid="event-log"] li[data-event-name="ad.impression"]'),
    ).toHaveCount(2);
    const link = page.locator('.pg-slot[data-sd-ad-slot="blog-banner"] a').first();
    await expect(link).toBeVisible();
    const urlBefore = page.url();
    await link.click();
    await expect(
      page.locator('[data-testid="event-log"] li[data-event-name="ad.click"]'),
    ).toHaveCount(1);
    expect(page.url()).toBe(urlBefore);
    await saveScreenshot(page, testInfo, "cdn-event-dedupe");
  });

  test("[theming-host-a] switches CSS variables with theme and dark mode", async ({
    page,
  }, testInfo) => {
    await gotoCdn(page, "/blog.html");
    const readToken = (token: string) =>
      page.evaluate(
        (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim(),
        token,
      );
    expect(await readToken("--color-background")).not.toBe("");
    await page.getByRole("combobox", { name: "Theme", exact: true }).selectOption("host-a");
    expect(await readToken("--color-background")).toBe("#f4efe4");
    await page.getByRole("button", { name: "Switch to dark" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    expect(await readToken("--color-background")).toBe("#14110f");
    await page.getByRole("combobox", { name: "Theme", exact: true }).selectOption("host-b");
    await page.getByRole("button", { name: "Switch to light" }).click();
    expect(await readToken("--color-background")).toBe("#f5f3ff");
    expect(await readToken("--color-primary")).toBe("#7c3aed");
    await saveScreenshot(page, testInfo, "cdn-theme-switch");
  });

  test("[payments-reset] resets controls, theme, and event log", async ({ page }, testInfo) => {
    await gotoCdn(page, "/blog.html");
    await page.getByLabel("Advertising consent", { exact: true }).check();
    await page.getByLabel("Simulate ad blocker", { exact: true }).check();
    await page.getByRole("combobox", { name: "Theme", exact: true }).selectOption("host-b");
    await page.getByRole("button", { name: "Switch to dark" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await page.getByRole("button", { name: "Reset" }).click();
    await expect(page.getByLabel("Advertising consent", { exact: true })).not.toBeChecked();
    await expect(page.getByLabel("Simulate ad blocker", { exact: true })).not.toBeChecked();
    await expect(page.getByRole("combobox", { name: "Theme", exact: true })).toHaveValue("default");
    await expect(page.locator("html")).toHaveAttribute("data-playground-theme", "default");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await expect(page.getByTestId("event-log")).not.toContainText("ad.network.script_loaded");
    await expect(page.getByTestId("event-log")).not.toContainText("ad_block_house_fallback");
    await expect(page.locator("iframe[data-sd-ad-network]")).toHaveCount(0);
    await expectNoSeriousAxe(page, "CDN blog after reset");
    await saveScreenshot(page, testInfo, "cdn-reset");
  });
});
