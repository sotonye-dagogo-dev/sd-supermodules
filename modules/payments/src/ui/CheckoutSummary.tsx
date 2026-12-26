"use client";

import type { ReactNode } from "react";
import { formatMoney, type CheckoutViewState } from "./types.js";

export interface CheckoutSummaryProps {
  readonly amountMinor: number;
  readonly currency: string;
  readonly state: CheckoutViewState;
  readonly merchantName?: string;
  readonly methodLabel?: string;
  readonly errorMessage?: string;
  readonly retryLabel?: string;
  readonly onRetry?: () => void;
  readonly children?: ReactNode;
}

function stateText(state: CheckoutViewState): string {
  switch (state) {
    case "loading":
      return "Loading checkout details...";
    case "empty":
      return "No payment details are available yet.";
    case "pending":
      return "Payment is pending. Complete the provider step to continue.";
    case "success":
      return "Payment confirmed. The wallet or order is updated.";
    case "failure":
      return "Payment could not be completed.";
    case "retry":
      return "Payment was not confirmed. You can retry safely.";
  }
}

export function CheckoutSummary(props: CheckoutSummaryProps): ReactNode {
  const showRetry = (props.state === "failure" || props.state === "retry") && props.onRetry;
  return (
    <section
      className={`payments-card payments-checkout payments-checkout--${props.state}`}
      data-state={props.state}
      aria-busy={props.state === "loading"}
      aria-live="polite"
    >
      <h2 className="payments-heading">Checkout summary</h2>
      {props.merchantName ? <p className="payments-text-muted">{props.merchantName}</p> : null}
      <p className="payments-amount">{formatMoney(props.amountMinor, props.currency)}</p>
      {props.methodLabel ? (
        <p className="payments-text-muted">Payment method: {props.methodLabel}</p>
      ) : null}
      <p className={`payments-state payments-state--${props.state}`} role="status">
        {stateText(props.state)}
      </p>
      {props.state === "failure" && props.errorMessage ? (
        <p className="payments-error" role="alert">
          {props.errorMessage}
        </p>
      ) : null}
      {props.state === "retry" && props.errorMessage ? (
        <p className="payments-error" role="alert">
          {props.errorMessage}
        </p>
      ) : null}
      {showRetry ? (
        <button
          type="button"
          className="payments-button payments-button--primary"
          onClick={props.onRetry}
        >
          {props.retryLabel ?? "Retry payment"}
        </button>
      ) : null}
      {props.children}
    </section>
  );
}
