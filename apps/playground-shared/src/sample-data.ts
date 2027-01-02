import type { AdRecord } from "@sd-supermodules/shared";

export interface PlaygroundFeedPost {
  readonly id: string;
  readonly author: string;
  readonly authorHandle: string;
  readonly title: string;
  readonly body: string;
  readonly imagePath: string;
  readonly createdAt: string;
}

export interface PlaygroundComment {
  readonly id: string;
  readonly postId: string;
  readonly author: string;
  readonly body: string;
  readonly createdAt: string;
}

export interface PlaygroundProduct {
  readonly id: string;
  readonly name: string;
  readonly priceMinor: number;
  readonly currency: "NGN";
  readonly imagePath: string;
  readonly description: string;
}

export interface PlaygroundWalletUser {
  readonly id: string;
  readonly name: string;
  readonly email: string;
  readonly role: "buyer" | "merchant" | "tester";
  readonly currency: "NGN";
}

export const FAKE_HOUSE_ADS: readonly AdRecord[] = Object.freeze([
  Object.freeze({
    id: "house-banner-notebook",
    slotId: "banner",
    provider: "house",
    status: "active",
    startsAt: "2027-01-01T00:00:00.000Z",
    endsAt: "2030-01-01T00:00:00.000Z",
    creativeType: "image",
    creativeUrl: "/images/ad-notebook.svg",
    targetUrl: "/ads/notebook",
    headline: "Sample notebook set",
    body: "Fake house ad for the playground banner.",
    altText: "Fake notebook product illustration",
    placements: ["banner"],
    priority: 10,
  }),
  Object.freeze({
    id: "house-sidebar-guide",
    slotId: "sidebar",
    provider: "house",
    status: "active",
    startsAt: "2027-01-01T00:00:00.000Z",
    endsAt: "2030-01-01T00:00:00.000Z",
    creativeType: "image",
    creativeUrl: "/images/ad-guide.svg",
    targetUrl: "/ads/guide",
    headline: "Sample field guide",
    body: "Fake house ad for the playground sidebar.",
    altText: "Fake field guide illustration",
    placements: ["sidebar"],
    priority: 10,
  }),
  Object.freeze({
    id: "house-feed-lamp",
    slotId: "feed_post",
    provider: "house",
    status: "active",
    startsAt: "2027-01-01T00:00:00.000Z",
    endsAt: "2030-01-01T00:00:00.000Z",
    creativeType: "image",
    creativeUrl: "/images/ad-lamp.svg",
    targetUrl: "/ads/lamp",
    headline: "Sample desk lamp",
    body: "Fake house ad for the playground feed.",
    altText: "Fake desk lamp illustration",
    placements: ["feed_post"],
    priority: 10,
  }),
  Object.freeze({
    id: "house-comment-pouch",
    slotId: "comment_item",
    provider: "house",
    status: "active",
    startsAt: "2027-01-01T00:00:00.000Z",
    endsAt: "2030-01-01T00:00:00.000Z",
    creativeType: "text",
    targetUrl: "/ads/pouch",
    headline: "Sample travel pouch",
    body: "Fake house ad for the playground comments.",
    placements: ["comment_item"],
    priority: 10,
  }),
  Object.freeze({
    id: "house-gallery-print",
    slotId: "gallery_card",
    provider: "house",
    status: "active",
    startsAt: "2027-01-01T00:00:00.000Z",
    endsAt: "2030-01-01T00:00:00.000Z",
    creativeType: "image",
    creativeUrl: "/images/ad-print.svg",
    targetUrl: "/ads/print",
    headline: "Sample art print",
    body: "Fake house ad for the playground gallery.",
    altText: "Fake art print illustration",
    placements: ["gallery_card"],
    priority: 10,
  }),
]);

export const PLAYGROUND_FEED_POSTS: readonly PlaygroundFeedPost[] = Object.freeze([
  Object.freeze({
    id: "post-1",
    author: "Ada Sample",
    authorHandle: "@ada-sample",
    title: "A quiet morning desk",
    body: "Fake post text for the playground feed. No real user wrote this.",
    imagePath: "/images/post-desk.svg",
    createdAt: "2027-01-02T08:00:00.000Z",
  }),
  Object.freeze({
    id: "post-2",
    author: "Toma Fake",
    authorHandle: "@toma-fake",
    title: "Notes from the sample trail",
    body: "Fake post text for the playground feed. This is sample data only.",
    imagePath: "/images/post-trail.svg",
    createdAt: "2027-01-02T09:30:00.000Z",
  }),
]);

export const PLAYGROUND_COMMENTS: readonly PlaygroundComment[] = Object.freeze([
  Object.freeze({
    id: "comment-1",
    postId: "post-1",
    author: "Ada Sample",
    body: "Fake comment for the playground comment slot.",
    createdAt: "2027-01-02T08:15:00.000Z",
  }),
  Object.freeze({
    id: "comment-2",
    postId: "post-2",
    author: "Toma Fake",
    body: "Another fake comment for the playground comment slot.",
    createdAt: "2027-01-02T09:45:00.000Z",
  }),
]);

export const PLAYGROUND_PRODUCTS: readonly PlaygroundProduct[] = Object.freeze([
  Object.freeze({
    id: "product-notebook",
    name: "Sample notebook set",
    priceMinor: 850000,
    currency: "NGN",
    imagePath: "/images/ad-notebook.svg",
    description: "Fake product used in the playground checkout.",
  }),
  Object.freeze({
    id: "product-lamp",
    name: "Sample desk lamp",
    priceMinor: 1250000,
    currency: "NGN",
    imagePath: "/images/ad-lamp.svg",
    description: "Fake product used in the playground gallery.",
  }),
]);

export const PLAYGROUND_WALLET_USERS: readonly PlaygroundWalletUser[] = Object.freeze([
  Object.freeze({
    id: "user-ada",
    name: "Ada Sample",
    email: "ada.sample@example.test",
    role: "buyer",
    currency: "NGN",
  }),
  Object.freeze({
    id: "user-toma",
    name: "Toma Fake",
    email: "toma.fake@example.test",
    role: "tester",
    currency: "NGN",
  }),
  Object.freeze({
    id: "merchant-sample",
    name: "Sample Merchant",
    email: "merchant@example.test",
    role: "merchant",
    currency: "NGN",
  }),
]);

export const SAMPLE_IMAGE_PATHS: readonly string[] = Object.freeze([
  "/images/ad-notebook.svg",
  "/images/ad-guide.svg",
  "/images/ad-lamp.svg",
  "/images/ad-print.svg",
  "/images/post-desk.svg",
  "/images/post-trail.svg",
]);
