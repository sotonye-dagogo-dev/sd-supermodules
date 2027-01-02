import {
  chooseSelectByLabel,
  expect,
  expectNoSeriousAxe,
  gotoReact,
  openPaymentsTab,
  saveScreenshot,
  test,
} from "./fixtures.js";

async function expectBalancedLedger(page: import("@playwright/test").Page): Promise<void> {
  await expect(page.getByTestId("ledger-balance-check")).toHaveText("Balance check: balanced");
  const debitText = await page.getByTestId("ledger-debit-NGN").textContent();
  const creditText = await page.getByTestId("ledger-credit-NGN").textContent();
  expect(Number(debitText)).toBe(Number(creditText));
}

test.describe("React playground payments", () => {
  test("[payments-paystack-success] fake Paystack checkout succeeds", async ({
    page,
  }, testInfo) => {
    await gotoReact(page);
    await openPaymentsTab(page);
    await page.getByRole("button", { name: "Run fake checkout" }).click();
    await expect(page.getByTestId("payments-message")).toContainText(
      "is succeeded. Duplicate: false.",
    );
    await expect(page.getByTestId("last-checkout")).toContainText(
      "paystack PLAY-PAYSTACK-1: succeeded",
    );
    await expect(page.getByTestId("ledger-transaction-count")).toHaveText("Transactions: 1");
    await expectBalancedLedger(page);
    await expect(page.getByTestId("signature-note")).toHaveText(
      "Signature check is covered by the unit tests.",
    );
    await expectNoSeriousAxe(page, "React Payments tab");
    await saveScreenshot(page, testInfo, "payments-paystack-success");
  });

  test("[payments-paystack-failure] records a failed payment without a ledger entry", async ({
    page,
  }, testInfo) => {
    await gotoReact(page);
    await openPaymentsTab(page);
    await chooseSelectByLabel(page, "Simulation outcome", "failure");
    await page.getByRole("button", { name: "Run fake checkout" }).click();
    await expect(page.getByTestId("payments-message")).toContainText(
      "is failed. Duplicate: false.",
    );
    await expect(page.getByTestId("last-checkout")).toContainText("failed");
    await expect(page.getByTestId("ledger-transaction-count")).toHaveText("Transactions: 0");
    await expect(page.getByTestId("event-log")).toContainText("payment.failed");
    await expectBalancedLedger(page);
    await saveScreenshot(page, testInfo, "payments-paystack-failure");
  });

  test("[payments-monnify-test-mode] fake Monnify runs in test mode only", async ({
    page,
  }, testInfo) => {
    await gotoReact(page);
    await openPaymentsTab(page);
    await chooseSelectByLabel(page, "Fake provider", "monnify");
    await expect(page.getByTestId("monnify-test-label")).toContainText(
      "Test-mode-only fake Monnify",
    );
    await page.getByRole("button", { name: "Run fake checkout" }).click();
    await expect(page.getByTestId("payments-message")).toContainText("is succeeded");
    await expect(page.getByTestId("last-checkout")).toContainText(
      "monnify PLAY-MONNIFY-1: succeeded",
    );
    await expectBalancedLedger(page);
    await saveScreenshot(page, testInfo, "payments-monnify-test-mode");
  });

  test("[payments-webhook-replay] duplicate webhook replay is idempotent", async ({
    page,
  }, testInfo) => {
    await gotoReact(page);
    await openPaymentsTab(page);
    await page.getByRole("button", { name: "Run fake checkout" }).click();
    await expect(page.getByTestId("last-checkout")).toContainText("succeeded");
    await expect(page.getByTestId("ledger-transaction-count")).toHaveText("Transactions: 1");
    await page.getByRole("button", { name: "Replay last webhook" }).click();
    await expect(page.getByTestId("webhook-replay-result")).toHaveText("Replay duplicate: true");
    await expect(page.getByTestId("ledger-transaction-count")).toHaveText("Transactions: 1");
    await expect(page.getByTestId("signature-note")).toHaveText(
      "Signature check is covered by the unit tests.",
    );
    await expectBalancedLedger(page);
    await saveScreenshot(page, testInfo, "payments-webhook-replay");
  });

  test("[payments-wallet-actions] top-up, spend, transfer, and withdrawal request stay balanced", async ({
    page,
  }, testInfo) => {
    await gotoReact(page);
    await openPaymentsTab(page);
    await page.getByRole("button", { name: "Top up with fake Paystack" }).click();
    await expect(page.getByTestId("wallet-action-result")).toContainText(
      "Wallet top-up through fake Paystack checkout for user-ada.",
    );
    await expect(page.getByTestId("ledger-transaction-count")).toHaveText("Transactions: 1");
    await expectBalancedLedger(page);
    await page.getByRole("button", { name: "Spend 10,000" }).click();
    await expect(page.getByTestId("wallet-action-result")).toContainText("Spent");
    await expect(page.getByTestId("ledger-transaction-count")).toHaveText("Transactions: 2");
    await expectBalancedLedger(page);
    await page.getByRole("button", { name: "Transfer 5,000" }).click();
    await expect(page.getByTestId("wallet-action-result")).toContainText("Transferred");
    await expect(page.getByTestId("ledger-transaction-count")).toHaveText("Transactions: 3");
    await expectBalancedLedger(page);
    await page.getByRole("button", { name: "Request withdrawal 10,000" }).click();
    await expect(page.getByTestId("wallet-action-result")).toContainText("Withdrawal request");
    await expect(page.getByTestId("wallet-action-result")).toContainText("pending");
    await expect(page.getByTestId("ledger-transaction-count")).toHaveText("Transactions: 4");
    await expectBalancedLedger(page);
    await page.getByRole("tab", { name: "Events and ledger" }).click();
    const eventLog = page.getByTestId("event-log");
    await expect(eventLog).toContainText("ledger.wallet.topup");
    await expect(eventLog).toContainText("ledger.wallet.spend");
    await expect(eventLog).toContainText("ledger.wallet.transfer");
    await expect(eventLog).toContainText("ledger.wallet.withdrawal");
    await expectNoSeriousAxe(page, "React wallet actions");
    await saveScreenshot(page, testInfo, "payments-wallet-actions");
  });

  test("[payments-double-click] double-click top-up posts once", async ({ page }, testInfo) => {
    await gotoReact(page);
    await openPaymentsTab(page);
    await page.getByRole("button", { name: "Run double-click top-up" }).click();
    await expect(page.getByTestId("double-click-result")).toContainText("Same transaction: true");
    await expect(page.getByTestId("double-click-result")).toContainText("New transactions: 1");
    await expect(page.getByTestId("ledger-transaction-count")).toHaveText("Transactions: 1");
    await expectBalancedLedger(page);
    await saveScreenshot(page, testInfo, "payments-double-click");
  });

  test("[payments-escrow-flow] escrow hold, partial release, capture, and refund", async ({
    page,
  }, testInfo) => {
    await gotoReact(page);
    await openPaymentsTab(page);
    await page.getByRole("button", { name: "Create escrow hold" }).click();
    await expect(page.getByTestId("escrow-status")).toContainText("Escrow hold active");
    await expectBalancedLedger(page);
    await page.getByRole("button", { name: "Release partial" }).click();
    await expect(page.getByTestId("escrow-status")).toContainText("partially_released");
    await expectBalancedLedger(page);
    await page.getByRole("button", { name: "Capture remainder" }).click();
    await expect(page.getByTestId("escrow-status")).toContainText("Merchant received");
    await expect(page.getByTestId("escrow-hold-state")).toContainText("captured");
    await expectBalancedLedger(page);
    await page.getByRole("button", { name: "Refund demo hold" }).click();
    await expect(page.getByTestId("escrow-status")).toContainText("refunded");
    await expect(page.getByTestId("escrow-hold-state")).toContainText("released");
    await expectBalancedLedger(page);
    await saveScreenshot(page, testInfo, "payments-escrow-flow");
  });

  test("[payments-bank-transfer-states] bank transfer proof covers all four states", async ({
    page,
  }, testInfo) => {
    await gotoReact(page);
    await openPaymentsTab(page);
    await page.getByLabel("Transfer proof reference").fill("BANK-PROOF-SAMPLE-1");
    await page.getByRole("button", { name: "Submit proof" }).click();
    await expect(page.getByTestId("bank-transfer-status")).toHaveText("Proof state: PENDING");
    await expect(page.getByTestId("bank-transfer-message")).toContainText("PENDING");
    await page.getByRole("button", { name: "Acknowledge proof" }).click();
    await expect(page.getByTestId("bank-transfer-status")).toHaveText("Proof state: ACKNOWLEDGED");
    await expect(page.getByTestId("bank-transfer-message")).toContainText("acknowledged");
    await page.getByRole("button", { name: "Verify proof" }).click();
    await expect(page.getByTestId("bank-transfer-status")).toHaveText("Proof state: VERIFIED");
    await expect(page.getByTestId("bank-transfer-message")).toContainText("verified");
    await expectBalancedLedger(page);
    await page.getByRole("button", { name: "Submit and reject sample" }).click();
    await expect(page.getByTestId("bank-transfer-status")).toHaveText("Proof state: REJECTED");
    await expect(page.getByTestId("bank-transfer-message")).toContainText(
      "Fake rejection reason from playground",
    );
    await expect(page.getByText("Label: Pending review")).toHaveCount(0);
    await expect(page.getByText("Label: Rejected")).toBeVisible();
    await saveScreenshot(page, testInfo, "payments-bank-transfer-states");
  });

  test("[payments-ledger-balance] ledger debit and credit totals balance", async ({
    page,
  }, testInfo) => {
    await gotoReact(page);
    await openPaymentsTab(page);
    await page.getByRole("button", { name: "Run fake checkout" }).click();
    await expectBalancedLedger(page);
    await page.getByRole("button", { name: "Run double-click top-up" }).click();
    await expectBalancedLedger(page);
    await page.getByRole("button", { name: "Create escrow hold" }).click();
    await expectBalancedLedger(page);
    await page.getByRole("button", { name: "Release partial" }).click();
    await expectBalancedLedger(page);
    await expect(page.getByTestId("ledger-transaction-count")).toHaveText("Transactions: 4");
    await saveScreenshot(page, testInfo, "payments-ledger-balance");
  });

  test("[payments-reconciliation] reconciliation mismatch report works", async ({
    page,
  }, testInfo) => {
    await gotoReact(page);
    await openPaymentsTab(page);
    await page.getByRole("button", { name: "Run reconciliation" }).click();
    const report = page.getByTestId("reconciliation-report");
    await expect(report).toContainText("amount_mismatch");
    await expect(report).toContainText("status_mismatch");
    await expect(report).toContainText("missing_in_ledger");
    await expect(report).toContainText("minor units");
    await expect(report).toContainText("Difference:");
    const ledgerBefore = await page.getByTestId("ledger-transaction-count").textContent();
    await page.getByRole("button", { name: "Run reconciliation" }).click();
    await expect(report).toContainText("missing_in_ledger");
    await expect(page.getByTestId("ledger-transaction-count")).toHaveText(ledgerBefore ?? "");
    await expectBalancedLedger(page);
    await saveScreenshot(page, testInfo, "payments-reconciliation");
  });

  test("[payments-reset] reset clears memory state", async ({ page }, testInfo) => {
    await gotoReact(page);
    await openPaymentsTab(page);
    await page.getByRole("button", { name: "Run fake checkout" }).click();
    await expect(page.getByTestId("ledger-transaction-count")).toHaveText("Transactions: 1");
    await page.getByRole("button", { name: "Reset" }).click();
    await expect(page.getByTestId("ledger-transaction-count")).toHaveText("Transactions: 0");
    await expect(page.getByTestId("event-log")).not.toContainText("payment.succeeded");
    await expect(page.getByTestId("event-log")).not.toContainText("ledger.idempotency");
    await expect(page.locator("html")).toHaveAttribute("data-playground-theme", "default");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await expect(page.getByRole("tab", { name: "Ads" })).toHaveAttribute("aria-selected", "true");
    await page.getByRole("tab", { name: "Payments" }).click();
    await expect(page.getByTestId("payments-message")).toHaveText("No payment action yet.");
    await expect(page.getByTestId("last-checkout")).toHaveCount(0);
    await expect(page.getByTestId("bank-transfer-status")).toHaveText("Proof state: NONE");
    await saveScreenshot(page, testInfo, "payments-reset");
  });
});
