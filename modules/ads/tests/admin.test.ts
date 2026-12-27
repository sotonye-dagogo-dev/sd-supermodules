import { describe, expect, it } from "vitest";
import { createAdsAdminService, createMemoryAdsStorage, createRoleGuard } from "../src/index.js";
import type { AdRecord } from "@sd-supermodules/shared";

const baseAd: AdRecord = {
  id: "house-1",
  slotId: "feed-top",
  provider: "house",
  status: "active",
  startsAt: "2026-12-27T00:00:00.000Z",
  endsAt: "2026-12-31T00:00:00.000Z",
  headline: "House ad",
  body: "Body",
  creativeType: "text",
  targetUrl: "https://example.test/landing",
  placements: ["feed_post"],
  priority: 3,
  targeting: { pages: ["/feed"] },
};

function setup(options: { roles?: string[] } = {}) {
  const storage = createMemoryAdsStorage();
  let counter = 0;
  const service = createAdsAdminService({
    storage,
    guard: createRoleGuard({
      allowedRoles: ["ads_viewer"],
      actions: { view: ["ads_viewer"], edit: options.roles ?? ["ads_editor"] },
    }),
    now: () => "2026-12-27T10:00:00.000Z",
    generateId: () => `audit-${(counter += 1)}`,
  });
  return { storage, service };
}

describe("ads admin service", () => {
  it("enforces the host role guard for view and edit", async () => {
    const { service } = setup();
    await expect(service.listHouseAds({ actorId: "u-1", roles: ["guest"] })).rejects.toMatchObject({
      code: "forbidden",
      name: "AdsAdminError",
    });
    await expect(
      service.saveHouseAd({ actorId: "u-2", roles: ["ads_viewer"] }, baseAd),
    ).rejects.toMatchObject({ code: "forbidden" });
    const denied = createAdsAdminService({
      storage: createMemoryAdsStorage(),
      guard: { canAccess: () => false },
    });
    await expect(denied.listSlots({ actorId: "u-1", roles: [] })).rejects.toMatchObject({
      code: "forbidden",
    });
  });

  it("creates and updates house ads with audit before and after records", async () => {
    const { service, storage } = setup();
    const editor = { actorId: "editor-1", roles: ["ads_editor"] };
    const viewer = { actorId: "viewer-1", roles: ["ads_viewer"] };

    const saved = await service.saveHouseAd(editor, baseAd);
    expect(saved).toMatchObject({
      id: "house-1",
      provider: "house",
      createdAt: "2026-12-27T10:00:00.000Z",
      updatedAt: "2026-12-27T10:00:00.000Z",
    });
    expect(await storage.ads.getAd("house-1")).toMatchObject({ headline: "House ad" });
    expect(await service.getHouseAd(viewer, "house-1")).toMatchObject({ id: "house-1" });
    expect(await service.getHouseAd(viewer, "missing")).toBeNull();

    const updated = await service.updateHouseAd(editor, "house-1", {
      headline: "Updated headline",
      priority: 9,
    });
    expect(updated.headline).toBe("Updated headline");
    expect(updated.priority).toBe(9);
    expect(updated.id).toBe("house-1");
    expect(updated.provider).toBe("house");

    const ads = await service.listHouseAds(viewer);
    expect(ads.items).toHaveLength(1);
    const audit = await service.listAudit(viewer);
    expect(audit.items).toHaveLength(2);
    expect(audit.items[0]).toMatchObject({
      id: "audit-1",
      actorId: "editor-1",
      action: "create",
      adId: "house-1",
      before: null,
    });
    expect(audit.items[1]).toMatchObject({
      id: "audit-2",
      action: "update",
      before: { headline: "House ad" },
      after: { headline: "Updated headline" },
    });

    await expect(
      service.updateHouseAd(editor, "missing", { headline: "Nope" }),
    ).rejects.toMatchObject({ code: "not_found" });
  });

  it("rejects invalid house ad input before writing", async () => {
    const { service, storage } = setup();
    const editor = { actorId: "editor-1", roles: ["ads_editor"] };
    const invalidCases: Partial<AdRecord>[] = [
      { id: " " },
      { slotId: "" },
      { status: "live" as AdRecord["status"] },
      { startsAt: "not-a-date" },
      { endsAt: "not-a-date" },
      { endsAt: "2026-12-26T00:00:00.000Z" },
      { placements: ["toast"] },
      { priority: 1.5 },
      { creativeUrl: "javascript:alert(1)" },
      { targetUrl: "javascript:alert(1)" },
    ];
    for (const changes of invalidCases) {
      await expect(service.saveHouseAd(editor, { ...baseAd, ...changes })).rejects.toMatchObject({
        code: "invalid_input",
      });
    }
    expect((await storage.ads.listAds()).items).toHaveLength(0);
  });

  it("accepts http and https URLs and optional fields", async () => {
    const { service } = setup();
    const editor = { actorId: "editor-1", roles: ["ads_editor"] };
    const saved = await service.saveHouseAd(editor, {
      id: "house-http",
      slotId: "*",
      provider: "house",
      status: "draft",
      startsAt: "2026-12-27T00:00:00.000Z",
      creativeUrl: "http://cdn.example/image.png",
      targetUrl: "https://example.test/a",
    });
    expect(saved.id).toBe("house-http");
  });

  it("lists slots, reports, and audits through the guard", async () => {
    const { service, storage } = setup();
    const viewer = { actorId: "viewer-1", roles: ["ads_viewer"] };
    await storage.slots.saveSlot({
      id: "slot-1",
      placement: "banner",
      sizeHints: { width: 300, height: 250 },
      createdAt: "2026-12-27T10:00:00.000Z",
      updatedAt: "2026-12-27T10:00:00.000Z",
    });
    await storage.reports.recordEvent({
      id: "e1",
      adId: "house-1",
      slotId: "feed-top",
      type: "impression",
      occurredAt: "2026-12-27T10:00:00.000Z",
    });
    expect((await service.listSlots(viewer)).items.map((slot) => slot.id)).toEqual(["slot-1"]);
    const report = await service.listReport(viewer, { slotId: "feed-top" });
    expect(report.items).toHaveLength(1);
    expect(report.items[0]?.impressions).toBe(1);
    expect((await service.listAudit(viewer)).items).toHaveLength(0);
  });
});
