import { assertValidScenarioList, type PlaygroundScenario } from "./schema.js";

const rawScenarios: readonly PlaygroundScenario[] = [
  {
    id: "ads-sponsored-label",
    module: "ads",
    title: "Sponsored label is clear on every placement",
    area: "Placements",
    app: "both",
    steps: [
      "Open the Ads tab with consent off and ad-block off.",
      "Inspect the banner, sidebar, feed post, comment item, and gallery card slots.",
    ],
    expected: [
      "Each filled slot shows the Sponsored label.",
      "Each slot reserves space before the ad fills.",
      "The layout shift total stays below 0.1.",
    ],
  },
  {
    id: "ads-consent-gate",
    module: "ads",
    title: "Consent gate blocks third-party script nodes",
    area: "Consent",
    app: "both",
    steps: [
      "Keep advertising consent off.",
      "Run the fill for a network slot and inspect script nodes.",
    ],
    expected: [
      "No third-party script node is added while consent is off.",
      "The fake network unit shows the label Fake network ad (stand-in for AdSense) only after consent is on.",
      "The consent gate refuses network script loading with a typed reason.",
    ],
  },
  {
    id: "ads-house-fallback",
    module: "ads",
    title: "House ads fill when the network has no fill",
    area: "Fallback",
    app: "both",
    steps: [
      "Set the fake network source to return no fill.",
      "Run the fill for all five placements.",
    ],
    expected: [
      "The house provider returns a sample house ad.",
      "Each slot shows the Sponsored label and the house creative.",
      "The fill result names the house source.",
    ],
  },
  {
    id: "ads-empty-fill",
    module: "ads",
    title: "Empty fill shows the empty state",
    area: "Fallback",
    app: "react",
    steps: [
      "Set the fake network source to return no fill.",
      "Set the house source to return no fill.",
      "Run the fill for all five placements.",
    ],
    expected: [
      "Each slot keeps its reserved space in the empty state.",
      "The fill result names the no-fill reason.",
      "The layout shift total stays below 0.1.",
    ],
  },
  {
    id: "ads-consent-modes",
    module: "ads",
    title: "Consent modes control advertising and analytics access",
    area: "Consent",
    app: "react",
    steps: [
      "Choose consent off. Analytics and advertising are denied.",
      "Choose analytics only. Analytics is allowed and advertising is denied.",
      "Choose all on. Advertising is allowed.",
    ],
    expected: [
      "The consent gate stays closed for network ads until all on is chosen.",
      "The consent state label shows off, analytics only, and open.",
      "No real provider script loads in any mode.",
    ],
  },
  {
    id: "ads-adblock-fallback",
    module: "ads",
    title: "Ad-block detection falls back to house ads",
    area: "Fallback",
    app: "both",
    steps: [
      "Turn on the ad-block switch.",
      "Fill a slot with the source order network then house.",
    ],
    expected: [
      "The fill engine skips network sources.",
      "The fill reason is ad_block_house_fallback.",
      "A house ad fills the slot.",
    ],
  },
  {
    id: "ads-source-timeout",
    module: "ads",
    title: "A slow source times out and the next source fills",
    area: "Fill",
    app: "both",
    steps: [
      "Turn on the slow source switch.",
      "Fill a slot with the slow source before the house source.",
    ],
    expected: [
      "The slow source attempt records a timeout.",
      "The next source fills the slot.",
      "The event log records the fill outcome.",
    ],
  },
  {
    id: "ads-frequency-cap",
    module: "ads",
    title: "Frequency cap stops extra impressions",
    area: "Controls",
    app: "react",
    steps: [
      "Move the frequency cap slider to a low value.",
      "Fill and log impressions for more page views than the cap allows.",
    ],
    expected: [
      "Impressions stop at the configured cap.",
      "The event log shows the capped attempt was not recorded.",
    ],
  },
  {
    id: "ads-event-dedupe",
    module: "ads",
    title: "Impression dedupe and one click event per click",
    area: "Tracking",
    app: "both",
    steps: [
      "Let a slot become viewable for the configured viewability time.",
      "Repeat the same page view observation.",
      "Click the ad link once.",
    ],
    expected: [
      "Only one impression is recorded for the ad and page view.",
      "Only one click event is recorded for that click.",
      "The event log shows dedupe keys and page view ids.",
    ],
  },
  {
    id: "ads-reserved-space",
    module: "ads",
    title: "Reserved ad space keeps layout shift under 0.1",
    area: "Layout",
    app: "both",
    steps: [
      "Open the page on a fresh load with the layout shift meter running.",
      "Fill every placement.",
    ],
    expected: [
      "The layout shift meter reads below 0.1.",
      "The slot min height is reserved in loading and filled states.",
      "No content jumps after the ad fills.",
    ],
  },
  {
    id: "ads-cdn-pages",
    module: "ads",
    title: "CDN script mounts slots on blog, feed, and gallery pages",
    area: "CDN",
    app: "cdn",
    steps: [
      "Open the blog page and run the built CDN script.",
      "Open the feed page and run the built CDN script.",
      "Open the gallery page and run the built CDN script.",
    ],
    expected: [
      "Blog mounts a banner and a sidebar slot.",
      "Feed mounts a feed post slot.",
      "Gallery mounts a gallery card slot.",
      "Every request stays on the same origin.",
    ],
  },
  {
    id: "payments-paystack-success",
    module: "payments",
    title: "Fake Paystack checkout succeeds",
    area: "Checkout",
    app: "react",
    steps: [
      "Select the fake Paystack provider and a wallet destination.",
      "Run checkout with the success simulation.",
    ],
    expected: [
      "The payment record moves to succeeded.",
      "The ledger posts a balanced transaction.",
      "The wallet balance increases by the payment amount.",
    ],
  },
  {
    id: "payments-paystack-failure",
    module: "payments",
    title: "Fake Paystack checkout failure is recorded",
    area: "Checkout",
    app: "react",
    steps: ["Select the fake Paystack provider.", "Run checkout with the failure simulation."],
    expected: [
      "The payment record moves to failed with a reason.",
      "No ledger transaction is posted for the failed payment.",
      "The event log shows the payment failed event.",
    ],
  },
  {
    id: "payments-monnify-test-mode",
    module: "payments",
    title: "Fake Monnify runs in test mode only",
    area: "Checkout",
    app: "react",
    steps: [
      "Select the Monnify provider with test mode on.",
      "Run checkout with the success simulation.",
    ],
    expected: [
      "The screen shows the test-mode-only fake Monnify label.",
      "The payment succeeds through the local fake provider.",
      "No outside request or provider script loads.",
    ],
  },
  {
    id: "payments-webhook-replay",
    module: "payments",
    title: "Duplicate webhook replay is idempotent",
    area: "Webhook",
    app: "react",
    steps: ["Confirm a payment from the fake webhook simulation.", "Send the same webhook again."],
    expected: [
      "The second confirmation reports duplicate true.",
      "The ledger transaction is posted once.",
      "The screen shows Signature check is covered by the unit tests.",
    ],
  },
  {
    id: "payments-wallet-actions",
    module: "payments",
    title: "Wallet top-up, spend, transfer, and withdrawal request",
    area: "Wallet",
    app: "react",
    steps: [
      "Top up the selected wallet through the fake Paystack checkout.",
      "Spend from the wallet to a sample merchant.",
      "Transfer to another sample wallet user.",
      "Request a withdrawal to a fake bank account.",
    ],
    expected: [
      "The top-up raises the wallet balance and posts a balanced ledger transaction.",
      "The spend, transfer, and withdrawal request each post a balanced ledger transaction.",
      "The wallet activity list and the event log show every action.",
    ],
  },
  {
    id: "payments-double-click",
    module: "payments",
    title: "Double-click ledger action posts once",
    area: "Idempotency",
    app: "react",
    steps: ["Send two ledger top-up requests with the same idempotency key at the same time."],
    expected: [
      "Both calls return the same transaction.",
      "The wallet balance changes once.",
      "Only one ledger transaction exists.",
    ],
  },
  {
    id: "payments-escrow-flow",
    module: "payments",
    title: "Escrow hold, partial release, capture, and refund",
    area: "Escrow",
    app: "react",
    steps: [
      "Create an escrow hold for a wallet user.",
      "Release part of the hold to the user.",
      "Capture the remainder to a merchant and refund a new hold.",
    ],
    expected: [
      "The hold moves through active and partially released states.",
      "The ledger stays balanced after each operation.",
      "The refund returns the remaining held amount to the user.",
    ],
  },
  {
    id: "payments-bank-transfer-states",
    module: "payments",
    title: "Bank transfer proof covers all four states",
    area: "Bank transfer",
    app: "react",
    steps: [
      "Submit a bank transfer proof and show the pending state.",
      "Acknowledge the proof.",
      "Verify one proof and reject another proof with a reason.",
    ],
    expected: [
      "The UI shows pending, acknowledged, verified, and rejected states.",
      "The proof history records each action.",
      "The verified proof stays terminal.",
    ],
  },
  {
    id: "payments-ledger-balance",
    module: "payments",
    title: "Ledger debit and credit totals balance",
    area: "Ledger",
    app: "react",
    steps: ["Run a top-up, a spend, a transfer, and a checkout.", "Open the ledger panel."],
    expected: [
      "Debit and credit totals match for every currency.",
      "Each wallet balance equals the projected account balance.",
      "The balance check reports balanced.",
    ],
  },
  {
    id: "payments-reconciliation",
    module: "payments",
    title: "Reconciliation mismatch report works",
    area: "Reconciliation",
    app: "react",
    steps: [
      "Reconcile stored payments against a provider export with an amount mismatch and a missing record.",
    ],
    expected: [
      "The report lists amount, status, and missing record mismatches.",
      "The difference total is shown in minor units and formatted money.",
      "The ledger is not edited by reconciliation.",
    ],
  },
  {
    id: "theming-default-modes",
    module: "theming",
    title: "Default theme switches light and dark tokens",
    area: "Theme",
    app: "react",
    steps: [
      "Choose the default theme and light mode.",
      "Switch to dark mode and compare the computed tokens.",
    ],
    expected: [
      "The background and text token values change for dark mode.",
      "The same components render under both modes.",
      "Contrast remains readable.",
    ],
  },
  {
    id: "theming-host-a",
    module: "theming",
    title: "Host A theme maps aliases and values",
    area: "Theme",
    app: "react",
    steps: [
      "Choose Host A with light mode and dark mode.",
      "Inspect the alias map and discovered token list.",
    ],
    expected: [
      "The alias map maps module tokens to Host A variable names.",
      "Runtime token discovery reads Host A values.",
      "Dark mode changes the resolved token values.",
    ],
  },
  {
    id: "theming-host-b",
    module: "theming",
    title: "Host B theme maps aliases and values",
    area: "Theme",
    app: "react",
    steps: [
      "Choose Host B with light mode and dark mode.",
      "Inspect the alias map and discovered token list.",
    ],
    expected: [
      "The alias map maps module tokens to Host B variable names such as --color-accent and --color-bg.",
      "Runtime token discovery reads Host B values.",
      "Dark mode changes the resolved token values.",
    ],
  },
  {
    id: "theming-tailwind",
    module: "theming",
    title: "Tailwind v4 theme example shows token import",
    area: "Tailwind",
    app: "react",
    steps: ["Open the Theming tab and read the Tailwind v4 example."],
    expected: [
      "The example includes the package import line for tokens.",
      "The generated @theme block lists module tokens.",
    ],
  },
  {
    id: "payments-reset",
    module: "payments",
    title: "Reset clears memory state",
    area: "Reset",
    app: "react",
    steps: ["Run a payment flow and add event log entries.", "Press Reset."],
    expected: [
      "The event log is empty.",
      "Ledger, wallet, escrow, and idempotency state start fresh.",
      "Theme and ad controls return to defaults.",
    ],
  },
];

export const PLAYGROUND_SCENARIOS: readonly PlaygroundScenario[] =
  assertValidScenarioList(rawScenarios);

export function scenariosByModule(
  module: PlaygroundScenario["module"],
): readonly PlaygroundScenario[] {
  return PLAYGROUND_SCENARIOS.filter((scenario) => scenario.module === module);
}

export function scenarioIdsForApp(app: "react" | "cdn"): readonly string[] {
  return PLAYGROUND_SCENARIOS.filter((scenario) => {
    const target = scenario.app ?? "react";
    return target === "both" || target === app;
  }).map((scenario) => scenario.id);
}
