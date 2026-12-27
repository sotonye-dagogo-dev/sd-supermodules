import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { DARK_TOKENS, LIGHT_TOKENS } from "@sd-supermodules/shared";
import {
  AdLabel,
  BannerAd,
  CommentItemAd,
  FeedPostAd,
  GalleryCardAd,
  SidebarAd,
} from "../src/ui/index.js";
import type { AdSlotProps } from "../src/ui/index.js";
import {
  HouseAdEditorPage,
  HouseAdsListPage,
  ReportPage,
  SlotsPage,
} from "../src/admin/ui/index.js";
import type { AdRecord } from "@sd-supermodules/shared";
import { createCandidate } from "./helpers.js";

const root = join(import.meta.dirname, "..");

function renderComponent<P extends object>(component: (props: P) => ReactNode, props: P): string {
  return renderToStaticMarkup(createElement(component, props));
}

function relativeLuminance(hex: string): number {
  const value = hex.replace("#", "");
  const channels = [0, 2, 4].map(
    (start) => Number.parseInt(value.slice(start, start + 2), 16) / 255,
  );
  const linear = channels.map((channel) =>
    channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4,
  );
  return 0.2126 * (linear[0] ?? 0) + 0.7152 * (linear[1] ?? 0) + 0.0722 * (linear[2] ?? 0);
}

function contrast(foreground: string, background: string): number {
  const first = relativeLuminance(foreground);
  const second = relativeLuminance(background);
  const lighter = Math.max(first, second);
  const darker = Math.min(first, second);
  return (lighter + 0.05) / (darker + 0.05);
}

describe("ads native UI components", () => {
  const ad = createCandidate({
    creative: {
      type: "image",
      url: "https://cdn.example/creative.png",
      altText: "Creative image alt",
      headline: "Headline text",
      body: "Body text",
    },
  });

  it("renders all five placements with the configured Sponsored label and safe link", () => {
    const cases: [typeof FeedPostAd, string][] = [
      [FeedPostAd, "feed_post"],
      [CommentItemAd, "comment_item"],
      [GalleryCardAd, "gallery_card"],
      [BannerAd, "banner"],
      [SidebarAd, "sidebar"],
    ];
    for (const [Component, placement] of cases) {
      const markup = renderComponent(Component, {
        ad,
        label: "Promoted",
        sizeHints: { minHeight: 180, aspectRatio: "3:2" },
      } satisfies AdSlotProps);
      expect(markup).toContain(`ads-slot--${placement}`);
      expect(markup).toContain(`data-ad-placement="${placement}"`);
      expect(markup).toContain('data-ad-state="filled"');
      expect(markup).toContain(">Promoted</span>");
      expect(markup).toContain("Creative image alt");
      expect(markup).toContain('loading="lazy"');
      expect(markup).toContain('rel="sponsored noopener noreferrer"');
      expect(markup).toContain('target="_blank"');
      expect(markup).toContain("min-height:180px");
      expect(markup).toContain("aspect-ratio:3 / 2");
    }
  });

  it("falls back to the Sponsored label and alt text from the creative or label", () => {
    const noLabel = createCandidate({
      label: "",
      creative: { type: "text", headline: "Only headline" },
      targetUrl: undefined,
    });
    const markup = renderComponent(CommentItemAd, { ad: noLabel, sizeHints: { width: 320 } });
    expect(markup).toContain(">Sponsored</span>");
    expect(markup).toContain("ads-link--static");
    expect(markup).toContain("max-width:320px");

    const altFallback = createCandidate({
      creative: { type: "image", url: "https://cdn.example/a.png", headline: "Headline" },
    });
    expect(renderComponent(BannerAd, { ad: altFallback })).toContain('alt="Headline"');
    expect(renderComponent(AdLabel, {})).toContain(">Sponsored</span>");
    expect(renderComponent(AdLabel, { text: "  " })).toContain(">Sponsored</span>");
  });

  it("renders loading, empty, failed, and network states without injecting scripts", () => {
    const loading = renderComponent(FeedPostAd, { state: "loading", sizeHints: { height: 120 } });
    expect(loading).toContain('data-ad-state="loading"');
    expect(loading).toContain('aria-busy="true"');
    expect(loading).toContain("Loading ad");
    expect(loading).toContain("min-height:120px");

    const empty = renderComponent(FeedPostAd, { state: "empty" });
    expect(empty).toContain('data-ad-state="empty"');
    expect(empty).toContain("ads-empty");

    const filledWithoutAd = renderComponent(FeedPostAd, { state: "filled" });
    expect(filledWithoutAd).toContain('data-ad-state="empty"');

    const failed = renderComponent(FeedPostAd, { state: "failed" });
    expect(failed).toContain('data-ad-state="failed"');
    expect(failed).toContain("Advertisement unavailable");

    const network = createCandidate({
      provider: "adsense",
      network: { kind: "adsense", clientId: "ca-pub-test", adUnit: "123" },
      script: { src: "https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js" },
      creative: undefined,
      targetUrl: undefined,
    });
    const networkMarkup = renderComponent(FeedPostAd, { ad: network, label: "Ad" });
    expect(networkMarkup).toContain('data-ad-network="true"');
    expect(networkMarkup).toContain("ads-network");
    expect(networkMarkup).not.toContain("<script");
    expect(networkMarkup).toContain('aria-label="Ad advertisement"');

    const textOnly = createCandidate({ targetUrl: undefined, creative: undefined });
    expect(renderComponent(FeedPostAd, { ad: textOnly })).toContain("ads-link--static");
  });
});

describe("ads admin pages", () => {
  const record: AdRecord = {
    id: "house-1",
    slotId: "feed-top",
    provider: "house",
    status: "active",
    startsAt: "2026-12-27T00:00:00.000Z",
    endsAt: "2026-12-31T00:00:00.000Z",
    headline: "Admin headline",
    body: "Admin body",
    targetUrl: "https://example.test/admin",
    placements: ["feed_post"],
    priority: 4,
    targeting: { pages: ["/feed"], categories: ["news"], locales: ["en-NG"] },
  };

  it("lists house ads with edit link or button and handles empty and denied states", () => {
    const linked = renderComponent(HouseAdsListPage, {
      allowed: true,
      ads: [record],
      editHref: (id) => `/admin/ads/house/${id}`,
    });
    expect(linked).toContain("<caption");
    expect(linked).toContain("house-1");
    expect(linked).toContain("feed_post");
    expect(linked).toContain('href="/admin/ads/house/house-1"');
    expect(linked).toContain("Edit house-1");

    const buttoned = renderComponent(HouseAdsListPage, {
      allowed: true,
      ads: [record],
      onEdit: () => undefined,
    });
    expect(buttoned).toContain("<button");
    expect(buttoned).toContain("Edit house-1");

    const readOnly = renderComponent(HouseAdsListPage, { allowed: true, ads: [record] });
    expect(readOnly).toContain("Read only");

    const empty = renderComponent(HouseAdsListPage, { allowed: true, ads: [] });
    expect(empty).toContain("No house ads yet.");

    const denied = renderComponent(HouseAdsListPage, {
      allowed: false,
      deniedMessage: "Admins only.",
      ads: [record],
    });
    expect(denied).toContain("Access denied");
    expect(denied).toContain("Admins only.");
    expect(denied).toContain('role="alert"');
    expect(denied).not.toContain("<table");
  });

  it("renders the house ad editor with labelled fields and ad defaults", () => {
    const editor = renderComponent(HouseAdEditorPage, {
      allowed: true,
      ad: record,
      onSave: () => undefined,
    });
    expect(editor).toContain("Edit house ad house-1");
    expect(editor).toContain("Admin headline");
    expect(editor).toContain("Admin body");
    expect(editor).toContain("/feed");
    expect(editor).toContain("news");
    expect(editor).toContain('value="feed_post"');
    expect(editor).toContain("checked");
    expect(editor).toContain("Save house ad");
    expect(editor).toContain("readOnly");
    expect(editor).toContain('for="');

    const newAd = renderComponent(HouseAdEditorPage, {
      allowed: true,
      onSave: () => undefined,
      onCancel: () => undefined,
    });
    expect(newAd).toContain("New house ad");
    expect(newAd).toContain("Cancel");
    expect(newAd).not.toContain("disabled");

    const saving = renderComponent(HouseAdEditorPage, { allowed: true, saving: true });
    expect(saving).toContain("disabled");

    const denied = renderComponent(HouseAdEditorPage, { allowed: false });
    expect(denied).toContain("Access denied");
  });

  it("renders slots and report pages with values, empty states, and access checks", () => {
    const slots = renderComponent(SlotsPage, {
      allowed: true,
      slots: [
        {
          id: "slot-1",
          placement: "banner",
          sizeHints: { width: 300, height: 250 },
          state: "filled",
          createdAt: "2026-12-27T10:00:00.000Z",
          updatedAt: "2026-12-27T10:00:00.000Z",
        },
      ],
    });
    expect(slots).toContain("slot-1");
    expect(slots).toContain("banner");
    expect(slots).toContain("300 x 250");
    expect(renderComponent(SlotsPage, { allowed: true, slots: [] })).toContain("No ad slots yet.");
    expect(renderComponent(SlotsPage, { allowed: false, slots: [] })).toContain("Access denied");

    const report = renderComponent(ReportPage, {
      allowed: true,
      reports: [
        {
          slotId: "feed-top",
          day: "2026-12-27",
          impressions: 100,
          clicks: 25,
          clickRate: 0.25,
          updatedAt: "2026-12-27T10:00:00.000Z",
        },
      ],
    });
    expect(report).toContain("feed-top");
    expect(report).toContain("2026-12-27");
    expect(report).toContain("100");
    expect(report).toContain("25.00%");
    expect(report).toContain("<caption");
    expect(renderComponent(ReportPage, { allowed: true, reports: [] })).toContain(
      "No ad events yet.",
    );
    expect(renderComponent(ReportPage, { allowed: false, reports: [] })).toContain("Access denied");
  });
});

describe("ads UI static quality gate", () => {
  const css = readFileSync(join(root, "styles", "ads.css"), "utf8");
  const componentFiles = [
    "src/ui/AdLabel.tsx",
    "src/ui/AdSlot.tsx",
    "src/ui/FeedPostAd.tsx",
    "src/ui/CommentItemAd.tsx",
    "src/ui/GalleryCardAd.tsx",
    "src/ui/BannerAd.tsx",
    "src/ui/SidebarAd.tsx",
    "src/admin/ui/AdminDenied.tsx",
    "src/admin/ui/HouseAdsListPage.tsx",
    "src/admin/ui/HouseAdEditorPage.tsx",
    "src/admin/ui/SlotsPage.tsx",
    "src/admin/ui/ReportPage.tsx",
  ];
  const components = componentFiles.map((file) => readFileSync(join(root, file), "utf8"));
  const combined = [css, ...components].join("\n");

  it("uses shared token variables only and avoids raw colors and unsafe styles", () => {
    expect(css).not.toMatch(/#[0-9a-f]{3,8}\b/i);
    expect(css).not.toMatch(/\b(?:rgb|rgba|hsl|hsla|oklch)\(/i);
    expect(css).not.toContain("transition: all");
    expect(css).not.toContain("100vw");
    expect(css).not.toMatch(/font-family:\s*["'][^"']+/i);
    expect(combined).not.toMatch(/tabIndex=\{?[1-9]/);
    expect(components.some((source) => source.includes("use client"))).toBe(true);
  });

  it("declares focus-visible, reduced motion, and responsive rules", () => {
    expect(css).toContain(":focus-visible");
    expect(css).toContain("prefers-reduced-motion: reduce");
    expect(css).toContain("min-width: 0");
    expect(css).toContain("overflow-wrap: break-word");
    expect(css).toContain("@media (max-width: 30rem)");
    expect(css).toContain("grid-template-columns: 1fr");
    expect(css).toContain("max-width: 100%");
  });

  it("keeps shared token names from the default theme", () => {
    for (const token of [
      "--color-surface",
      "--color-background",
      "--color-text-primary",
      "--color-text-muted",
      "--color-border",
      "--color-focus",
      "--color-primary",
      "--color-text-on-primary",
      "--color-danger",
      "--spacing-4",
      "--radius-lg",
      "--text-2xl",
      "--leading-normal",
      "--font-sans",
      "--font-weight-semibold",
      "--motion-duration-fast",
      "--motion-easing-standard",
      "--elevation-1",
    ]) {
      expect(combined).toContain(token);
    }
  });

  it("meets WCAG AA contrast for label, body, and admin text pairs in light and dark themes", () => {
    for (const tokens of [LIGHT_TOKENS, DARK_TOKENS]) {
      expect(
        contrast(tokens["--color-primary"] ?? "", tokens["--color-text-on-primary"] ?? ""),
      ).toBeGreaterThanOrEqual(4.5);
      expect(
        contrast(tokens["--color-surface"] ?? "", tokens["--color-text-primary"] ?? ""),
      ).toBeGreaterThanOrEqual(4.5);
      expect(
        contrast(tokens["--color-surface"] ?? "", tokens["--color-text-muted"] ?? ""),
      ).toBeGreaterThanOrEqual(4.5);
      expect(
        contrast(tokens["--color-background"] ?? "", tokens["--color-text-primary"] ?? ""),
      ).toBeGreaterThanOrEqual(4.5);
      expect(
        contrast(tokens["--color-danger"] ?? "", tokens["--color-text-on-danger"] ?? ""),
      ).toBeGreaterThanOrEqual(4.5);
      expect(
        contrast(tokens["--color-focus"] ?? "", tokens["--color-surface"] ?? ""),
      ).toBeGreaterThanOrEqual(3);
    }
  });
});
