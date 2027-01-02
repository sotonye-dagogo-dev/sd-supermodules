import {
  assertResponsiveNoOverflow,
  expect,
  expectNoSeriousAxe,
  gotoReact,
  parseLayoutShift,
  saveScreenshot,
  test,
  waitForAdsFill,
} from "./fixtures.js";

test.describe("React playground ads", () => {
  test("[ads-sponsored-label] shows Sponsored labels and reserved space on all placements", async ({
    page,
  }, testInfo) => {
    await gotoReact(page);
    await waitForAdsFill(page, "house");
    const slots = page.locator("#panel-ads .ads-slot");
    await expect(slots).toHaveCount(5);
    const placements = ["banner", "sidebar", "feed_post", "comment_item", "gallery_card"];
    for (const placement of placements) {
      const slot = page.locator(`#panel-ads .ads-slot[data-ad-placement="${placement}"]`);
      await expect(slot).toBeVisible();
      await expect(slot.locator(".ads-label")).toHaveText("Sponsored");
      const minHeight = await slot.evaluate((element) => getComputedStyle(element).minHeight);
      expect(Number.parseFloat(minHeight)).toBeGreaterThan(100);
    }
    await assertResponsiveNoOverflow(page);
    await expectNoSeriousAxe(page, "React Ads tab");
    await saveScreenshot(page, testInfo, "ads-sponsored-label");
  });

  test("[ads-reserved-space] keeps layout shift below 0.1", async ({ page }, testInfo) => {
    await gotoReact(page);
    await waitForAdsFill(page, "house");
    await page.waitForTimeout(500);
    const meter = page.getByTestId("layout-shift-meter");
    await expect(meter).toBeVisible();
    const shift = parseLayoutShift(await meter.textContent());
    expect(shift).toBeLessThan(0.1);
    await saveScreenshot(page, testInfo, "ads-reserved-space");
  });

  test("[ads-consent-gate] blocks third-party script nodes with consent off", async ({
    page,
  }, testInfo) => {
    await gotoReact(page);
    await waitForAdsFill(page, "house");
    const consent = page.getByRole("combobox", { name: "Consent mode", exact: true });
    await expect(consent).toHaveValue("off");
    await expect(page.getByTestId("consent-state")).toHaveText("Consent gate: closed");
    const externalScripts = await page.evaluate(() =>
      Array.from(document.querySelectorAll("script[src]"))
        .map((script) => script.getAttribute("src") ?? "")
        .filter((src) => src.startsWith("http://") || src.startsWith("https://")),
    );
    expect(externalScripts).toEqual([]);
    await consent.selectOption("all");
    await page.getByRole("button", { name: "Run ad fill" }).click();
    await waitForAdsFill(page, "fake-network");
    await expect(page.getByTestId("consent-state")).toHaveText("Consent gate: open");
    await expect(page.locator("#panel-ads .ads-network").first()).toBeVisible();
    await expect(page.getByTestId("fake-network-unit")).toContainText(
      "Fake network ad (stand-in for AdSense)",
    );
    await consent.selectOption("off");
    await page.getByRole("button", { name: "Run ad fill" }).click();
    await waitForAdsFill(page, "house");
    await saveScreenshot(page, testInfo, "ads-consent-gate");
  });

  test("[ads-consent-modes] analytics only keeps advertising denied", async ({
    page,
  }, testInfo) => {
    await gotoReact(page);
    await waitForAdsFill(page, "house");
    const consent = page.getByRole("combobox", { name: "Consent mode", exact: true });
    await consent.selectOption("analytics");
    await expect(page.getByTestId("consent-state")).toHaveText("Consent gate: analytics only");
    await page.getByRole("button", { name: "Run ad fill" }).click();
    await waitForAdsFill(page, "house");
    await expect(page.locator("#panel-ads .ads-slot[data-ad-state='filled']")).toHaveCount(5);
    await expect(page.getByTestId("event-log")).toContainText("filled from house");
    await expect(page.locator("#panel-ads .ads-network")).toHaveCount(0);
    await saveScreenshot(page, testInfo, "ads-consent-modes");
  });

  test("[ads-empty-fill] shows the empty state when no source fills", async ({
    page,
  }, testInfo) => {
    await gotoReact(page);
    await waitForAdsFill(page, "house");
    await page
      .getByRole("combobox", { name: "Fake network mode", exact: true })
      .selectOption("no-fill");
    await page.getByRole("combobox", { name: "House source", exact: true }).selectOption("empty");
    await page.getByRole("button", { name: "Run ad fill" }).click();
    await expect(page.getByTestId("ads-fill-summary")).toContainText("Last fill: empty from none");
    await expect(page.locator("#panel-ads .ads-slot[data-ad-state='empty']")).toHaveCount(5);
    await expect(page.locator("#panel-ads .ads-slot .ads-label")).toHaveCount(0);
    await page.waitForTimeout(400);
    const meter = page.getByTestId("layout-shift-meter");
    const shift = parseLayoutShift(await meter.textContent());
    expect(shift).toBeLessThan(0.1);
    await saveScreenshot(page, testInfo, "ads-empty-fill");
  });

  test("[ads-house-fallback] fills house ads when the network has no fill", async ({
    page,
  }, testInfo) => {
    await gotoReact(page);
    await waitForAdsFill(page, "house");
    await page
      .getByRole("combobox", { name: "Fake network mode", exact: true })
      .selectOption("no-fill");
    await page.getByRole("button", { name: "Run ad fill" }).click();
    await waitForAdsFill(page, "house");
    const notes = await page.locator("#panel-ads .playground-slot-note").allTextContents();
    expect(notes).toHaveLength(5);
    for (const note of notes) {
      expect(note).toContain("filled from house");
    }
    await expect(page.locator("#panel-ads .ads-label:visible")).toHaveCount(5);
    await saveScreenshot(page, testInfo, "ads-house-fallback");
  });

  test("[ads-adblock-fallback] falls back to house ads when ad block is on", async ({
    page,
  }, testInfo) => {
    await gotoReact(page);
    await waitForAdsFill(page, "house");
    await page.getByLabel("Simulate ad blocker", { exact: true }).check();
    await page.getByRole("button", { name: "Run ad fill" }).click();
    await expect(page.locator("#panel-ads .playground-slot-note").first()).toContainText(
      "ad_block_house_fallback from house",
    );
    await expect(page.getByTestId("ads-fill-summary")).toContainText("filled from house");
    await saveScreenshot(page, testInfo, "ads-adblock-fallback");
  });

  test("[ads-source-timeout] falls back to the next source after a timeout", async ({
    page,
  }, testInfo) => {
    await gotoReact(page);
    await waitForAdsFill(page, "house");
    await page.getByLabel("Slow source timeout", { exact: true }).check();
    await page.getByRole("button", { name: "Run ad fill" }).click();
    await waitForAdsFill(page, "house");
    await expect(page.getByTestId("event-log")).toContainText("filled from house");
    await saveScreenshot(page, testInfo, "ads-source-timeout");
  });

  test("[ads-frequency-cap] stops impressions at the configured cap", async ({
    page,
  }, testInfo) => {
    await gotoReact(page);
    await waitForAdsFill(page, "house");
    await expect(
      page.locator('[data-testid="event-log"] li[data-event-name="ad.impression"]'),
    ).toHaveCount(5);
    const range = page.locator('#panel-ads input[type="range"]');
    await range.focus();
    await page.keyboard.press("Home");
    for (let step = 0; step < 4; step += 1) {
      await page.keyboard.press("ArrowRight");
    }
    await expect(page.locator("#panel-ads")).toContainText("Frequency cap: 5");
    await page.getByRole("button", { name: "New page view" }).click();
    await page.getByRole("button", { name: "Run ad fill" }).click();
    await expect(page.getByTestId("event-log")).toContainText("Frequency cap viewer_cap");
    await expect(
      page.locator('[data-testid="event-log"] li[data-event-name="ad.impression"]'),
    ).toHaveCount(5);
    await expect(
      page.locator('[data-testid="event-log"] li[data-event-name="ad.impression.skipped"]'),
    ).toHaveCount(5);
    await saveScreenshot(page, testInfo, "ads-frequency-cap");
  });

  test("[ads-event-dedupe] records one impression and one click event", async ({
    page,
  }, testInfo) => {
    await gotoReact(page);
    await waitForAdsFill(page, "house");
    await expect(
      page.locator('[data-testid="event-log"] li[data-event-name="ad.impression"]'),
    ).toHaveCount(5);
    await expect(page.getByTestId("event-log")).toContainText("after 50% viewability for 50 ms");
    await page.getByRole("button", { name: "Run ad fill" }).click();
    await expect(page.getByTestId("event-log")).toContainText("Duplicate impression skipped");
    await expect(
      page.locator('[data-testid="event-log"] li[data-event-name="ad.impression"]'),
    ).toHaveCount(5);
    const urlBefore = page.url();
    await page.locator("#panel-ads .ads-link").first().click();
    await expect(
      page.locator('[data-testid="event-log"] li[data-event-name="ad.click"]'),
    ).toHaveCount(1);
    expect(page.url()).toBe(urlBefore);
    await saveScreenshot(page, testInfo, "ads-event-dedupe");
  });
});
