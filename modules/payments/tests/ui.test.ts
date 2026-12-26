import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  BankTransferProofForm,
  CheckoutSummary,
  PaymentMethodSelector,
  TransactionList,
  WalletBalanceCard,
  formatMoney,
  type CheckoutSummaryProps,
  type BankTransferProofFormProps,
  type PaymentMethodSelectorProps,
  type TransactionListProps,
  type WalletBalanceCardProps,
} from "../src/ui/index.js";

const root = join(import.meta.dirname, "..");

function renderComponent<P extends object>(component: (props: P) => ReactNode, props: P): string {
  return renderToStaticMarkup(createElement(component, props));
}

describe("payments UI components", () => {
  it("renders checkout summary states and a safe retry control", () => {
    const summaryProps = (overrides: Partial<CheckoutSummaryProps> = {}): CheckoutSummaryProps => ({
      amountMinor: 50_000,
      currency: "NGN",
      state: "loading",
      ...overrides,
    });
    const loading = renderComponent(CheckoutSummary, summaryProps());
    expect(loading).toContain('data-state="loading"');
    expect(loading).toContain('aria-busy="true"');
    expect(loading).toContain("Loading checkout details");

    const success = renderComponent(CheckoutSummary, summaryProps({ state: "success" }));
    expect(success).toContain("Payment confirmed");
    expect(success).not.toContain("payments-button");

    const failure = renderComponent(
      CheckoutSummary,
      summaryProps({
        state: "failure",
        errorMessage: "Provider declined the payment.",
        retryLabel: "Try again",
      }),
    );
    expect(failure).toContain("Provider declined the payment.");
    expect(failure).toContain('role="alert"');
    expect(failure).not.toContain("payments-button");

    const retry = renderComponent(
      CheckoutSummary,
      summaryProps({
        state: "retry",
        errorMessage: "Try a new payment attempt.",
        onRetry: () => undefined,
      }),
    );
    expect(retry).toContain("Retry payment");
    expect(retry).toContain("payments-button--primary");
  });

  it("renders labeled payment method radios with descriptions", () => {
    const props: PaymentMethodSelectorProps = {
      methods: [
        { id: "card", label: "Card", description: "Pay with a card." },
        { id: "bank_transfer", label: "Bank transfer", disabled: true },
      ],
      selected: "card",
      onSelect: () => undefined,
    };
    const markup = renderComponent(PaymentMethodSelector, props);
    expect(markup).toContain("<legend");
    expect(markup).toContain("Card");
    expect(markup).toContain("Bank transfer");
    expect(markup).toContain("aria-describedby");
    expect(markup).toContain("checked");
    expect(markup).toContain("disabled");
  });

  it("renders the bank transfer proof form with labels and clear proof statuses", () => {
    const proofProps = (
      overrides: Partial<BankTransferProofFormProps> = {},
    ): BankTransferProofFormProps => ({ state: "empty", ...overrides });
    const pending = renderComponent(BankTransferProofForm, proofProps({ proofStatus: "PENDING" }));
    expect(pending).toContain("Transfer proof reference");
    expect(pending).toContain("Pending review");
    expect(pending).toContain('for="');

    const verified = renderComponent(
      BankTransferProofForm,
      proofProps({ state: "success", proofStatus: "VERIFIED" }),
    );
    expect(verified).toContain("Verified");
    expect(verified).toContain("disabled");

    const rejected = renderComponent(
      BankTransferProofForm,
      proofProps({
        state: "failure",
        proofStatus: "REJECTED",
        errorMessage: "The proof did not match the transfer.",
      }),
    );
    expect(rejected).toContain("Rejected");
    expect(rejected).toContain("The proof did not match the transfer.");
  });

  it("renders wallet balance and transaction list states", () => {
    const balanceProps = (
      overrides: Partial<WalletBalanceCardProps> = {},
    ): WalletBalanceCardProps => ({
      balanceMinor: 0,
      currency: "NGN",
      state: "loading",
      ...overrides,
    });
    const loading = renderComponent(WalletBalanceCard, balanceProps());
    expect(loading).toContain("Loading wallet balance");
    expect(loading).toContain('aria-busy="true"');

    const empty = renderComponent(WalletBalanceCard, balanceProps({ state: "empty" }));
    expect(empty).toContain("No wallet balance yet");

    const success = renderComponent(
      WalletBalanceCard,
      balanceProps({ state: "success", balanceMinor: 125_000 }),
    );
    expect(success).toContain(formatMoney(125_000, "NGN"));

    const listProps: TransactionListProps = {
      state: "success",
      items: [
        {
          id: "txn-1",
          label: "Wallet top-up",
          amountMinor: 50_000,
          currency: "NGN",
          direction: "credit",
          status: "posted",
        },
        {
          id: "txn-2",
          label: "Order payment",
          amountMinor: 12_500,
          currency: "NGN",
          direction: "debit",
        },
      ],
    };
    const transactionList = renderComponent(TransactionList, listProps);
    expect(transactionList).toContain("Wallet top-up");
    expect(transactionList).toContain("Money in");
    expect(transactionList).toContain("Money out");
    expect(transactionList).toContain("Order payment");

    const noTransactions = renderComponent(TransactionList, { state: "success", items: [] });
    expect(noTransactions).toContain("No transactions yet");
  });

  it("formats integer minor units without floating point drift", () => {
    expect(formatMoney(50_000, "NGN")).toContain("500.00");
    expect(formatMoney(100, "JPY")).toContain("100");
  });
});

describe("payments UI static quality gate", () => {
  const css = readFileSync(join(root, "styles", "payments.css"), "utf8");
  const componentFiles = [
    "src/ui/CheckoutSummary.tsx",
    "src/ui/PaymentMethodSelector.tsx",
    "src/ui/BankTransferProofForm.tsx",
    "src/ui/WalletBalanceCard.tsx",
    "src/ui/TransactionList.tsx",
  ];
  const components = componentFiles.map((file) => readFileSync(join(root, file), "utf8"));
  const combined = [css, ...components].join("\n");

  it("uses shared token variables only", () => {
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
  });

  it("keeps shared token names from the default theme", () => {
    for (const token of [
      "--color-surface",
      "--color-text-primary",
      "--color-border",
      "--color-focus",
      "--color-danger",
      "--color-success",
      "--color-warning",
      "--spacing-4",
      "--radius-lg",
      "--text-xl",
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
});
